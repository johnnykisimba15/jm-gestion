
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { supabase } from "./lib/supabaseClient";

interface SecuriteTerrasseProps {
  establishmentId: string;
  onBack: () => void;
}

interface JournalSecurite {
  id: string;
  action: string;
  description: string | null;
  utilisateur: string | null;
  created_at: string;
}

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100%",
    width: "100%",
    boxSizing: "border-box",
    padding: "24px",
    background: "#f5f5f5",
    color: "#202020",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 14,
    marginBottom: 24,
  },
  title: {
    margin: 0,
    fontSize: 25,
    fontWeight: 800,
    color: "#202020",
  },
  subtitle: {
    color: "#666",
    fontSize: 13,
    marginTop: 6,
  },
  button: {
    border: 0,
    borderRadius: 8,
    padding: "10px 15px",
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
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
    gap: 14,
    marginBottom: 20,
  },
  stat: {
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: 12,
    padding: 18,
    boxShadow: "0 2px 5px rgba(0,0,0,0.03)",
  },
  statLabel: {
    display: "block",
    fontSize: 13,
    color: "#666",
    marginBottom: 9,
  },
  statValue: {
    fontSize: 27,
    fontWeight: 800,
    color: "#202020",
  },
  card: {
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: 12,
    padding: 18,
    marginBottom: 20,
    boxShadow: "0 2px 5px rgba(0,0,0,0.03)",
  },
  sectionTitle: {
    margin: 0,
    fontSize: 18,
    fontWeight: 800,
    color: "#202020",
  },
  label: {
    display: "block",
    fontSize: 13,
    color: "#555",
    fontWeight: 700,
    marginBottom: 8,
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "12px 13px",
    border: "1px solid #d4d4d4",
    borderRadius: 8,
    background: "#fff",
    color: "#222",
    fontSize: 14,
    outlineColor: "#b91c1c",
  },
  error: {
    padding: 14,
    background: "#fee2e2",
    color: "#991b1b",
    border: "1px solid #fecaca",
    borderRadius: 9,
    marginBottom: 16,
    fontSize: 13,
  },
  warning: {
    padding: 16,
    background: "#fff7ed",
    color: "#9a3412",
    border: "1px solid #fed7aa",
    borderRadius: 10,
    marginBottom: 16,
    fontSize: 13,
    lineHeight: 1.6,
  },
  empty: {
    padding: "35px 18px",
    textAlign: "center",
    color: "#777",
  },
  badge: {
    display: "inline-block",
    padding: "5px 10px",
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 700,
    background: "#fee2e2",
    color: "#991b1b",
  },
  footer: {
    color: "#777",
    fontSize: 12,
    lineHeight: 1.6,
    padding: "4px 2px",
  },
};

function formaterDate(date: string) {
  const valeur = new Date(date);

  if (Number.isNaN(valeur.getTime())) return "Date inconnue";

  return valeur.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function tableAbsente(error: { code?: string; message?: string }) {
  const message = (error.message || "").toLowerCase();

  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    message.includes("could not find the table") ||
    message.includes("schema cache")
  );
}

