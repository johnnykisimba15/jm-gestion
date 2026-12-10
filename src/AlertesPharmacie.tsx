import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Medicament = {
  id: string;
  establishment_id: string;
  code: string | null;
  nom: string;
  dosage: string | null;
  forme: string | null;
  stock_actuel: number;
  stock_minimum: number;
  prix_achat: number;
  prix_vente: number;
};

type Lot = {
  id: string;
  medicament_id: string;
  numero_lot: string;
  date_peremption: string;
  quantite_restante: number;
};

type TypeAlerte =
  | "RUPTURE"
  | "STOCK_FAIBLE"
  | "PERIME"
  | "PEREMPTION_PROCHE";

type Alerte = {
  id: string;
  type: TypeAlerte;
  titre: string;
  description: string;
  date?: string;
  quantite?: number;
  medicamentId: string;
  lotId?: string;
};

type Props = {
  establishmentId: string;
};

const css: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100%",
    padding: 20,
    background: "#f7f7f8",
    color: "#222",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 20,
  },
  title: {
    margin: 0,
    fontSize: 25,
    color: "#191919",
  },
  subtitle: {
    margin: "7px 0 0",
    color: "#666",
    fontSize: 14,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
    gap: 12,
    marginBottom: 20,
  },
  card: {
    background: "#fff",
    border: "1px solid #e8e8e8",
    borderRadius: 12,
    padding: 16,
  },
  cardLabel: {
    color: "#666",
    fontSize: 13,
    marginBottom: 8,
  },
  cardNumber: {
    fontSize: 27,
    fontWeight: 700,
  },
  panel: {
    background: "#fff",
    border: "1px solid #e8e8e8",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  controls: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 16,
  },
  input: {
    minWidth: 180,
    flex: "1 1 180px",
    padding: "10px 12px",
    border: "1px solid #ddd",
    borderRadius: 8,
    background: "#fff",
    color: "#222",
    fontSize: 14,
  },
  button: {
    padding: "10px 14px",
    borderRadius: 8,
    border: 0,
    background: "#c62828",
    color: "#fff",
    fontWeight: 600,
    cursor: "pointer",
  },
  secondaryButton: {
    padding: "10px 14px",
    borderRadius: 8,
    border: "1px solid #ddd",
    background: "#fff",
    color: "#222",
    fontWeight: 600,
    cursor: "pointer",
  },
  tableWrap: {
    overflowX: "auto",
    width: "100%",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: 13,
  },
  th: {
    textAlign: "left",
    padding: "12px 10px",
    background: "#f5f5f5",
    borderBottom: "1px solid #e5e5e5",
    whiteSpace: "nowrap",
  },
  td: {
    padding: "12px 10px",
    borderBottom: "1px solid #eee",
    verticalAlign: "middle",
  },
  badge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 700,
    whiteSpace: "nowrap",
  },
  error: {
    padding: 12,
    borderRadius: 8,
    background: "#fff0f0",
    color: "#a61b1b",
    border: "1px solid #f0cccc",
    marginBottom: 14,
  },
};

function nombre(value: number) {
  return Number(value || 0).toLocaleString("fr-FR");
}

function dateFr(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("fr-FR");
}

function joursAvant(dateValue: string) {
  const aujourdHui = new Date();
  aujourdHui.setHours(0, 0, 0, 0);

  const date = new Date(`${dateValue}T00:00:00`);

  return Math.ceil(
    (date.getTime() - aujourdHui.getTime()) / 86400000,
  );
}

function couleurAlerte(type: TypeAlerte) {
  switch (type) {
    case "RUPTURE":
    case "PERIME":
      return { background: "#fff0f0", color: "#b42318" };

    case "STOCK_FAIBLE":
      return { background: "#fff5df", color: "#8a5700" };

    case "PEREMPTION_PROCHE":
      return { background: "#fff5df", color: "#8a5700" };
  }
}

function libelleAlerte(type: TypeAlerte) {
  switch (type) {
    case "RUPTURE":
      return "RUPTURE DE STOCK";
    case "STOCK_FAIBLE":
      return "STOCK FAIBLE";
    case "PERIME":
      return "LOT PÉRIMÉ";
    case "PEREMPTION_PROCHE":
      return "PÉREMPTION PROCHE";
  }
}

