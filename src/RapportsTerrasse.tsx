
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { CSSProperties } from "react";
import { supabase } from "./lib/supabaseClient";

type Props = {
  establishmentId: string;
  onBack: () => void;
};

type Devise = "CDF" | "USD";

type Vente = {
  id: string;
  numero_vente: string | null;
  nom_client: string | null;
  date_vente: string;
  montant_total: number | string;
  montant_paye: number | string;
  devise: string;
  statut: string;
  mode_paiement: string | null;
};

type Depense = {
  id: string;
  libelle: string;
  categorie: string | null;
  montant: number | string;
  devise: string;
  date_depense: string;
  statut: string;
};

type StatistiqueDevise = {
  montantVentes: number;
  montantEncaisse: number;
  soldeRestant: number;
  depensesValidees: number;
  resultat: number;
  nombreVentes: number;
  nombreVentesAvecPaiement: number;
  nombreDepenses: number;
};

const styles: Record<string, CSSProperties> = {
  page: {
    padding: 20,
    background: "var(--background, #f7f7f8)",
    color: "#18181b",
    minHeight: "100%",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
    marginBottom: 20,
  },
  button: {
    border: "1px solid #d4d4d8",
    borderRadius: 8,
    padding: "10px 14px",
    cursor: "pointer",
    background: "white",
    color: "#18181b",
    fontWeight: 600,
  },
  primary: {
    background: "#8f1d1d",
    color: "white",
    border: "1px solid #8f1d1d",
    borderRadius: 8,
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
  },
  filters: {
    display: "flex",
    flexWrap: "wrap",
    gap: 12,
    alignItems: "end",
    padding: 16,
    background: "white",
    border: "1px solid #e4e4e7",
    borderRadius: 12,
    marginBottom: 18,
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    minWidth: 150,
    flex: "1 1 150px",
  },
  input: {
    padding: 10,
    border: "1px solid #d4d4d8",
    borderRadius: 8,
    background: "white",
    color: "#18181b",
    minWidth: 0,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 12,
    marginBottom: 18,
  },
  card: {
    background: "white",
    border: "1px solid #e4e4e7",
    borderRadius: 10,
    padding: 15,
    minWidth: 0,
  },
  section: {
    background: "white",
    border: "1px solid #e4e4e7",
    borderRadius: 10,
    padding: 16,
    marginBottom: 16,
    overflowX: "auto",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 700,
    fontSize: 12,
  },
  th: {
    textAlign: "left",
    padding: "10px 8px",
    borderBottom: "2px solid #d4d4d8",
    background: "#f4f4f5",
    whiteSpace: "nowrap",
    fontWeight: 700,
  },
  td: {
    padding: "9px 8px",
    borderBottom: "1px solid #e4e4e7",
    verticalAlign: "top",
  },
};

