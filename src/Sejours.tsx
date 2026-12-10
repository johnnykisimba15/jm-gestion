
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

const db = supabase as any;

type StatutSejour = "en_attente" | "en_cours" | "termine" | "annule";
type Devise = "CDF" | "USD";

type Chambre = {
  id: string;
  numero: string;
  nom: string | null;
  type_chambre: string;
  prix_nuit: number;
  devise: Devise;
  statut: string;
};

type Client = {
  id: string;
  nom: string;
  prenom: string | null;
  postnom: string | null;
  telephone: string | null;
};

type Sejour = {
  id: string;
  etablissement_id: string;
  chambre_id: string;
  client_id: string | null;
  date_arrivee: string;
  date_depart_prevue: string;
  date_depart_reelle: string | null;
  nombre_nuits: number;
  prix_nuit: number;
  montant_total: number;
  montant_paye: number;
  devise: Devise;
  statut: StatutSejour;
  notes: string | null;
  chambres?: Chambre;
  clients?: Client;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

type FormulaireSejour = {
  chambre_id: string;
  client_id: string;
  date_arrivee: string;
  date_depart_prevue: string;
  notes: string;
};

const maintenantLocal = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
};

const ajouterHeures = (date: string, heures: number) => {
  const resultat = new Date(date);
  resultat.setHours(resultat.getHours() + heures);
  resultat.setMinutes(resultat.getMinutes() - resultat.getTimezoneOffset());
  return resultat.toISOString().slice(0, 16);
};

function nuitsEntre(arrivee: string, depart: string) {
  const difference =
    new Date(depart).getTime() - new Date(arrivee).getTime();

  if (!Number.isFinite(difference) || difference <= 0) return 0;

  return Math.max(1, Math.ceil(difference / 86400000));
}

function montant(montantValue: number, devise: string) {
  return (
    new Intl.NumberFormat("fr-FR", {
      maximumFractionDigits: 2,
    }).format(Number(montantValue) || 0) +
    " " +
    devise
  );
}

function erreurTexte(e: unknown) {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object" && "message" in e) {
    return String((e as { message: unknown }).message);
  }
  return "Une erreur inattendue est survenue.";
}

function nomClient(client?: Client | null) {
  if (!client) return "Client non renseigné";
  return [client.nom, client.postnom, client.prenom]
    .filter(Boolean)
    .join(" ");
}

const STATUTS: Record<StatutSejour, string> = {
  en_attente: "Réservation en attente",
  en_cours: "Séjour en cours",
  termine: "Terminé",
  annule: "Annulé",
};

const COULEURS: Record<StatutSejour, string> = {
  en_attente: "border-amber-200 bg-amber-50 text-amber-800",
  en_cours: "border-emerald-200 bg-emerald-50 text-emerald-800",
  termine: "border-slate-200 bg-slate-100 text-slate-700",
  annule: "border-red-200 bg-red-50 text-red-800",
};

const bouton =
  "rounded-xl px-4 py-2.5 text-sm font-semibold transition " +
  "disabled:cursor-not-allowed disabled:opacity-50";

