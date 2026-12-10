
import { useCallback, useEffect, useMemo, useState } from "react";

type Produit = {
  id: string;
  nom: string;
  reference: string | null;
  categorie: string | null;
  unite: string;
  quantite: number;
  seuil_alerte: number;
  prix_achat: number;
  prix_vente: number;
  devise: string;
  date_peremption: string | null;
  actif: boolean;
};

type Props = {
  etablissementId: string;
  supabase: any;
};

type NiveauAlerte = "epuise" | "stock_faible" | "perime" | "bientot_perime";

const AUJOURDHUI = () => {
  const date = new Date();
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
};

const joursAvant = (dateTexte: string) => {
  const date = new Date(`${dateTexte}T00:00:00`);
  return Math.ceil((date.getTime() - AUJOURDHUI().getTime()) / 86400000);
};

const formaterNombre = (valeur: number) =>
  Number(valeur || 0).toLocaleString("fr-FR", {
    maximumFractionDigits: 3,
  });

const formaterDate = (valeur: string | null) => {
  if (!valeur) return "Non renseignée";
  return new Date(`${valeur}T00:00:00`).toLocaleDateString("fr-FR");
};

export default function AlertesCosmetique({
  etablissementId,
  supabase,
}: Props) {
  const [produits, setProduits] = useState<Produit[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState("tous");
  const [joursPeremption, setJoursPeremption] = useState("90");
  const [dateMiseAJour, setDateMiseAJour] = useState<Date | null>(null);

  const chargerProduits = useCallback(async () => {
    if (!etablissementId) {
      setProduits([]);
      setErreur("Aucun établissement sélectionné.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    const { data, error } = await supabase
      .from("cosmetique_produits")
      .select(
        "id, nom, reference, categorie, unite, quantite, seuil_alerte, prix_achat, prix_vente, devise, date_peremption, actif"
      )
      .eq("etablissement_id", etablissementId)
      .eq("actif", true)
      .order("nom", { ascending: true });

    if (error) {
      console.error("Erreur chargement alertes cosmétiques :", error);
      setErreur(
        "Impossible de charger les produits. Vérifiez les autorisations Supabase."
      );
    } else {
      setProduits((data ?? []) as Produit[]);
      setDateMiseAJour(new Date());
    }

    setChargement(false);
  }, [etablissementId, supabase]);

  useEffect(() => {
    void chargerProduits();
  }, [chargerProduits]);

  const alertes = useMemo(() => {
    const seuilJours = Math.max(0, Number(joursPeremption) || 0);

    return produits.flatMap((p) => {
      const quantite = Number(p.quantite || 0);
      const seuil = Number(p.seuil_alerte || 0);
      const alertesProduit: Array<{
        produit: Produit;
        niveau: NiveauAlerte;
        detail: string;
        priorite: number;
      }> = [];

      if (quantite <= 0) {
        alertesProduit.push({
          produit: p,
          niveau: "epuise",
          detail: "Aucune quantité disponible",
          priorite: 1,
        });
      } else if (quantite <= seuil) {
        alertesProduit.push({
          produit: p,
          niveau: "stock_faible",
          detail: `Stock ${formaterNombre(quantite)} ${p.unite} — seuil ${formaterNombre(seuil)}`,
          priorite: 2,
        });
      }

      if (p.date_peremption) {
        const restant = joursAvant(p.date_peremption);

        if (restant < 0) {
          alertesProduit.push({
            produit: p,
            niveau: "perime",
            detail: `Péremption dépassée depuis ${Math.abs(restant)} jour(s)`,
            priorite: 0,
          });
        } else if (restant <= seuilJours) {
          alertesProduit.push({
            produit: p,
            niveau: "bientot_perime",
            detail:
              restant === 0
                ? "Péremption aujourd'hui"
                : `Péremption dans ${restant} jour(s)`,
            priorite: 3,
          });
        }
      }

      return alertesProduit;
    });
  }, [produits, joursPeremption]);

  const alertesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase();

    return alertes
      .filter((a) => {
        const correspondFiltre = filtre === "tous" || a.niveau === filtre;
        const correspondRecherche =
          !terme ||
          [
            a.produit.nom,
            a.produit.reference,
            a.produit.categorie,
            a.detail,
          ].some((v) => v?.toLocaleLowerCase().includes(terme));

        return correspondFiltre && correspondRecherche;
      })
      .sort((a, b) => {
        if (a.priorite !== b.priorite) return a.priorite - b.priorite;
        return a.produit.nom.localeCompare(b.produit.nom, "fr");
      });
  }, [alertes, filtre, recherche]);

  const compte = (niveau: NiveauAlerte) =>
    alertes.filter((a) => a.niveau === niveau).length;

  const styles: Record<string, React.CSSProperties> = {
    page: {
      padding: 24,
      minHeight: "100%",
      background: "#f7f7f8",
      color: "#242424",
      fontFamily: "Arial, sans-serif",
    },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 14,
      flexWrap: "wrap",
      marginBottom: 22,
    },
    titre: { margin: 0, fontSize: 26, fontWeight: 800 },
    sousTitre: { marginTop: 7, color: "#6b7280", fontSize: 14 },
    grille: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
      gap: 14,
      marginBottom: 20,
    },
    carte: {
      padding: 18,
      border: "1px solid #e5e5e5",
      borderRadius: 12,
      background: "#fff",
    },
    etiquette: {
      display: "block",
      fontSize: 12,
      color: "#6b7280",
      marginBottom: 8,
    },
    valeur: { fontSize: 27, fontWeight: 800 },
    panneau: {
      padding: 20,
      marginBottom: 20,
      border: "1px solid #e5e5e5",
      borderRadius: 12,
      background: "#fff",
    },
    label: {
      display: "block",
      fontSize: 13,
      fontWeight: 700,
      marginBottom: 6,
    },
    champ: {
      width: "100%",
      boxSizing: "border-box",
      padding: "10px 11px",
      border: "1px solid #d5d5d5",
      borderRadius: 7,
      background: "#fff",
      color: "#222",
      fontSize: 14,
    },
    bouton: {
      padding: "11px 15px",
      border: 0,
      borderRadius: 8,
      fontWeight: 700,
      cursor: "pointer",
      fontSize: 13,
    },
    wrapper: {
      overflowX: "auto",
      border: "1px solid #e5e5e5",
      borderRadius: 12,
      background: "#fff",
    },
    tableau: {
      width: "100%",
      minWidth: 850,
      borderCollapse: "collapse",
    },
    th: {
      padding: 13,
      textAlign: "left",
      fontSize: 12,
      background: "#242424",
      color: "#fff",
      whiteSpace: "nowrap",
    },
    td: {
      padding: 13,
      borderBottom: "1px solid #eee",
      fontSize: 13,
      verticalAlign: "top",
    },
  };

  const libelleNiveau = (niveau: NiveauAlerte) => {
    switch (niveau) {
      case "epuise":
        return "Stock épuisé";
      case "stock_faible":
        return "Stock faible";
      case "perime":
        return "Périmé";
      case "bientot_perime":
        return "Péremption proche";
    }
  };

  const couleurNiveau = (niveau: NiveauAlerte) => {
    switch (niveau) {
      case "epuise":
      case "perime":
        return { fond: "#fde8e7", texte: "#a12622" };
      case "stock_faible":
        return { fond: "#fff0d6", texte: "#855400" };
      case "bientot_perime":
        return { fond: "#fff6d9", texte: "#805b00" };
    }
  };

  return (
    <div style={styles.page}>
      <style>{`
        @media print {
          body { background: white !important; }
          .alertes-no-print { display: none !important; }
          .alertes-page { padding: 0 !important; background: white !important; }
          .alertes-table { min-width: 0 !important; }
          .alertes-table th { background: #eee !important; color: #111 !important; }
          tr { break-inside: avoid; }
        }
      `}</style>

      <div className="alertes-page">
        <header style={styles.header}>
          <div>
            <h1 style={styles.titre}>Alertes cosmétiques</h1>
            <p style={styles.sousTitre}>
              Surveillance du stock et des dates de péremption.
            </p>
            {dateMiseAJour && (
              <small style={{ color: "#777" }}>
                Actualisé à {dateMiseAJour.toLocaleTimeString("fr-FR")}
              </small>
            )}
          </div>

          <div
            className="alertes-no-print"
            style={{ display: "flex", gap: 9, flexWrap: "wrap" }}
          >
            <button
              type="button"
              style={{ ...styles.bouton, background: "#242424", color: "#fff" }}
              onClick={() => window.print()}
            >
              Imprimer les alertes
            </button>

            <button
              type="button"
              style={{ ...styles.bouton, background: "#c62828", color: "#fff" }}
              onClick={() => void chargerProduits()}
              disabled={chargement}
            >
              {chargement ? "Chargement..." : "Actualiser"}
            </button>
          </div>
        </header>

        {erreur && (
          <div
            role="alert"
            style={{
              padding: 13,
              marginBottom: 15,
              borderRadius: 8,
              color: "#a12622",
              background: "#fff0f0",
              border: "1px solid #efb5b5",
            }}
          >
            {erreur}
          </div>
        )}

        <section style={styles.grille}>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Produits actifs</span>
            <div style={styles.valeur}>{produits.length}</div>
          </div>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Stock épuisé</span>
            <div style={{ ...styles.valeur, color: "#b42318" }}>
              {compte("epuise")}
            </div>
          </div>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Stock faible</span>
            <div style={{ ...styles.valeur, color: "#a15c00" }}>
              {compte("stock_faible")}
            </div>
          </div>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Produits périmés</span>
            <div style={{ ...styles.valeur, color: "#b42318" }}>
              {compte("perime")}
            </div>
          </div>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Péremption proche</span>
            <div style={{ ...styles.valeur, color: "#805b00" }}>
              {compte("bientot_perime")}
            </div>
          </div>
        </section>

        <section style={styles.panneau} className="alertes-no-print">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
              gap: 14,
            }}
          >
            <div>
              <label style={styles.label}>Rechercher un produit</label>
              <input
                style={styles.champ}
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Nom, référence, catégorie..."
              />
            </div>

            <div>
              <label style={styles.label}>Type d'alerte</label>
              <select
                style={styles.champ}
                value={filtre}
                onChange={(e) => setFiltre(e.target.value)}
              >
                <option value="tous">Toutes les alertes</option>
                <option value="epuise">Stock épuisé</option>
                <option value="stock_faible">Stock faible</option>
                <option value="perime">Produits périmés</option>
                <option value="bientot_perime">Péremption proche</option>
              </select>
            </div>

            <div>
              <label style={styles.label}>Alerte péremption (jours)</label>
              <select
                style={styles.champ}
                value={joursPeremption}
                onChange={(e) => setJoursPeremption(e.target.value)}
              >
                <option value="30">Dans les 30 jours</option>
                <option value="60">Dans les 60 jours</option>
                <option value="90">Dans les 90 jours</option>
                <option value="180">Dans les 180 jours</option>
                <option value="365">Dans les 365 jours</option>
              </select>
            </div>
          </div>
        </section>

        <p style={{ fontSize: 13, color: "#555", marginBottom: 10 }}>
          {alertesFiltrees.length} alerte(s) affichée(s). Un même produit peut
          apparaître dans plusieurs catégories si nécessaire.
        </p>

        <div style={styles.wrapper}>
          <table style={styles.tableau} className="alertes-table">
            <thead>
              <tr>
                <th style={styles.th}>Produit</th>
                <th style={styles.th}>Catégorie</th>
                <th style={styles.th}>Type d'alerte</th>
                <th style={styles.th}>Stock actuel</th>
                <th style={styles.th}>Seuil</th>
                <th style={styles.th}>Péremption</th>
                <th style={styles.th}>Détail</th>
              </tr>
            </thead>

            <tbody>
              {chargement ? (
                <tr>
                  <td colSpan={7} style={styles.td}>
                    Chargement des alertes...
                  </td>
                </tr>
              ) : alertesFiltrees.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    style={{ ...styles.td, textAlign: "center", padding: 30 }}
                  >
                    Aucune alerte pour les critères sélectionnés.
                  </td>
                </tr>
              ) : (
                alertesFiltrees.map((alerte, index) => {
                  const p = alerte.produit;
                  const couleurs = couleurNiveau(alerte.niveau);

                  return (
                    <tr key={`${p.id}-${alerte.niveau}-${index}`}>
                      <td style={styles.td}>
                        <strong>{p.nom}</strong>
                        {p.reference && (
                          <div style={{ color: "#777", marginTop: 4 }}>
                            Réf. : {p.reference}
                          </div>
                        )}
                      </td>
                      <td style={styles.td}>{p.categorie || "—"}</td>
                      <td style={styles.td}>
                        <span
                          style={{
                            display: "inline-block",
                            padding: "5px 9px",
                            borderRadius: 20,
                            fontSize: 11,
                            fontWeight: 700,
                            background: couleurs.fond,
                            color: couleurs.texte,
                          }}
                        >
                          {libelleNiveau(alerte.niveau)}
                        </span>
                      </td>
                      <td style={styles.td}>
                        {formaterNombre(Number(p.quantite))} {p.unite}
                      </td>
                      <td style={styles.td}>
                        {formaterNombre(Number(p.seuil_alerte))}
                      </td>
                      <td style={styles.td}>
                        {formaterDate(p.date_peremption)}
                      </td>
                      <td style={styles.td}>{alerte.detail}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <p style={{ color: "#777", fontSize: 12, marginTop: 15 }}>
          JM GESTION — Alertes de la maison cosmétique
        </p>
      </div>
    </div>
  );
}