function montant(value: number | string | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function formatMoney(value: number, devise: string): string {
  return (
    new Intl.NumberFormat("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value) + ` ${devise}`
  );
}

function formatDate(value: string): string {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("fr-FR");
}

function formatDateTime(value: string): string {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("fr-FR");
}

function dateLocaleISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function libelleStatut(statut: string): string {
  const statuts: Record<string, string> = {
    payee: "Payée",
    en_attente: "En attente",
    partiellement_payee: "Partiellement payée",
    annulee: "Annulée",
    validee: "Validée",
    refusee: "Refusée",
    en_cours: "En cours",
  };

  return statuts[statut] || statut || "Non renseigné";
}

function libellePaiement(mode: string | null): string {
  if (!mode) return "Non renseigné";

  const modes: Record<string, string> = {
    especes: "Espèces",
    mobile_money: "Mobile Money",
    mpesa: "M-Pesa",
    airtel_money: "Airtel Money",
    orange_money: "Orange Money",
    carte: "Carte",
    virement: "Virement",
    virement_bancaire: "Virement bancaire",
    autre: "Autre",
  };

  return modes[mode.toLowerCase()] || mode;
}

function creerStatistique(): StatistiqueDevise {
  return {
    montantVentes: 0,
    montantEncaisse: 0,
    soldeRestant: 0,
    depensesValidees: 0,
    resultat: 0,
    nombreVentes: 0,
    nombreVentesAvecPaiement: 0,
    nombreDepenses: 0,
  };
}

export default function RapportsTerrasse({
  establishmentId,
  onBack,
}: Props) {
  const today = dateLocaleISO(new Date());

  const firstDay = dateLocaleISO(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );

  const [dateDebut, setDateDebut] = useState(firstDay);
  const [dateFin, setDateFin] = useState(today);

  const [ventes, setVentes] = useState<Vente[]>([]);
  const [depenses, setDepenses] = useState<Depense[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const chargerRapport = useCallback(async () => {
    if (!establishmentId) {
      setError("Aucun établissement sélectionné.");
      setLoading(false);
      return;
    }

    if (dateDebut > dateFin) {
      setError("La date de début doit précéder la date de fin.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const debutISO = `${dateDebut}T00:00:00`;

      const lendemain = new Date(`${dateFin}T00:00:00`);
      lendemain.setDate(lendemain.getDate() + 1);

      const finExclusive = `${dateLocaleISO(lendemain)}T00:00:00`;

      const [ventesResult, depensesResult] = await Promise.all([
        supabase
          .from("terrasse_ventes")
          .select(
            "id,numero_vente,nom_client,date_vente,montant_total,montant_paye,devise,statut,mode_paiement",
          )
          .eq("etablissement_id", establishmentId)
          .gte("date_vente", debutISO)
          .lt("date_vente", finExclusive)
          .order("date_vente", { ascending: false }),

        supabase
          .from("terrasse_depenses")
          .select(
            "id,libelle,categorie,montant,devise,date_depense,statut",
          )
          .eq("etablissement_id", establishmentId)
          .gte("date_depense", debutISO)
          .lt("date_depense", finExclusive)
          .order("date_depense", { ascending: false }),
      ]);

      if (ventesResult.error) throw ventesResult.error;
      if (depensesResult.error) throw depensesResult.error;

      setVentes((ventesResult.data ?? []) as Vente[]);
      setDepenses((depensesResult.data ?? []) as Depense[]);
    } catch (e) {
      console.error("Erreur de chargement du rapport Terrasse :", e);

      setError(
        e instanceof Error
          ? e.message
          : "Impossible de charger les rapports. Vérifiez les accès et la connexion.",
      );
    } finally {
      setLoading(false);
    }
  }, [establishmentId, dateDebut, dateFin]);

  useEffect(() => {
    void chargerRapport();
  }, [chargerRapport]);

  const stats = useMemo(() => {
    const resultat: Record<Devise, StatistiqueDevise> = {
      CDF: creerStatistique(),
      USD: creerStatistique(),
    };

    for (const vente of ventes) {
      const devise = vente.devise?.toUpperCase() as Devise;

      if (devise !== "CDF" && devise !== "USD") continue;
      if (vente.statut === "annulee") continue;

      const total = montant(vente.montant_total);
      const paye = Math.min(
        total,
        Math.max(0, montant(vente.montant_paye)),
      );

      resultat[devise].montantVentes += total;
      resultat[devise].montantEncaisse += paye;
      resultat[devise].soldeRestant += Math.max(0, total - paye);
      resultat[devise].nombreVentes += 1;

      if (paye > 0) {
        resultat[devise].nombreVentesAvecPaiement += 1;
      }
    }

    for (const depense of depenses) {
      const devise = depense.devise?.toUpperCase() as Devise;

      if (devise !== "CDF" && devise !== "USD") continue;
      if (depense.statut !== "validee") continue;

      resultat[devise].depensesValidees += montant(depense.montant);
      resultat[devise].nombreDepenses += 1;
    }

    for (const devise of ["CDF", "USD"] as Devise[]) {
      resultat[devise].resultat =
        resultat[devise].montantEncaisse -
        resultat[devise].depensesValidees;
    }

    return resultat;
  }, [ventes, depenses]);

  const ventesActives = useMemo(
    () => ventes.filter((vente) => vente.statut !== "annulee"),
    [ventes],
  );

  const ventesAnnulees = useMemo(
    () => ventes.filter((vente) => vente.statut === "annulee"),
    [ventes],
  );

    const dateEdition = new Date().toLocaleString("fr-FR");

  function exporterCSV() {
    const rows: string[][] = [
      [
        "TYPE",
        "DATE",
        "REFERENCE",
        "CLIENT / LIBELLE",
        "DEVISE",
        "MONTANT TOTAL",
        "MONTANT ENCAISSE",
        "SOLDE",
        "STATUT",
      ],

      ...ventes.map((v) => {
        const total = montant(v.montant_total);
        const paye = Math.min(
          total,
          Math.max(0, montant(v.montant_paye)),
        );

        return [
          "Vente",
          formatDateTime(v.date_vente),
          v.numero_vente ?? v.id,
          v.nom_client ?? "Client comptoir",
          v.devise,
          String(total),
          String(v.statut === "annulee" ? 0 : paye),
          String(
            v.statut === "annulee" ? 0 : Math.max(0, total - paye),
          ),
          libelleStatut(v.statut),
        ];
      }),

      ...depenses.map((d) => [
        "Dépense",
        formatDateTime(d.date_depense),
        d.id,
        d.libelle,
        d.devise,
        String(montant(d.montant)),
        d.statut === "validee" ? String(montant(d.montant)) : "0",
        "",
        libelleStatut(d.statut),
      ]),
    ];

    const csv = rows
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(";"),
      )
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `rapport-terrasse-${dateDebut}-${dateFin}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);

    setSuccess("Le rapport CSV a été exporté.");
  }

  function imprimer() {
    window.print();
  }

  return (
    <div style={styles.page}>
      <style>{`
        @page {
          size: A4 landscape;
          margin: 12mm;
        }

        @media print {
          html,
          body {
            background: #ffffff !important;
            color: #111827 !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          body * {
            visibility: hidden !important;
          }

          .terrasse-print-root,
          .terrasse-print-root * {
            visibility: visible !important;
          }

          .terrasse-print-root {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #111827 !important;
            font-family: Arial, sans-serif !important;
          }

          .terrasse-no-print {
            display: none !important;
          }

          .terrasse-print-header {
            display: block !important;
            margin-bottom: 18px !important;
            padding-bottom: 12px !important;
            border-bottom: 2px solid #8f1d1d !important;
          }

          .terrasse-print-header h1 {
            font-size: 21pt !important;
            margin: 0 0 5px !important;
            color: #8f1d1d !important;
          }

          .terrasse-print-header p {
            margin: 3px 0 !important;
            font-size: 9pt !important;
          }

          .terrasse-print-title {
            font-size: 14pt !important;
            margin: 14px 0 5px !important;
          }

          .terrasse-print-root h3 {
            font-size: 11pt !important;
            margin: 0 0 10px !important;
            color: #18181b !important;
          }

          .terrasse-print-root p {
            font-size: 9pt !important;
          }

          .terrasse-print-grid {
            display: grid !important;
            grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
            gap: 8px !important;
            margin-bottom: 14px !important;
          }

          .terrasse-print-card {
            border: 1px solid #d4d4d8 !important;
            border-radius: 5px !important;
            padding: 9px !important;
            background: #ffffff !important;
            break-inside: avoid !important;
          }

          .terrasse-print-section {
            border: 1px solid #d4d4d8 !important;
            border-radius: 5px !important;
            padding: 10px !important;
            margin-bottom: 12px !important;
            background: #ffffff !important;
            overflow: visible !important;
          }

          .terrasse-print-root table {
            width: 100% !important;
            min-width: 0 !important;
            border-collapse: collapse !important;
            table-layout: auto !important;
            font-size: 8pt !important;
          }

          .terrasse-print-root thead {
            display: table-header-group !important;
          }

          .terrasse-print-root tfoot {
            display: table-footer-group !important;
          }

          .terrasse-print-root tr {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }

          .terrasse-print-root th {
            background: #eeeeee !important;
            color: #111827 !important;
            border: 1px solid #cbd5e1 !important;
            padding: 6px 5px !important;
            white-space: normal !important;
            font-size: 8pt !important;
          }

          .terrasse-print-root td {
            border: 1px solid #d4d4d8 !important;
            padding: 5px !important;
            font-size: 8pt !important;
            overflow-wrap: anywhere !important;
          }

          .terrasse-print-root .no-print-overflow {
            overflow: visible !important;
          }

          .terrasse-print-footer {
            display: block !important;
            border-top: 1px solid #d4d4d8 !important;
            padding-top: 7px !important;
            margin-top: 15px !important;
            font-size: 8pt !important;
            color: #52525b !important;
          }

          .terrasse-print-root button,
          .terrasse-print-root input {
            display: none !important;
          }
        }

        @media screen {
          .terrasse-print-header,
          .terrasse-print-footer {
            display: none;
          }
        }
      `}</style>

      <div style={styles.header} className="terrasse-no-print">
        <div>
          <div
            style={{
              color: "#8f1d1d",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 1,
              marginBottom: 5,
            }}
          >
            JM GESTION · TERRASSE
          </div>

          <h2 style={{ margin: "0 0 6px", fontSize: 24 }}>
            Rapports de la Terrasse
          </h2>

          <div style={{ color: "#71717a", fontSize: 13 }}>
            Analyse des ventes, encaissements et dépenses.
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            style={styles.button}
            onClick={onBack}
          >
            ← Retour
          </button>

          <button
            type="button"
            style={styles.button}
            onClick={exporterCSV}
          >
            Exporter CSV
          </button>

          <button
            type="button"
            style={styles.primary}
            onClick={imprimer}
            disabled={loading}
          >
            Imprimer le rapport
          </button>
        </div>
      </div>

      <div style={styles.filters} className="terrasse-no-print">
        <label style={styles.field}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>
            Date de début
          </span>

          <input
            style={styles.input}
            type="date"
            value={dateDebut}
            max={dateFin}
            onChange={(e) => setDateDebut(e.target.value)}
          />
        </label>

        <label style={styles.field}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>
            Date de fin
          </span>

          <input
            style={styles.input}
            type="date"
            value={dateFin}
            min={dateDebut}
            onChange={(e) => setDateFin(e.target.value)}
          />
        </label>

        <button
          type="button"
          style={styles.primary}
          onClick={() => void chargerRapport()}
          disabled={loading}
        >
          {loading ? "Chargement..." : "Actualiser le rapport"}
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="terrasse-no-print"
          style={{
            padding: 12,
            marginBottom: 16,
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            borderRadius: 8,
          }}
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="terrasse-no-print"
          style={{
            padding: 12,
            marginBottom: 16,
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            color: "#166534",
            borderRadius: 8,
          }}
        >
          {success}
        </div>
      )}

      <div className="terrasse-print-root">
        <header className="terrasse-print-header">
          <h1>JM GESTION</h1>
          <p>
            <strong>GESTION TERRASSE</strong> · Rapport financier
          </p>
          <p>
            Période du <strong>{formatDate(dateDebut)}</strong> au{" "}
            <strong>{formatDate(dateFin)}</strong>
          </p>
          <p>Document édité le : {dateEdition}</p>
        </header>

        <div style={{ marginBottom: 14 }}>
          <h2
            className="terrasse-print-title"
            style={{ margin: "0 0 5px", fontSize: 19 }}
          >
            Rapport financier de la terrasse
          </h2>

          <div style={{ color: "#71717a", fontSize: 12 }}>
            Période : {formatDate(dateDebut)} au {formatDate(dateFin)}
          </div>
        </div>

        {loading ? (
          <div style={styles.card}>
            Chargement des données du rapport...
          </div>
        ) : (
          <>
            <section
              style={styles.grid}
              className="terrasse-print-grid"
            >
              <div
                style={styles.card}
                className="terrasse-print-card"
              >
                <div style={{ color: "#71717a", fontSize: 12 }}>
                  Ventes enregistrées
                </div>

                <h3 style={{ margin: "10px 0 5px", fontSize: 20 }}>
                  {ventesActives.length}
                </h3>

                <div style={{ fontSize: 12, color: "#71717a" }}>
                  {ventesAnnulees.length} vente(s) annulée(s), exclue(s)
                  des calculs.
                </div>
              </div>

              <div
                style={styles.card}
                className="terrasse-print-card"
              >
                <div style={{ color: "#71717a", fontSize: 12 }}>
                  Montants encaissés
                </div>

                <h3 style={{ margin: "10px 0 5px", fontSize: 17 }}>
                  {formatMoney(stats.CDF.montantEncaisse, "CDF")}
                </h3>

                <div style={{ fontSize: 13 }}>
                  {formatMoney(stats.USD.montantEncaisse, "USD")}
                </div>
              </div>

              <div
                style={styles.card}
                className="terrasse-print-card"
              >
                <div style={{ color: "#71717a", fontSize: 12 }}>
                  Soldes restant à payer
                </div>

                <h3 style={{ margin: "10px 0 5px", fontSize: 17 }}>
                  {formatMoney(stats.CDF.soldeRestant, "CDF")}
                </h3>

                <div style={{ fontSize: 13 }}>
                  {formatMoney(stats.USD.soldeRestant, "USD")}
                </div>
              </div>

              <div
                style={styles.card}
                className="terrasse-print-card"
              >
                <div style={{ color: "#71717a", fontSize: 12 }}>
                  Dépenses validées
                </div>

                <h3 style={{ margin: "10px 0 5px", fontSize: 17 }}>
                  {formatMoney(stats.CDF.depensesValidees, "CDF")}
                </h3>

                <div style={{ fontSize: 13 }}>
                  {formatMoney(stats.USD.depensesValidees, "USD")}
                </div>
              </div>
            </section>

            <section
              style={styles.section}
              className="terrasse-print-section no-print-overflow"
            >
              <h3>1. Synthèse financière</h3>

              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Indicateur</th>
                    <th style={styles.th}>CDF</th>
                    <th style={styles.th}>USD</th>
                  </tr>
                </thead>

                <tbody>
                  <tr>
                    <td style={styles.td}>Montant total des ventes</td>
                    <td style={styles.td}>
                      {formatMoney(stats.CDF.montantVentes, "CDF")}
                    </td>
                    <td style={styles.td}>
                      {formatMoney(stats.USD.montantVentes, "USD")}
                    </td>
                  </tr>

                  <tr>
                    <td style={styles.td}>Montant encaissé</td>
                    <td style={styles.td}>
                      {formatMoney(stats.CDF.montantEncaisse, "CDF")}
                    </td>
                    <td style={styles.td}>
                      {formatMoney(stats.USD.montantEncaisse, "USD")}
                    </td>
                  </tr>

                  <tr>
                    <td style={styles.td}>Solde restant à payer</td>
                    <td style={styles.td}>
                      {formatMoney(stats.CDF.soldeRestant, "CDF")}
                    </td>
                    <td style={styles.td}>
                      {formatMoney(stats.USD.soldeRestant, "USD")}
                    </td>
                  </tr>

                  <tr>
                    <td style={styles.td}>Dépenses validées</td>
                    <td style={styles.td}>
                      {formatMoney(stats.CDF.depensesValidees, "CDF")}
                    </td>
                    <td style={styles.td}>
                      {formatMoney(stats.USD.depensesValidees, "USD")}
                    </td>
                  </tr>

                  <tr>
                    <td style={{ ...styles.td, fontWeight: 700 }}>
                      Différence encaissé − dépenses
                    </td>
                    <td style={{ ...styles.td, fontWeight: 700 }}>
                      {formatMoney(stats.CDF.resultat, "CDF")}
                    </td>
                    <td style={{ ...styles.td, fontWeight: 700 }}>
                      {formatMoney(stats.USD.resultat, "USD")}
                    </td>
                  </tr>
                </tbody>
              </table>

              <p style={{ color: "#71717a", fontSize: 11, marginBottom: 0 }}>
                Les montants en CDF et USD sont calculés séparément. La
                différence présentée n'est pas un bénéfice net : elle ne
                déduit pas le coût d'achat des produits ni les autres
                charges non enregistrées dans ce rapport.
              </p>
            </section>

            <section
              style={styles.section}
              className="terrasse-print-section no-print-overflow"
            >
              <h3>2. Détail des ventes</h3>

              {ventes.length === 0 ? (
                <p style={{ color: "#71717a" }}>
                  Aucune vente trouvée pour cette période.
                </p>
              ) : (
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Date</th>
                      <th style={styles.th}>Référence</th>
                      <th style={styles.th}>Client</th>
                      <th style={styles.th}>Total</th>
                      <th style={styles.th}>Encaissé</th>
                      <th style={styles.th}>Solde</th>
                      <th style={styles.th}>Paiement</th>
                      <th style={styles.th}>Statut</th>
                    </tr>
                  </thead>

                  <tbody>
                    {ventes.map((vente) => {
                      const total = montant(vente.montant_total);
                      const annulee = vente.statut === "annulee";

                      const paye = annulee
                        ? 0
                        : Math.min(
                            total,
                            Math.max(0, montant(vente.montant_paye)),
                          );

                      const solde = annulee
                        ? 0
                        : Math.max(0, total - paye);

                      return (
                        <tr key={vente.id}>
                          <td style={styles.td}>
                            {formatDateTime(vente.date_vente)}
                          </td>

                          <td style={styles.td}>
                            {vente.numero_vente ||
                              vente.id.slice(0, 8)}
                          </td>

                          <td style={styles.td}>
                            {vente.nom_client || "Client comptoir"}
                          </td>

                          <td style={styles.td}>
                            {formatMoney(total, vente.devise)}
                          </td>

                          <td style={styles.td}>
                            {formatMoney(paye, vente.devise)}
                          </td>

                          <td style={styles.td}>
                            {formatMoney(solde, vente.devise)}
                          </td>

                          <td style={styles.td}>
                            {libellePaiement(vente.mode_paiement)}
                          </td>

                          <td style={styles.td}>
                            {libelleStatut(vente.statut)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}

              <div style={{ marginTop: 12, fontSize: 12 }}>
                <strong>
                  Total encaissé dans les ventes :
                </strong>
                {" "}
                {formatMoney(stats.CDF.montantEncaisse, "CDF")}
                {" · "}
                {formatMoney(stats.USD.montantEncaisse, "USD")}
              </div>
            </section>

            <section
              style={styles.section}
              className="terrasse-print-section no-print-overflow"
            >
              <h3>3. Détail des dépenses</h3>

              {depenses.length === 0 ? (
                <p style={{ color: "#71717a" }}>
                  Aucune dépense trouvée pour cette période.
                </p>
              ) : (
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>Date</th>
                      <th style={styles.th}>Libellé</th>
                      <th style={styles.th}>Catégorie</th>
                      <th style={styles.th}>Montant</th>
                      <th style={styles.th}>Devise</th>
                      <th style={styles.th}>Statut</th>
                    </tr>
                  </thead>

                  <tbody>
                    {depenses.map((depense) => (
                      <tr key={depense.id}>
                        <td style={styles.td}>
                          {formatDateTime(depense.date_depense)}
                        </td>

                        <td style={styles.td}>{depense.libelle}</td>

                        <td style={styles.td}>
                          {depense.categorie || "Non classée"}
                        </td>

                        <td style={styles.td}>
                          {formatMoney(
                            montant(depense.montant),
                            depense.devise,
                          )}
                        </td>

                        <td style={styles.td}>{depense.devise}</td>

                        <td style={styles.td}>
                          {libelleStatut(depense.statut)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              <div style={{ marginTop: 12, fontSize: 12 }}>
                <strong>Dépenses validées :</strong>
                {" "}
                {formatMoney(stats.CDF.depensesValidees, "CDF")}
                {" · "}
                {formatMoney(stats.USD.depensesValidees, "USD")}
              </div>
            </section>

            <section
              style={styles.section}
              className="terrasse-print-section no-print-overflow"
            >
              <h3>4. Résultat de la période</h3>

              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Devise</th>
                    <th style={styles.th}>Encaissements</th>
                    <th style={styles.th}>Dépenses validées</th>
                    <th style={styles.th}>Différence</th>
                  </tr>
                </thead>

                <tbody>
                  <tr>
                    <td style={styles.td}>
                      <strong>CDF</strong>
                    </td>

                    <td style={styles.td}>
                      {formatMoney(stats.CDF.montantEncaisse, "CDF")}
                    </td>

                    <td style={styles.td}>
                      {formatMoney(stats.CDF.depensesValidees, "CDF")}
                    </td>

                    <td style={styles.td}>
                      <strong>
                        {formatMoney(stats.CDF.resultat, "CDF")}
                      </strong>
                    </td>
                  </tr>

                  <tr>
                    <td style={styles.td}>
                      <strong>USD</strong>
                    </td>

                    <td style={styles.td}>
                      {formatMoney(stats.USD.montantEncaisse, "USD")}
                    </td>

                    <td style={styles.td}>
                      {formatMoney(stats.USD.depensesValidees, "USD")}
                    </td>

                    <td style={styles.td}>
                      <strong>
                        {formatMoney(stats.USD.resultat, "USD")}
                      </strong>
                    </td>
                  </tr>
                </tbody>
              </table>

              <p style={{ fontSize: 11, color: "#71717a" }}>
                Ce résultat est une différence de trésorerie calculée à
                partir des montants enregistrés dans les ventes et les
                dépenses validées. Il ne constitue pas un bénéfice net
                comptable.
              </p>
            </section>

            <footer className="terrasse-print-footer">
              <div>
                JM GESTION · TERRASSE — Rapport du{" "}
                {formatDate(dateDebut)} au {formatDate(dateFin)}
              </div>

              <div>
                Document généré le {dateEdition}
              </div>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}