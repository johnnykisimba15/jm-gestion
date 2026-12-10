
import { useCallback, useEffect, useState } from "react";

type Props = {
  etablissementId: string;
  supabase: any;
};

type Vente = {
  total: number;
  devise: string;
  statut: string;
  created_at: string;
};

type Achat = {
  total: number;
  devise: string;
  created_at: string;
};

type Depense = {
  montant: number;
  devise: string;
  statut: string;
  date_depense: string;
};

type Produit = {
  id: string;
  nom: string;
  quantite: number;
  seuil_alerte: number;
  prix_achat: number;
  prix_vente: number;
  devise: string;
  date_peremption: string | null;
  actif: boolean;
};

const argent = (montant: number, devise: string) =>
  `${Number(montant || 0).toLocaleString("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${devise}`;

const debutMois = () => {
  const maintenant = new Date();
  return new Date(
    maintenant.getFullYear(),
    maintenant.getMonth(),
    1
  ).toISOString();
};

export default function TableauBordCosmetique({
  etablissementId,
  supabase,
}: Props) {
  const [produits, setProduits] = useState<Produit[]>([]);
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [achats, setAchats] = useState<Achat[]>([]);
  const [depenses, setDepenses] = useState<Depense[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [actualiseLe, setActualiseLe] = useState<Date | null>(null);

  const chargerTableauBord = useCallback(async () => {
    if (!etablissementId) {
      setErreur("Aucun établissement sélectionné.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    const debut = debutMois();

    const [rProduits, rVentes, rAchats, rDepenses] = await Promise.all([
      supabase
        .from("cosmetique_produits")
        .select(
          "id, nom, quantite, seuil_alerte, prix_achat, prix_vente, devise, date_peremption, actif"
        )
        .eq("etablissement_id", etablissementId)
        .eq("actif", true),

      supabase
        .from("cosmetique_ventes")
        .select("total, devise, statut, created_at")
        .eq("etablissement_id", etablissementId)
        .gte("created_at", debut),

      supabase
        .from("cosmetique_achats")
        .select("total, devise, created_at")
        .eq("etablissement_id", etablissementId)
        .gte("created_at", debut),

      supabase
        .from("cosmetique_depenses")
        .select("montant, devise, statut, date_depense")
        .eq("etablissement_id", etablissementId)
        .gte(
          "date_depense",
          debut.slice(0, 10)
        ),
    ]);

    const erreurs = [
      rProduits.error,
      rVentes.error,
      rAchats.error,
      rDepenses.error,
    ].filter(Boolean);

    if (erreurs.length > 0) {
      console.error("Erreurs tableau de bord cosmétique :", erreurs);
      setErreur(
        "Certaines statistiques n'ont pas pu être chargées. Vérifiez les autorisations Supabase."
      );
    }

    setProduits((rProduits.data ?? []) as Produit[]);
    setVentes((rVentes.data ?? []) as Vente[]);
    setAchats((rAchats.data ?? []) as Achat[]);
    setDepenses((rDepenses.data ?? []) as Depense[]);
    setActualiseLe(new Date());
    setChargement(false);
  }, [etablissementId, supabase]);

  useEffect(() => {
    void chargerTableauBord();
  }, [chargerTableauBord]);

  const totalParDevise = (
    lignes: Array<{ devise: string; montant?: number; total?: number }>,
    devise: string
  ) =>
    lignes
      .filter((l) => l.devise === devise)
      .reduce(
        (somme, ligne) =>
          somme + Number(ligne.montant ?? ligne.total ?? 0),
        0
      );

  const ventesCDF = totalParDevise(
    ventes.filter((v) => v.statut !== "annulee").map((v) => ({
      devise: v.devise,
      total: v.total,
    })),
    "CDF"
  );

  const ventesUSD = totalParDevise(
    ventes.filter((v) => v.statut !== "annulee").map((v) => ({
      devise: v.devise,
      total: v.total,
    })),
    "USD"
  );

  const achatsCDF = totalParDevise(
    achats.map((a) => ({ devise: a.devise, total: a.total })),
    "CDF"
  );

  const achatsUSD = totalParDevise(
    achats.map((a) => ({ devise: a.devise, total: a.total })),
    "USD"
  );

  const depensesValidees = depenses.filter((d) => d.statut === "validee");

  const depensesCDF = totalParDevise(
    depensesValidees.map((d) => ({
      devise: d.devise,
      montant: d.montant,
    })),
    "CDF"
  );

  const depensesUSD = totalParDevise(
    depensesValidees.map((d) => ({
      devise: d.devise,
      montant: d.montant,
    })),
    "USD"
  );

  const valeurStockCDF = produits
    .filter((p) => p.devise === "CDF")
    .reduce(
      (somme, p) => somme + Number(p.quantite) * Number(p.prix_achat),
      0
    );

  const valeurStockUSD = produits
    .filter((p) => p.devise === "USD")
    .reduce(
      (somme, p) => somme + Number(p.quantite) * Number(p.prix_achat),
      0
    );

  const stockFaible = produits.filter(
    (p) =>
      Number(p.quantite) > 0 &&
      Number(p.quantite) <= Number(p.seuil_alerte)
  );

  const stockEpuise = produits.filter((p) => Number(p.quantite) <= 0);

  const aujourdHui = new Date();
  aujourdHui.setHours(0, 0, 0, 0);

  const perimes = produits.filter((p) => {
    if (!p.date_peremption) return false;
    const date = new Date(`${p.date_peremption}T00:00:00`);
    return date < aujourdHui;
  });

  const peremptionProche = produits.filter((p) => {
    if (!p.date_peremption) return false;
    const date = new Date(`${p.date_peremption}T00:00:00`);
    const jours = (date.getTime() - aujourdHui.getTime()) / 86400000;
    return jours >= 0 && jours <= 90;
  });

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
      flexWrap: "wrap",
      gap: 15,
      marginBottom: 24,
    },
    titre: { margin: 0, fontSize: 27, fontWeight: 800 },
    sousTitre: { marginTop: 7, color: "#6b7280", fontSize: 14 },
    grille: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(205px, 1fr))",
      gap: 15,
      marginBottom: 24,
    },
    carte: {
      background: "#fff",
      border: "1px solid #e5e5e5",
      borderRadius: 12,
      padding: 19,
    },
    etiquette: {
      color: "#6b7280",
      fontSize: 12,
      display: "block",
      marginBottom: 10,
    },
    valeur: { fontSize: 25, fontWeight: 800, lineHeight: 1.4 },
    sectionTitre: { fontSize: 19, fontWeight: 800, margin: "0 0 15px" },
    panneau: {
      background: "#fff",
      border: "1px solid #e5e5e5",
      borderRadius: 12,
      padding: 20,
      marginBottom: 20,
    },
    bouton: {
      padding: "11px 15px",
      border: 0,
      borderRadius: 8,
      cursor: "pointer",
      background: "#c62828",
      color: "#fff",
      fontWeight: 700,
    },
    ligne: {
      display: "flex",
      justifyContent: "space-between",
      gap: 12,
      padding: "12px 0",
      borderBottom: "1px solid #eee",
      fontSize: 14,
    },
  };

  const carteMontants = (
    titre: string,
    cdf: number,
    usd: number,
    couleur: string
  ) => (
    <div style={styles.carte}>
      <span style={styles.etiquette}>{titre}</span>
      <div style={{ ...styles.valeur, color: couleur, fontSize: 21 }}>
        {argent(cdf, "CDF")}
      </div>
      <div style={{ ...styles.valeur, fontSize: 21, marginTop: 3 }}>
        {argent(usd, "USD")}
      </div>
    </div>
  );

  return (
    <div style={styles.page}>
      <style>{`
        @media print {
          body { background: white !important; }
          .tableau-cosmetique-no-print { display: none !important; }
          .tableau-cosmetique-page { padding: 0 !important; background: white !important; }
        }
      `}</style>

      <div className="tableau-cosmetique-page">
        <header style={styles.header}>
          <div>
            <h1 style={styles.titre}>Tableau de bord cosmétique</h1>
            <p style={styles.sousTitre}>
              Vue d'ensemble de l'activité du mois en cours.
            </p>
            {actualiseLe && (
              <small style={{ color: "#777" }}>
                Dernière actualisation :{" "}
                {actualiseLe.toLocaleTimeString("fr-FR")}
              </small>
            )}
          </div>

          <div
            className="tableau-cosmetique-no-print"
            style={{ display: "flex", gap: 10, flexWrap: "wrap" }}
          >
            <button
              type="button"
              style={{ ...styles.bouton, background: "#242424" }}
              onClick={() => window.print()}
            >
              Imprimer
            </button>
            <button
              type="button"
              style={styles.bouton}
              onClick={() => void chargerTableauBord()}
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
              marginBottom: 18,
              background: "#fff0f0",
              color: "#a12622",
              border: "1px solid #efb5b5",
              borderRadius: 8,
            }}
          >
            {erreur}
          </div>
        )}

        {chargement && (
          <p style={{ color: "#666" }}>Chargement des statistiques...</p>
        )}

        <h2 style={styles.sectionTitre}>Activité du mois</h2>
        <section style={styles.grille}>
          {carteMontants("Ventes enregistrées", ventesCDF, ventesUSD, "#23813a")}
          {carteMontants("Achats enregistrés", achatsCDF, achatsUSD, "#343434")}
          {carteMontants("Dépenses validées", depensesCDF, depensesUSD, "#b42318")}
          {carteMontants(
            "Marge indicative avant autres charges",
            ventesCDF - achatsCDF - depensesCDF,
            ventesUSD - achatsUSD - depensesUSD,
            "#7b3fb2"
          )}
        </section>

        <h2 style={styles.sectionTitre}>Stock actuel</h2>
        <section style={styles.grille}>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Produits actifs</span>
            <div style={styles.valeur}>{produits.length}</div>
          </div>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Valeur d'achat du stock</span>
            <div style={{ ...styles.valeur, fontSize: 21 }}>
              {argent(valeurStockCDF, "CDF")}
            </div>
            <div style={{ ...styles.valeur, fontSize: 21, marginTop: 4 }}>
              {argent(valeurStockUSD, "USD")}
            </div>
          </div>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Stock faible</span>
            <div style={{ ...styles.valeur, color: "#a15c00" }}>
              {stockFaible.length}
            </div>
          </div>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Stock épuisé</span>
            <div style={{ ...styles.valeur, color: "#b42318" }}>
              {stockEpuise.length}
            </div>
          </div>
        </section>

        <h2 style={styles.sectionTitre}>Péremption</h2>
        <section style={styles.grille}>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Produits périmés</span>
            <div style={{ ...styles.valeur, color: "#b42318" }}>
              {perimes.length}
            </div>
          </div>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Péremption dans les 90 jours</span>
            <div style={{ ...styles.valeur, color: "#a15c00" }}>
              {peremptionProche.length}
            </div>
          </div>
        </section>

        <section style={styles.panneau}>
          <h2 style={styles.sectionTitre}>Produits nécessitant une attention</h2>

          {stockEpuise.length === 0 &&
          stockFaible.length === 0 &&
          perimes.length === 0 &&
          peremptionProche.length === 0 ? (
            <p style={{ color: "#23813a" }}>
              Aucune alerte détectée pour les produits actifs.
            </p>
          ) : (
            <>
              {[...stockEpuise].map((p) => (
                <div key={`vide-${p.id}`} style={styles.ligne}>
                  <span>{p.nom}</span>
                  <strong style={{ color: "#b42318" }}>Stock épuisé</strong>
                </div>
              ))}

              {[...stockFaible].map((p) => (
                <div key={`faible-${p.id}`} style={styles.ligne}>
                  <span>{p.nom}</span>
                  <strong style={{ color: "#a15c00" }}>
                   {formaterStock(p.quantite, "unités")} — stock faible
                  </strong>
                </div>
              ))}

              {[...perimes].map((p) => (
                <div key={`perime-${p.id}`} style={styles.ligne}>
                  <span>{p.nom}</span>
                  <strong style={{ color: "#b42318" }}>
                    Périmé le {p.date_peremption}
                  </strong>
                </div>
              ))}

              {[...peremptionProche].map((p) => (
                <div key={`proche-${p.id}`} style={styles.ligne}>
                  <span>{p.nom}</span>
                  <strong style={{ color: "#a15c00" }}>
                    Expire le {p.date_peremption}
                  </strong>
                </div>
              ))}
            </>
          )}
        </section>

        <p style={{ color: "#777", fontSize: 12 }}>
          JM GESTION — Maison cosmétique
        </p>
      </div>
    </div>
  );
}

function formaterStock(quantite: number, unite: string) {
  return `${Number(quantite || 0).toLocaleString("fr-FR")} ${unite}`;
}
