
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Produit = {
  id: string;
  etablissement_id: string;
  nom: string;
  categorie: string | null;
  unite: string | null;
  quantite: number;
  seuil_alerte: number;
  prix_achat: number;
  prix_vente: number;
  devise: "CDF" | "USD";
  description: string | null;
  actif: boolean;
  created_at?: string;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

const styles: Record<string, React.CSSProperties> = {
  page: {
    padding: 24,
    background: "#f5f5f5",
    minHeight: "100%",
    color: "#202020",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  title: { margin: 0, fontSize: 25, fontWeight: 800 },
  subtitle: { color: "#666", marginTop: 6, fontSize: 13 },
  button: {
    border: 0,
    borderRadius: 8,
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
    background: "#b91c1c",
    color: "#fff",
  },
  secondary: {
    border: "1px solid #ddd",
    borderRadius: 8,
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
    background: "#fff",
    color: "#222",
  },
  card: {
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: 12,
    padding: 18,
    marginBottom: 20,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 14,
    marginBottom: 20,
  },
  stat: {
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: 12,
    padding: 18,
  },
  label: {
    display: "block",
    fontSize: 13,
    color: "#666",
    marginBottom: 8,
  },
  value: { fontSize: 23, fontWeight: 800 },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: 11,
    border: "1px solid #d4d4d4",
    borderRadius: 8,
    background: "#fff",
    color: "#222",
    fontSize: 14,
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 14,
  },
  field: { display: "flex", flexDirection: "column", gap: 6 },
  tableWrap: { overflowX: "auto" },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 850,
    fontSize: 13,
  },
  th: {
    textAlign: "left",
    padding: 12,
    background: "#f5f5f5",
    borderBottom: "1px solid #ddd",
    whiteSpace: "nowrap",
  },
  td: { padding: 12, borderBottom: "1px solid #eee" },
  error: {
    padding: 12,
    background: "#fee2e2",
    color: "#991b1b",
    borderRadius: 8,
    marginBottom: 16,
  },
  success: {
    padding: 12,
    background: "#dcfce7",
    color: "#166534",
    borderRadius: 8,
    marginBottom: 16,
  },
  badge: {
    display: "inline-block",
    padding: "5px 8px",
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 700,
  },
};

const champVide = {
  nom: "",
  categorie: "Boisson",
  unite: "pièce",
  quantite: "0",
  seuil_alerte: "5",
  prix_achat: "0",
  prix_vente: "0",
  devise: "CDF" as "CDF" | "USD",
  description: "",
};

function montant(valeur: number, devise: string) {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(Number(valeur) || 0) + " " + devise;
}

