
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { supabase } from "./lib/supabaseClient";

type Devise = "CDF" | "USD";
type StatutDepense = "en_attente" | "validee" | "annulee";

type DepenseTerrasse = {
  id: string;
  etablissement_id: string;
  utilisateur_id: string | null;
  libelle: string;
  categorie: string | null;
  montant: number;
  devise: Devise;
  date_depense: string;
  mode_paiement: string | null;
  reference: string | null;
  commentaire: string | null;
  statut: StatutDepense;
  created_at: string;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

const ROUGE = "#b91c1c";

const CATEGORIES = [
  "Achat de boissons",
  "Achat de nourriture",
  "Transport",
  "Électricité",
  "Eau",
  "Loyer",
  "Entretien et réparation",
  "Salaires",
  "Communication",
  "Matériel",
  "Taxes et frais",
  "Autres",
];

const styles: Record<string, CSSProperties> = {
  page: {
    padding: 20,
    background: "#f8fafc",
    color: "#1f2937",
    minHeight: "100%",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 22,
  },
  title: {
    margin: 0,
    fontSize: 25,
    fontWeight: 800,
  },
  muted: {
    color: "#64748b",
    fontSize: 13,
  },
  card: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: 12,
    padding: 17,
    marginBottom: 18,
    boxShadow: "0 2px 5px rgba(15,23,42,0.03)",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 14,
    marginBottom: 20,
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    marginBottom: 12,
  },
  label: {
    fontSize: 13,
    fontWeight: 700,
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 11px",
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    background: "#fff",
    color: "#1f2937",
  },
  button: {
    padding: "10px 14px",
    border: "none",
    borderRadius: 8,
    background: ROUGE,
    color: "#fff",
    fontWeight: 700,
    cursor: "pointer",
  },
  secondary: {
    padding: "9px 12px",
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    background: "#fff",
    color: "#1f2937",
    fontWeight: 600,
    cursor: "pointer",
  },
  danger: {
    padding: "8px 11px",
    border: "1px solid #fecaca",
    borderRadius: 8,
    background: "#fef2f2",
    color: ROUGE,
    fontWeight: 700,
    cursor: "pointer",
  },
  tableWrap: {
    overflowX: "auto",
    width: "100%",
  },
  table: {
    width: "100%",
    minWidth: 850,
    borderCollapse: "collapse",
    fontSize: 13,
  },
  th: {
    padding: 11,
    textAlign: "left",
    whiteSpace: "nowrap",
    background: "#f1f5f9",
    borderBottom: "1px solid #e2e8f0",
  },
  td: {
    padding: 11,
    borderBottom: "1px solid #e2e8f0",
    verticalAlign: "middle",
  },
};