export default function Sejours({
  establishmentId,
  onBack,
}: Props) {
  const [sejours, setSejours] = useState<Sejour[]>([]);
  const [chambres, setChambres] = useState<Chambre[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtreStatut, setFiltreStatut] = useState("tous");
  const [modalOuvert, setModalOuvert] = useState(false);
  const [formulaire, setFormulaire] = useState<FormulaireSejour>({
    chambre_id: "",
    client_id: "",
    date_arrivee: maintenantLocal(),
    date_depart_prevue: ajouterHeures(maintenantLocal(), 24),
    notes: "",
  });

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("L'identifiant de l'établissement est manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [sejoursResultat, chambresResultat, clientsResultat] =
        await Promise.all([
          db
            .from("hotel_sejours")
            .select("*")
            .eq("etablissement_id", establishmentId)
            .order("created_at", { ascending: false }),
          db
            .from("chambres")
            .select("id,numero,nom,type_chambre,prix_nuit,devise,statut")
            .eq("etablissement_id", establishmentId)
            .eq("actif", true)
            .order("numero", { ascending: true }),
          db
            .from("clients")
            .select("id,nom,prenom,postnom,telephone")
            .eq("etablissement_id", establishmentId)
            .eq("actif", true)
            .order("nom", { ascending: true }),
        ]);

      if (sejoursResultat.error) throw sejoursResultat.error;
      if (chambresResultat.error) throw chambresResultat.error;
      if (clientsResultat.error) throw clientsResultat.error;

      const listeChambres = (chambresResultat.data ?? []) as Chambre[];
      const listeClients = (clientsResultat.data ?? []) as Client[];

      setChambres(listeChambres);
      setClients(listeClients);

      const listeSejours = (sejoursResultat.data ?? []) as Sejour[];

      setSejours(
        listeSejours.map((sejour) => ({
          ...sejour,
          chambres: listeChambres.find(
            (chambre) => chambre.id === sejour.chambre_id
          ),
          clients: listeClients.find(
            (client) => client.id === sejour.client_id
          ),
        }))
      );
    } catch (e) {
      setErreur(
        "Impossible de charger les séjours : " + erreurTexte(e)
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const statistiques = useMemo(() => {
    return {
      total: sejours.length,
      enCours: sejours.filter((s) => s.statut === "en_cours").length,
      enAttente: sejours.filter((s) => s.statut === "en_attente").length,
      termines: sejours.filter((s) => s.statut === "termine").length,
      impayes: sejours
        .filter((s) => s.statut === "en_cours" || s.statut === "en_attente")
        .reduce(
          (total, s) =>
            total + Math.max(0, Number(s.montant_total) - Number(s.montant_paye)),
          0
        ),
    };
  }, [sejours]);

  const sejoursFiltres = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");

    return sejours.filter((sejour) => {
      const texteClient = nomClient(sejour.clients).toLocaleLowerCase("fr");
      const numero = (sejour.chambres?.numero ?? "").toLocaleLowerCase("fr");
      const telephone = sejour.clients?.telephone ?? "";

      const correspondRecherche =
        !terme ||
        texteClient.includes(terme) ||
        numero.includes(terme) ||
        telephone.toLocaleLowerCase("fr").includes(terme);

      const correspondStatut =
        filtreStatut === "tous" || sejour.statut === filtreStatut;

      return correspondRecherche && correspondStatut;
    });
  }, [sejours, recherche, filtreStatut]);

  const chambreSelectionnee = chambres.find(
    (c) => c.id === formulaire.chambre_id
  );

  const nombreNuits = nuitsEntre(
    formulaire.date_arrivee,
    formulaire.date_depart_prevue
  );

  const montantTotal =
    nombreNuits * Number(chambreSelectionnee?.prix_nuit ?? 0);

  function ouvrirFormulaire() {
    const arrivee = maintenantLocal();

    setFormulaire({
      chambre_id: "",
      client_id: "",
      date_arrivee: arrivee,
      date_depart_prevue: ajouterHeures(arrivee, 24),
      notes: "",
    });
    setErreur("");
    setSucces("");
    setModalOuvert(true);
  }

  async function enregistrerSejour(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setSucces("");

    if (!establishmentId) {
      setErreur("L'identifiant de l'établissement est manquant.");
      return;
    }

    const chambre = chambres.find(
      (c) => c.id === formulaire.chambre_id
    );
    const client = clients.find((c) => c.id === formulaire.client_id);

    if (!chambre) {
      setErreur("Sélectionnez une chambre.");
      return;
    }

    if (!client) {
      setErreur("Sélectionnez un client existant.");
      return;
    }

    if (chambre.statut === "maintenance") {
      setErreur("Cette chambre est en maintenance.");
      return;
    }

    if (chambre.statut === "occupee") {
      setErreur(
        "Cette chambre est marquée occupée. Vérifiez son séjour actuel avant de continuer."
      );
      return;
    }

    if (chambre.statut === "reservee") {
      setErreur(
        "Cette chambre est déjà marquée comme réservée. Vérifiez les réservations avant de continuer."
      );
      return;
    }

    if (
      !formulaire.date_arrivee ||
      !formulaire.date_depart_prevue ||
      new Date(formulaire.date_depart_prevue) <=
        new Date(formulaire.date_arrivee)
    ) {
      setErreur("La date de départ doit être postérieure à l'arrivée.");
      return;
    }

    if (nombreNuits < 1) {
      setErreur("La durée du séjour doit être d'au moins une nuit.");
      return;
    }

    setEnregistrement(true);

    try {
      const arrivee = new Date(formulaire.date_arrivee);
      const depart = new Date(formulaire.date_depart_prevue);
      const maintenant = new Date();

      // Vérification des chevauchements de séjours dans la même chambre.
      const { data: chevauchements, error: erreurChevauchement } =
        await db
          .from("hotel_sejours")
          .select("id,date_arrivee,date_depart_prevue,statut")
          .eq("etablissement_id", establishmentId)
          .eq("chambre_id", chambre.id)
          .in("statut", ["en_attente", "en_cours"])
          .lt("date_arrivee", depart.toISOString())
          .gt("date_depart_prevue", arrivee.toISOString());

      if (erreurChevauchement) throw erreurChevauchement;

      if ((chevauchements ?? []).length > 0) {
        throw new Error(
          "Cette chambre possède déjà un séjour qui chevauche les dates choisies."
        );
      }

      const statut: StatutSejour =
        arrivee <= maintenant ? "en_cours" : "en_attente";

      const donnees = {
        etablissement_id: establishmentId,
        chambre_id: chambre.id,
        client_id: client.id,
        date_arrivee: arrivee.toISOString(),
        date_depart_prevue: depart.toISOString(),
        nombre_nuits: nombreNuits,
        prix_nuit: Number(chambre.prix_nuit),
        montant_total: montantTotal,
        montant_paye: 0,
        devise: chambre.devise,
        statut,
        notes: formulaire.notes.trim() || null,
      };

      const { error: erreurInsertion } = await db
        .from("hotel_sejours")
        .insert(donnees);

      if (erreurInsertion) throw erreurInsertion;

      // Mise à jour de la chambre après l'enregistrement du séjour.
      // Une arrivée future réserve la chambre ; une arrivée immédiate l'occupe.
      const nouveauStatutChambre =
        statut === "en_cours" ? "occupee" : "reservee";

      const { error: erreurChambre } = await db
        .from("chambres")
        .update({
          statut: nouveauStatutChambre,
          updated_at: new Date().toISOString(),
        })
        .eq("id", chambre.id)
        .eq("etablissement_id", establishmentId);

      if (erreurChambre) {
        setSucces(
          "Séjour enregistré, mais la mise à jour du statut de la chambre a échoué. Actualisez et vérifiez la chambre."
        );
      } else {
        setSucces("Le séjour a été enregistré avec succès.");
      }

      setModalOuvert(false);
      await chargerDonnees();
    } catch (e) {
      setErreur("Enregistrement impossible : " + erreurTexte(e));
    } finally {
      setEnregistrement(false);
    }
  }

  async function terminerSejour(sejour: Sejour) {
    if (sejour.statut !== "en_cours") return;

    const confirmer = window.confirm(
      "Confirmer le départ du client " +
        nomClient(sejour.clients) +
        " de la chambre " +
        (sejour.chambres?.numero ?? "") +
        " ?"
    );

    if (!confirmer) return;

    setErreur("");
    setSucces("");

    try {
      const { error: erreurFin } = await db
        .from("hotel_sejours")
        .update({
          statut: "termine",
          date_depart_reelle: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", sejour.id)
        .eq("etablissement_id", establishmentId)
        .eq("statut", "en_cours");

      if (erreurFin) throw erreurFin;

      // Ne libérer la chambre que s'il ne reste aucun séjour actif.
      const { data: autresSejours, error: erreurLecture } = await db
        .from("hotel_sejours")
        .select("id")
        .eq("etablissement_id", establishmentId)
        .eq("chambre_id", sejour.chambre_id)
        .in("statut", ["en_attente", "en_cours"]);

      if (erreurLecture) throw erreurLecture;

      const chambreReservee = (autresSejours ?? []).length > 0;

      const { error: erreurChambre } = await db
        .from("chambres")
        .update({
          statut: chambreReservee ? "reservee" : "libre",
          updated_at: new Date().toISOString(),
        })
        .eq("id", sejour.chambre_id)
        .eq("etablissement_id", establishmentId);

      if (erreurChambre) {
        setSucces(
          "Départ enregistré. Vérifiez manuellement le statut de la chambre."
        );
      } else {
        setSucces("Départ enregistré. La chambre a été actualisée.");
      }

      await chargerDonnees();
    } catch (e) {
      setErreur("Impossible de terminer le séjour : " + erreurTexte(e));
    }
  }

  async function annulerSejour(sejour: Sejour) {
    if (!["en_attente", "en_cours"].includes(sejour.statut)) return;

    const confirmer = window.confirm(
      "Voulez-vous vraiment annuler ce séjour ?"
    );
    if (!confirmer) return;

    setErreur("");
    setSucces("");

    try {
      const { error } = await db
        .from("hotel_sejours")
        .update({
          statut: "annule",
          updated_at: new Date().toISOString(),
        })
        .eq("id", sejour.id)
        .eq("etablissement_id", establishmentId);

      if (error) throw error;

      const { data: autresSejours, error: lectureErreur } = await db
        .from("hotel_sejours")
        .select("id,statut,date_arrivee")
        .eq("etablissement_id", establishmentId)
        .eq("chambre_id", sejour.chambre_id)
        .in("statut", ["en_attente", "en_cours"]);

      if (lectureErreur) throw lectureErreur;

      const actif = autresSejours ?? [];
      const enCours = actif.some((s: any) => s.statut === "en_cours");
      const reserve = actif.some((s: any) => s.statut === "en_attente");

      const statutChambre = enCours
        ? "occupee"
        : reserve
          ? "reservee"
          : "libre";

      const { error: chambreErreur } = await db
        .from("chambres")
        .update({
          statut: statutChambre,
          updated_at: new Date().toISOString(),
        })
        .eq("id", sejour.chambre_id)
        .eq("etablissement_id", establishmentId);

      if (chambreErreur) {
        setSucces(
          "Séjour annulé. Vérifiez manuellement le statut de la chambre."
        );
      } else {
        setSucces("Séjour annulé avec succès.");
      }

      await chargerDonnees();
    } catch (e) {
      setErreur("Impossible d'annuler le séjour : " + erreurTexte(e));
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 text-slate-900 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={onBack}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold hover:bg-slate-100"
            >
              ← Retour
            </button>

            <div>
              <p className="mb-1 text-sm font-semibold uppercase tracking-wider text-red-700">
                JM GESTION · Hôtellerie
              </p>
              <h1 className="text-2xl font-extrabold sm:text-3xl">
                Gestion des séjours
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Arrivées, départs, durée et frais d'hébergement.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={ouvrirFormulaire}
            className={`${bouton} bg-red-700 text-white hover:bg-red-800`}
          >
            + Nouveau séjour
          </button>
        </header>

        {erreur && (
          <div
            role="alert"
            className="flex justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <span>{erreur}</span>
            <button type="button" onClick={() => setErreur("")}>✕</button>
          </div>
        )}

        {succes && (
          <div
            role="status"
            className="flex justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            <span>{succes}</span>
            <button type="button" onClick={() => setSucces("")}>✕</button>
          </div>
        )}

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: "Tous les séjours", valeur: statistiques.total, couleur: "border-slate-400" },
            { label: "En cours", valeur: statistiques.enCours, couleur: "border-emerald-600" },
            { label: "En attente", valeur: statistiques.enAttente, couleur: "border-amber-500" },
            { label: "Terminés", valeur: statistiques.termines, couleur: "border-slate-500" },
          ].map((stat) => (
            <article
              key={stat.label}
              className={`rounded-2xl border border-t-4 ${stat.couleur} bg-white p-4 shadow-sm`}
            >
              <p className="text-sm text-slate-500">{stat.label}</p>
              <p className="mt-2 text-3xl font-extrabold">{stat.valeur}</p>
            </article>
          ))}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="grid gap-3 md:grid-cols-2">
            <input
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Rechercher client, téléphone ou chambre..."
              className="rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-red-600"
            />

            <select
              value={filtreStatut}
              onChange={(e) => setFiltreStatut(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-red-600"
            >
              <option value="tous">Tous les statuts</option>
              {Object.entries(STATUTS).map(([valeur, label]) => (
                <option key={valeur} value={valeur}>{label}</option>
              ))}
            </select>
          </div>

          <p className="mt-4 text-sm text-slate-500">
            Solde restant des séjours actifs :
            <strong className="ml-2 text-red-700">
              {montant(statistiques.impayes, "toutes devises confondues")}
            </strong>
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Attention : le total ci-dessus additionne les devises et sert uniquement d'indicateur. Consultez les montants par séjour pour les chiffres exacts.
          </p>
        </section>

        {chargement ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-slate-500">
            Chargement des séjours...
          </div>
        ) : sejoursFiltres.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-4xl">🛏️</p>
            <h2 className="mt-3 text-lg font-bold">Aucun séjour trouvé</h2>
            <p className="mt-2 text-sm text-slate-500">
              Enregistrez un séjour ou modifiez vos filtres.
            </p>
            {chambres.length === 0 && (
              <p className="mt-3 text-sm text-red-700">
                Ajoutez d'abord des chambres dans le module Chambres.
              </p>
            )}
            {clients.length === 0 && (
              <p className="mt-2 text-sm text-red-700">
                Ajoutez d'abord des clients dans le module Clients.
              </p>
            )}
          </div>
        ) : (
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {sejoursFiltres.map((sejour) => {
              const reste = Math.max(
                0,
                Number(sejour.montant_total) - Number(sejour.montant_paye)
              );

              return (
                <article
                  key={sejour.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >
                  <div className="h-1.5 bg-red-700" />
                  <div className="space-y-4 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs uppercase tracking-wider text-slate-400">
                          Chambre
                        </p>
                        <h2 className="text-2xl font-extrabold">
                          {sejour.chambres?.numero ?? "Chambre inconnue"}
                        </h2>
                        <p className="text-sm text-slate-500">
                          {sejour.chambres?.type_chambre ?? ""}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-3 py-1.5 text-xs font-bold ${COULEURS[sejour.statut]}`}
                      >
                        {STATUTS[sejour.statut]}
                      </span>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3">
                      <p className="text-xs text-slate-500">Client</p>
                      <p className="mt-1 font-bold">
                        {nomClient(sejour.clients)}
                      </p>
                      {sejour.clients?.telephone && (
                        <p className="mt-1 text-sm text-slate-500">
                          {sejour.clients.telephone}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-xs text-slate-500">Arrivée prévue</p>
                        <p className="mt-1 font-semibold">
                          {new Date(sejour.date_arrivee).toLocaleString("fr-FR")}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Départ prévu</p>
                        <p className="mt-1 font-semibold">
                          {new Date(sejour.date_depart_prevue).toLocaleString("fr-FR")}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">Durée</p>
                        <p className="mt-1 font-bold">
                          {sejour.nombre_nuits} nuit(s)
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">Prix par nuit</p>
                        <p className="mt-1 font-bold">
                          {montant(sejour.prix_nuit, sejour.devise)}
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 pt-3">
                      <div className="flex justify-between gap-3 text-sm">
                        <span className="text-slate-500">Total</span>
                        <strong>{montant(sejour.montant_total, sejour.devise)}</strong>
                      </div>
                      <div className="mt-2 flex justify-between gap-3 text-sm">
                        <span className="text-slate-500">Déjà payé</span>
                        <strong>{montant(sejour.montant_paye, sejour.devise)}</strong>
                      </div>
                      <div className="mt-2 flex justify-between gap-3">
                        <span className="font-semibold">Reste à payer</span>
                        <strong className="text-red-700">
                          {montant(reste, sejour.devise)}
                        </strong>
                      </div>
                    </div>

                    {sejour.notes && (
                      <p className="text-sm text-slate-500">{sejour.notes}</p>
                    )}

                    <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                      {sejour.statut === "en_cours" && (
                        <button
                          type="button"
                          onClick={() => void terminerSejour(sejour)}
                          className={`${bouton} flex-1 bg-emerald-700 text-white hover:bg-emerald-800`}
                        >
                          Enregistrer le départ
                        </button>
                      )}

                      {["en_attente", "en_cours"].includes(sejour.statut) && (
                        <button
                          type="button"
                          onClick={() => void annulerSejour(sejour)}
                          className={`${bouton} border border-red-200 bg-red-50 text-red-700 hover:bg-red-100`}
                        >
                          Annuler le séjour
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void chargerDonnees()}
            className={`${bouton} border border-slate-200 bg-white hover:bg-slate-100`}
          >
            ↻ Actualiser
          </button>
        </div>

        {modalOuvert && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-3 sm:p-6">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="titre-nouveau-sejour"
              className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between bg-red-700 px-5 py-4 text-white">
                <div>
                  <h2 id="titre-nouveau-sejour" className="text-lg font-bold">
                    Nouveau séjour
                  </h2>
                  <p className="mt-1 text-xs text-red-100">
                    Enregistrement de l'arrivée et du tarif.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOuvert(false)}
                  disabled={enregistrement}
                  className="rounded-lg px-3 py-2 hover:bg-red-800"
                >
                  ✕
                </button>
              </div>

              <form
                onSubmit={enregistrerSejour}
                className="space-y-5 p-5 sm:p-6"
              >
                <div>
                  <label className="mb-1.5 block text-sm font-semibold">
                    Client *
                  </label>
                  <select
                    required
                    value={formulaire.client_id}
                    onChange={(e) =>
                      setFormulaire({ ...formulaire, client_id: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 outline-none focus:border-red-600"
                  >
                    <option value="">Sélectionner un client</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {nomClient(client)}
                        {client.telephone ? ` — ${client.telephone}` : ""}
                      </option>
                    ))}
                  </select>
                  {clients.length === 0 && (
                    <p className="mt-2 text-sm text-red-700">
                      Aucun client actif. Créez d'abord un client dans le module Clients.
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold">
                    Chambre disponible *
                  </label>
                  <select
                    required
                    value={formulaire.chambre_id}
                    onChange={(e) =>
                      setFormulaire({ ...formulaire, chambre_id: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 outline-none focus:border-red-600"
                  >
                    <option value="">Sélectionner une chambre</option>
                    {chambres
                      .filter((c) => c.statut === "libre")
                      .map((chambre) => (
                        <option key={chambre.id} value={chambre.id}>
                          Chambre {chambre.numero} — {chambre.type_chambre} —{" "}
                          {montant(chambre.prix_nuit, chambre.devise)}
                        </option>
                      ))}
                  </select>
                  {chambres.filter((c) => c.statut === "libre").length === 0 && (
                    <p className="mt-2 text-sm text-red-700">
                      Aucune chambre n'est actuellement marquée libre.
                    </p>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-semibold">
                      Date et heure d'arrivée *
                    </label>
                    <input
                      required
                      type="datetime-local"
                      value={formulaire.date_arrivee}
                      onChange={(e) =>
                        setFormulaire({
                          ...formulaire,
                          date_arrivee: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-3 outline-none focus:border-red-600"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-semibold">
                      Départ prévu *
                    </label>
                    <input
                      required
                      type="datetime-local"
                      min={formulaire.date_arrivee}
                      value={formulaire.date_depart_prevue}
                      onChange={(e) =>
                        setFormulaire({
                          ...formulaire,
                          date_depart_prevue: e.target.value,
                        })
                      }
                      className="w-full rounded-xl border border-slate-200 px-3 py-3 outline-none focus:border-red-600"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-red-100 bg-red-50 p-4">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="text-slate-600">Nombre de nuits</span>
                    <strong>{nombreNuits}</strong>
                  </div>
                  <div className="mt-2 flex justify-between gap-3 text-sm">
                    <span className="text-slate-600">Prix par nuit</span>
                    <strong>
                      {chambreSelectionnee
                        ? montant(chambreSelectionnee.prix_nuit, chambreSelectionnee.devise)
                        : "—"}
                    </strong>
                  </div>
                  <div className="mt-3 flex justify-between gap-3 border-t border-red-200 pt-3">
                    <span className="font-bold">Montant total estimé</span>
                    <strong className="text-lg text-red-700">
                      {chambreSelectionnee
                        ? montant(montantTotal, chambreSelectionnee.devise)
                        : "—"}
                    </strong>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-semibold">
                    Notes (facultatif)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={formulaire.notes}
                    onChange={(e) =>
                      setFormulaire({ ...formulaire, notes: e.target.value })
                    }
                    placeholder="Observations ou demandes particulières..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-3 outline-none focus:border-red-600"
                  />
                </div>

                {erreur && (
                  <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                    {erreur}
                  </div>
                )}

                <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    disabled={enregistrement}
                    onClick={() => setModalOuvert(false)}
                    className={`${bouton} border border-slate-200 bg-white hover:bg-slate-100`}
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={
                      enregistrement ||
                      chambres.filter((c) => c.statut === "libre").length === 0 ||
                      clients.length === 0
                    }
                    className={`${bouton} bg-red-700 text-white hover:bg-red-800`}
                  >
                    {enregistrement ? "Enregistrement..." : "Enregistrer le séjour"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
