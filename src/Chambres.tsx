
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type StatutChambre = "libre" | "occupee" | "reservee" | "maintenance";

type Chambre = {
  id: string;
  etablissement_id: string;
  numero: string;
  nom: string | null;
  type_chambre: string;
  capacite: number;
  prix_nuit: number;
  devise: "CDF" | "USD";
  statut: StatutChambre;
  description: string | null;
  actif: boolean;
  created_at: string;
  updated_at: string;
};

type FormulaireChambre = {
  numero: string;
  nom: string;
  type_chambre: string;
  capacite: number;
  prix_nuit: number;
  devise: "CDF" | "USD";
  statut: StatutChambre;
  description: string;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

const db = supabase as any;

const FORMULAIRE_INITIAL: FormulaireChambre = {
  numero: "",
  nom: "",
  type_chambre: "Standard",
  capacite: 2,
  prix_nuit: 0,
  devise: "CDF",
  statut: "libre",
  description: "",
};

const STATUTS: { valeur: StatutChambre; label: string }[] = [
  { valeur: "libre", label: "Libre" },
  { valeur: "occupee", label: "Occupée" },
  { valeur: "reservee", label: "Réservée" },
  { valeur: "maintenance", label: "En maintenance" },
];

const TYPES_CHAMBRE = [
  "Standard",
  "Simple",
  "Double",
  "VIP",
  "Suite",
  "Familiale",
  "Autre",
];

const STYLES_STATUT: Record<StatutChambre, string> = {
  libre: "bg-emerald-100 text-emerald-800 border-emerald-200",
  occupee: "bg-red-100 text-red-800 border-red-200",
  reservee: "bg-amber-100 text-amber-800 border-amber-200",
  maintenance: "bg-slate-200 text-slate-700 border-slate-300",
};

function libelleStatut(statut: StatutChambre) {
  return STATUTS.find((s) => s.valeur === statut)?.label ?? statut;
}

function formaterMontant(montant: number, devise: string) {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(Number(montant) || 0) + " " + devise;
}

function messageErreur(erreur: unknown): string {
  if (erreur instanceof Error) return erreur.message;

  if (erreur && typeof erreur === "object" && "message" in erreur) {
    return String((erreur as { message: unknown }).message);
  }

  return "Une erreur inattendue est survenue.";
}

export default function Chambres({
  establishmentId,
  onBack,
}: Props) {
  const [chambres, setChambres] = useState<Chambre[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtreStatut, setFiltreStatut] = useState("tous");
  const [filtreDevise, setFiltreDevise] = useState("toutes");
  const [modalOuvert, setModalOuvert] = useState(false);
  const [chambreModifiee, setChambreModifiee] =
    useState<Chambre | null>(null);
  const [formulaire, setFormulaire] =
    useState<FormulaireChambre>(FORMULAIRE_INITIAL);
  const [enregistrement, setEnregistrement] = useState(false);
  const [chambreASupprimer, setChambreASupprimer] =
    useState<Chambre | null>(null);
  const [suppression, setSuppression] = useState(false);

  const chargerChambres = useCallback(async () => {
    if (!establishmentId) {
      setErreur("L'identifiant de l'établissement est manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const { data, error: erreurLecture } = await db
        .from("chambres")
        .select("*")
        .eq("etablissement_id", establishmentId)
        .eq("actif", true)
        .order("numero", { ascending: true });

      if (erreurLecture) throw erreurLecture;

      setChambres((data ?? []) as Chambre[]);
    } catch (e) {
      setErreur(
        "Impossible de charger les chambres : " + messageErreur(e)
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerChambres();
  }, [chargerChambres]);

  useEffect(() => {
    if (!erreur && !succes) return;

    const timer = setTimeout(() => {
      setErreur("");
      setSucces("");
    }, 6000);

    return () => clearTimeout(timer);
  }, [erreur, succes]);

  const chambresFiltrees = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");

    return chambres.filter((chambre) => {
      const correspondRecherche =
        !terme ||
        chambre.numero.toLocaleLowerCase("fr").includes(terme) ||
        (chambre.nom ?? "").toLocaleLowerCase("fr").includes(terme) ||
        chambre.type_chambre.toLocaleLowerCase("fr").includes(terme);

      const correspondStatut =
        filtreStatut === "tous" ||
        chambre.statut === filtreStatut;

      const correspondDevise =
        filtreDevise === "toutes" ||
        chambre.devise === filtreDevise;

      return (
        correspondRecherche &&
        correspondStatut &&
        correspondDevise
      );
    });
  }, [chambres, recherche, filtreStatut, filtreDevise]);

  const statistiques = useMemo(() => {
    return {
      total: chambres.length,
      libres: chambres.filter((c) => c.statut === "libre").length,
      occupees: chambres.filter((c) => c.statut === "occupee").length,
      reservees: chambres.filter((c) => c.statut === "reservee").length,
      maintenance: chambres.filter((c) => c.statut === "maintenance").length,
    };
  }, [chambres]);

  function ouvrirNouvelleChambre() {
    setChambreModifiee(null);
    setFormulaire(FORMULAIRE_INITIAL);
    setErreur("");
    setSucces("");
    setModalOuvert(true);
  }

  function ouvrirModification(chambre: Chambre) {
    setChambreModifiee(chambre);

    setFormulaire({
      numero: chambre.numero,
      nom: chambre.nom ?? "",
      type_chambre: chambre.type_chambre,
      capacite: chambre.capacite,
      prix_nuit: chambre.prix_nuit,
      devise: chambre.devise,
      statut: chambre.statut,
      description: chambre.description ?? "",
    });

    setErreur("");
    setSucces("");
    setModalOuvert(true);
  }

  async function enregistrerChambre(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!establishmentId) {
      setErreur("Identifiant de l'établissement manquant.");
      return;
    }

    const numero = formulaire.numero.trim();

    if (!numero) {
      setErreur("Le numéro de la chambre est obligatoire.");
      return;
    }

    if (!Number.isInteger(Number(formulaire.capacite)) ||
        Number(formulaire.capacite) < 1) {
      setErreur("La capacité doit être un nombre entier positif.");
      return;
    }

    if (!Number.isFinite(Number(formulaire.prix_nuit)) ||
        Number(formulaire.prix_nuit) < 0) {
      setErreur("Le tarif par nuit doit être positif ou égal à zéro.");
      return;
    }

    setEnregistrement(true);
    setErreur("");
    setSucces("");

    const maintenant = new Date().toISOString();

    const donnees = {
      etablissement_id: establishmentId,
      numero,
      nom: formulaire.nom.trim() || null,
      type_chambre: formulaire.type_chambre,
      capacite: Number(formulaire.capacite),
      prix_nuit: Number(formulaire.prix_nuit),
      devise: formulaire.devise,
      statut: formulaire.statut,
      description: formulaire.description.trim() || null,
      actif: true,
      updated_at: maintenant,
    };

    try {
      let idChambre: string;

      if (chambreModifiee) {
        const { data, error: erreurModification } = await db
          .from("chambres")
          .update(donnees)
          .eq("id", chambreModifiee.id)
          .eq("etablissement_id", establishmentId)
          .select("id")
          .single();

        if (erreurModification) throw erreurModification;
        idChambre = data.id;
      } else {
        const { data, error: erreurInsertion } = await db
          .from("chambres")
          .insert(donnees)
          .select("id")
          .single();

        if (erreurInsertion) throw erreurInsertion;
        idChambre = data.id;
      }

      // Le journal est complémentaire : son échec ne doit pas
      // annuler une opération de chambre déjà enregistrée.
      try {
        await db.from("journal_activites").insert({
          etablissement_id: establishmentId,
          establishment_id: establishmentId,
          module: "Maison d'hôtel",
          action: chambreModifiee ? "MODIFICATION" : "CREATION",
          description:
            (chambreModifiee ? "Modification" : "Création") +
            " de la chambre " + numero,
          reference_id: idChambre,
        });
      } catch {
        // La sauvegarde de la chambre reste prioritaire.
      }

      setModalOuvert(false);
      setSucces(
        chambreModifiee
          ? "La chambre a été modifiée avec succès."
          : "La chambre a été créée avec succès."
      );

      await chargerChambres();
    } catch (e) {
      setErreur(
        "Enregistrement impossible : " + messageErreur(e)
      );
    } finally {
      setEnregistrement(false);
    }
  }

  async function changerStatut(
    chambre: Chambre,
    nouveauStatut: StatutChambre
  ) {
    if (chambre.statut === nouveauStatut) return;

    setErreur("");
    setSucces("");

    try {
      const { error: erreurModification } = await db
        .from("chambres")
        .update({
          statut: nouveauStatut,
          updated_at: new Date().toISOString(),
        })
        .eq("id", chambre.id)
        .eq("etablissement_id", establishmentId);

      if (erreurModification) throw erreurModification;

      setSucces(
        "Statut de la chambre " + chambre.numero +
        " changé : " + libelleStatut(nouveauStatut) + "."
      );

      await chargerChambres();
    } catch (e) {
      setErreur(
        "Impossible de changer le statut : " + messageErreur(e)
      );
    }
  }

  async function supprimerChambre() {
    if (!chambreASupprimer) return;

    setSuppression(true);
    setErreur("");
    setSucces("");

    try {
      // Suppression logique : la chambre est masquée de la liste.
      // Les anciennes références restent conservées.
      const { error: erreurSuppression } = await db
        .from("chambres")
        .update({
          actif: false,
          updated_at: new Date().toISOString(),
        })
        .eq("id", chambreASupprimer.id)
        .eq("etablissement_id", establishmentId);

      if (erreurSuppression) throw erreurSuppression;

      setChambreASupprimer(null);
      setSucces(
        "La chambre " + chambreASupprimer.numero +
        " a été retirée de la liste active."
      );

      await chargerChambres();
    } catch (e) {
      setErreur(
        "Impossible de retirer la chambre : " + messageErreur(e)
      );
    } finally {
      setSuppression(false);
    }
  }

  const bouton =
    "rounded-xl px-4 py-2.5 text-sm font-semibold transition " +
    "disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-white to-red-50/60 p-3 text-slate-900 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* En-tête */}
        <header className="relative overflow-hidden rounded-3xl border border-red-950/10 bg-gradient-to-r from-[#5F0F0F] via-[#8F1D1D] to-[#741919] p-5 text-white shadow-lg shadow-red-950/10 sm:p-7"><div className="pointer-events-none absolute -right-10 -top-12 h-48 w-48 rounded-full border-[24px] border-white/5" /><div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={onBack}
              className="rounded-xl border border-white/30 bg-white/10 px-3 py-2 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
            >
              ← Retour
            </button>

            <div>
              <div className="mb-2 inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-red-50">
                JM GESTION · Hôtellerie
              </div>
              <h1 className="text-2xl font-black tracking-tight text-white sm:text-4xl">
                Gestion des chambres
              </h1>
              <p className="mt-2 max-w-xl text-sm leading-6 text-red-100 sm:text-base">
                Chambres, disponibilités et tarifs par nuit.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={ouvrirNouvelleChambre}
            className={`${bouton} relative z-10 rounded-xl bg-white px-5 py-3 text-sm font-extrabold text-red-800 shadow-lg transition hover:-translate-y-0.5 hover:bg-red-50`}
          >
            + Ajouter une chambre
          </button>
          </div>
        </header>

        {/* Messages */}
        {erreur && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <span>{erreur}</span>
            <button
              type="button"
              onClick={() => setErreur("")}
              aria-label="Fermer le message d'erreur"
            >
              ✕
            </button>
          </div>
        )}

        {succes && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            <span>{succes}</span>
            <button
              type="button"
              onClick={() => setSucces("")}
              aria-label="Fermer le message"
            >
              ✕
            </button>
          </div>
        )}

        {/* Statistiques */}
        <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          {[
            {
              label: "Total chambres",
              valeur: statistiques.total,
              couleur: "border-slate-300",
              symbole: "▦",
            },
            {
              label: "Libres",
              valeur: statistiques.libres,
              couleur: "border-emerald-500",
              symbole: "✓",
            },
            {
              label: "Occupées",
              valeur: statistiques.occupees,
              couleur: "border-red-600",
              symbole: "●",
            },
            {
              label: "Réservées",
              valeur: statistiques.reservees,
              couleur: "border-amber-500",
              symbole: "◷",
            },
            {
              label: "Maintenance",
              valeur: statistiques.maintenance,
              couleur: "border-slate-500",
              symbole: "⚙",
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className={`group rounded-2xl border border-slate-200 border-t-4 ${stat.couleur} bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500 sm:text-sm">
                  {stat.label}
                </p>
                <span className="text-lg text-slate-400">
                  {stat.symbole}
                </span>
              </div>
              <p className="mt-3 text-3xl font-black tracking-tight text-slate-900">
                {stat.valeur}
              </p>
            </div>
          ))}
        </section>

        {/* Recherche et filtres */}
        <section className="rounded-2xl border border-slate-200/80 bg-white/95 p-5 shadow-sm shadow-slate-200/60 backdrop-blur sm:p-6">
          <div className="mb-4 flex flex-col gap-1">
            <h2 className="font-bold">Liste des chambres</h2>
            <p className="text-sm text-slate-500">
              Recherchez une chambre ou filtrez les résultats.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher par numéro, nom ou type..."
              className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-red-600 focus:bg-white focus:ring-4 focus:ring-red-100"
            />

            <select
              value={filtreStatut}
              onChange={(e) => setFiltreStatut(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm outline-none transition focus:border-red-600 focus:bg-white focus:ring-4 focus:ring-red-100"
            >
              <option value="tous">Tous les statuts</option>
              {STATUTS.map((s) => (
                <option key={s.valeur} value={s.valeur}>
                  {s.label}
                </option>
              ))}
            </select>

            <select
              value={filtreDevise}
              onChange={(e) => setFiltreDevise(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-red-600"
            >
              <option value="toutes">Toutes les devises</option>
              <option value="CDF">Franc congolais (CDF)</option>
              <option value="USD">Dollar américain (USD)</option>
            </select>
          </div>
        </section>

        {/* Liste */}
        {chargement ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-red-700" />
            <p className="text-sm text-slate-500">
              Chargement des chambres...
            </p>
          </div>
        ) : chambresFiltrees.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
            <div className="mb-3 text-5xl">🛏️</div>
            <h3 className="text-lg font-bold">
              {chambres.length === 0
                ? "Aucune chambre enregistrée"
                : "Aucun résultat"}
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
              {chambres.length === 0
                ? "Ajoutez votre première chambre pour commencer à gérer votre établissement."
                : "Essayez de modifier votre recherche ou vos filtres."}
            </p>

            {chambres.length === 0 && (
              <button
                type="button"
                onClick={ouvrirNouvelleChambre}
                className={`${bouton} mt-5 bg-red-700 text-white hover:bg-red-800`}
              >
                + Créer la première chambre
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-slate-500">
                {chambresFiltrees.length} chambre(s) affichée(s)
              </p>
              <button
                type="button"
                onClick={() => void chargerChambres()}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-100"
              >
                ↻ Actualiser
              </button>
            </div>

            <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {chambresFiltrees.map((chambre) => (
                <article
                  key={chambre.id}
                  className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:border-red-200 hover:shadow-xl hover:shadow-red-950/5"
                >
                  <div className="h-1.5 bg-gradient-to-r from-[#5F0F0F] via-[#8F1D1D] to-[#C45B5B]" />

                  <div className="space-y-4 p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Chambre
                        </p>
                        <h3 className="mt-1 truncate text-2xl font-extrabold">
                          {chambre.numero}
                        </h3>
                        {chambre.nom && (
                          <p className="mt-1 truncate text-sm text-slate-500">
                            {chambre.nom}
                          </p>
                        )}
                      </div>

                      <span
                        className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${STYLES_STATUT[chambre.statut]}`}
                      >
                        {libelleStatut(chambre.statut)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">Type</p>
                        <p className="mt-1 font-semibold">
                          {chambre.type_chambre}
                        </p>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">Capacité</p>
                        <p className="mt-1 font-semibold">
                          {chambre.capacite} personne(s)
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Tarif par nuit
                      </p>
                      <p className="mt-1 text-xl font-black tracking-tight text-red-800">
                        {formaterMontant(
                          chambre.prix_nuit,
                          chambre.devise
                        )}
                      </p>
                    </div>

                    {chambre.description && (
                      <p className="border-t border-slate-100 pt-3 text-sm text-slate-500">
                        {chambre.description}
                      </p>
                    )}

                    <div className="border-t border-slate-100 pt-4">
                      <label
                        htmlFor={`statut-${chambre.id}`}
                        className="mb-2 block text-xs font-semibold text-slate-500"
                      >
                        Changer le statut
                      </label>
                      <select
                        id={`statut-${chambre.id}`}
                        value={chambre.statut}
                        onChange={(e) =>
                          void changerStatut(
                            chambre,
                            e.target.value as StatutChambre
                          )
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-red-600"
                      >
                        {STATUTS.map((s) => (
                          <option key={s.valeur} value={s.valeur}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => ouvrirModification(chambre)}
                        className={`${bouton} flex-1 border border-slate-200 bg-white text-slate-800 hover:bg-slate-100`}
                      >
                        ✎ Modifier
                      </button>

                      <button
                        type="button"
                        onClick={() => setChambreASupprimer(chambre)}
                        className={`${bouton} border border-red-200 bg-red-50 text-red-700 hover:bg-red-100`}
                      >
                        Retirer
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </section>
          </>
        )}

        {/* Formulaire de création / modification */}
        {modalOuvert && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/70 p-3 backdrop-blur-sm sm:p-6"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !enregistrement) {
                setModalOuvert(false);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="titre-formulaire-chambre"
              className="my-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-white/50 bg-white shadow-2xl shadow-black/20"
            >
              <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#5F0F0F] to-[#8F1D1D] px-5 py-5 text-white sm:px-6">
                <div>
                  <h2
                    id="titre-formulaire-chambre"
                    className="text-lg font-bold"
                  >
                    {chambreModifiee
                      ? "Modifier la chambre"
                      : "Nouvelle chambre"}
                  </h2>
                  <p className="mt-1 text-xs text-red-100">
                    Renseignez les informations de la chambre.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={enregistrement}
                  onClick={() => setModalOuvert(false)}
                  className="rounded-lg px-3 py-2 text-lg hover:bg-red-800 disabled:opacity-50"
                  aria-label="Fermer le formulaire"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={enregistrerChambre} className="space-y-5 p-5 sm:p-7">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold">
                      Numéro de chambre *
                    </label>
                    <input
                      required
                      maxLength={30}
                      value={formulaire.numero}
                      onChange={(e) =>
                        setFormulaire({
                          ...formulaire,
                          numero: e.target.value,
                        })
                      }
                      placeholder="Ex. 101"
                      className="w-full rounded-xl border border-slate-200 px-3 py-3 outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold">
                      Nom (facultatif)
                    </label>
                    <input
                      maxLength={100}
                      value={formulaire.nom}
                      onChange={(e) =>
                        setFormulaire({
                          ...formulaire,
                          nom: e.target.value,
                        })
                      }
                      placeholder="Ex. Chambre Confort"
                      className="w-full rounded-xl border border-slate-200 px-3 py-3 outline-none focus:border-red-600"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold">
                      Type de chambre *
                    </label>
                    <select
                      required
                      value={formulaire.type_chambre}
                      onChange={(e) =>
                        setFormulaire({
                          ...formulaire,
                          type_chambre: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 outline-none focus:border-red-600"
                    >
                      {TYPES_CHAMBRE.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold">
                      Capacité (personnes) *
                    </label>
                    <input
                      required
                      type="number"
                      min="1"
                      step="1"
                      value={formulaire.capacite}
                      onChange={(e) =>
                        setFormulaire({
                          ...formulaire,
                          capacite: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-3 outline-none focus:border-red-600"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold">
                      Prix par nuit *
                    </label>
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={formulaire.prix_nuit}
                      onChange={(e) =>
                        setFormulaire({
                          ...formulaire,
                          prix_nuit: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-3 outline-none focus:border-red-600"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold">
                      Devise *
                    </label>
                    <select
                      value={formulaire.devise}
                      onChange={(e) =>
                        setFormulaire({
                          ...formulaire,
                          devise: e.target.value as "CDF" | "USD",
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 outline-none focus:border-red-600"
                    >
                      <option value="CDF">CDF — Franc congolais</option>
                      <option value="USD">USD — Dollar américain</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold">
                      Statut initial *
                    </label>
                    <select
                      value={formulaire.statut}
                      onChange={(e) =>
                        setFormulaire({
                          ...formulaire,
                          statut: e.target.value as StatutChambre,
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 outline-none focus:border-red-600"
                    >
                      {STATUTS.map((s) => (
                        <option key={s.valeur} value={s.valeur}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold">
                    Description ou équipements
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={formulaire.description}
                    onChange={(e) =>
                      setFormulaire({
                        ...formulaire,
                        description: e.target.value,
                      })
                    }
                    placeholder="Ex. Lit double, douche, climatisation..."
                    className="w-full resize-y rounded-xl border border-slate-200 px-3 py-3 outline-none focus:border-red-600"
                  />
                </div>

                {erreur && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                  >
                    {erreur}
                  </div>
                )}

                <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    disabled={enregistrement}
                    onClick={() => setModalOuvert(false)}
                    className={`${bouton} border border-slate-200 bg-white text-slate-700 hover:bg-slate-100`}
                  >
                    Annuler
                  </button>

                  <button
                    type="submit"
                    disabled={enregistrement}
                    className={`${bouton} bg-red-700 text-white hover:bg-red-800`}
                  >
                    {enregistrement
                      ? "Enregistrement..."
                      : chambreModifiee
                        ? "Enregistrer les modifications"
                        : "Créer la chambre"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Confirmation de retrait */}
        {chambreASupprimer && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="titre-suppression-chambre"
              className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            >
              <h2
                id="titre-suppression-chambre"
                className="text-lg font-extrabold"
              >
                Retirer cette chambre ?
              </h2>

              <p className="mt-3 text-sm leading-6 text-slate-600">
                La chambre{" "}
                <strong>{chambreASupprimer.numero}</strong> ne sera
                plus affichée dans la liste active. Cette opération
                conserve son enregistrement dans la base de données.
              </p>

              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={suppression}
                  onClick={() => setChambreASupprimer(null)}
                  className={`${bouton} border border-slate-200 bg-white hover:bg-slate-100`}
                >
                  Annuler
                </button>

                <button
                  type="button"
                  disabled={suppression}
                  onClick={() => void supprimerChambre()}
                  className={`${bouton} bg-red-700 text-white hover:bg-red-800`}
                >
                  {suppression ? "Retrait..." : "Confirmer le retrait"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
