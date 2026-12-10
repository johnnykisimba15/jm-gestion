
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Activite = {
  id: string;
  etablissement_id: string;
  establishment_id: string | null;
  utilisateur_id: string | null;
  module: string;
  action: string;
  description: string;
  reference_id: string | null;
  created_at: string;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    padding: 20,
    background: "#f5f5f5",
    color: "#222",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
    marginBottom: 20,
  },
  title: {
    margin: 0,
    color: "#b91c1c",
    fontSize: 25,
  },
  button: {
    padding: "10px 15px",
    border: "none",
    borderRadius: 7,
    background: "#b91c1c",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 600,
  },
  secondary: {
    padding: "10px 15px",
    border: "1px solid #ccc",
    borderRadius: 7,
    background: "#fff",
    color: "#222",
    cursor: "pointer",
    fontWeight: 600,
  },
  card: {
    background: "#fff",
    padding: 18,
    borderRadius: 10,
    border: "1px solid #e5e5e5",
    marginBottom: 18,
  },
  filters: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 12,
  },
  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 600,
    marginBottom: 6,
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: 10,
    border: "1px solid #ccc",
    borderRadius: 6,
    background: "#fff",
    color: "#222",
  },
  stat: {
    background: "#fff",
    border: "1px solid #eee",
    borderRadius: 9,
    padding: 16,
  },
  tableWrap: {
    overflowX: "auto",
    background: "#fff",
    borderRadius: 10,
    border: "1px solid #e5e5e5",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 850,
  },
  th: {
    background: "#222",
    color: "#fff",
    textAlign: "left",
    padding: 12,
    fontSize: 13,
    whiteSpace: "nowrap",
  },
  td: {
    padding: 12,
    borderBottom: "1px solid #eee",
    fontSize: 13,
    verticalAlign: "top",
  },
};