export default function ProduitsTerrasse({
  establishmentId,
  onBack,
}: Props) {
  const [produits, setProduits] = useState<Produit[]>([]);
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState("tous");
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [editionId, setEditionId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...champVide });

  const chargerProduits = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    const { data, error } = await supabase
      .from("stock")
      .select(
        "id, etablissement_id, nom, categorie, unite, quantite, seuil_alerte, prix_achat, prix_vente, devise, description, actif, created_at"
      )
      .eq("etablissement_id", establishmentId)
      .order("nom", { ascending: true });

    if (error) {
      setErreur("Impossible de charger les produits : " + error.message);
      setProduits([]);
    } else {
      setProduits((data ?? []) as Produit[]);
    }

    setChargement(false);
  }, [establishmentId]);

  useEffect(() => {
    void chargerProduits();
  }, [chargerProduits]);

  const produitsFiltres = useMemo(() => {
    const texte = recherche.trim().toLocaleLowerCase("fr");

    return produits.filter((p) => {
      const correspondRecherche =
        !texte ||
        p.nom.toLocaleLowerCase("fr").includes(texte) ||
        (p.categorie ?? "").toLocaleLowerCase("fr").includes(texte);

      const correspondFiltre =
        filtre === "tous" ||
        (filtre === "actifs" && p.actif) ||
        (filtre === "inactifs" && !p.actif) ||
        (filtre === "alerte" &&
          p.actif &&
          Number(p.quantite) <= Number(p.seuil_alerte)) ||
        (filtre === "rupture" && p.actif && Number(p.quantite) <= 0);

      return correspondRecherche && correspondFiltre;
    });
  }, [produits, recherche, filtre]);

  const actifs = produits.filter((p) => p.actif);
  const alertes = actifs.filter(
    (p) => Number(p.quantite) <= Number(p.seuil_alerte)
  );
  const valeurCDF = actifs
    .filter((p) => p.devise === "CDF")
    .reduce(
      (total, p) =>
        total + Number(p.quantite || 0) * Number(p.prix_achat || 0),
      0
    );
  const valeurUSD = actifs
    .filter((p) => p.devise === "USD")
    .reduce(
      (total, p) =>
        total + Number(p.quantite || 0) * Number(p.prix_achat || 0),
      0
    );

  function ouvrirNouveau() {
    setEditionId(null);
    setForm({ ...champVide });
    setErreur("");
    setMessage("");
    setFormulaireOuvert(true);
  }

  function ouvrirEdition(produit: Produit) {
    setEditionId(produit.id);
    setForm({
      nom: produit.nom,
      categorie: produit.categorie || "Boisson",
      unite: produit.unite || "pièce",
      quantite: String(produit.quantite ?? 0),
      seuil_alerte: String(produit.seuil_alerte ?? 5),
      prix_achat: String(produit.prix_achat ?? 0),
      prix_vente: String(produit.prix_vente ?? 0),
      devise: produit.devise,
      description: produit.description || "",
    });
    setErreur("");
    setMessage("");
    setFormulaireOuvert(true);
  }

  async function enregistrerProduit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setMessage("");

    if (!form.nom.trim()) {
      setErreur("Le nom du produit est obligatoire.");
      return;
    }

    const quantite = Number(form.quantite);
    const seuil = Number(form.seuil_alerte);
    const prixAchat = Number(form.prix_achat);
    const prixVente = Number(form.prix_vente);

    if (
      !Number.isFinite(quantite) ||
      !Number.isFinite(seuil) ||
      !Number.isFinite(prixAchat) ||
      !Number.isFinite(prixVente) ||
      quantite < 0 ||
      seuil < 0 ||
      prixAchat < 0 ||
      prixVente < 0
    ) {
      setErreur("Les quantités et les prix doivent être des nombres positifs ou nuls.");
      return;
    }

    setEnregistrement(true);

    const donnees = {
      etablissement_id: establishmentId,
      nom: form.nom.trim(),
      categorie: form.categorie.trim() || "Autre",
      unite: form.unite.trim() || "pièce",
      quantite,
      seuil_alerte: seuil,
      prix_achat: prixAchat,
      prix_vente: prixVente,
      devise: form.devise,
      description: form.description.trim() || null,
      actif: true,
      updated_at: new Date().toISOString(),
    };

    const resultat = editionId
      ? await supabase
          .from("stock")
          .update(donnees)
          .eq("id", editionId)
          .eq("etablissement_id", establishmentId)
      : await supabase.from("stock").insert(donnees);

    setEnregistrement(false);

    if (resultat.error) {
      setErreur("Enregistrement impossible : " + resultat.error.message);
      return;
    }

    setMessage(
      editionId
        ? "Produit modifié avec succès."
        : "Produit ajouté avec succès."
    );
    setFormulaireOuvert(false);
    setEditionId(null);
    setForm({ ...champVide });
    await chargerProduits();
  }

  async function changerStatut(produit: Produit) {
    const action = produit.actif ? "désactiver" : "réactiver";

    if (
      !window.confirm(
        `Voulez-vous ${action} le produit « ${produit.nom} » ?`
      )
    ) {
      return;
    }

    setErreur("");
    setMessage("");

    const { error } = await supabase
      .from("stock")
      .update({
        actif: !produit.actif,
        updated_at: new Date().toISOString(),
      })
      .eq("id", produit.id)
      .eq("etablissement_id", establishmentId);

    if (error) {
      setErreur("Modification impossible : " + error.message);
      return;
    }

    setMessage(
      produit.actif
        ? "Produit désactivé. Son historique est conservé."
        : "Produit réactivé."
    );
    await chargerProduits();
  }

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>Produits de la terrasse</h1>
          <p style={styles.subtitle}>
            Gestion des boissons, prix de vente et niveaux de stock.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button style={styles.secondary} onClick={onBack}>
            ← Retour
          </button>
          <button style={styles.secondary} onClick={() => void chargerProduits()}>
            ↻ Actualiser
          </button>
          <button style={styles.button} onClick={ouvrirNouveau}>
            + Nouveau produit
          </button>
        </div>
      </header>

      {erreur && <div style={styles.error}>{erreur}</div>}
      {message && <div style={styles.success}>{message}</div>}

      <section style={styles.grid}>
        <div style={styles.stat}>
          <span style={styles.label}>Produits actifs</span>
          <div style={styles.value}>{actifs.length}</div>
        </div>
        <div style={styles.stat}>
          <span style={styles.label}>Produits à réapprovisionner</span>
          <div style={{ ...styles.value, color: "#b91c1c" }}>
            {alertes.length}
          </div>
        </div>
        <div style={styles.stat}>
          <span style={styles.label}>Valeur du stock au prix d’achat</span>
          <div style={{ fontSize: 19, fontWeight: 800 }}>
            {montant(valeurCDF, "CDF")}
          </div>
          <div style={{ fontSize: 16, marginTop: 5 }}>
            {montant(valeurUSD, "USD")}
          </div>
        </div>
      </section>

      {formulaireOuvert && (
        <section style={styles.card}>
          <h2 style={{ marginTop: 0, fontSize: 19 }}>
            {editionId ? "Modifier le produit" : "Ajouter un produit"}
          </h2>

          <form onSubmit={enregistrerProduit}>
            <div style={styles.formGrid}>
              <label style={styles.field}>
                Nom du produit *
                <input
                  style={styles.input}
                  value={form.nom}
                  onChange={(e) =>
                    setForm({ ...form, nom: e.target.value })
                  }
                  required
                  maxLength={120}
                  placeholder="Ex. : Primus 72 cl"
                />
              </label>

              <label style={styles.field}>
                Catégorie
                <select
                  style={styles.input}
                  value={form.categorie}
                  onChange={(e) =>
                    setForm({ ...form, categorie: e.target.value })
                  }
                >
                  <option>Boisson</option>
                  <option>Bière</option>
                  <option>Jus</option>
                  <option>Eau</option>
                  <option>Vin</option>
                  <option>Spiritueux</option>
                  <option>Nourriture</option>
                  <option>Autre</option>
                </select>
              </label>

              <label style={styles.field}>
                Unité
                <select
                  style={styles.input}
                  value={form.unite}
                  onChange={(e) =>
                    setForm({ ...form, unite: e.target.value })
                  }
                >
                  <option>pièce</option>
                  <option>bouteille</option>
                  <option>canette</option>
                  <option>carton</option>
                  <option>casier</option>
                  <option>verre</option>
                  <option>portion</option>
                  <option>kg</option>
                  <option>litre</option>
                </select>
              </label>

              <label style={styles.field}>
                Quantité initiale
                <input
                  style={styles.input}
                  type="number"
                  min="0"
                  step="0.001"
                  value={form.quantite}
                  onChange={(e) =>
                    setForm({ ...form, quantite: e.target.value })
                  }
                  required
                />
              </label>

              <label style={styles.field}>
                Seuil d’alerte
                <input
                  style={styles.input}
                  type="number"
                  min="0"
                  step="0.001"
                  value={form.seuil_alerte}
                  onChange={(e) =>
                    setForm({ ...form, seuil_alerte: e.target.value })
                  }
                  required
                />
              </label>

              <label style={styles.field}>
                Prix d’achat
                <input
                  style={styles.input}
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.prix_achat}
                  onChange={(e) =>
                    setForm({ ...form, prix_achat: e.target.value })
                  }
                  required
                />
              </label>

              <label style={styles.field}>
                Prix de vente
                <input
                  style={styles.input}
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.prix_vente}
                  onChange={(e) =>
                    setForm({ ...form, prix_vente: e.target.value })
                  }
                  required
                />
              </label>

              <label style={styles.field}>
                Devise
                <select
                  style={styles.input}
                  value={form.devise}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      devise: e.target.value as "CDF" | "USD",
                    })
                  }
                >
                  <option value="CDF">Franc congolais (CDF)</option>
                  <option value="USD">Dollar américain (USD)</option>
                </select>
              </label>

              <label style={styles.field}>
                Description
                <input
                  style={styles.input}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  maxLength={500}
                  placeholder="Marque, format ou détails"
                />
              </label>
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              <button
                style={styles.button}
                type="submit"
                disabled={enregistrement}
              >
                {enregistrement ? "Enregistrement..." : "Enregistrer"}
              </button>
              <button
                style={styles.secondary}
                type="button"
                onClick={() => setFormulaireOuvert(false)}
                disabled={enregistrement}
              >
                Annuler
              </button>
            </div>
          </form>
        </section>
      )}

      <section style={styles.card}>
        <div style={styles.formGrid}>
          <label style={styles.field}>
            Rechercher un produit
            <input
              style={styles.input}
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Nom ou catégorie..."
            />
          </label>

          <label style={styles.field}>
            Filtrer les produits
            <select
              style={styles.input}
              value={filtre}
              onChange={(e) => setFiltre(e.target.value)}
            >
              <option value="tous">Tous les produits</option>
              <option value="actifs">Produits actifs</option>
              <option value="inactifs">Produits désactivés</option>
              <option value="alerte">Sous le seuil d’alerte</option>
              <option value="rupture">En rupture de stock</option>
            </select>
          </label>
        </div>
      </section>

      <section style={styles.card}>
        <h2 style={{ marginTop: 0, fontSize: 19 }}>Liste des produits</h2>

        {chargement ? (
          <p>Chargement des produits...</p>
        ) : produitsFiltres.length === 0 ? (
          <p>Aucun produit ne correspond à la recherche.</p>
        ) : (
          <div style={styles.tableWrap}>
            <table className="jm-mobile-card-table jm-products-table" style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Produit</th>
                  <th style={styles.th}>Catégorie</th>
                  <th style={styles.th}>Quantité</th>
                  <th style={styles.th}>Seuil</th>
                  <th style={styles.th}>Prix d’achat</th>
                  <th style={styles.th}>Prix de vente</th>
                  <th style={styles.th}>État</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {produitsFiltres.map((p) => {
                  const enAlerte =
                    Number(p.quantite) <= Number(p.seuil_alerte);
                  const rupture = Number(p.quantite) <= 0;

                  return (
                    <tr key={p.id}>
                      <td style={styles.td}>
                        <strong>{p.nom}</strong>
                        {p.description && (
                          <div style={{ color: "#777", marginTop: 4 }}>
                            {p.description}
                          </div>
                        )}
                      </td>
                      <td style={styles.td}>{p.categorie || "Autre"}</td>
                      <td style={styles.td}>
                        {p.quantite} {p.unite || "pièce"}
                      </td>
                      <td style={styles.td}>{p.seuil_alerte}</td>
                      <td style={styles.td}>
                        {montant(p.prix_achat, p.devise)}
                      </td>
                      <td style={styles.td}>
                        {montant(p.prix_vente, p.devise)}
                      </td>
                      <td style={styles.td}>
                        <span
                          style={{
                            ...styles.badge,
                            background: !p.actif
                              ? "#e5e5e5"
                              : rupture
                                ? "#fee2e2"
                                : enAlerte
                                  ? "#fef3c7"
                                  : "#dcfce7",
                            color: !p.actif
                              ? "#555"
                              : rupture
                                ? "#991b1b"
                                : enAlerte
                                  ? "#92400e"
                                  : "#166534",
                          }}
                        >
                          {!p.actif
                            ? "Désactivé"
                            : rupture
                              ? "Rupture"
                              : enAlerte
                                ? "Stock faible"
                                : "Disponible"}
                        </span>
                      </td>
                      <td style={styles.td}>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            style={styles.secondary}
                            onClick={() => ouvrirEdition(p)}
                          >
                            Modifier
                          </button>
                          <button
                            style={{
                              ...styles.secondary,
                              color: p.actif ? "#b91c1c" : "#166534",
                            }}
                            onClick={() => void changerStatut(p)}
                          >
                            {p.actif ? "Désactiver" : "Réactiver"}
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
      </section>

      <p style={{ color: "#777", fontSize: 12 }}>
        Les produits utilisent le stock partagé de l’établissement. Les ventes
        devront être reliées à une opération sécurisée de sortie de stock pour
        éviter les erreurs de quantité.
      </p>
    </div>
  );
}
