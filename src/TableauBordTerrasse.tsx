
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Props = {
  establishmentId: string;
  onBack: () => void;
};

type Produit = {
  id: string;
  nom: string;
  categorie: string | null;
  unite: string;
  quantite: number;
  seuil_alerte: number;
  prix_achat: number;
  prix_vente: number;
  devise: "CDF" | "USD";
  actif: boolean;
};

type Mouvement = {
  id: string;
  stock_id: string;
  type_mouvement: string;
  quantite: number;
  motif: string | null;
  created_at: string;
};

export default function TableauBordTerrasse({
  establishmentId,
  onBack,
}: Props) {
  const [produits, setProduits] = useState<Produit[]>([]);
  const [mouvements, setMouvements] = useState<Mouvement[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [stockResult, mouvementsResult] = await Promise.all([
        supabase
          .from("stock")
          .select(
            "id, nom, categorie, unite, quantite, seuil_alerte, prix_achat, prix_vente, devise, actif"
          )
          .eq("etablissement_id", establishmentId)
          .eq("actif", true)
          .order("nom", { ascending: true }),

        supabase
          .from("mouvements_stock")
          .select(
            "id, stock_id, type_mouvement, quantite, motif, created_at"
          )
          .eq("etablissement_id", establishmentId)
          .order("created_at", { ascending: false })
          .limit(10),
      ]);

      if (stockResult.error) throw stockResult.error;
      if (mouvementsResult.error) throw mouvementsResult.error;

      setProduits((stockResult.data ?? []) as Produit[]);
      setMouvements((mouvementsResult.data ?? []) as Mouvement[]);
    } catch (error) {
      console.error("Erreur du tableau de bord Terrasse :", error);
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de charger les données."
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const formaterNombre = (valeur: number) =>
    new Intl.NumberFormat("fr-FR", {
      maximumFractionDigits: 2,
    }).format(valeur);

  const formaterDate = (date: string) =>
    new Intl.DateTimeFormat("fr-FR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(date));

  const produitsEnAlerte = produits.filter(
    (produit) =>
      Number(produit.quantite) <= Number(produit.seuil_alerte)
  );

  const produitsEnRupture = produits.filter(
    (produit) => Number(produit.quantite) <= 0
  );

  const totalUnites = produits.reduce(
    (total, produit) => total + Number(produit.quantite || 0),
    0
  );

  const valeurStockCDF = produits
    .filter((produit) => produit.devise === "CDF")
    .reduce(
      (total, produit) =>
        total +
        Number(produit.quantite || 0) *
          Number(produit.prix_achat || 0),
      0
    );

  const valeurStockUSD = produits
    .filter((produit) => produit.devise === "USD")
    .reduce(
      (total, produit) =>
        total +
        Number(produit.quantite || 0) *
          Number(produit.prix_achat || 0),
      0
    );

  const nomProduit = (stockId: string) =>
    produits.find((produit) => produit.id === stockId)?.nom ??
    "Produit non disponible";

  const cartes = [
    {
      titre: "Produits actifs",
      valeur: formaterNombre(produits.length),
      description: "Produits disponibles dans le stock",
      icone: "📦",
    },
    {
      titre: "Quantités en stock",
      valeur: formaterNombre(totalUnites),
      description: "Total des unités enregistrées",
      icone: "🍺",
    },
    {
      titre: "Alertes de stock",
      valeur: formaterNombre(produitsEnAlerte.length),
      description: "Produits au seuil ou en dessous",
      icone: "⚠️",
    },
    {
      titre: "Ruptures de stock",
      valeur: formaterNombre(produitsEnRupture.length),
      description: "Produits dont la quantité est nulle",
      icone: "🚫",
    },
  ];

  const styleCarte = {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: "14px",
    padding: "20px",
    boxShadow: "0 3px 12px rgba(0,0,0,0.04)",
  } as const;

  const boutonStyle = {
    padding: "10px 15px",
    borderRadius: "8px",
    border: "1px solid #d1d5db",
    background: "#ffffff",
    color: "#1f2937",
    cursor: "pointer",
    fontWeight: 600,
  } as const;

  return (
    <main
      style={{
        minHeight: "100vh",
        padding: "24px",
        background: "#f5f5f5",
        color: "#171717",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ maxWidth: 1450, margin: "0 auto" }}>
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 16,
            marginBottom: 24,
          }}
        >
          <div>
            <button
              type="button"
              onClick={onBack}
              style={{
                border: "none",
                background: "transparent",
                color: "#b91c1c",
                padding: "0 0 12px",
                cursor: "pointer",
                fontWeight: 700,
              }}
            >
              ← Retour
            </button>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  display: "grid",
                  placeItems: "center",
                  borderRadius: 12,
                  background: "#b91c1c",
                  color: "#ffffff",
                  fontSize: 25,
                }}
              >
                🍻
              </div>

              <div>
                <h1 style={{ margin: 0, fontSize: 28 }}>
                  Terrasse
                </h1>
                <p style={{ margin: "5px 0 0", color: "#6b7280" }}>
                  Tableau de bord et suivi du stock
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void chargerDonnees()}
            disabled={chargement}
            style={{
              ...boutonStyle,
              background: "#b91c1c",
              borderColor: "#b91c1c",
              color: "#ffffff",
              opacity: chargement ? 0.7 : 1,
            }}
          >
            {chargement ? "Chargement..." : "↻ Actualiser"}
          </button>
        </header>

        {erreur && (
          <div
            role="alert"
            style={{
              background: "#fee2e2",
              color: "#991b1b",
              border: "1px solid #fecaca",
              padding: 14,
              borderRadius: 10,
              marginBottom: 20,
            }}
          >
            <strong>Erreur :</strong> {erreur}
          </div>
        )}

        {chargement ? (
          <div
            style={{
              ...styleCarte,
              textAlign: "center",
              padding: 45,
            }}
          >
            Chargement des données de la terrasse...
          </div>
        ) : (
          <>
            <section
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: 16,
                marginBottom: 24,
              }}
            >
              {cartes.map((carte) => (
                <article key={carte.titre} style={styleCarte}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <span style={{ color: "#6b7280", fontSize: 14 }}>
                      {carte.titre}
                    </span>
                    <span style={{ fontSize: 24 }}>{carte.icone}</span>
                  </div>

                  <div
                    style={{
                      fontSize: 30,
                      fontWeight: 800,
                      margin: "14px 0 8px",
                      color:
                        carte.titre === "Ruptures de stock" &&
                        produitsEnRupture.length > 0
                          ? "#b91c1c"
                          : "#171717",
                    }}
                  >
                    {carte.valeur}
                  </div>

                  <p
                    style={{
                      margin: 0,
                      color: "#6b7280",
                      fontSize: 12,
                    }}
                  >
                    {carte.description}
                  </p>
                </article>
              ))}
            </section>

            <section
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
                gap: 16,
                marginBottom: 24,
              }}
            >
              <article style={styleCarte}>
                <p style={{ color: "#6b7280", marginTop: 0 }}>
                  Valeur d'achat du stock en CDF
                </p>
                <strong style={{ fontSize: 24 }}>
                  {formaterNombre(valeurStockCDF)} CDF
                </strong>
              </article>

              <article style={styleCarte}>
                <p style={{ color: "#6b7280", marginTop: 0 }}>
                  Valeur d'achat du stock en USD
                </p>
                <strong style={{ fontSize: 24 }}>
                  {formaterNombre(valeurStockUSD)} USD
                </strong>
              </article>
            </section>

            <section style={{ ...styleCarte, marginBottom: 24 }}>
              <h2 style={{ marginTop: 0, fontSize: 20 }}>
                ⚠️ Produits nécessitant une attention
              </h2>

              {produitsEnAlerte.length === 0 ? (
                <p style={{ color: "#166534" }}>
                  Aucun produit n'a atteint son seuil d'alerte.
                </p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      minWidth: 550,
                    }}
                  >
                    <thead>
                      <tr style={{ background: "#f9fafb" }}>
                        {["Produit", "Catégorie", "Quantité", "Seuil", "État"].map(
                          (titre) => (
                            <th
                              key={titre}
                              style={{
                                textAlign: "left",
                                padding: 12,
                                borderBottom: "1px solid #e5e7eb",
                              }}
                            >
                              {titre}
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {produitsEnAlerte.map((produit) => (
                        <tr key={produit.id}>
                          <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                            <strong>{produit.nom}</strong>
                          </td>
                          <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                            {produit.categorie || "Non classé"}
                          </td>
                          <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                            {formaterNombre(Number(produit.quantite))}{" "}
                            {produit.unite}
                          </td>
                          <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                            {formaterNombre(Number(produit.seuil_alerte))}
                          </td>
                          <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                            <span
                              style={{
                                padding: "5px 8px",
                                borderRadius: 6,
                                background:
                                  Number(produit.quantite) <= 0
                                    ? "#fee2e2"
                                    : "#fef3c7",
                                color:
                                  Number(produit.quantite) <= 0
                                    ? "#991b1b"
                                    : "#92400e",
                                fontSize: 12,
                                fontWeight: 700,
                              }}
                            >
                              {Number(produit.quantite) <= 0
                                ? "Rupture"
                                : "Stock faible"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section style={styleCarte}>
              <h2 style={{ marginTop: 0, fontSize: 20 }}>
                📋 Derniers mouvements de stock
              </h2>

              {mouvements.length === 0 ? (
                <p style={{ color: "#6b7280" }}>
                  Aucun mouvement de stock enregistré.
                </p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      minWidth: 600,
                    }}
                  >
                    <thead>
                      <tr style={{ background: "#f9fafb" }}>
                        {["Date", "Produit", "Mouvement", "Quantité", "Motif"].map(
                          (titre) => (
                            <th
                              key={titre}
                              style={{
                                textAlign: "left",
                                padding: 12,
                                borderBottom: "1px solid #e5e7eb",
                              }}
                            >
                              {titre}
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {mouvements.map((mouvement) => (
                        <tr key={mouvement.id}>
                          <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                            {formaterDate(mouvement.created_at)}
                          </td>
                          <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                            {nomProduit(mouvement.stock_id)}
                          </td>
                          <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                            {mouvement.type_mouvement}
                          </td>
                          <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                            {formaterNombre(Number(mouvement.quantite))}
                          </td>
                          <td style={{ padding: 12, borderBottom: "1px solid #eee" }}>
                            {mouvement.motif || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <p
              style={{
                marginTop: 20,
                color: "#6b7280",
                fontSize: 12,
                textAlign: "center",
              }}
            >
              JM GESTION · TERRASSE · Les valeurs affichées concernent le stock,
              et non les recettes des ventes.
            </p>
          </>
        )}
      </div>
    </main>
  );
}