
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { supabase } from "./lib/supabaseClient";

const db = supabase as any;

type Devise = "CDF" | "USD";

type Depense = {
  id: string;
  etablissement_id: string;
  utilisateur_id: string | null;
  libelle: string;
  categorie: string | null;
  montant: number;
  devise: Devise;
  mode_paiement: string;
  description: string | null;
  date_depense: string;
  created_at: string;
  updated_at: string;
};

type FormulaireDepense = {
  libelle: string;
  categorie: string;
  montant: string;
  devise: Devise;
  mode_paiement: string;
  description: string;
  date_depense: string;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

const ROUGE = "#c62828";
const NOIR = "#202124";
const GRIS = "#6b7280";
const BORDURE = "#e5e7eb";

const CATEGORIES = [
  "Électricité",
  "Eau",
  "Salaires",
  "Achats et approvisionnement",
  "Entretien et réparation",
  "Nettoyage",
  "Internet et communication",
  "Transport",
  "Loyer",
  "Taxes et impôts",
  "Sécurité",
  "Équipements et mobilier",
  "Autres dépenses",
];

const MODES_PAIEMENT = [
  "espèces",
  "Mobile Money",
  "Virement bancaire",
  "Carte bancaire",
  "Chèque",
  "Autre",
];

const obtenirDateLocale = () => {
  const maintenant = new Date();
  const decalage = maintenant.getTimezoneOffset() * 60000;

  return new Date(maintenant.getTime() - decalage)
    .toISOString()
    .slice(0, 16);
};

const formaterMontant = (montant: number, devise: Devise) =>
  new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(montant) + " " + devise;

const formaterDate = (date: string) => {
  if (!date) return "—";

  const valeur = new Date(date);

  if (Number.isNaN(valeur.getTime())) return "—";

  return valeur.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

const formaterDateHeure = (date: string) => {
  if (!date) return "—";

  const valeur = new Date(date);

  if (Number.isNaN(valeur.getTime())) return "—";

  return valeur.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const creerFormulaireVide = (): FormulaireDepense => ({
  libelle: "",
  categorie: "Autres dépenses",
  montant: "",
  devise: "CDF",
  mode_paiement: "espèces",
  description: "",
  date_depense: obtenirDateLocale(),
});

export default function DepensesHotel({
  establishmentId,
  onBack,
}: Props) {
  const [depenses, setDepenses] = useState<Depense[]>([]);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);

  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");

  const [recherche, setRecherche] = useState("");
  const [filtreCategorie, setFiltreCategorie] = useState("toutes");
  const [filtreDevise, setFiltreDevise] = useState("toutes");

  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");

  const [modalOuvert, setModalOuvert] = useState(false);
  const [depenseModifiee, setDepenseModifiee] =
    useState<Depense | null>(null);

  const [formulaire, setFormulaire] =
    useState<FormulaireDepense>(creerFormulaireVide);

  const chargerDepenses = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const { data, error } = await db
        .from("depenses")
        .select(
          "id, etablissement_id, utilisateur_id, libelle, categorie, montant, devise, mode_paiement, description, date_depense, created_at, updated_at"
        )
        .eq("etablissement_id", establishmentId)
        .order("date_depense", { ascending: false });

      if (error) throw error;

      setDepenses((data || []) as Depense[]);
    } catch (e: any) {
      console.error("Erreur de chargement des dépenses :", e);

      setErreur(
        e?.message ||
          "Impossible de charger les dépenses. Vérifie les autorisations Supabase."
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
      const texte =
        `${depense.libelle} ${depense.categorie || ""} ${
          depense.description || ""
        } ${depense.mode_paiement}`.toLowerCase();

      const jour = depense.date_depense.slice(0, 10);

      const correspondRecherche = !terme || texte.includes(terme);

      const correspondCategorie =
        filtreCategorie === "toutes" ||
        depense.categorie === filtreCategorie;

      const correspondDevise =
        filtreDevise === "toutes" || depense.devise === filtreDevise;

      const correspondDebut = !dateDebut || jour >= dateDebut;

      const correspondFin = !dateFin || jour <= dateFin;

      return (
        correspondRecherche &&
        correspondCategorie &&
        correspondDevise &&
        correspondDebut &&
        correspondFin
      );
    });
  }, [
    depenses,
    recherche,
    filtreCategorie,
    filtreDevise,
    dateDebut,
    dateFin,
  ]);

  const statistiques = useMemo(() => {
    const total = (liste: Depense[], devise: Devise) =>
      liste
        .filter((d) => d.devise === devise)
        .reduce((somme, d) => somme + Number(d.montant || 0), 0);

    const totalCDF = total(depensesFiltrees, "CDF");
    const totalUSD = total(depensesFiltrees, "USD");

    const aujourdHui = new Date().toLocaleDateString("en-CA");

    const depensesDuJour = depenses.filter(
      (d) => d.date_depense.slice(0, 10) === aujourdHui
    );

    return {
      nombre: depensesFiltrees.length,
      totalCDF,
      totalUSD,
      jourCDF: total(depensesDuJour, "CDF"),
      jourUSD: total(depensesDuJour, "USD"),
    };
  }, [depenses, depensesFiltrees]);

  const ouvrirNouvelleDepense = () => {
    setErreur("");
    setSucces("");
    setDepenseModifiee(null);
    setFormulaire(creerFormulaireVide());
    setModalOuvert(true);
  };

  const ouvrirModification = (depense: Depense) => {
    setErreur("");
    setSucces("");
    setDepenseModifiee(depense);

    setFormulaire({
      libelle: depense.libelle,
      categorie: depense.categorie || "Autres dépenses",
      montant: String(depense.montant),
      devise: depense.devise,
      mode_paiement: depense.mode_paiement || "espèces",
      description: depense.description || "",
      date_depense: depense.date_depense.slice(0, 16),
    });

    setModalOuvert(true);
  };

  const enregistrerDepense = async (
    e: FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    setErreur("");
    setSucces("");

    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    const libelle = formulaire.libelle.trim();
    const montant = Number(formulaire.montant);

    if (!libelle) {
      setErreur("Le libellé de la dépense est obligatoire.");
      return;
    }

    if (!Number.isFinite(montant) || montant <= 0) {
      setErreur("Le montant doit être supérieur à zéro.");
      return;
    }

    if (!formulaire.date_depense) {
      setErreur("La date de la dépense est obligatoire.");
      return;
    }

    const date = new Date(formulaire.date_depense);

    if (Number.isNaN(date.getTime())) {
      setErreur("La date de la dépense est invalide.");
      return;
    }

    setEnregistrement(true);

    try {
      const { data: utilisateurData, error: erreurUtilisateur } =
        await db.auth.getUser();

      if (erreurUtilisateur) throw erreurUtilisateur;

      const utilisateurId = utilisateurData?.user?.id || null;

      const donnees = {
        etablissement_id: establishmentId,
        utilisateur_id: utilisateurId,
        libelle,
        categorie: formulaire.categorie,
        montant,
        devise: formulaire.devise,
        mode_paiement: formulaire.mode_paiement,
        description: formulaire.description.trim() || null,
        date_depense: date.toISOString(),
        updated_at: new Date().toISOString(),
      };

      if (depenseModifiee) {
        const { error } = await db
          .from("depenses")
          .update(donnees)
          .eq("id", depenseModifiee.id)
          .eq("etablissement_id", establishmentId);

        if (error) throw error;

        setSucces("Dépense modifiée avec succès.");
      } else {
        const { error } = await db
          .from("depenses")
          .insert(donnees);

        if (error) throw error;

        setSucces("Dépense enregistrée avec succès.");
      }

      setModalOuvert(false);
      setDepenseModifiee(null);
      setFormulaire(creerFormulaireVide());

      await chargerDepenses();
    } catch (e: any) {
      console.error("Erreur d'enregistrement de la dépense :", e);

      setErreur(
        e?.message ||
          "Impossible d'enregistrer la dépense. Vérifie les autorisations Supabase."
      );
    } finally {
      setEnregistrement(false);
    }
  };

  const supprimerDepense = async (depense: Depense) => {
    const confirmer = window.confirm(
      `Veux-tu vraiment supprimer la dépense « ${depense.libelle} » de ${formaterMontant(
        Number(depense.montant),
        depense.devise
      )} ? Cette action est définitive.`
    );

    if (!confirmer) return;

    setErreur("");
    setSucces("");

    try {
      const { error } = await db
        .from("depenses")
        .delete()
        .eq("id", depense.id)
        .eq("etablissement_id", establishmentId);

      if (error) throw error;

      setSucces("Dépense supprimée.");
      await chargerDepenses();
    } catch (e: any) {
      console.error("Erreur de suppression :", e);

      setErreur(
        e?.message ||
          "Impossible de supprimer cette dépense. Vérifie tes droits."
      );
    }
  };

  const imprimerRapport = () => {
    const lignes = depensesFiltrees
      .map(
        (d) => `
          <tr>
            <td>${echapper(formaterDate(d.date_depense))}</td>
            <td>${echapper(d.libelle)}</td>
            <td>${echapper(d.categorie || "Autres dépenses")}</td>
            <td>${echapper(d.mode_paiement)}</td>
            <td class="montant">${echapper(
              formaterMontant(Number(d.montant), d.devise)
            )}</td>
            <td>${echapper(d.description || "—")}</td>
          </tr>
        `
      )
      .join("");

    const fenetre = window.open("", "_blank", "width=1000,height=800");

    if (!fenetre) {
      setErreur(
        "La fenêtre d'impression a été bloquée. Autorise les fenêtres contextuelles puis réessaie."
      );
      return;
    }

    fenetre.document.open();

    fenetre.document.write(`
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8">
        <title>Rapport des dépenses hôtelières</title>
        <style>
          body { font-family: Arial, sans-serif; color: #202124; margin: 25px; }
          h1 { color: #c62828; }
          .infos { margin: 15px 0 25px; color: #555; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          th { background: #c62828; color: white; }
          th, td { border: 1px solid #ddd; padding: 9px 7px; text-align: left; }
          .montant { white-space: nowrap; font-weight: bold; }
          .totaux { margin-top: 20px; font-size: 14px; font-weight: bold; }
          @media print { body { margin: 10px; } }
        </style>
      </head>
      <body>
        <h1>JM GESTION — Maison d'hôtel</h1>
        <h2>Rapport des dépenses</h2>
        <div class="infos">
          Période : ${echapper(dateDebut || "Toutes les dates")}
          au ${echapper(dateFin || "Toutes les dates")}<br>
          Nombre de dépenses : ${statistiques.nombre}
        </div>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Libellé</th>
              <th>Catégorie</th>
              <th>Mode de paiement</th>
              <th>Montant</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>${lignes}</tbody>
        </table>
        <div class="totaux">
          Total CDF : ${echapper(formaterMontant(statistiques.totalCDF, "CDF"))}<br><br>
          Total USD : ${echapper(formaterMontant(statistiques.totalUSD, "USD"))}
        </div>
        <p style="margin-top:35px;color:#777;font-size:11px">
          Rapport généré le ${echapper(formaterDateHeure(new Date().toISOString()))}
        </p>
        <script>window.onload = () => window.print();<\/script>
      </body>
      </html>
    `);

    fenetre.document.close();
  };

  const echapper = (valeur: string) =>
    valeur.replace(/[&<>"']/g, (caractere) => {
      const entites: Record<string, string> = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };

      return entites[caractere];
    });

  const styles = {
    page: {
      minHeight: "100%",
      padding: "22px",
      background: "#f7f7f8",
      color: NOIR,
      fontFamily: "Arial, sans-serif",
      boxSizing: "border-box" as const,
    },
    carte: {
      background: "#fff",
      border: `1px solid ${BORDURE}`,
      borderRadius: "12px",
      padding: "17px",
      minWidth: 0,
    },
    champ: {
      width: "100%",
      padding: "11px 12px",
      border: `1px solid ${BORDURE}`,
      borderRadius: "8px",
      background: "#fff",
      color: NOIR,
      boxSizing: "border-box" as const,
      fontSize: "14px",
    },
    bouton: {
      border: "none",
      borderRadius: "8px",
      padding: "10px 15px",
      background: ROUGE,
      color: "#fff",
      fontWeight: 700,
      cursor: "pointer",
    },
  };

  return (
    <div style={styles.page}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "22px",
        }}
      >
        <div>
          <button
            type="button"
            onClick={onBack}
            style={{
              border: "none",
              background: "transparent",
              color: GRIS,
              padding: "0 0 12px",
              cursor: "pointer",
            }}
          >
            ← Retour au menu
          </button>

          <h1 style={{ margin: 0, fontSize: "26px" }}>
            Dépenses hôtelières
          </h1>

          <p style={{ color: GRIS, margin: "7px 0 0", fontSize: "14px" }}>
            Suivi des charges, des paiements et des dépenses de l'établissement.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => void chargerDepenses()}
            style={{
              ...styles.bouton,
              color: NOIR,
              background: "#fff",
              border: `1px solid ${BORDURE}`,
            }}
          >
            ↻ Actualiser
          </button>

          <button
            type="button"
            onClick={imprimerRapport}
            style={{
              ...styles.bouton,
              background: NOIR,
            }}
          >
            Imprimer le rapport
          </button>

          <button
            type="button"
            onClick={ouvrirNouvelleDepense}
            style={styles.bouton}
          >
            + Nouvelle dépense
          </button>
        </div>
      </div>

      {erreur && (
        <div
          role="alert"
          style={{
            padding: "13px",
            marginBottom: "15px",
            borderRadius: "8px",
            background: "#fef2f2",
            color: "#991b1b",
            border: "1px solid #fecaca",
            overflowWrap: "anywhere",
          }}
        >
          {erreur}
        </div>
      )}

      {succes && (
        <div
          role="status"
          style={{
            padding: "13px",
            marginBottom: "15px",
            borderRadius: "8px",
            background: "#f0fdf4",
            color: "#166534",
            border: "1px solid #bbf7d0",
          }}
        >
          {succes}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "13px",
          marginBottom: "22px",
        }}
      >
        <div style={styles.carte}>
          <div style={{ color: GRIS, fontSize: "13px" }}>
            Dépenses affichées
          </div>
          <div style={{ fontSize: "29px", fontWeight: 800, marginTop: "8px" }}>
            {statistiques.nombre}
          </div>
        </div>

        <div style={styles.carte}>
          <div style={{ color: GRIS, fontSize: "13px" }}>
            Total en CDF
          </div>
          <div
            style={{
              fontSize: "22px",
              fontWeight: 800,
              color: ROUGE,
              marginTop: "8px",
              overflowWrap: "anywhere",
            }}
          >
            {formaterMontant(statistiques.totalCDF, "CDF")}
          </div>
        </div>

        <div style={styles.carte}>
          <div style={{ color: GRIS, fontSize: "13px" }}>
            Total en USD
          </div>
          <div
            style={{
              fontSize: "22px",
              fontWeight: 800,
              color: ROUGE,
              marginTop: "8px",
              overflowWrap: "anywhere",
            }}
          >
            {formaterMontant(statistiques.totalUSD, "USD")}
          </div>
        </div>

        <div style={styles.carte}>
          <div style={{ color: GRIS, fontSize: "13px" }}>
            Dépenses du jour
          </div>
          <div style={{ fontSize: "15px", fontWeight: 800, marginTop: "8px" }}>
            {formaterMontant(statistiques.jourCDF, "CDF")}
          </div>
          <div style={{ fontSize: "15px", fontWeight: 800, marginTop: "5px" }}>
            {formaterMontant(statistiques.jourUSD, "USD")}
          </div>
        </div>
      </div>

      <div
        style={{
          background: "#fff",
          border: `1px solid ${BORDURE}`,
          borderRadius: "12px",
          padding: "16px",
          marginBottom: "22px",
        }}
      >
        <h2 style={{ fontSize: "18px", margin: "0 0 15px" }}>
          Rechercher et filtrer
        </h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "12px",
          }}
        >
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher une dépense..."
            style={styles.champ}
          />

          <select
            value={filtreCategorie}
            onChange={(e) => setFiltreCategorie(e.target.value)}
            style={styles.champ}
          >
            <option value="toutes">Toutes les catégories</option>
            {CATEGORIES.map((categorie) => (
              <option key={categorie} value={categorie}>
                {categorie}
              </option>
            ))}
          </select>

          <select
            value={filtreDevise}
            onChange={(e) => setFiltreDevise(e.target.value)}
            style={styles.champ}
          >
            <option value="toutes">Toutes les devises</option>
            <option value="CDF">CDF uniquement</option>
            <option value="USD">USD uniquement</option>
          </select>

          <input
            aria-label="Date de début"
            type="date"
            value={dateDebut}
            onChange={(e) => setDateDebut(e.target.value)}
            style={styles.champ}
          />

          <input
            aria-label="Date de fin"
            type="date"
            value={dateFin}
            onChange={(e) => setDateFin(e.target.value)}
            style={styles.champ}
          />

          <button
            type="button"
            onClick={() => {
              setRecherche("");
              setFiltreCategorie("toutes");
              setFiltreDevise("toutes");
              setDateDebut("");
              setDateFin("");
            }}
            style={{
              ...styles.bouton,
              background: "#f3f4f6",
              color: NOIR,
              border: `1px solid ${BORDURE}`,
            }}
          >
            Réinitialiser les filtres
          </button>
        </div>
      </div>

      <div
        style={{
          background: "#fff",
          border: `1px solid ${BORDURE}`,
          borderRadius: "12px",
          padding: "16px",
        }}
      >
        <h2 style={{ fontSize: "18px", margin: "0 0 15px" }}>
          Historique des dépenses
        </h2>

        {chargement ? (
          <p style={{ color: GRIS }}>Chargement des dépenses...</p>
        ) : depensesFiltrees.length === 0 ? (
          <div
            style={{
              padding: "30px 10px",
              textAlign: "center",
              color: GRIS,
            }}
          >
            Aucune dépense trouvée pour les critères sélectionnés.
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                minWidth: "950px",
                borderCollapse: "collapse",
                fontSize: "13px",
              }}
            >
              <thead>
                <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                  {[
                    "Date",
                    "Libellé",
                    "Catégorie",
                    "Montant",
                    "Mode",
                    "Description",
                    "Actions",
                  ].map((titre) => (
                    <th
                      key={titre}
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {titre}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {depensesFiltrees.map((depense) => (
                  <tr key={depense.id}>
                    <td
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formaterDateHeure(depense.date_depense)}
                    </td>

                    <td
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                        fontWeight: 700,
                      }}
                    >
                      {depense.libelle}
                    </td>

                    <td
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                      }}
                    >
                      {depense.categorie || "Autres dépenses"}
                    </td>

                    <td
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                        color: ROUGE,
                        fontWeight: 800,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formaterMontant(
                        Number(depense.montant),
                        depense.devise
                      )}
                    </td>

                    <td
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                      }}
                    >
                      {depense.mode_paiement}
                    </td>

                    <td
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                        maxWidth: "220px",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {depense.description || "—"}
                    </td>

                    <td
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                        whiteSpace: "nowrap",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => ouvrirModification(depense)}
                        style={{
                          ...styles.bouton,
                          padding: "7px 10px",
                          marginRight: "6px",
                          background: "#f3f4f6",
                          color: NOIR,
                          border: `1px solid ${BORDURE}`,
                        }}
                      >
                        Modifier
                      </button>

                      <button
                        type="button"
                        onClick={() => void supprimerDepense(depense)}
                        style={{
                          ...styles.bouton,
                          padding: "7px 10px",
                        }}
                      >
                        Supprimer
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!chargement && depensesFiltrees.length > 0 && (
          <div
            style={{
              marginTop: "18px",
              paddingTop: "15px",
              borderTop: `1px solid ${BORDURE}`,
              display: "flex",
              justifyContent: "flex-end",
              gap: "25px",
              flexWrap: "wrap",
              fontWeight: 800,
            }}
          >
            <span>
              Total CDF :{" "}
              <span style={{ color: ROUGE }}>
                {formaterMontant(statistiques.totalCDF, "CDF")}
              </span>
            </span>

            <span>
              Total USD :{" "}
              <span style={{ color: ROUGE }}>
                {formaterMontant(statistiques.totalUSD, "USD")}
              </span>
            </span>
          </div>
        )}
      </div>

      {modalOuvert && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget && !enregistrement) {
              setModalOuvert(false);
            }
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(0,0,0,0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            overflowY: "auto",
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-depense"
            style={{
              width: "100%",
              maxWidth: "600px",
              background: "#fff",
              borderRadius: "14px",
              padding: "23px",
              margin: "auto",
              boxShadow: "0 15px 45px rgba(0,0,0,0.25)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                marginBottom: "20px",
              }}
            >
              <h2 id="titre-depense" style={{ margin: 0, fontSize: "21px" }}>
                {depenseModifiee ? "Modifier la dépense" : "Nouvelle dépense"}
              </h2>

              <button
                type="button"
                disabled={enregistrement}
                onClick={() => setModalOuvert(false)}
                aria-label="Fermer"
                style={{
                  border: "none",
                  borderRadius: "8px",
                  width: "35px",
                  height: "35px",
                  background: "#f3f4f6",
                  cursor: "pointer",
                  fontSize: "20px",
                }}
              >
                ×
              </button>
            </div>

            <form onSubmit={enregistrerDepense}>
              <div style={{ marginBottom: "15px" }}>
                <label
                  htmlFor="depense-libelle"
                  style={{
                    display: "block",
                    marginBottom: "7px",
                    fontSize: "13px",
                    fontWeight: 700,
                  }}
                >
                  Libellé de la dépense *
                </label>

                <input
                  id="depense-libelle"
                  required
                  maxLength={150}
                  value={formulaire.libelle}
                  onChange={(e) =>
                    setFormulaire((f) => ({
                      ...f,
                      libelle: e.target.value,
                    }))
                  }
                  placeholder="Ex. Achat de produits de nettoyage"
                  style={styles.champ}
                />
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: "13px",
                  marginBottom: "15px",
                }}
              >
                <div>
                  <label
                    htmlFor="depense-categorie"
                    style={{
                      display: "block",
                      marginBottom: "7px",
                      fontSize: "13px",
                      fontWeight: 700,
                    }}
                  >
                    Catégorie *
                  </label>

                  <select
                    id="depense-categorie"
                    value={formulaire.categorie}
                    onChange={(e) =>
                      setFormulaire((f) => ({
                        ...f,
                        categorie: e.target.value,
                      }))
                    }
                    style={styles.champ}
                  >
                    {CATEGORIES.map((categorie) => (
                      <option key={categorie} value={categorie}>
                        {categorie}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="depense-date"
                    style={{
                      display: "block",
                      marginBottom: "7px",
                      fontSize: "13px",
                      fontWeight: 700,
                    }}
                  >
                    Date de la dépense *
                  </label>

                  <input
                    id="depense-date"
                    type="datetime-local"
                    required
                    value={formulaire.date_depense}
                    onChange={(e) =>
                      setFormulaire((f) => ({
                        ...f,
                        date_depense: e.target.value,
                      }))
                    }
                    style={styles.champ}
                  />
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: "13px",
                  marginBottom: "15px",
                }}
              >
                <div>
                  <label
                    htmlFor="depense-montant"
                    style={{
                      display: "block",
                      marginBottom: "7px",
                      fontSize: "13px",
                      fontWeight: 700,
                    }}
                  >
                    Montant *
                  </label>

                  <input
                    id="depense-montant"
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={formulaire.montant}
                    onChange={(e) =>
                      setFormulaire((f) => ({
                        ...f,
                        montant: e.target.value,
                      }))
                    }
                    placeholder="0,00"
                    style={styles.champ}
                  />
                </div>

                <div>
                  <label
                    htmlFor="depense-devise"
                    style={{
                      display: "block",
                      marginBottom: "7px",
                      fontSize: "13px",
                      fontWeight: 700,
                    }}
                  >
                    Devise *
                  </label>

                  <select
                    id="depense-devise"
                    value={formulaire.devise}
                    onChange={(e) =>
                      setFormulaire((f) => ({
                        ...f,
                        devise: e.target.value as Devise,
                      }))
                    }
                    style={styles.champ}
                  >
                    <option value="CDF">Franc congolais (CDF)</option>
                    <option value="USD">Dollar américain (USD)</option>
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: "15px" }}>
                <label
                  htmlFor="depense-mode"
                  style={{
                    display: "block",
                    marginBottom: "7px",
                    fontSize: "13px",
                    fontWeight: 700,
                  }}
                >
                  Mode de paiement *
                </label>

                <select
                  id="depense-mode"
                  value={formulaire.mode_paiement}
                  onChange={(e) =>
                    setFormulaire((f) => ({
                      ...f,
                      mode_paiement: e.target.value,
                    }))
                  }
                  style={styles.champ}
                >
                  {MODES_PAIEMENT.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: "22px" }}>
                <label
                  htmlFor="depense-description"
                  style={{
                    display: "block",
                    marginBottom: "7px",
                    fontSize: "13px",
                    fontWeight: 700,
                  }}
                >
                  Description / observations
                </label>

                <textarea
                  id="depense-description"
                  value={formulaire.description}
                  onChange={(e) =>
                    setFormulaire((f) => ({
                      ...f,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Informations complémentaires..."
                  rows={3}
                  style={{
                    ...styles.champ,
                    resize: "vertical",
                    fontFamily: "inherit",
                  }}
                />
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "10px",
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  disabled={enregistrement}
                  onClick={() => setModalOuvert(false)}
                  style={{
                    ...styles.bouton,
                    background: "#fff",
                    color: NOIR,
                    border: `1px solid ${BORDURE}`,
                  }}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={enregistrement}
                  style={{
                    ...styles.bouton,
                    opacity: enregistrement ? 0.65 : 1,
                  }}
                >
                  {enregistrement
                    ? "Enregistrement..."
                    : depenseModifiee
                      ? "Enregistrer les modifications"
                      : "Enregistrer la dépense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
