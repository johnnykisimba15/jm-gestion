
import { useEffect, useState, type CSSProperties, type FormEvent } from "react"
import { supabase } from "./lib/supabaseClient"

type DeviseTauxProps = {
  establishmentId: string
  onBack: () => void
}

type ParametresDevise = {
  devise_principale: "CDF" | "USD"
  devise_secondaire: "CDF" | "USD"
  taux_usd_cdf: number
}

const DEFAULT_SETTINGS: ParametresDevise = {
  devise_principale: "CDF",
  devise_secondaire: "USD",
  taux_usd_cdf: 2800,
}

export default function DeviseTaux({
  establishmentId,
  onBack,
}: DeviseTauxProps) {
  const [settings, setSettings] =
    useState<ParametresDevise>(DEFAULT_SETTINGS)

  const [tauxInput, setTauxInput] = useState("2800")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function loadSettings() {
      if (!establishmentId) {
        setError("Aucun établissement sélectionné.")
        setLoading(false)
        return
      }

      setLoading(true)
      setError("")

      const { data, error: fetchError } = await supabase
        .from("parametres_devises")
        .select(
          "devise_principale, devise_secondaire, taux_usd_cdf, updated_at",
        )
        .eq("establishment_id", establishmentId)
        .maybeSingle()

      if (cancelled) return

      if (fetchError) {
        setError(
          "Impossible de charger les paramètres. Vérifie que la table parametres_devises existe dans Supabase.",
        )
        setLoading(false)
        return
      }

      if (data) {
        const principal =
          data.devise_principale === "USD" ? "USD" : "CDF"

        const secondaire =
          data.devise_secondaire === "CDF" ? "CDF" : "USD"

        const taux = Number(data.taux_usd_cdf)

        setSettings({
          devise_principale: principal,
          devise_secondaire:
            principal === secondaire
              ? principal === "CDF"
                ? "USD"
                : "CDF"
              : secondaire,
          taux_usd_cdf:
            Number.isFinite(taux) && taux > 0
              ? taux
              : DEFAULT_SETTINGS.taux_usd_cdf,
        })

        setTauxInput(
          String(
            Number.isFinite(taux) && taux > 0
              ? taux
              : DEFAULT_SETTINGS.taux_usd_cdf,
          ),
        )

        setLastUpdated(data.updated_at ?? null)
      } else {
        setSettings(DEFAULT_SETTINGS)
        setTauxInput(String(DEFAULT_SETTINGS.taux_usd_cdf))
      }

      setLoading(false)
    }

    void loadSettings()

    return () => {
      cancelled = true
    }
  }, [establishmentId])

  function updatePrincipal(value: "CDF" | "USD") {
    setSettings((previous) => ({
      ...previous,
      devise_principale: value,
      devise_secondaire:
        previous.devise_secondaire === value
          ? value === "CDF"
            ? "USD"
            : "CDF"
          : previous.devise_secondaire,
    }))

    setSuccess("")
  }

  function updateSecondary(value: "CDF" | "USD") {
    setSettings((previous) => ({
      ...previous,
      devise_secondaire:
        value === previous.devise_principale
          ? value === "CDF"
            ? "USD"
            : "CDF"
          : value,
    }))

    setSuccess("")
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setError("")
    setSuccess("")

    const taux = Number(
      tauxInput.trim().replace(/\s/g, "").replace(",", "."),
    )

    if (!establishmentId) {
      setError("Aucun établissement sélectionné.")
      return
    }

    if (!Number.isFinite(taux) || taux <= 0) {
      setError("Saisis un taux de change valide et supérieur à zéro.")
      return
    }

    if (settings.devise_principale === settings.devise_secondaire) {
      setError("Les deux devises doivent être différentes.")
      return
    }

    setSaving(true)

    const payload = {
      establishment_id: establishmentId,
      devise_principale: settings.devise_principale,
      devise_secondaire: settings.devise_secondaire,
      taux_usd_cdf: taux,
      updated_at: new Date().toISOString(),
    }

    const { error: saveError } = await supabase
      .from("parametres_devises")
      .upsert(payload, {
        onConflict: "establishment_id",
      })

    setSaving(false)

    if (saveError) {
      console.error("Erreur enregistrement devises :", saveError)

      setError(
        "Échec de l'enregistrement. Vérifie la table, les autorisations Supabase et la politique RLS.",
      )
      return
    }

    setSettings((previous) => ({
      ...previous,
      taux_usd_cdf: taux,
    }))

    setLastUpdated(new Date().toISOString())
    setSuccess("Les paramètres de devise ont été enregistrés avec succès.")
  }

  const formattedRate = new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(Number(tauxInput.replace(",", ".")) || 0)

  if (loading) {
    return (
      <div style={styles.loading}>
        <div style={styles.spinner} />
        <p>Chargement des paramètres de devise...</p>
      </div>
    )
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <div style={styles.eyebrow}>JM SCHOOL • FINANCES</div>
          <h1 style={styles.title}>💱 Devise & taux</h1>
          <p style={styles.subtitle}>
            Configure les devises utilisées par ton établissement et
            définis le taux de conversion.
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          style={styles.backButton}
        >
          ← Retour
        </button>
      </div>

      <form onSubmit={handleSave}>
        <div style={styles.infoCard}>
          <div style={styles.infoIcon}>💱</div>
          <div>
            <strong>Configuration monétaire</strong>
            <p>
              Ces paramètres sont enregistrés séparément pour chaque
              établissement.
            </p>
          </div>
        </div>

        {error && (
          <div style={styles.error}>
            <strong>⚠️ Attention</strong>
            <p>{error}</p>
          </div>
        )}

        {success && (
          <div style={styles.success}>
            <strong>✓ Enregistrement réussi</strong>
            <p>{success}</p>
          </div>
        )}

        <section style={styles.section}>
          <div style={styles.sectionHeader}>
            <span style={styles.sectionIcon}>🏦</span>
            <div>
              <h2 style={styles.sectionTitle}>Devises de l'établissement</h2>
              <p style={styles.sectionDescription}>
                Définis la devise principale et la devise secondaire.
              </p>
            </div>
          </div>

          <div style={styles.grid}>
            <div style={styles.field}>
              <label style={styles.label} htmlFor="devise-principale">
                Devise principale
              </label>

              <select
                id="devise-principale"
                value={settings.devise_principale}
                onChange={(e) =>
                  updatePrincipal(e.target.value as "CDF" | "USD")
                }
                style={styles.select}
              >
                <option value="CDF">CDF — Franc congolais</option>
                <option value="USD">USD — Dollar américain</option>
              </select>

              <small style={styles.help}>
                Devise utilisée par défaut dans l'établissement.
              </small>
            </div>

            <div style={styles.field}>
              <label style={styles.label} htmlFor="devise-secondaire">
                Devise secondaire
              </label>

              <select
                id="devise-secondaire"
                value={settings.devise_secondaire}
                onChange={(e) =>
                  updateSecondary(e.target.value as "CDF" | "USD")
                }
                style={styles.select}
              >
                <option value="CDF">CDF — Franc congolais</option>
                <option value="USD">USD — Dollar américain</option>
              </select>

              <small style={styles.help}>
                Deuxième devise acceptée pour les opérations.
              </small>
            </div>
          </div>
        </section>

        <section style={styles.section}>
          <div style={styles.sectionHeader}>
            <span style={styles.sectionIcon}>📈</span>
            <div>
              <h2 style={styles.sectionTitle}>Taux de change</h2>
              <p style={styles.sectionDescription}>
                Définis la valeur d'un dollar américain en francs congolais.
              </p>
            </div>
          </div>

          <div style={styles.rateCard}>
            <div style={styles.rateLabel}>Taux de conversion actuel</div>

            <div style={styles.rateDisplay}>
              <span>1 USD</span>
              <span style={styles.rateArrow}>=</span>
              <strong>{formattedRate} CDF</strong>
            </div>

            <div style={styles.field}>
              <label style={styles.label} htmlFor="taux-usd-cdf">
                1 USD équivaut à combien de CDF ?
              </label>

              <input
                id="taux-usd-cdf"
                type="number"
                min="0.01"
                step="0.01"
                value={tauxInput}
                onChange={(e) => {
                  setTauxInput(e.target.value)
                  setSuccess("")
                }}
                placeholder="Exemple : 2800"
                style={styles.input}
                required
              />

              <small style={styles.help}>
                Exemple : si 1 USD = 2 800 CDF, saisis 2800.
              </small>
            </div>
          </div>
        </section>

        <section style={styles.section}>
          <div style={styles.sectionHeader}>
            <span style={styles.sectionIcon}>🧮</span>
            <div>
              <h2 style={styles.sectionTitle}>Aperçu de conversion</h2>
              <p style={styles.sectionDescription}>
                Estimation selon le taux que tu viens de saisir.
              </p>
            </div>
          </div>

          <div style={styles.conversionGrid}>
            <div style={styles.conversionCard}>
              <span style={styles.conversionLabel}>10 USD</span>
              <strong>
                {new Intl.NumberFormat("fr-FR", {
                  maximumFractionDigits: 2,
                }).format((Number(tauxInput.replace(",", ".")) || 0) * 10)}
                {" "}CDF
              </strong>
            </div>

            <div style={styles.conversionCard}>
              <span style={styles.conversionLabel}>100 USD</span>
              <strong>
                {new Intl.NumberFormat("fr-FR", {
                  maximumFractionDigits: 2,
                }).format((Number(tauxInput.replace(",", ".")) || 0) * 100)}
                {" "}CDF
              </strong>
            </div>

            <div style={styles.conversionCard}>
              <span style={styles.conversionLabel}>1 000 USD</span>
              <strong>
                {new Intl.NumberFormat("fr-FR", {
                  maximumFractionDigits: 2,
                }).format((Number(tauxInput.replace(",", ".")) || 0) * 1000)}
                {" "}CDF
              </strong>
            </div>
          </div>

          <p style={styles.warning}>
            ℹ️ Les conversions affichées sont des estimations. Les montants
            déjà enregistrés dans les paiements ne sont pas automatiquement
            modifiés par le changement de taux.
          </p>
        </section>

        <div style={styles.footer}>
          {lastUpdated && (
            <span style={styles.updated}>
              Dernière modification :{" "}
              {new Date(lastUpdated).toLocaleString("fr-FR")}
            </span>
          )}

          <button
            type="submit"
            disabled={saving}
            style={{
              ...styles.saveButton,
              opacity: saving ? 0.65 : 1,
              cursor: saving ? "not-allowed" : "pointer",
            }}
          >
            {saving ? "Enregistrement..." : "💾 Enregistrer les paramètres"}
          </button>
        </div>
      </form>
    </div>
  )
}