export default function AlertesPharmacie({
  establishmentId,
}: Props) {
  const [medicaments, setMedicaments] = useState<Medicament[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState("TOUTES");
  const [seuilJours, setSeuilJours] = useState("90");

  const charger = useCallback(async () => {
    if (!establishmentId) {
      setErreur("L'identifiant de l'établissement est manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [medicamentsResult, lotsResult] = await Promise.all([
        supabase
          .from("pharmacie_medicaments")
          .select(
            "id, establishment_id, code, nom, dosage, forme, stock_actuel, stock_minimum, prix_achat, prix_vente",
          )
          .eq("establishment_id", establishmentId)
          .eq("actif", true)
          .order("nom"),

        supabase
          .from("pharmacie_lots")
          .select(
            "id, medicament_id, numero_lot, date_peremption, quantite_restante",
          )
          .eq("establishment_id", establishmentId)
          .order("date_peremption"),
      ]);

      if (medicamentsResult.error) throw medicamentsResult.error;
      if (lotsResult.error) throw lotsResult.error;

      setMedicaments((medicamentsResult.data || []) as Medicament[]);
      setLots((lotsResult.data || []) as Lot[]);
    } catch (error) {
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de charger les alertes de la pharmacie.",
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const alertes = useMemo<Alerte[]>(() => {
    const resultat: Alerte[] = [];
    const seuil = Math.max(0, Number(seuilJours) || 0);

    for (const medicament of medicaments) {
      const stock = Number(medicament.stock_actuel || 0);
      const minimum = Number(medicament.stock_minimum || 0);

      if (stock <= 0) {
        resultat.push({
          id: `rupture-${medicament.id}`,
          type: "RUPTURE",
          titre: medicament.nom,
          description: "Aucune unité disponible dans le stock global.",
          quantite: stock,
          medicamentId: medicament.id,
        });
      } else if (stock <= minimum) {
        resultat.push({
          id: `faible-${medicament.id}`,
          type: "STOCK_FAIBLE",
          titre: medicament.nom,
          description: `Stock inférieur ou égal au minimum de ${minimum} unité(s).`,
          quantite: stock,
          medicamentId: medicament.id,
        });
      }
    }

    for (const lot of lots) {
      const quantite = Number(lot.quantite_restante || 0);

      // Les lots vides ne nécessitent pas d'alerte de péremption.
      if (quantite <= 0) continue;

      const jours = joursAvant(lot.date_peremption);
      const medicament = medicaments.find(
        (item) => item.id === lot.medicament_id,
      );

      if (!medicament) continue;

      if (jours < 0) {
        resultat.push({
          id: `perime-${lot.id}`,
          type: "PERIME",
          titre: medicament.nom,
          description: `Lot ${lot.numero_lot} : date de péremption dépassée.`,
          date: lot.date_peremption,
          quantite,
          medicamentId: medicament.id,
          lotId: lot.id,
        });
      } else if (jours <= seuil) {
        resultat.push({
          id: `proche-${lot.id}`,
          type: "PEREMPTION_PROCHE",
          titre: medicament.nom,
          description:
            jours === 0
              ? `Lot ${lot.numero_lot} : péremption aujourd'hui.`
              : `Lot ${lot.numero_lot} : péremption dans ${jours} jour(s).`,
          date: lot.date_peremption,
          quantite,
          medicamentId: medicament.id,
          lotId: lot.id,
        });
      }
    }

    return resultat.sort((a, b) => {
      const priorite: Record<TypeAlerte, number> = {
        PERIME: 0,
        RUPTURE: 1,
        STOCK_FAIBLE: 2,
        PEREMPTION_PROCHE: 3,
      };

      return priorite[a.type] - priorite[b.type];
    });
  }, [medicaments, lots, seuilJours]);

  const alertesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLowerCase();

    return alertes.filter((alerte) => {
      const correspondType =
        filtre === "TOUTES" || alerte.type === filtre;

      const correspondRecherche =
        !terme ||
        `${alerte.titre} ${alerte.description}`
          .toLowerCase()
          .includes(terme);

      return correspondType && correspondRecherche;
    });
  }, [alertes, filtre, recherche]);

  const ruptures = alertes.filter((a) => a.type === "RUPTURE").length;
  const stocksFaibles = alertes.filter(
    (a) => a.type === "STOCK_FAIBLE",
  ).length;
  const perimes = alertes.filter((a) => a.type === "PERIME").length;
  const proches = alertes.filter(
    (a) => a.type === "PEREMPTION_PROCHE",
  ).length;

  function exporterCSV() {
    const cellules = [
      [
        "Type",
        "Médicament",
        "Description",
        "Quantité",
        "Date de péremption",
        "ID médicament",
        "ID lot",
      ],
      ...alertesFiltrees.map((alerte) => [
        libelleAlerte(alerte.type),
        alerte.titre,
        alerte.description,
        String(alerte.quantite ?? ""),
        alerte.date || "",
        alerte.medicamentId,
        alerte.lotId || "",
      ]),
    ];

    const csv = cellules
      .map((ligne) =>
        ligne
          .map(
            (cellule) =>
              `"${String(cellule).replace(/"/g, '""')}"`,
          )
          .join(";"),
      )
      .join("\r\n");

    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const lien = document.createElement("a");

    lien.href = url;
    lien.download = "alertes-pharmacie.csv";
    lien.click();

    URL.revokeObjectURL(url);
  }

  return (
    <div style={css.page}>
      <div style={css.header}>
        <div>
          <h1 style={css.title}>Alertes de la pharmacie</h1>
          <p style={css.subtitle}>
            Surveillez les ruptures, les stocks faibles et les dates de péremption.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <button
            type="button"
            style={css.secondaryButton}
            onClick={() => window.print()}
          >
            Imprimer
          </button>

          <button
            type="button"
            style={css.secondaryButton}
            onClick={exporterCSV}
          >
            Exporter CSV
          </button>

          <button
            type="button"
            style={css.button}
            onClick={() => void charger()}
          >
            Actualiser
          </button>
        </div>
      </div>

      {erreur && (
        <div role="alert" style={css.error}>
          {erreur}
        </div>
      )}

      <div style={css.grid}>
        <div style={css.card}>
          <div style={css.cardLabel}>Ruptures de stock</div>
          <div style={{ ...css.cardNumber, color: "#b42318" }}>
            {nombre(ruptures)}
          </div>
        </div>

        <div style={css.card}>
          <div style={css.cardLabel}>Stocks faibles</div>
          <div style={{ ...css.cardNumber, color: "#a56600" }}>
            {nombre(stocksFaibles)}
          </div>
        </div>

        <div style={css.card}>
          <div style={css.cardLabel}>Lots périmés en stock</div>
          <div style={{ ...css.cardNumber, color: "#b42318" }}>
            {nombre(perimes)}
          </div>
        </div>

        <div style={css.card}>
          <div style={css.cardLabel}>Péremption proche</div>
          <div style={{ ...css.cardNumber, color: "#a56600" }}>
            {nombre(proches)}
          </div>
        </div>

        <div style={css.card}>
          <div style={css.cardLabel}>Total des alertes</div>
          <div style={css.cardNumber}>{nombre(alertes.length)}</div>
        </div>
      </div>

      <section style={css.panel}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>
          Liste des alertes
        </h2>

        <div style={css.controls}>
          <input
            style={css.input}
            value={recherche}
            onChange={(event) => setRecherche(event.target.value)}
            placeholder="Rechercher un médicament ou un lot..."
          />

          <select
            style={css.input}
            value={filtre}
            onChange={(event) => setFiltre(event.target.value)}
            aria-label="Filtrer les alertes"
          >
            <option value="TOUTES">Toutes les alertes</option>
            <option value="RUPTURE">Ruptures de stock</option>
            <option value="STOCK_FAIBLE">Stocks faibles</option>
            <option value="PERIME">Lots périmés</option>
            <option value="PEREMPTION_PROCHE">Péremption proche</option>
          </select>

          <select
            style={css.input}
            value={seuilJours}
            onChange={(event) => setSeuilJours(event.target.value)}
            aria-label="Seuil de péremption"
          >
            <option value="30">Péremption sous 30 jours</option>
            <option value="60">Péremption sous 60 jours</option>
            <option value="90">Péremption sous 90 jours</option>
            <option value="180">Péremption sous 180 jours</option>
          </select>
        </div>

        {chargement ? (
          <p>Chargement des alertes...</p>
        ) : (
          <div style={css.tableWrap}>
            <table style={css.table}>
              <thead>
                <tr>
                  <th style={css.th}>Priorité</th>
                  <th style={css.th}>Médicament</th>
                  <th style={css.th}>Détails</th>
                  <th style={css.th}>Quantité</th>
                  <th style={css.th}>Péremption</th>
                </tr>
              </thead>

              <tbody>
                {alertesFiltrees.map((alerte) => {
                  const couleurs = couleurAlerte(alerte.type);

                  return (
                    <tr key={alerte.id}>
                      <td style={css.td}>
                        <span
                          style={{
                            ...css.badge,
                            background: couleurs.background,
                            color: couleurs.color,
                          }}
                        >
                          {libelleAlerte(alerte.type)}
                        </span>
                      </td>

                      <td style={css.td}>
                        <strong>{alerte.titre}</strong>
                      </td>

                      <td style={css.td}>{alerte.description}</td>

                      <td style={css.td}>
                        {alerte.quantite === undefined
                          ? "—"
                          : nombre(alerte.quantite)}
                      </td>

                      <td style={css.td}>
                        {alerte.date ? dateFr(alerte.date) : "—"}
                      </td>
                    </tr>
                  );
                })}

                {alertesFiltrees.length === 0 && (
                  <tr>
                    <td style={css.td} colSpan={5}>
                      Aucune alerte correspondant à ces critères.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p style={{ color: "#666", fontSize: 12 }}>
        Ces alertes sont calculées à partir des données enregistrées dans
        Supabase lorsque tu actualises la page. Elles ne déclenchent pas encore
        de SMS ou de notifications automatiques en arrière-plan.
      </p>
    </div>
  );
}