function formaterMontant(valeur: number, devise: Devise) {
  return (
    new Intl.NumberFormat("fr-FR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(Number(valeur || 0)) +
    " " +
    devise
  );
}

function formaterDate(date: string) {
  const valeur = new Date(date);
  return Number.isNaN(valeur.getTime())
    ? date
    : valeur.toLocaleString("fr-FR");
}

function messageErreur(error: unknown) {
  if (error instanceof Error) return error.message;
  return "Une erreur inattendue est survenue.";
}

function dateLocalePourInput(date: Date) {
  const annee = date.getFullYear();
  const mois = String(date.getMonth() + 1).padStart(2, "0");
  const jour = String(date.getDate()).padStart(2, "0");
  return `${annee}-${mois}-${jour}`;
}

export default function DepensesTerrasse({
  establishmentId,
  onBack,
}: Props) {
  const [depenses, setDepenses] = useState<DepenseTerrasse[]>([]);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtreStatut, setFiltreStatut] = useState("tous");
  const [filtreDevise, setFiltreDevise] = useState("toutes");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");

  const [libelle, setLibelle] = useState("");
  const [categorie, setCategorie] = useState("Achat de boissons");
  const [montant, setMontant] = useState("");
  const [devise, setDevise] = useState<Devise>("CDF");
  const [dateDepense, setDateDepense] = useState(
    dateLocalePourInput(new Date())
  );
  const [modePaiement, setModePaiement] = useState("especes");
  const [reference, setReference] = useState("");
  const [commentaire, setCommentaire] = useState("");

  const chargerDepenses = useCallback(async () => {
    if (!establishmentId) {
      setErreur("L'identifiant de l'établissement est manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const resultat = await supabase
        .from("terrasse_depenses")
        .select(
          "id, etablissement_id, utilisateur_id, libelle, categorie, montant, devise, date_depense, mode_paiement, reference, commentaire, statut, created_at"
        )
        .eq("etablissement_id", establishmentId)
        .order("date_depense", { ascending: false })
        .limit(1000);

      if (resultat.error) throw resultat.error;

      setDepenses((resultat.data || []) as DepenseTerrasse[]);
    } catch (error) {
      setErreur(
        "Impossible de charger les dépenses : " + messageErreur(error)
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDepenses();
  }, [chargerDepenses]);

  const depensesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLowerCase();

    return depenses.filter((depense) => {
      const correspondRecherche =
        !terme ||
        depense.libelle.toLowerCase().includes(terme) ||
        (depense.categorie || "").toLowerCase().includes(terme) ||
        (depense.reference || "").toLowerCase().includes(terme);

      const correspondStatut =
        filtreStatut === "tous" || depense.statut === filtreStatut;

      const correspondDevise =
        filtreDevise === "toutes" || depense.devise === filtreDevise;

      const jour = depense.date_depense.slice(0, 10);
      const correspondDateDebut = !dateDebut || jour >= dateDebut;
      const correspondDateFin = !dateFin || jour <= dateFin;

      return (
        correspondRecherche &&
        correspondStatut &&
        correspondDevise &&
        correspondDateDebut &&
        correspondDateFin
      );
    });
  }, [
    depenses,
    recherche,
    filtreStatut,
    filtreDevise,
    dateDebut,
    dateFin,
  ]);

  const statistiques = useMemo(() => {
    const calcule = (deviseCible: Devise) => {
      const deCetteDevise = depensesFiltrees.filter(
        (depense) => depense.devise === deviseCible
      );

      return {
        validees: deCetteDevise
          .filter((depense) => depense.statut === "validee")
          .reduce((total, depense) => total + Number(depense.montant), 0),

        attente: deCetteDevise
          .filter((depense) => depense.statut === "en_attente")
          .reduce((total, depense) => total + Number(depense.montant), 0),

        annulees: deCetteDevise
          .filter((depense) => depense.statut === "annulee")
          .reduce((total, depense) => total + Number(depense.montant), 0),
      };
    };

    return {
      cdf: calcule("CDF"),
      usd: calcule("USD"),
      nombre: depensesFiltrees.length,
    };
  }, [depensesFiltrees]);

  async function enregistrerDepense() {
    setErreur("");
    setMessage("");

    const montantNumerique = Number(montant);

    if (!libelle.trim()) {
      setErreur("Saisissez le libellé de la dépense.");
      return;
    }

    if (!Number.isFinite(montantNumerique) || montantNumerique <= 0) {
      setErreur("Le montant doit être un nombre supérieur à zéro.");
      return;
    }

    if (!dateDepense) {
      setErreur("Sélectionnez la date de la dépense.");
      return;
    }

    if (!modePaiement.trim()) {
      setErreur("Sélectionnez le mode de paiement.");
      return;
    }

    setEnregistrement(true);

    try {
      const utilisateurResultat = await supabase.auth.getUser();

      if (utilisateurResultat.error) {
        throw utilisateurResultat.error;
      }

      const utilisateurId = utilisateurResultat.data.user?.id;

      if (!utilisateurId) {
        throw new Error("Vous devez être connecté pour enregistrer une dépense.");
      }

      const dateAvecHeure = new Date(
        `${dateDepense}T12:00:00`
      ).toISOString();

      const resultat = await supabase
        .from("terrasse_depenses")
        .insert({
          etablissement_id: establishmentId,
          utilisateur_id: utilisateurId,
          libelle: libelle.trim(),
          categorie,
          montant: montantNumerique,
          devise,
          date_depense: dateAvecHeure,
          mode_paiement: modePaiement,
          reference: reference.trim() || null,
          commentaire: commentaire.trim() || null,
          statut: "en_attente",
        })
        .select("id")
        .single();

      if (resultat.error) throw resultat.error;

      setLibelle("");
      setMontant("");
      setCategorie("Achat de boissons");
      setReference("");
      setCommentaire("");
      setModePaiement("especes");

      setMessage(
        "Dépense enregistrée en attente de validation."
      );

      await chargerDepenses();
    } catch (error) {
      setErreur(
        "Impossible d'enregistrer la dépense : " + messageErreur(error)
      );
    } finally {
      setEnregistrement(false);
    }
  }

  async function changerStatut(
    depense: DepenseTerrasse,
    nouveauStatut: "validee" | "annulee"
  ) {
    if (depense.statut !== "en_attente") {
      setErreur("Seules les dépenses en attente peuvent être traitées ici.");
      return;
    }

    const action = nouveauStatut === "validee" ? "valider" : "annuler";

    if (
      !window.confirm(
        `Voulez-vous ${action} cette dépense de ${formaterMontant(
          Number(depense.montant),
          depense.devise
        )} ?`
      )
    ) {
      return;
    }

    setActionId(depense.id);
    setErreur("");
    setMessage("");

    try {
      const resultat = await supabase
        .from("terrasse_depenses")
        .update({
          statut: nouveauStatut,
          updated_at: new Date().toISOString(),
        })
        .eq("id", depense.id)
        .eq("etablissement_id", establishmentId)
        .eq("statut", "en_attente")
        .select("id");

      if (resultat.error) throw resultat.error;

      if (!resultat.data || resultat.data.length === 0) {
        throw new Error(
          "La dépense a déjà été modifiée. Actualisez la liste."
        );
      }

      setMessage(
        nouveauStatut === "validee"
          ? "Dépense validée."
          : "Dépense annulée."
      );

      await chargerDepenses();
    } catch (error) {
      setErreur(
        "Impossible de modifier la dépense : " + messageErreur(error)
      );
    } finally {
      setActionId(null);
    }
  }

  function exporterCSV() {
    const entetes = [
      "Date",
      "Libelle",
      "Categorie",
      "Montant",
      "Devise",
      "Mode paiement",
      "Reference",
      "Statut",
      "Commentaire",
    ];

    const echapper = (valeur: unknown) =>
      `"${String(valeur ?? "").replace(/"/g, '""')}"`;

    const lignesCSV = depensesFiltrees.map((depense) =>
      [
        formaterDate(depense.date_depense),
        depense.libelle,
        depense.categorie,
        depense.montant,
        depense.devise,
        depense.mode_paiement,
        depense.reference,
        depense.statut,
        depense.commentaire,
      ]
        .map(echapper)
        .join(";")
    );

    const contenu = "\uFEFF" + [
      entetes.map(echapper).join(";"),
      ...lignesCSV,
    ].join("\r\n");

    const blob = new Blob([contenu], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const lien = document.createElement("a");

    lien.href = url;
    lien.download = `depenses-terrasse-${dateLocalePourInput(
      new Date()
    )}.csv`;

    document.body.appendChild(lien);
    lien.click();
    lien.remove();
    URL.revokeObjectURL(url);
  }

  function imprimerRapport() {
    const fenetre = window.open("", "_blank", "width=900,height=700");

    if (!fenetre) {
      setErreur("Autorisez les fenêtres pop-up pour imprimer.");
      return;
    }

    const lignesHTML = depensesFiltrees
      .map(
        (depense) => `
          <tr>
            <td>${formaterDate(depense.date_depense)}</td>
            <td>${depense.libelle}</td>
            <td>${depense.categorie || ""}</td>
            <td>${formaterMontant(Number(depense.montant), depense.devise)}</td>
            <td>${depense.statut}</td>
          </tr>`
      )
      .join("");

    fenetre.document.write(`
      <!doctype html>
      <html lang="fr">
      <head>
        <meta charset="utf-8">
        <title>Rapport des dépenses - Terrasse</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; }
          h1 { color: #b91c1c; }
          table { width: 100%; border-collapse: collapse; }
          th, td { padding: 9px; border-bottom: 1px solid #ddd; text-align: left; }
        </style>
      </head>
      <body>
        <h1>JM GESTION — TERRASSE</h1>
        <h2>Rapport des dépenses</h2>
        <p>Nombre de dépenses : ${depensesFiltrees.length}</p>
        <p>Total validé CDF : ${formaterMontant(statistiques.cdf.validees, "CDF")}</p>
        <p>Total validé USD : ${formaterMontant(statistiques.usd.validees, "USD")}</p>
        <table>
          <thead>
            <tr><th>Date</th><th>Libellé</th><th>Catégorie</th><th>Montant</th><th>Statut</th></tr>
          </thead>
          <tbody>${lignesHTML}</tbody>
        </table>
        <script>window.onload = () => window.print();</script>
      </body>
      </html>
    `);

    fenetre.document.close();
  }

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>Dépenses de la terrasse</h1>
          <p style={styles.muted}>
            Suivi des sorties d'argent, validations et rapports.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button style={styles.secondary} onClick={onBack}>
            Retour
          </button>
          <button
            style={styles.secondary}
            onClick={() => void chargerDepenses()}
            disabled={chargement}
          >
            Actualiser
          </button>
        </div>
      </header>

      {erreur && (
        <div
          role="alert"
          style={{
            background: "#fef2f2",
            color: "#991b1b",
            padding: 12,
            borderRadius: 8,
            marginBottom: 14,
          }}
        >
          {erreur}
        </div>
      )}

      {message && (
        <div
          role="status"
          style={{
            background: "#f0fdf4",
            color: "#166534",
            padding: 12,
            borderRadius: 8,
            marginBottom: 14,
          }}
        >
          {message}
        </div>
      )}

      <div style={styles.grid}>
        <div style={styles.card}>
          <div style={styles.muted}>Dépenses validées en CDF</div>
          <h2>{formaterMontant(statistiques.cdf.validees, "CDF")}</h2>
        </div>
        <div style={styles.card}>
          <div style={styles.muted}>Dépenses validées en USD</div>
          <h2>{formaterMontant(statistiques.usd.validees, "USD")}</h2>
        </div>
        <div style={styles.card}>
          <div style={styles.muted}>Dépenses en attente — CDF</div>
          <h2>{formaterMontant(statistiques.cdf.attente, "CDF")}</h2>
        </div>
        <div style={styles.card}>
          <div style={styles.muted}>Dépenses en attente — USD</div>
          <h2>{formaterMontant(statistiques.usd.attente, "USD")}</h2>
        </div>
      </div>

      <section style={styles.card}>
        <h2 style={{ marginTop: 0 }}>Enregistrer une dépense</h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: 12,
          }}
        >
          <div style={styles.field}>
            <label style={styles.label}>Libellé *</label>
            <input
              style={styles.input}
              value={libelle}
              onChange={(event) => setLibelle(event.target.value)}
              placeholder="Ex. achat de boissons"
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Catégorie *</label>
            <select
              style={styles.input}
              value={categorie}
              onChange={(event) => setCategorie(event.target.value)}
            >
              {CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Montant *</label>
            <input
              style={styles.input}
              type="number"
              min="0.01"
              step="0.01"
              value={montant}
              onChange={(event) => setMontant(event.target.value)}
              placeholder="0"
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Devise *</label>
            <select
              style={styles.input}
              value={devise}
              onChange={(event) => setDevise(event.target.value as Devise)}
            >
              <option value="CDF">Franc congolais (CDF)</option>
              <option value="USD">Dollar américain (USD)</option>
            </select>
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Date *</label>
            <input
              style={styles.input}
              type="date"
              value={dateDepense}
              onChange={(event) => setDateDepense(event.target.value)}
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Mode de paiement *</label>
            <select
              style={styles.input}
              value={modePaiement}
              onChange={(event) => setModePaiement(event.target.value)}
            >
              <option value="especes">Espèces</option>
              <option value="mobile_money">Mobile Money</option>
              <option value="virement">Virement</option>
              <option value="carte">Carte bancaire</option>
              <option value="autre">Autre</option>
            </select>
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Référence</label>
            <input
              style={styles.input}
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              placeholder="N° reçu ou transaction"
            />
          </div>
        </div>

        <div style={styles.field}>
          <label style={styles.label}>Commentaire</label>
          <textarea
            style={styles.input}
            rows={3}
            value={commentaire}
            onChange={(event) => setCommentaire(event.target.value)}
            placeholder="Informations complémentaires facultatives"
          />
        </div>

        <button
          style={styles.button}
          onClick={() => void enregistrerDepense()}
          disabled={enregistrement || !establishmentId}
        >
          {enregistrement ? "Enregistrement..." : "Enregistrer la dépense"}
        </button>

        <p style={styles.muted}>
          Une nouvelle dépense est enregistrée en attente de validation.
          Seules les dépenses validées sont incluses dans le total validé.
        </p>
      </section>

      <section style={styles.card}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h2 style={{ marginTop: 0, marginBottom: 5 }}>
              Historique des dépenses
            </h2>
            <p style={styles.muted}>
              {statistiques.nombre} dépense(s) correspondant aux filtres.
            </p>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button style={styles.secondary} onClick={exporterCSV}>
              Exporter CSV
            </button>
            <button style={styles.secondary} onClick={imprimerRapport}>
              Imprimer le rapport
            </button>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
            gap: 12,
            marginTop: 14,
          }}
        >
          <div style={styles.field}>
            <label style={styles.label}>Recherche</label>
            <input
              style={styles.input}
              value={recherche}
              onChange={(event) => setRecherche(event.target.value)}
              placeholder="Libellé, catégorie, référence"
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Statut</label>
            <select
              style={styles.input}
              value={filtreStatut}
              onChange={(event) => setFiltreStatut(event.target.value)}
            >
              <option value="tous">Tous les statuts</option>
              <option value="en_attente">En attente</option>
              <option value="validee">Validées</option>
              <option value="annulee">Annulées</option>
            </select>
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Devise</label>
            <select
              style={styles.input}
              value={filtreDevise}
              onChange={(event) => setFiltreDevise(event.target.value)}
            >
              <option value="toutes">Toutes les devises</option>
              <option value="CDF">CDF</option>
              <option value="USD">USD</option>
            </select>
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Du</label>
            <input
              style={styles.input}
              type="date"
              value={dateDebut}
              onChange={(event) => setDateDebut(event.target.value)}
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Au</label>
            <input
              style={styles.input}
              type="date"
              value={dateFin}
              onChange={(event) => setDateFin(event.target.value)}
            />
          </div>
        </div>

        {chargement ? (
          <p>Chargement des dépenses...</p>
        ) : depensesFiltrees.length === 0 ? (
          <p style={styles.muted}>Aucune dépense trouvée.</p>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Date</th>
                  <th style={styles.th}>Libellé</th>
                  <th style={styles.th}>Catégorie</th>
                  <th style={styles.th}>Montant</th>
                  <th style={styles.th}>Mode</th>
                  <th style={styles.th}>Statut</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {depensesFiltrees.map((depense) => (
                  <tr key={depense.id}>
                    <td style={styles.td}>
                      {formaterDate(depense.date_depense)}
                    </td>
                    <td style={styles.td}>
                      <strong>{depense.libelle}</strong>
                      {depense.reference && (
                        <div style={styles.muted}>
                          Réf. : {depense.reference}
                        </div>
                      )}
                    </td>
                    <td style={styles.td}>
                      {depense.categorie || "Autres"}
                    </td>
                    <td style={styles.td}>
                      <strong>
                        {formaterMontant(
                          Number(depense.montant),
                          depense.devise
                        )}
                      </strong>
                    </td>
                    <td style={styles.td}>
                      {depense.mode_paiement || "Non renseigné"}
                    </td>
                    <td style={styles.td}>
                      <span
                        style={{
                          padding: "5px 9px",
                          borderRadius: 20,
                          fontSize: 12,
                          fontWeight: 700,
                          background:
                            depense.statut === "validee"
                              ? "#dcfce7"
                              : depense.statut === "annulee"
                                ? "#fee2e2"
                                : "#fef3c7",
                          color:
                            depense.statut === "validee"
                              ? "#166534"
                              : depense.statut === "annulee"
                                ? "#991b1b"
                                : "#92400e",
                        }}
                      >
                        {depense.statut === "validee"
                          ? "Validée"
                          : depense.statut === "annulee"
                            ? "Annulée"
                            : "En attente"}
                      </span>
                    </td>
                    <td style={styles.td}>
                      {depense.statut === "en_attente" ? (
                        <div
                          style={{
                            display: "flex",
                            gap: 6,
                            flexWrap: "wrap",
                          }}
                        >
                          <button
                            style={styles.button}
                            disabled={actionId === depense.id}
                            onClick={() =>
                              void changerStatut(depense, "validee")
                            }
                          >
                            Valider
                          </button>
                          <button
                            style={styles.danger}
                            disabled={actionId === depense.id}
                            onClick={() =>
                              void changerStatut(depense, "annulee")
                            }
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <span style={styles.muted}>Aucune action</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
