
import { useCallback, useEffect, useMemo, useState } from "react";

type Devise = "CDF" | "USD";
type StatutDepense = "validee" | "annulee";

type Depense = {
  id: string;
  etablissement_id: string;
  utilisateur_id: string | null;
  reference: string | null;
  categorie: string;
  description: string;
  beneficiaire: string | null;
  mode_paiement: string;
  montant: number;
  devise: Devise;
  date_depense: string;
  notes: string | null;
  statut: StatutDepense;
  created_at: string;
  updated_at: string;
};

type FormulaireDepense = {
  categorie: string;
  description: string;
  beneficiaire: string;
  mode_paiement: string;
  montant: string;
  devise: Devise;
  date_depense: string;
  notes: string;
};

type Props = {
  etablissementId: string;
  supabase: any;
};

const CATEGORIES = [
  "Loyer",
  "Électricité",
  "Eau",
  "Transport",
  "Salaire",
  "Emballages",
  "Entretien",
  "Communication",
  "Fournitures",
  "Publicité",
  "Impôts et taxes",
  "Autres",
];

const MODES_PAIEMENT = [
  { value: "especes", label: "Espèces" },
  { value: "mobile_money", label: "Mobile Money" },
  { value: "banque", label: "Banque / Virement" },
  { value: "carte", label: "Carte bancaire" },
  { value: "autre", label: "Autre" },
];

const FORMULAIRE_INITIAL: FormulaireDepense = {
  categorie: "Autres",
  description: "",
  beneficiaire: "",
  mode_paiement: "especes",
  montant: "",
  devise: "CDF",
  date_depense: new Date().toLocaleDateString("en-CA"),
  notes: "",
};

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-red-600 focus:ring-2 focus:ring-red-100";

const labelClass = "mb-1.5 block text-sm font-medium text-gray-700";

function montantFormate(value: number, devise: Devise) {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(Number(value) || 0) + ` ${devise}`;
}

