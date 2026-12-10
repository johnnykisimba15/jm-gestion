import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

type Medicament = {
  id: string;
  establishment_id: string;
  code: string | null;
  nom: string;
  principe_actif: string | null;
  dosage: string | null;
  forme: string | null;
  categorie: string | null;
  laboratoire: string | null;
  prix_achat: number;
  prix_vente: number;
  stock_actuel: number;
  stock_minimum: number;
  actif: boolean;
};

type FormulaireMedicament = {
  code: string;
  nom: string;
  principe_actif: string;
  dosage: string;
  forme: string;
  categorie: string;
  laboratoire: string;
  prix_achat: string;
  prix_vente: string;
  stock_actuel: string;
  stock_minimum: string;
};

const formulaireVide: FormulaireMedicament = {
  code: "",
  nom: "",
  principe_actif: "",
  dosage: "",
  forme: "",
  categorie: "",
  laboratoire: "",
  prix_achat: "0",
  prix_vente: "0",
  stock_actuel: "0",
  stock_minimum: "5",
};

const champsTexte = [
  { key: "code", label: "Code / code-barres", placeholder: "MED-001" },
  { key: "nom", label: "Nom du médicament", placeholder: "Paracétamol" },
  { key: "principe_actif", label: "Principe actif", placeholder: "Paracétamol" },
  { key: "dosage", label: "Dosage", placeholder: "500 mg" },
  { key: "forme", label: "Forme pharmaceutique", placeholder: "Comprimé, sirop, gélule..." },
  { key: "categorie", label: "Catégorie", placeholder: "Antalgique, antibiotique..." },
  { key: "laboratoire", label: "Laboratoire", placeholder: "Nom du fabricant" },
] as const;


const styles = {
  page: {
    padding: 24,
    color: "var(--jm-text)",
    background: "var(--jm-background)",
    minHeight: "100%",
    fontFamily: "inherit",
    boxSizing: "border-box" as const,
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap" as const,
    gap: 16,
    marginBottom: 24,
  },
  title: {
    margin: 0,
    color: "var(--jm-black)",
    fontSize: 26,
    fontWeight: 800,
  },
  subtitle: {
    margin: "6px 0 0",
    color: "var(--jm-text-secondary)",
    fontSize: 14,
  },
  button: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 40,
    background: "var(--jm-primary)",
    color: "var(--jm-white)",
    border: "1px solid transparent",
    borderRadius: "var(--jm-radius-md)",
    padding: "10px 16px",
    fontWeight: 600,
    font: "inherit",
    cursor: "pointer",
  },
  card: {
    minWidth: 0,
    background: "var(--jm-surface)",
    color: "var(--jm-text)",
    border: "1px solid var(--jm-border)",
    borderRadius: "var(--jm-radius-lg)",
    padding: 20,
    marginBottom: 20,
    boxShadow: "var(--jm-shadow-sm)",
    boxSizing: "border-box" as const,
  },
  field: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 8,
    minWidth: 0,
  },
  label: {
    fontSize: 13,
    fontWeight: 600,
    color: "var(--jm-text)",
  },
  input: {
    width: "100%",
    minWidth: 0,
    minHeight: 42,
    boxSizing: "border-box" as const,
    border: "1px solid var(--jm-border-strong)",
    borderRadius: "var(--jm-radius-md)",
    padding: "10px 12px",
    fontSize: 14,
    fontFamily: "inherit",
    background: "var(--jm-white)",
    color: "var(--jm-text)",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(190px, 100%), 1fr))",
    gap: 16,
  },
  tableWrap: {
    width: "100%",
    maxWidth: "100%",
    overflowX: "auto" as const,
    border: "1px solid var(--jm-border)",
    borderRadius: "var(--jm-radius-lg)",
    background: "var(--jm-white)",
    WebkitOverflowScrolling: "touch" as const,
  },
  table: {
    width: "100%",
    borderCollapse: "collapse" as const,
    fontSize: 13,
    minWidth: 900,
  },
  th: {
    textAlign: "left" as const,
    padding: "12px 14px",
    background: "var(--jm-primary-light)",
    color: "var(--jm-black)",
    borderBottom: "1px solid var(--jm-border)",
    whiteSpace: "nowrap" as const,
  },
  td: {
    textAlign: "left" as const,
    padding: "12px 14px",
    borderBottom: "1px solid var(--jm-border)",
    verticalAlign: "middle" as const,
    color: "var(--jm-text)",
  },
};

