
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Deduction = {
  id: string;
  etablissement_id: string;
  commande_id: string;
  commande_ligne_id: string;
  recette_ingredient_id: string;
  stock_id: string;
  quantite_deduite: number;
  created_at: string;
};

type Commande = {
  id: string;
  numero_commande: string;
  statut: string;
  date_commande: string;
};

type LigneCommande = {
  id: string;
  nom_article: string;
  quantite: number;
};

type IngredientStock = {
  id: string;
  nom: string;
  unite: string;
  quantite: number;
};

type HistoriqueLigne = {
  deduction: Deduction;
  commande?: Commande;
  ligne?: LigneCommande;
  ingredient?: IngredientStock;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

const styles = {
  page: {
    padding: "24px",
    color: "#222",
    background: "#f7f7f8",
    minHeight: "100%",
    fontFamily: "Arial, sans-serif",
  } as React.CSSProperties,
  button: {
    border: "none",
    borderRadius: "8px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 600,
  } as React.CSSProperties,
  input: {
    padding: "10px 12px",
    border: "1px solid #ddd",
    borderRadius: "8px",
    background: "#fff",
    width: "100%",
    boxSizing: "border-box" as const,
  },
  card: {
    background: "#fff",
    padding: "18px",
    borderRadius: "12px",
    border: "1px solid #eee",
  } as React.CSSProperties,
};

function formatDate(value?: string) {
  if (!value) return "—";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatQuantity(value: number | string | null | undefined) {
  const number = Number(value ?? 0);

  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 3,
  }).format(Number.isFinite(number) ? number : 0);
}