function dateLocale(date: string) {
  if (!date) return "—";
  const d = new Date(`${date.slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime())
    ? date
    : d.toLocaleDateString("fr-FR");
}

function dateDuJour() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export default function DepensesCosmetique({
  etablissementId,
  supabase,
}: Props) {
  const [depenses, setDepenses] = useState<Depense[]>([]);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");
  const [formulaire, setFormulaire] =
    useState<FormulaireDepense>(FORMULAIRE_INITIAL);
  const [depenseEnEdition, setDepenseEnEdition] =
    useState<Depense | null>(null);
  const [recherche, setRecherche] = useState("");
  const [filtreCategorie, setFiltreCategorie] = useState("toutes");
  const [filtreDevise, setFiltreDevise] = useState("toutes");
  const [filtreStatut, setFiltreStatut] = useState("validees");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");

  const chargerDepenses = useCallback(async () => {
    if (!etablissementId) {
      setDepenses([]);
      setChargement(false);
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const { data, error } = await supabase
        .from("cosmetique_depenses")
        .select("*")
        .eq("etablissement_id", etablissementId)
        .order("date_depense", { ascending: false })
        .order("created_at", { ascending: false });

      if (error) throw error;
      setDepenses((data ?? []) as Depense[]);
    } catch (e: any) {
      setErreur(
        e?.message ||
          "Impossible de charger les dépenses. Vérifiez votre connexion et vos droits."
      );
    } finally {
      setChargement(false);
    }
  }, [etablissementId, supabase]);

  useEffect(() => {
    void chargerDepenses();
  }, [chargerDepenses]);

  const depensesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");

    return depenses.filter((d) => {
      const texte = [
        d.reference,
        d.categorie,
        d.description,
        d.beneficiaire,
        d.mode_paiement,
        d.notes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("fr");

      if (terme && !texte.includes(terme)) return false;
      if (filtreCategorie !== "toutes" && d.categorie !== filtreCategorie)
        return false;
      if (filtreDevise !== "toutes" && d.devise !== filtreDevise)
        return false;
      if (filtreStatut === "validees" && d.statut !== "validee")
        return false;
      if (filtreStatut === "annulees" && d.statut !== "annulee")
        return false;
      if (filtreStatut === "toutes" && !["validee", "annulee"].includes(d.statut))
        return false;
      if (dateDebut && d.date_depense < dateDebut) return false;
      if (dateFin && d.date_depense > dateFin) return false;

      return true;
    });
  }, [
    depenses,
    recherche,
    filtreCategorie,
    filtreDevise,
    filtreStatut,
    dateDebut,
    dateFin,
  ]);

  const depensesValideesFiltrees = useMemo(
    () => depensesFiltrees.filter((d) => d.statut === "validee"),
    [depensesFiltrees]
  );

  const totalCDF = depensesValideesFiltrees
    .filter((d) => d.devise === "CDF")
    .reduce((total, d) => total + Number(d.montant), 0);

  const totalUSD = depensesValideesFiltrees
    .filter((d) => d.devise === "USD")
    .reduce((total, d) => total + Number(d.montant), 0);

  const totalToutesCDF = depenses
    .filter((d) => d.statut === "validee" && d.devise === "CDF")
    .reduce((total, d) => total + Number(d.montant), 0);

  const totalToutesUSD = depenses
    .filter((d) => d.statut === "validee" && d.devise === "USD")
    .reduce((total, d) => total + Number(d.montant), 0);

  function modifierChamp<K extends keyof FormulaireDepense>(
    champ: K,
    valeur: FormulaireDepense[K]
  ) {
    setFormulaire((ancien) => ({ ...ancien, [champ]: valeur }));
  }

  function nouvelleDepense() {
    setDepenseEnEdition(null);
    setFormulaire({
      ...FORMULAIRE_INITIAL,
      date_depense: dateDuJour(),
    });
    setErreur("");
    setSucces("");
  }

  function commencerModification(d: Depense) {
    if (d.statut !== "validee") return;

    setDepenseEnEdition(d);
    setFormulaire({
      categorie: d.categorie,
      description: d.description,
      beneficiaire: d.beneficiaire ?? "",
      mode_paiement: d.mode_paiement,
      montant: String(d.montant),
      devise: d.devise,
      date_depense: d.date_depense,
      notes: d.notes ?? "",
    });
    setErreur("");
    setSucces("");

    document.getElementById("formulaire-depense-cosmetique")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  async function enregistrerDepense(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setSucces("");

    if (!etablissementId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    const montant = Number(formulaire.montant);

    if (!formulaire.categorie.trim() || !formulaire.description.trim()) {
      setErreur("Veuillez renseigner la catégorie et la description.");
      return;
    }

    if (!Number.isFinite(montant) || montant <= 0) {
      setErreur("Le montant doit être supérieur à zéro.");
      return;
    }

    if (!formulaire.date_depense) {
      setErreur("Veuillez sélectionner la date de la dépense.");
      return;
    }

    setEnregistrement(true);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      const utilisateurId = authData?.user?.id;

      if (!utilisateurId) {
        throw new Error("Votre session a expiré. Reconnectez-vous.");
      }

      const donnees = {
        etablissement_id: etablissementId,
        utilisateur_id: utilisateurId,
        categorie: formulaire.categorie.trim(),
        description: formulaire.description.trim(),
        beneficiaire: formulaire.beneficiaire.trim() || null,
        mode_paiement: formulaire.mode_paiement,
        montant,
        devise: formulaire.devise,
        date_depense: formulaire.date_depense,
        notes: formulaire.notes.trim() || null,
        updated_at: new Date().toISOString(),
      };

      if (depenseEnEdition) {
        const { data, error } = await supabase
          .from("cosmetique_depenses")
          .update(donnees)
          .eq("id", depenseEnEdition.id)
          .eq("etablissement_id", etablissementId)
          .eq("statut", "validee")
          .select("id");

        if (error) throw error;
        if (!data?.length) {
          throw new Error(
            "La modification n'a pas été appliquée. Vérifiez vos droits ou le statut de cette dépense."
          );
        }

        setSucces("Dépense modifiée avec succès.");
      } else {
        const reference =
          "COS-DEP-" +
          new Date().toISOString().replace(/\D/g, "").slice(0, 14) +
          "-" +
          Math.random().toString(36).slice(2, 6).toUpperCase();

        const { error } = await supabase
          .from("cosmetique_depenses")
          .insert({
            ...donnees,
            reference,
            statut: "validee",
          });

        if (error) throw error;
        setSucces("Dépense enregistrée avec succès.");
      }

      setFormulaire({
        ...FORMULAIRE_INITIAL,
        date_depense: dateDuJour(),
      });
      setDepenseEnEdition(null);
      await chargerDepenses();
    } catch (e: any) {
      setErreur(
        e?.message || "Une erreur est survenue pendant l'enregistrement."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  async function annulerDepense(d: Depense) {
    if (d.statut !== "validee") return;

    const confirmation = window.confirm(
      `Annuler la dépense "${d.description}" de ${montantFormate(
        Number(d.montant),
        d.devise
      )} ? Elle sera conservée dans l'historique et exclue des totaux validés.`
    );

    if (!confirmation) return;

    setErreur("");
    setSucces("");

    try {
      const { data, error } = await supabase
        .from("cosmetique_depenses")
        .update({
          statut: "annulee",
          updated_at: new Date().toISOString(),
        })
        .eq("id", d.id)
        .eq("etablissement_id", etablissementId)
        .eq("statut", "validee")
        .select("id");

      if (error) throw error;
      if (!data?.length) {
        throw new Error("Cette dépense n'a pas pu être annulée.");
      }

      if (depenseEnEdition?.id === d.id) nouvelleDepense();

      setSucces("Dépense annulée. Elle reste visible dans l'historique.");
      await chargerDepenses();
    } catch (e: any) {
      setErreur(e?.message || "Impossible d'annuler cette dépense.");
    }
  }

  function imprimerRapport() {
    window.print();
  }

  const nomMode = (mode: string) =>
    MODES_PAIEMENT.find((m) => m.value === mode)?.label ?? mode;

  return (
    <div className="min-h-screen space-y-6 bg-gray-50 p-4 text-gray-900 sm:p-6">
      <style>{`
        @media print {
          body { background: white !important; }
          .no-print { display: none !important; }
          .print-zone { padding: 0 !important; margin: 0 !important; }
          .print-zone table { width: 100%; border-collapse: collapse; }
          .print-zone th, .print-zone td {
            border: 1px solid #d1d5db;
            padding: 6px;
            font-size: 10px;
          }
          .print-zone thead { display: table-header-group; }
        }
      `}</style>

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-red-600">
            JM GESTION · MAISON COSMÉTIQUE
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            Gestion des dépenses
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Suivez les charges et conservez leur historique.
          </p>
        </div>

        <div className="no-print flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void chargerDepenses()}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-gray-100"
          >
            Actualiser
          </button>
          <button
            type="button"
            onClick={imprimerRapport}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-gray-100"
          >
            Imprimer
          </button>
          <button
            type="button"
            onClick={nouvelleDepense}
            className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
          >
            + Nouvelle dépense
          </button>
        </div>
      </div>

      {erreur && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {erreur}
        </div>
      )}

      {succes && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800"
        >
          {succes}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-gray-200 border-l-4 border-l-red-600 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-gray-500">
            Dépenses validées · CDF
          </p>
          <p className="mt-2 text-2xl font-bold">
            {montantFormate(totalCDF, "CDF")}
          </p>
          <p className="mt-2 text-xs text-gray-500">
            {filtreStatut === "validees"
              ? "Selon les filtres actifs"
              : "Somme des dépenses validées affichées"}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 border-l-4 border-l-gray-900 bg-white p-5 shadow-sm">
          <p className="text-sm font-medium text-gray-500">
            Dépenses validées · USD
          </p>
          <p className="mt-2 text-2xl font-bold">
            {montantFormate(totalUSD, "USD")}
          </p>
          <p className="mt-2 text-xs text-gray-500">
            Calcul séparé, sans conversion de devise
          </p>
        </div>
      </div>

      <section
        id="formulaire-depense-cosmetique"
        className="scroll-mt-5 rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">
              {depenseEnEdition ? "Modifier une dépense" : "Enregistrer une dépense"}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Les champs marqués d'un astérisque sont obligatoires.
            </p>
          </div>
          {depenseEnEdition && (
            <button
              type="button"
              onClick={nouvelleDepense}
              className="no-print rounded-lg border border-gray-300 px-3 py-2 text-sm hover:bg-gray-100"
            >
              Annuler la modification
            </button>
          )}
        </div>

        <form onSubmit={enregistrerDepense} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={labelClass}>Catégorie *</label>
              <select
                className={inputClass}
                value={formulaire.categorie}
                onChange={(e) => modifierChamp("categorie", e.target.value)}
                required
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Description *</label>
              <input
                className={inputClass}
                value={formulaire.description}
                onChange={(e) => modifierChamp("description", e.target.value)}
                placeholder="Ex. paiement du loyer"
                maxLength={200}
                required
              />
            </div>

            <div>
              <label className={labelClass}>Bénéficiaire</label>
              <input
                className={inputClass}
                value={formulaire.beneficiaire}
                onChange={(e) => modifierChamp("beneficiaire", e.target.value)}
                placeholder="Nom du bénéficiaire"
                maxLength={150}
              />
            </div>

            <div>
              <label className={labelClass}>Montant *</label>
              <input
                className={inputClass}
                type="number"
                min="0.01"
                step="0.01"
                value={formulaire.montant}
                onChange={(e) => modifierChamp("montant", e.target.value)}
                placeholder="0.00"
                required
              />
            </div>

            <div>
              <label className={labelClass}>Devise *</label>
              <select
                className={inputClass}
                value={formulaire.devise}
                onChange={(e) => modifierChamp("devise", e.target.value as Devise)}
                required
              >
                <option value="CDF">Franc congolais (CDF)</option>
                <option value="USD">Dollar américain (USD)</option>
              </select>
            </div>

            <div>
              <label className={labelClass}>Date de la dépense *</label>
              <input
                className={inputClass}
                type="date"
                value={formulaire.date_depense}
                onChange={(e) => modifierChamp("date_depense", e.target.value)}
                required
              />
            </div>

            <div>
              <label className={labelClass}>Mode de paiement *</label>
              <select
                className={inputClass}
                value={formulaire.mode_paiement}
                onChange={(e) => modifierChamp("mode_paiement", e.target.value)}
                required
              >
                {MODES_PAIEMENT.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>Notes complémentaires</label>
              <textarea
                className={inputClass}
                rows={2}
                value={formulaire.notes}
                onChange={(e) => modifierChamp("notes", e.target.value)}
                placeholder="Référence du reçu, détails ou observations..."
                maxLength={1000}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3 border-t border-gray-100 pt-4">
            <button
              type="submit"
              disabled={enregistrement}
              className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {enregistrement
                ? "Enregistrement..."
                : depenseEnEdition
                  ? "Enregistrer les modifications"
                  : "Enregistrer la dépense"}
            </button>
            <button
              type="button"
              onClick={nouvelleDepense}
              disabled={enregistrement}
              className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold hover:bg-gray-100 disabled:opacity-60"
            >
              Réinitialiser
            </button>
          </div>
        </form>
      </section>

      <section className="print-zone rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5">
          <h2 className="text-lg font-bold">Historique des dépenses</h2>
          <p className="mt-1 text-sm text-gray-500">
            {depensesFiltrees.length} enregistrement(s) correspondant aux filtres.
          </p>
        </div>

        <div className="no-print mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <input
            className={inputClass}
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher une dépense..."
            aria-label="Rechercher une dépense"
          />

          <select
            className={inputClass}
            value={filtreCategorie}
            onChange={(e) => setFiltreCategorie(e.target.value)}
            aria-label="Filtrer par catégorie"
          >
            <option value="toutes">Toutes les catégories</option>
            {[...new Set([...CATEGORIES, ...depenses.map((d) => d.categorie)])]
              .sort((a, b) => a.localeCompare(b, "fr"))
              .map((c) => <option key={c} value={c}>{c}</option>)}
          </select>

          <select
            className={inputClass}
            value={filtreDevise}
            onChange={(e) => setFiltreDevise(e.target.value)}
            aria-label="Filtrer par devise"
          >
            <option value="toutes">Toutes les devises</option>
            <option value="CDF">CDF</option>
            <option value="USD">USD</option>
          </select>

          <select
            className={inputClass}
            value={filtreStatut}
            onChange={(e) => setFiltreStatut(e.target.value)}
            aria-label="Filtrer par statut"
          >
            <option value="validees">Dépenses validées</option>
            <option value="annulees">Dépenses annulées</option>
            <option value="toutes">Tous les statuts</option>
          </select>

          <div>
            <label className={labelClass}>Du</label>
            <input
              className={inputClass}
              type="date"
              value={dateDebut}
              onChange={(e) => setDateDebut(e.target.value)}
            />
          </div>

          <div>
            <label className={labelClass}>Au</label>
            <input
              className={inputClass}
              type="date"
              value={dateFin}
              min={dateDebut || undefined}
              onChange={(e) => setDateFin(e.target.value)}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setRecherche("");
              setFiltreCategorie("toutes");
              setFiltreDevise("toutes");
              setFiltreStatut("validees");
              setDateDebut("");
              setDateFin("");
            }}
            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold hover:bg-gray-100 sm:col-span-2 lg:col-span-3"
          >
            Effacer les filtres
          </button>
        </div>

        <div className="mb-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <span>
            Total affiché CDF :{" "}
            <strong>{montantFormate(totalCDF, "CDF")}</strong>
          </span>
          <span>
            Total affiché USD :{" "}
            <strong>{montantFormate(totalUSD, "USD")}</strong>
          </span>
        </div>

        {chargement ? (
          <div className="py-12 text-center text-sm text-gray-500">
            Chargement des dépenses...
          </div>
        ) : depensesFiltrees.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-300 py-12 text-center">
            <p className="font-semibold text-gray-700">Aucune dépense trouvée</p>
            <p className="mt-1 text-sm text-gray-500">
              Ajoutez une dépense ou modifiez les filtres.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-y border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-600">
                  <th className="px-3 py-3">Date / Référence</th>
                  <th className="px-3 py-3">Catégorie</th>
                  <th className="px-3 py-3">Description</th>
                  <th className="px-3 py-3">Bénéficiaire</th>
                  <th className="px-3 py-3">Paiement</th>
                  <th className="px-3 py-3 text-right">Montant</th>
                  <th className="px-3 py-3">Statut</th>
                  <th className="no-print px-3 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {depensesFiltrees.map((d) => (
                  <tr key={d.id} className="align-top hover:bg-gray-50">
                    <td className="px-3 py-3">
                      <div className="font-medium">{dateLocale(d.date_depense)}</div>
                      <div className="mt-1 text-xs text-gray-500">
                        {d.reference || "Sans référence"}
                      </div>
                    </td>
                    <td className="px-3 py-3">{d.categorie}</td>
                    <td className="max-w-[220px] whitespace-normal px-3 py-3">
                      <div className="font-medium">{d.description}</div>
                      {d.notes && (
                        <div className="mt-1 text-xs text-gray-500">{d.notes}</div>
                      )}
                    </td>
                    <td className="px-3 py-3">{d.beneficiaire || "—"}</td>
                    <td className="px-3 py-3">{nomMode(d.mode_paiement)}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-bold">
                      {montantFormate(Number(d.montant), d.devise)}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={
                          d.statut === "validee"
                            ? "inline-flex rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800"
                            : "inline-flex rounded-full bg-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-700"
                        }
                      >
                        {d.statut === "validee" ? "Validée" : "Annulée"}
                      </span>
                    </td>
                    <td className="no-print px-3 py-3">
                      {d.statut === "validee" ? (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => commencerModification(d)}
                            className="rounded-md border border-gray-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-gray-100"
                          >
                            Modifier
                          </button>
                          <button
                            type="button"
                            onClick={() => void annulerDepense(d)}
                            className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-500">
                          Conservée dans l'historique
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-5 border-t border-gray-200 pt-4 text-xs text-gray-500">
          Totaux de toutes les dépenses validées, sans tenir compte des filtres :
          <strong className="ml-1 text-gray-800">
            {montantFormate(totalToutesCDF, "CDF")}
          </strong>
          <span className="mx-2">|</span>
          <strong className="text-gray-800">
            {montantFormate(totalToutesUSD, "USD")}
          </strong>
        </div>
      </section>
    </div>
  );
}