const styles: Record<string, CSSProperties> = {
  page: {
    width: "100%",
    maxWidth: 1200,
    margin: "0 auto",
    padding: "24px",
    color: "#172033",
    boxSizing: "border-box",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: 16,
    marginBottom: 28,
  },
  eyebrow: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: 800,
    margin: 0,
  },
  subtitle: {
    color: "#64748b",
    lineHeight: 1.6,
    marginTop: 8,
    maxWidth: 650,
  },
  backButton: {
    border: "1px solid #dbe2ea",
    background: "#fff",
    color: "#334155",
    padding: "11px 16px",
    borderRadius: 10,
    fontWeight: 700,
    cursor: "pointer",
  },
  infoCard: {
    display: "flex",
    alignItems: "center",
    gap: 16,
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    borderRadius: 14,
    padding: 18,
    marginBottom: 20,
  },
  infoIcon: {
    fontSize: 30,
  },
  section: {
    background: "#fff",
    border: "1px solid #e2e8f0",
    borderRadius: 16,
    padding: 22,
    marginBottom: 20,
    boxShadow: "0 3px 12px rgba(15,23,42,0.035)",
  },
  sectionHeader: {
    display: "flex",
    alignItems: "center",
    gap: 14,
    marginBottom: 22,
  },
  sectionIcon: {
    fontSize: 26,
    background: "#f1f5f9",
    borderRadius: 12,
    padding: 10,
  },
  sectionTitle: {
    margin: 0,
    fontSize: 18,
    fontWeight: 800,
  },
  sectionDescription: {
    color: "#64748b",
    fontSize: 13,
    margin: "5px 0 0",
    lineHeight: 1.5,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
    gap: 20,
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: 9,
    marginTop: 10,
  },
  label: {
    fontSize: 14,
    fontWeight: 700,
    color: "#334155",
  },
  select: {
    width: "100%",
    minHeight: 46,
    border: "1px solid #cbd5e1",
    borderRadius: 9,
    padding: "10px 12px",
    background: "#fff",
    color: "#172033",
    fontSize: 14,
    boxSizing: "border-box",
  },
  input: {
    width: "100%",
    minHeight: 48,
    border: "1px solid #cbd5e1",
    borderRadius: 9,
    padding: "10px 13px",
    fontSize: 16,
    boxSizing: "border-box",
  },
  help: {
    color: "#64748b",
    fontSize: 12,
    lineHeight: 1.5,
  },
  rateCard: {
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: 14,
    padding: 20,
  },
  rateLabel: {
    color: "#64748b",
    fontSize: 13,
    fontWeight: 700,
    marginBottom: 12,
  },
  rateDisplay: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    fontSize: 22,
    marginBottom: 20,
  },
  rateArrow: {
    color: "#94a3b8",
  },
  conversionGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 14,
  },
  conversionCard: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
    borderRadius: 12,
    padding: 18,
  },
  conversionLabel: {
    color: "#64748b",
    fontSize: 13,
    fontWeight: 700,
  },
  warning: {
    color: "#92400e",
    background: "#fffbeb",
    border: "1px solid #fde68a",
    padding: 13,
    borderRadius: 10,
    fontSize: 13,
    lineHeight: 1.6,
    marginTop: 18,
  },
  error: {
    color: "#991b1b",
    background: "#fef2f2",
    border: "1px solid #fecaca",
    borderRadius: 10,
    padding: 14,
    marginBottom: 18,
  },
  success: {
    color: "#166534",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    borderRadius: 10,
    padding: 14,
    marginBottom: 18,
  },
  footer: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 16,
    padding: "18px 0 30px",
  },
  updated: {
    color: "#64748b",
    fontSize: 12,
  },
  saveButton: {
    border: "none",
    borderRadius: 10,
    background: "#1d4ed8",
    color: "#fff",
    padding: "13px 20px",
    fontSize: 14,
    fontWeight: 800,
  },
  loading: {
    minHeight: 300,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    color: "#64748b",
    gap: 12,
  },
  spinner: {
    width: 30,
    height: 30,
    border: "3px solid #dbeafe",
    borderTopColor: "#2563eb",
    borderRadius: "50%",
  },
}