export default function RestaurantIngredientsDeduits({
  establishmentId,
  onBack,
}: Props) {
  const [historique, setHistorique] = useState<HistoriqueLigne[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recherche, setRecherche] = useState("");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");

  const chargerHistorique = useCallback(async () => {
    if (!establishmentId) {
      setHistorique([]);
      setError("Aucun établissement sélectionné.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { data: deductions, error: deductionError } = await supabase
        .from("restaurant_ingredients_deduits")
        .select(
          "id, etablissement_id, commande_id, commande_ligne_id, recette_ingredient_id, stock_id, quantite_deduite, created_at"
        )
        .eq("etablissement_id", establishmentId)
        .order("created_at", { ascending: false });

      if (deductionError) throw deductionError;

      const lignesDeduites = (deductions ?? []) as Deduction[];

      if (lignesDeduites.length === 0) {
        setHistorique([]);
        return;
      }

      const commandeIds = [
        ...new Set(lignesDeduites.map((item) => item.commande_id)),
      ];
      const ligneIds = [
        ...new Set(lignesDeduites.map((item) => item.commande_ligne_id)),
      ];
      const stockIds = [
        ...new Set(lignesDeduites.map((item) => item.stock_id)),
      ];

      const [commandesResult, lignesResult, stockResult] =
        await Promise.all([
          supabase
            .from("restaurant_commandes")
            .select("id, numero_commande, statut, date_commande")
            .eq("etablissement_id", establishmentId)
            .in("id", commandeIds),

          supabase
            .from("restaurant_commande_lignes")
            .select("id, nom_article, quantite")
            .in("id", ligneIds),

          supabase
            .from("stock")
            .select("id, nom, unite, quantite")
            .eq("etablissement_id", establishmentId)
            .in("id", stockIds),
        ]);

      if (commandesResult.error) throw commandesResult.error;
      if (lignesResult.error) throw lignesResult.error;
      if (stockResult.error) throw stockResult.error;

      const commandes = (commandesResult.data ?? []) as Commande[];
      const lignes = (lignesResult.data ?? []) as LigneCommande[];
      const ingredients = (stockResult.data ?? []) as IngredientStock[];

      const commandesMap = new Map(
        commandes.map((item) => [item.id, item])
      );
      const lignesMap = new Map(lignes.map((item) => [item.id, item]));
      const stockMap = new Map(ingredients.map((item) => [item.id, item]));

      const resultat: HistoriqueLigne[] = lignesDeduites.map(
        (deduction) => ({
          deduction,
          commande: commandesMap.get(deduction.commande_id),
          ligne: lignesMap.get(deduction.commande_ligne_id),
          ingredient: stockMap.get(deduction.stock_id),
        })
      );

      setHistorique(resultat);
    } catch (err) {
      console.error("Erreur historique des déductions :", err);
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger l'historique des déductions."
      );
    } finally {
      setLoading(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerHistorique();
  }, [chargerHistorique]);

  const historiqueFiltre = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");

    return historique.filter(({ deduction, commande, ligne, ingredient }) => {
      const texte = [
        commande?.numero_commande,
        commande?.statut,
        ligne?.nom_article,
        ingredient?.nom,
        ingredient?.unite,
        deduction.stock_id,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("fr");

      if (terme && !texte.includes(terme)) return false;

      const date = new Date(deduction.created_at);
      if (dateDebut) {
        const debut = new Date(`${dateDebut}T00:00:00`);
        if (date < debut) return false;
      }

      if (dateFin) {
        const fin = new Date(`${dateFin}T23:59:59.999`);
        if (date > fin) return false;
      }

      return true;
    });
  }, [historique, recherche, dateDebut, dateFin]);

  const quantiteTotale = historiqueFiltre.reduce(
    (total, item) => total + Number(item.deduction.quantite_deduite || 0),
    0
  );

  const nombreCommandes = new Set(
    historiqueFiltre.map((item) => item.deduction.commande_id)
  ).size;

  return (
    <div style={styles.page}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          marginBottom: "22px",
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: "26px", color: "#b91c1c" }}>
            Historique des déductions de stock
          </h1>
          <p style={{ color: "#666", marginBottom: 0 }}>
            Suivi des ingrédients consommés pendant la préparation des commandes.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => window.print()}
            style={{
              ...styles.button,
              background: "#222",
              color: "#fff",
            }}
          >
            Imprimer
          </button>

          <button
            type="button"
            onClick={() => void chargerHistorique()}
            disabled={loading}
            style={{
              ...styles.button,
              background: "#b91c1c",
              color: "#fff",
              opacity: loading ? 0.6 : 1,
            }}
          >
            Actualiser
          </button>

          <button
            type="button"
            onClick={onBack}
            style={{
              ...styles.button,
              background: "#e5e5e5",
              color: "#222",
            }}
          >
            Retour
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: "14px",
            borderRadius: "8px",
            background: "#fee2e2",
            color: "#991b1b",
            marginBottom: "18px",
          }}
        >
          <strong>Erreur :</strong> {error}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "14px",
          marginBottom: "20px",
        }}
      >
        <div style={styles.card}>
          <div style={{ color: "#666", fontSize: "13px" }}>
            Nombre de déductions
          </div>
          <div style={{ fontSize: "28px", fontWeight: 700, marginTop: "8px" }}>
            {historiqueFiltre.length}
          </div>
        </div>

        <div style={styles.card}>
          <div style={{ color: "#666", fontSize: "13px" }}>
            Commandes concernées
          </div>
          <div style={{ fontSize: "28px", fontWeight: 700, marginTop: "8px" }}>
            {nombreCommandes}
          </div>
        </div>

        <div style={styles.card}>
          <div style={{ color: "#666", fontSize: "13px" }}>
            Quantité totale déduite
          </div>
          <div
            style={{
              fontSize: "28px",
              fontWeight: 700,
              color: "#b91c1c",
              marginTop: "8px",
            }}
          >
            {formatQuantity(quantiteTotale)}
          </div>
          <div style={{ color: "#777", fontSize: "12px", marginTop: "5px" }}>
            Somme des quantités, toutes unités confondues
          </div>
        </div>
      </div>

      <div
        style={{
          ...styles.card,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: "14px",
          marginBottom: "20px",
        }}
      >
        <div>
          <label
            htmlFor="recherche-deduction"
            style={{ display: "block", marginBottom: "7px", fontWeight: 600 }}
          >
            Rechercher
          </label>
          <input
            id="recherche-deduction"
            value={recherche}
            onChange={(event) => setRecherche(event.target.value)}
            placeholder="Commande, plat, ingrédient..."
            style={styles.input}
          />
        </div>

        <div>
          <label
            htmlFor="date-debut-deduction"
            style={{ display: "block", marginBottom: "7px", fontWeight: 600 }}
          >
            Date de début
          </label>
          <input
            id="date-debut-deduction"
            type="date"
            value={dateDebut}
            onChange={(event) => setDateDebut(event.target.value)}
            style={styles.input}
          />
        </div>

        <div>
          <label
            htmlFor="date-fin-deduction"
            style={{ display: "block", marginBottom: "7px", fontWeight: 600 }}
          >
            Date de fin
          </label>
          <input
            id="date-fin-deduction"
            type="date"
            value={dateFin}
            min={dateDebut || undefined}
            onChange={(event) => setDateFin(event.target.value)}
            style={styles.input}
          />
        </div>

        <div style={{ display: "flex", alignItems: "end" }}>
          <button
            type="button"
            onClick={() => {
              setRecherche("");
              setDateDebut("");
              setDateFin("");
            }}
            style={{
              ...styles.button,
              background: "#f3f4f6",
              color: "#333",
              width: "100%",
            }}
          >
            Effacer les filtres
          </button>
        </div>
      </div>

      <div
        style={{
          ...styles.card,
          padding: 0,
          overflowX: "auto",
        }}
      >
        {loading ? (
          <div style={{ padding: "28px", textAlign: "center" }}>
            Chargement de l'historique...
          </div>
        ) : historiqueFiltre.length === 0 ? (
          <div style={{ padding: "35px", textAlign: "center", color: "#666" }}>
            <div style={{ fontSize: "32px", marginBottom: "10px" }}>📦</div>
            <strong>Aucune déduction trouvée</strong>
            <p style={{ marginBottom: 0 }}>
              Les déductions apparaîtront ici lorsque des ingrédients auront été
              retirés du stock lors de la préparation des commandes.
            </p>
          </div>
        ) : (
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              minWidth: "850px",
              fontSize: "14px",
            }}
          >
            <thead>
              <tr style={{ background: "#292929", color: "#fff" }}>
                {[
                  "Date",
                  "N° commande",
                  "Article commandé",
                  "Ingrédient déduit",
                  "Quantité déduite",
                  "Stock actuel",
                  "Statut commande",
                ].map((titre) => (
                  <th
                    key={titre}
                    style={{
                      padding: "14px 12px",
                      textAlign: "left",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {titre}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {historiqueFiltre.map(
                ({ deduction, commande, ligne, ingredient }, index) => (
                  <tr
                    key={deduction.id}
                    style={{
                      background: index % 2 === 0 ? "#fff" : "#fafafa",
                      borderBottom: "1px solid #eee",
                    }}
                  >
                    <td style={{ padding: "13px 12px", whiteSpace: "nowrap" }}>
                      {formatDate(deduction.created_at)}
                    </td>
                    <td style={{ padding: "13px 12px", fontWeight: 700 }}>
                      {commande?.numero_commande || "Commande indisponible"}
                    </td>
                    <td style={{ padding: "13px 12px" }}>
                      {ligne?.nom_article || "Article indisponible"}
                    </td>
                    <td style={{ padding: "13px 12px" }}>
                      {ingredient?.nom || "Ingrédient indisponible"}
                    </td>
                    <td
                      style={{
                        padding: "13px 12px",
                        color: "#b91c1c",
                        fontWeight: 700,
                      }}
                    >
                      {formatQuantity(deduction.quantite_deduite)}{" "}
                      {ingredient?.unite || ""}
                    </td>
                    <td style={{ padding: "13px 12px" }}>
                      {ingredient
                        ? `${formatQuantity(ingredient.quantite)} ${ingredient.unite}`
                        : "Indisponible"}
                    </td>
                    <td style={{ padding: "13px 12px" }}>
                      {commande?.statut || "Inconnu"}
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        )}
      </div>

      <p style={{ fontSize: "12px", color: "#777", marginTop: "14px" }}>
        Cet historique est consultatif. Il ne modifie ni les commandes, ni les
        recettes, ni les quantités de stock.
      </p>

      <style>
        {`
          @media print {
            body {
              background: white !important;
            }
            button, input, label {
              display: none !important;
            }
            div {
              break-inside: avoid;
            }
          }
        `}
      </style>
    </div>
  );
}