export default function SecuriteTerrasse({
  establishmentId,
  onBack,
}: SecuriteTerrasseProps) {
  const [journaux, setJournaux] = useState<JournalSecurite[]>([]);
  const [chargement, setChargement] = useState(true);
  const [recherche, setRecherche] = useState("");
  const [erreur, setErreur] = useState("");
  const [tableIndisponible, setTableIndisponible] = useState(false);

  const chargerJournaux = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      setJournaux([]);
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");
    setTableIndisponible(false);

    try {
      const { data, error } = await supabase
        .from("terrasse_journal_securite")
        .select("id, action, description, utilisateur, created_at")
        .eq("etablissement_id", establishmentId)
        .order("created_at", { ascending: false });

      if (error) {
        if (tableAbsente(error)) {
          setJournaux([]);
          setTableIndisponible(true);
          return;
        }

        throw error;
      }

      setJournaux((data ?? []) as JournalSecurite[]);
    } catch (e: unknown) {
      console.error("Erreur sécurité terrasse :", e);

      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger le journal de sécurité."
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerJournaux();
  }, [chargerJournaux]);

  const journauxFiltres = useMemo(() => {
    const texte = recherche.trim().toLocaleLowerCase("fr");

    if (!texte) return journaux;

    return journaux.filter((item) =>
      [
        item.action,
        item.description || "",
        item.utilisateur || "",
      ]
        .join(" ")
        .toLocaleLowerCase("fr")
        .includes(texte)
    );
  }, [journaux, recherche]);

  const derniereOperation = journaux.length
    ? formaterDate(journaux[0].created_at)
    : "Aucune opération";

  return (
    <div style={styles.page}>
      <div style={{ width: "100%", maxWidth: 1500, margin: "0 auto" }}>
        <header style={styles.header}>
          <div>
            <div style={{ marginBottom: 8 }}>
              <span style={styles.badge}>JM GESTION • TERRASSE</span>
            </div>

            <h1 style={styles.title}>🔐 Sécurité Terrasse</h1>

            <p style={styles.subtitle}>
              Consultez et surveillez les activités et opérations sensibles
              de votre terrasse.
            </p>
          </div>

          <div
            style={{
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              style={styles.secondary}
              onClick={onBack}
            >
              ← Retour
            </button>

            <button
              type="button"
              style={{
                ...styles.button,
                opacity: chargement ? 0.6 : 1,
                cursor: chargement ? "not-allowed" : "pointer",
              }}
              onClick={() => void chargerJournaux()}
              disabled={chargement}
            >
              ↻ Actualiser
            </button>
          </div>
        </header>

        {erreur && (
          <div role="alert" style={styles.error}>
            <strong>Erreur de chargement</strong>
            <div style={{ marginTop: 5 }}>{erreur}</div>
            <button
              type="button"
              style={{ ...styles.secondary, marginTop: 12 }}
              onClick={() => void chargerJournaux()}
            >
              Réessayer
            </button>
          </div>
        )}

        <section style={styles.grid}>
          <div style={styles.stat}>
            <span style={styles.statLabel}>
              Opérations enregistrées
            </span>
            <div style={styles.statValue}>{journaux.length}</div>
            <p style={{ color: "#888", fontSize: 12, marginBottom: 0 }}>
              Total des événements du journal
            </p>
          </div>

          <div style={styles.stat}>
            <span style={styles.statLabel}>Dernière opération</span>
            <div
              style={{
                fontSize: 17,
                fontWeight: 800,
                color: "#202020",
                marginTop: 7,
              }}
            >
              {derniereOperation}
            </div>
            <p style={{ color: "#888", fontSize: 12, marginBottom: 0 }}>
              Activité la plus récente
            </p>
          </div>

          <div style={styles.stat}>
            <span style={styles.statLabel}>Résultats affichés</span>
            <div style={styles.statValue}>{journauxFiltres.length}</div>
            <p style={{ color: "#888", fontSize: 12, marginBottom: 0 }}>
              Après application de la recherche
            </p>
          </div>
        </section>

        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>
            🔎 Rechercher une opération
          </h2>

          <p style={styles.subtitle}>
            Retrouvez rapidement une action, une description ou un utilisateur.
          </p>

          <div style={{ marginTop: 16 }}>
            <label htmlFor="recherche-securite" style={styles.label}>
              Recherche dans le journal
            </label>

            <input
              id="recherche-securite"
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Action, description ou utilisateur..."
              style={styles.input}
            />
          </div>
        </section>

        <section style={styles.card}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              marginBottom: 18,
            }}
          >
            <div>
              <h2 style={styles.sectionTitle}>
                📋 Historique des opérations
              </h2>
              <p style={styles.subtitle}>
                {journauxFiltres.length} opération(s) affichée(s)
              </p>
            </div>

            <button
              type="button"
              style={styles.secondary}
              onClick={() => void chargerJournaux()}
              disabled={chargement}
            >
              ↻ Actualiser
            </button>
          </div>

          {chargement ? (
            <div style={styles.empty}>
              <div style={{ fontSize: 28, marginBottom: 10 }}>⏳</div>
              Chargement du journal de sécurité...
            </div>
          ) : tableIndisponible ? (
            <div style={styles.warning}>
              <strong>⚠️ Journal de sécurité non encore disponible</strong>
              <p style={{ marginBottom: 0 }}>
                La table <strong>terrasse_journal_securite</strong> n'existe
                pas encore dans Supabase ou n'est pas accessible dans le
                schéma actuel. Les événements ne peuvent donc pas être
                affichés pour le moment.
              </p>
              <p style={{ marginBottom: 0 }}>
                Le journal devra être créé dans Supabase avec ses règles
                de sécurité et ses permissions avant son utilisation.
              </p>
            </div>
          ) : journauxFiltres.length === 0 ? (
            <div style={styles.empty}>
              <div style={{ fontSize: 38, marginBottom: 10 }}>🔐</div>
              <strong style={{ color: "#333" }}>
                {recherche
                  ? "Aucun résultat trouvé"
                  : "Aucune opération enregistrée"}
              </strong>
              <p style={{ fontSize: 13 }}>
                {recherche
                  ? "Essaie avec un autre mot-clé."
                  : "Les événements de sécurité apparaîtront ici lorsqu'ils seront enregistrés."}
              </p>
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit, minmax(min(100%, 290px), 1fr))",
                gap: 12,
              }}
            >
              {journauxFiltres.map((item) => (
                <article
                  key={item.id}
                  style={{
                    border: "1px solid #e5e5e5",
                    borderLeft: "4px solid #b91c1c",
                    borderRadius: 10,
                    padding: 15,
                    background: "#fff",
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: 10,
                      flexWrap: "wrap",
                    }}
                  >
                    <strong style={{ color: "#222", fontSize: 14 }}>
                      {item.action || "Opération"}
                    </strong>

                    <span style={styles.badge}>Sécurité</span>
                  </div>

                  <p
                    style={{
                      color: "#555",
                      fontSize: 13,
                      lineHeight: 1.6,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {item.description || "Aucune description disponible."}
                  </p>

                  <div
                    style={{
                      borderTop: "1px solid #eee",
                      paddingTop: 10,
                      display: "grid",
                      gap: 6,
                      fontSize: 12,
                      color: "#666",
                    }}
                  >
                    <span>
                      👤 Utilisateur :{" "}
                      <strong style={{ color: "#333" }}>
                        {item.utilisateur || "Non renseigné"}
                      </strong>
                    </span>

                    <span>
                      📅 Date :{" "}
                      <strong style={{ color: "#333" }}>
                        {formaterDate(item.created_at)}
                      </strong>
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section
          style={{
            ...styles.card,
            background: "#fffafa",
            borderColor: "#fecaca",
          }}
        >
          <h2 style={{ ...styles.sectionTitle, color: "#991b1b" }}>
            🔒 Protection et suivi des opérations
          </h2>

          <p
            style={{
              color: "#666",
              fontSize: 13,
              lineHeight: 1.7,
              marginBottom: 0,
            }}
          >
            Ce module permet de consulter les événements enregistrés dans
            le journal de sécurité de votre terrasse. La création des
            événements, les permissions d'accès et les règles de protection
            doivent être configurées dans Supabase.
          </p>
        </section>

        <p style={styles.footer}>
          JM GESTION • JM DIGITAL • SÉCURITÉ TERRASSE
        </p>
      </div>
    </div>
  );
}