function formatDate(value: string) {
  return new Date(value).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function normalize(value: string | null | undefined) {
  return (value ?? "").toLocaleLowerCase("fr");
}

export default function JournalCosmetique({
  establishmentId,
  onBack,
}: Props) {
  const [activites, setActivites] = useState<Activite[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [recherche, setRecherche] = useState("");
  const [moduleFiltre, setModuleFiltre] = useState("");
  const [actionFiltre, setActionFiltre] = useState("");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");

  const chargerActivites = useCallback(async () => {
    if (!establishmentId) {
      setActivites([]);
      setErreur("Aucun établissement actif n'a été fourni.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const { data, error } = await supabase
        .from("journal_activites")
        .select(
          "id, etablissement_id, establishment_id, utilisateur_id, module, action, description, reference_id, created_at"
        )
        .or(
          `etablissement_id.eq.${establishmentId},establishment_id.eq.${establishmentId}`
        )
        .order("created_at", { ascending: false })
        .limit(1000);

      if (error) throw error;

      setActivites((data ?? []) as Activite[]);
    } catch (e) {
      console.error("Erreur journal cosmétique :", e);
      setErreur(
        "Impossible de charger le journal. Vérifiez les droits Supabase et l'accès à l'établissement."
      );
      setActivites([]);
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerActivites();
  }, [chargerActivites]);

  const modules = useMemo(
    () =>
      [...new Set(activites.map((a) => a.module).filter(Boolean))].sort(
        (a, b) => a.localeCompare(b, "fr")
      ),
    [activites]
  );

  const actions = useMemo(
    () =>
      [...new Set(activites.map((a) => a.action).filter(Boolean))].sort(
        (a, b) => a.localeCompare(b, "fr")
      ),
    [activites]
  );

  const activitesFiltrees = useMemo(() => {
    const terme = normalize(recherche.trim());

    return activites.filter((a) => {
      const texte = normalize(
        `${a.module} ${a.action} ${a.description} ${a.utilisateur_id ?? ""} ${a.reference_id ?? ""}`
      );

      if (terme && !texte.includes(terme)) return false;
      if (moduleFiltre && a.module !== moduleFiltre) return false;
      if (actionFiltre && a.action !== actionFiltre) return false;

      const jour = a.created_at.slice(0, 10);

      if (dateDebut && jour < dateDebut) return false;
      if (dateFin && jour > dateFin) return false;

      return true;
    });
  }, [
    activites,
    recherche,
    moduleFiltre,
    actionFiltre,
    dateDebut,
    dateFin,
  ]);

  const reinitialiserFiltres = () => {
    setRecherche("");
    setModuleFiltre("");
    setActionFiltre("");
    setDateDebut("");
    setDateFin("");
  };

  return (
    <div style={styles.page}>
      <style>{`
        @media print {
          body { background: white !important; }
          .journal-no-print { display: none !important; }
          .journal-page { padding: 0 !important; background: white !important; }
          .journal-table-wrap { overflow: visible !important; border: none !important; }
          .journal-table { min-width: 0 !important; font-size: 10px !important; }
          .journal-table th, .journal-table td { padding: 6px !important; }
          @page { size: landscape; margin: 10mm; }
        }
      `}</style>

      <div className="journal-page">
        <header style={styles.header}>
          <div>
            <h1 style={styles.title}>Journal d'activités</h1>
            <p style={{ margin: "7px 0 0", color: "#666" }}>
              Maison cosmétique — Historique des opérations enregistrées
            </p>
          </div>

          <div
            className="journal-no-print"
            style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
          >
            <button style={styles.secondary} onClick={onBack}>
              ← Retour
            </button>
            <button
              style={styles.secondary}
              onClick={() => void chargerActivites()}
              disabled={chargement}
            >
              ↻ Actualiser
            </button>
            <button
              style={styles.button}
              onClick={() => window.print()}
              disabled={chargement || activitesFiltrees.length === 0}
            >
              Imprimer
            </button>
          </div>
        </header>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 12,
            marginBottom: 18,
          }}
        >
          <div style={styles.stat}>
            <div style={{ color: "#666", fontSize: 13 }}>
              Activités chargées
            </div>
            <strong style={{ fontSize: 25 }}>{activites.length}</strong>
          </div>
          <div style={styles.stat}>
            <div style={{ color: "#666", fontSize: 13 }}>
              Résultats filtrés
            </div>
            <strong style={{ fontSize: 25, color: "#b91c1c" }}>
              {activitesFiltrees.length}
            </strong>
          </div>
        </div>

        <section className="journal-no-print" style={styles.card}>
          <h2 style={{ marginTop: 0, fontSize: 17 }}>
            Rechercher et filtrer
          </h2>

          <div style={styles.filters}>
            <div>
              <label style={styles.label}>Recherche</label>
              <input
                style={styles.input}
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Description, action, référence..."
              />
            </div>

            <div>
              <label style={styles.label}>Module</label>
              <select
                style={styles.input}
                value={moduleFiltre}
                onChange={(e) => setModuleFiltre(e.target.value)}
              >
                <option value="">Tous les modules</option>
                {modules.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={styles.label}>Action</label>
              <select
                style={styles.input}
                value={actionFiltre}
                onChange={(e) => setActionFiltre(e.target.value)}
              >
                <option value="">Toutes les actions</option>
                {actions.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={styles.label}>Date de début</label>
              <input
                style={styles.input}
                type="date"
                value={dateDebut}
                onChange={(e) => setDateDebut(e.target.value)}
              />
            </div>

            <div>
              <label style={styles.label}>Date de fin</label>
              <input
                style={styles.input}
                type="date"
                value={dateFin}
                onChange={(e) => setDateFin(e.target.value)}
              />
            </div>
          </div>

          {dateDebut && dateFin && dateDebut > dateFin && (
            <p style={{ color: "#b91c1c", fontSize: 13 }}>
              La date de début doit précéder la date de fin.
            </p>
          )}

          <button
            style={{ ...styles.secondary, marginTop: 14 }}
            onClick={reinitialiserFiltres}
          >
            Réinitialiser les filtres
          </button>
        </section>

        {erreur && (
          <div
            role="alert"
            style={{
              ...styles.card,
              color: "#991b1b",
              border: "1px solid #fecaca",
            }}
          >
            {erreur}
          </div>
        )}

        {chargement ? (
          <div style={styles.card}>Chargement du journal...</div>
        ) : (
          <div
            className="journal-table-wrap"
            style={styles.tableWrap}
          >
            <table className="journal-table" style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Date et heure</th>
                  <th style={styles.th}>Module</th>
                  <th style={styles.th}>Action</th>
                  <th style={styles.th}>Description</th>
                  <th style={styles.th}>Utilisateur ID</th>
                  <th style={styles.th}>Référence</th>
                </tr>
              </thead>

              <tbody>
                {activitesFiltrees.map((a) => (
                  <tr key={a.id}>
                    <td style={styles.td}>{formatDate(a.created_at)}</td>
                    <td style={styles.td}>{a.module}</td>
                    <td style={styles.td}>
                      <span
                        style={{
                          display: "inline-block",
                          padding: "4px 8px",
                          borderRadius: 5,
                          background: "#fee2e2",
                          color: "#991b1b",
                          fontWeight: 600,
                        }}
                      >
                        {a.action}
                      </span>
                    </td>
                    <td style={styles.td}>{a.description}</td>
                    <td style={styles.td}>
                      {a.utilisateur_id ?? "Non renseigné"}
                    </td>
                    <td style={styles.td}>
                      {a.reference_id ?? "—"}
                    </td>
                  </tr>
                ))}

                {activitesFiltrees.length === 0 && (
                  <tr>
                    <td
                      style={{ ...styles.td, textAlign: "center", padding: 25 }}
                      colSpan={6}
                    >
                      {erreur
                        ? "Les activités ne sont pas disponibles."
                        : "Aucune activité trouvée pour ces critères."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <p style={{ color: "#777", fontSize: 12, marginTop: 12 }}>
          Ce journal affiche les activités présentes dans journal_activites.
          Il ne crée pas lui-même de nouvelles traces.
        </p>
      </div>
    </div>
  );
}