function nombre(valeur: number | string | null | undefined): string {
  return Number(valeur ?? 0).toLocaleString("fr-FR");
}

export default function Medicaments({
  establishmentId,
}: {
  establishmentId: string;
}) {
  const [medicaments, setMedicaments] = useState<Medicament[]>([]);
  const [formulaire, setFormulaire] =
    useState<FormulaireMedicament>(formulaireVide);
  const [editionId, setEditionId] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState<"tous" | "actifs" | "stock">("actifs");
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const chargerMedicaments = useCallback(async () => {
    if (!establishmentId) {
      setMedicaments([]);
      setErreur("Aucun établissement sélectionné.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    const { data, error } = await supabase
      .from("pharmacie_medicaments")
      .select("*")
      .eq("establishment_id", establishmentId)
      .order("nom", { ascending: true });

    if (error) {
      setErreur(
        "Impossible de charger les médicaments. Vérifie les tables Supabase et les autorisations RLS."
      );
      console.error("Chargement médicaments :", error);
    } else {
      setMedicaments((data ?? []) as Medicament[]);
    }

    setChargement(false);
  }, [establishmentId]);

  useEffect(() => {
    void chargerMedicaments();
  }, [chargerMedicaments]);

  function changerChamp(
    champ: keyof FormulaireMedicament,
    valeur: string
  ) {
    setFormulaire((precedent) => ({
      ...precedent,
      [champ]: valeur,
    }));
  }

  function commencerModification(m: Medicament) {
    setEditionId(m.id);
    setFormulaire({
      code: m.code ?? "",
      nom: m.nom,
      principe_actif: m.principe_actif ?? "",
      dosage: m.dosage ?? "",
      forme: m.forme ?? "",
      categorie: m.categorie ?? "",
      laboratoire: m.laboratoire ?? "",
      prix_achat: String(m.prix_achat ?? 0),
      prix_vente: String(m.prix_vente ?? 0),
      stock_actuel: String(m.stock_actuel ?? 0),
      stock_minimum: String(m.stock_minimum ?? 5),
    });
    setErreur("");
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function annulerEdition() {
    setEditionId(null);
    setFormulaire(formulaireVide);
    setErreur("");
    setMessage("");
  }

  async function enregistrer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setMessage("");

    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    if (!formulaire.nom.trim()) {
      setErreur("Le nom du médicament est obligatoire.");
      return;
    }

    const prixAchat = Number(formulaire.prix_achat);
    const prixVente = Number(formulaire.prix_vente);
    const stock = Number(formulaire.stock_actuel);
    const stockMinimum = Number(formulaire.stock_minimum);

    if (
      !Number.isFinite(prixAchat) ||
      !Number.isFinite(prixVente) ||
      prixAchat < 0 ||
      prixVente < 0
    ) {
      setErreur("Les prix doivent être des nombres positifs ou nuls.");
      return;
    }

    if (
      !Number.isInteger(stock) ||
      !Number.isInteger(stockMinimum) ||
      stock < 0 ||
      stockMinimum < 0
    ) {
      setErreur("Le stock et le seuil d'alerte doivent être des nombres entiers positifs ou nuls.");
      return;
    }

    setEnregistrement(true);

    const donnees = {
      establishment_id: establishmentId,
      code: formulaire.code.trim() || null,
      nom: formulaire.nom.trim(),
      principe_actif: formulaire.principe_actif.trim() || null,
      dosage: formulaire.dosage.trim() || null,
      forme: formulaire.forme.trim() || null,
      categorie: formulaire.categorie.trim() || null,
      laboratoire: formulaire.laboratoire.trim() || null,
      prix_achat: prixAchat,
      prix_vente: prixVente,
      stock_actuel: stock,
      stock_minimum: stockMinimum,
    };

    const resultat = editionId
      ? await supabase
          .from("pharmacie_medicaments")
          .update(donnees)
          .eq("id", editionId)
          .eq("establishment_id", establishmentId)
      : await supabase
          .from("pharmacie_medicaments")
          .insert(donnees);

    if (resultat.error) {
      setErreur(
        resultat.error.code === "23505"
          ? "Ce code existe déjà dans cet établissement."
          : "Enregistrement impossible. Vérifie les autorisations Supabase et réessaie."
      );
      console.error("Enregistrement médicament :", resultat.error);
    } else {
      setMessage(
        editionId
          ? "Médicament modifié avec succès."
          : "Médicament ajouté avec succès."
      );
      setFormulaire(formulaireVide);
      setEditionId(null);
      await chargerMedicaments();
    }

    setEnregistrement(false);
  }

  async function changerStatut(m: Medicament) {
    const action = m.actif ? "désactiver" : "réactiver";

    if (!window.confirm(`Veux-tu ${action} « ${m.nom} » ?`)) return;

    setErreur("");
    setMessage("");

    const { error } = await supabase
      .from("pharmacie_medicaments")
      .update({ actif: !m.actif })
      .eq("id", m.id)
      .eq("establishment_id", establishmentId);

    if (error) {
      setErreur("Impossible de modifier le statut du médicament.");
      console.error("Statut médicament :", error);
      return;
    }

    setMessage(`Statut de « ${m.nom} » mis à jour.`);
    await chargerMedicaments();
  }

  const listeFiltree = medicaments.filter((m) => {
    const rechercheNormalisee = recherche.trim().toLocaleLowerCase();

    const correspond =
      !rechercheNormalisee ||
      [
        m.nom,
        m.code,
        m.principe_actif,
        m.dosage,
        m.forme,
        m.categorie,
        m.laboratoire,
      ]
        .filter(Boolean)
        .some((valeur) =>
          String(valeur).toLocaleLowerCase().includes(rechercheNormalisee)
        );

    const statutOK =
      filtre === "tous" ||
      (filtre === "actifs" && m.actif) ||
      (filtre === "stock" && m.actif && m.stock_actuel <= m.stock_minimum);

    return correspond && statutOK;
  });

  const actifs = medicaments.filter((m) => m.actif).length;
  const stockFaible = medicaments.filter(
    (m) => m.actif && m.stock_actuel <= m.stock_minimum
  ).length;

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>💊 Médicaments</h1>
          <p style={styles.subtitle}>
            Catalogue des produits pharmaceutiques
          </p>
        </div>

        <button
          type="button"
          style={styles.button}
          onClick={annulerEdition}
        >
          + Nouveau médicament
        </button>
      </header>

      <div
        style={{
          ...styles.grid,
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          marginBottom: 18,
        }}
      >
        {[
          { label: "Références", valeur: medicaments.length },
          { label: "Médicaments actifs", valeur: actifs },
          { label: "Stocks faibles", valeur: stockFaible },
        ].map((item) => (
          <div key={item.label} style={styles.card}>
            <div style={{ color: "#666", fontSize: 13 }}>{item.label}</div>
            <div style={{ fontSize: 27, fontWeight: 800, marginTop: 7 }}>
              {nombre(item.valeur)}
            </div>
          </div>
        ))}
      </div>

      <section style={styles.card}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>
          {editionId ? "Modifier le médicament" : "Ajouter un médicament"}
        </h2>

        <form onSubmit={enregistrer}>
          <div style={styles.grid}>
            {champsTexte.map((champ) => (
              <label key={champ.key} style={styles.field}>
                <span style={styles.label}>
                  {champ.label}
                  {champ.key === "nom" ? " *" : ""}
                </span>
                <input
                  style={styles.input}
                  value={formulaire[champ.key]}
                  onChange={(e) =>
                    changerChamp(champ.key, e.target.value)
                  }
                  placeholder={champ.placeholder}
                  required={champ.key === "nom"}
                />
              </label>
            ))}

            {[
              { key: "prix_achat", label: "Prix d'achat (USD)" },
              { key: "prix_vente", label: "Prix de vente (USD)" },
              { key: "stock_actuel", label: "Stock initial / actuel" },
              { key: "stock_minimum", label: "Seuil d'alerte du stock" },
            ].map((champ) => (
              <label key={champ.key} style={styles.field}>
                <span style={styles.label}>{champ.label}</span>
                <input
                  style={styles.input}
                  type="number"
                  min="0"
                  step={
                    champ.key.startsWith("prix_") ? "0.01" : "1"
                  }
                  value={formulaire[champ.key as keyof FormulaireMedicament]}
                  onChange={(e) =>
                    changerChamp(
                      champ.key as keyof FormulaireMedicament,
                      e.target.value
                    )
                  }
                  required
                />
              </label>
            ))}
          </div>

          <p style={{ color: "#777", fontSize: 12, marginTop: 12 }}>
            Les prix sont affichés en USD pour cette première version.
            La gestion des devises sera à harmoniser avec les paramètres de JM GESTION.
          </p>

          {erreur && (
            <p role="alert" style={{ color: "#b42332", fontSize: 14 }}>
              {erreur}
            </p>
          )}

          {message && (
            <p role="status" style={{ color: "#187747", fontSize: 14 }}>
              {message}
            </p>
          )}

          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button
              type="submit"
              disabled={enregistrement}
              style={{
                ...styles.button,
                opacity: enregistrement ? 0.6 : 1,
              }}
            >
              {enregistrement
                ? "Enregistrement..."
                : editionId
                  ? "Enregistrer les modifications"
                  : "Ajouter le médicament"}
            </button>

            {editionId && (
              <button
                type="button"
                onClick={annulerEdition}
                style={{
                  ...styles.button,
                  background: "#444",
                }}
              >
                Annuler
              </button>
            )}
          </div>
        </form>
      </section>

      <section style={styles.card}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>
          Liste des médicaments
        </h2>

        <div
          style={{
            ...styles.grid,
            gridTemplateColumns: "minmax(220px, 2fr) minmax(170px, 1fr)",
            marginBottom: 16,
          }}
        >
          <input
            style={styles.input}
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher par nom, code, dosage..."
            aria-label="Rechercher un médicament"
          />

          <select
            style={styles.input}
            value={filtre}
            onChange={(e) =>
              setFiltre(e.target.value as "tous" | "actifs" | "stock")
            }
            aria-label="Filtrer les médicaments"
          >
            <option value="actifs">Médicaments actifs</option>
            <option value="tous">Tous les médicaments</option>
            <option value="stock">Stocks faibles</option>
          </select>
        </div>

        {chargement ? (
          <p>Chargement des médicaments...</p>
        ) : listeFiltree.length === 0 ? (
          <p style={{ color: "#666" }}>
            Aucun médicament trouvé. Ajoute ton premier médicament avec le formulaire ci-dessus.
          </p>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {[
                    "Code",
                    "Médicament",
                    "Dosage / forme",
                    "Catégorie",
                    "Achat",
                    "Vente",
                    "Stock",
                    "Statut",
                    "Actions",
                  ].map((titre) => (
                    <th key={titre} style={styles.th}>
                      {titre}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {listeFiltree.map((m) => {
                  const faible = m.stock_actuel <= m.stock_minimum;

                  return (
                    <tr key={m.id}>
                      <td style={styles.td}>{m.code || "—"}</td>
                      <td style={styles.td}>
                        <strong>{m.nom}</strong>
                        {m.principe_actif && (
                          <div style={{ color: "#777", marginTop: 4 }}>
                            {m.principe_actif}
                          </div>
                        )}
                      </td>
                      <td style={styles.td}>
                        {[m.dosage, m.forme].filter(Boolean).join(" · ") || "—"}
                      </td>
                      <td style={styles.td}>{m.categorie || "—"}</td>
                      <td style={styles.td}>{nombre(m.prix_achat)} $</td>
                      <td style={styles.td}>{nombre(m.prix_vente)} $</td>
                      <td style={styles.td}>
                        <strong style={{ color: faible ? "#b42332" : "#222" }}>
                          {nombre(m.stock_actuel)}
                        </strong>
                        {faible && (
                          <div style={{ color: "#b42332", fontSize: 11 }}>
                            Stock faible
                          </div>
                        )}
                      </td>
                      <td style={styles.td}>
                        {m.actif ? "Actif" : "Désactivé"}
                      </td>
                      <td style={styles.td}>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => commencerModification(m)}
                            style={{
                              ...styles.button,
                              padding: "7px 9px",
                              background: "#222",
                            }}
                          >
                            Modifier
                          </button>
                          <button
                            type="button"
                            onClick={() => void changerStatut(m)}
                            style={{
                              ...styles.button,
                              padding: "7px 9px",
                              background: m.actif ? "#666" : "#187747",
                            }}
                          >
                            {m.actif ? "Désactiver" : "Réactiver"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <button
          type="button"
          onClick={() => void chargerMedicaments()}
          style={{
            ...styles.button,
            marginTop: 16,
            background: "#222",
          }}
        >
          Actualiser la liste
        </button>
      </section>
    </div>
  );
}