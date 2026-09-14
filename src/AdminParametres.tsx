import { useState, type CSSProperties } from "react"

export default function AdminParametres() {
  const [maintenance, setMaintenance] = useState(false)
  const [notifications, setNotifications] = useState(true)

  return (
    <div style={styles.page}>
      <header>
        <h1>Paramètres plateforme</h1>

        <p style={styles.description}>
          Configuration générale de JM GESTION.
        </p>
      </header>

      <section style={styles.section}>
        <h2>⚙️ Général</h2>

        <div style={styles.grid}>
          <Field
            label="Nom de la plateforme"
            value="JM GESTION"
          />

          <Field
            label="Concepteur"
            value="JM DIGITAL"
          />

          <Field
            label="Version"
            value="1.0.0"
          />

          <Field
            label="Devise principale"
            value="CDF"
          />
        </div>
      </section>

      <section style={styles.section}>
        <h2>🔔 Notifications</h2>

        <Setting
          title="Notifications plateforme"
          description="Activer les notifications administratives."
          checked={notifications}
          onChange={setNotifications}
        />
      </section>

      <section style={styles.section}>
        <h2>🛠️ Maintenance</h2>

        <Setting
          title="Mode maintenance"
          description="Désactiver temporairement l'accès des clients."
          checked={maintenance}
          onChange={setMaintenance}
          danger
        />
      </section>

      <section style={styles.section}>
        <h2>🔐 Sécurité</h2>

        <div style={styles.security}>
          <span>Rôle administrateur principal</span>

          <strong>
            super_admin
          </strong>
        </div>

        <p style={styles.warning}>
          La sécurité réelle doit être appliquée par
          Supabase RLS et les rôles serveur. Ne compte
          pas uniquement sur ce composant React.
        </p>
      </section>
    </div>
  )
}

function Field({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <label style={styles.field}>
      <span>{label}</span>

      <input
        value={value}
        readOnly
        style={styles.input}
      />
    </label>
  )
}

function Setting({
  title,
  description,
  checked,
  onChange,
  danger = false,
}: {
  title: string
  description: string
  checked: boolean
  onChange: (value: boolean) => void
  danger?: boolean
}) {
  return (
    <div
      style={{
        ...styles.setting,
        borderLeft: danger
          ? "4px solid #C62828"
          : "4px solid #C9A227",
      }}
    >
      <div>
        <strong>{title}</strong>
        <p>{description}</p>
      </div>

      <button
        onClick={() => onChange(!checked)}
        style={{
          ...styles.switch,
          background: checked
            ? danger
              ? "#C62828"
              : "#C9A227"
            : "#D1D5DB",
        }}
        aria-label={title}
      >
        <span
          style={{
            ...styles.switchCircle,
            transform: checked
              ? "translateX(20px)"
              : "translateX(0)",
          }}
        />
      </button>
    </div>
  )
}

const styles: Record<string, CSSProperties> = {
  page: {
    padding: 25,
    minHeight: "100%",
    background: "#F7F8FA",
  },

  description: {
    color: "#6B7280",
  },

  section: {
    marginTop: 20,
    padding: 22,
    borderRadius: 18,
    background: "#fff",
    border: "1px solid #E5E7EB",
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: 15,
    marginTop: 15,
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
    fontSize: 13,
    fontWeight: 700,
  },

  input: {
    padding: 12,
    borderRadius: 10,
    border: "1px solid #D1D5DB",
    background: "#F9FAFB",
  },

  setting: {
    marginTop: 14,
    padding: 16,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 20,
    borderRadius: 12,
    background: "#FAFAFA",
  },

  security: {
    marginTop: 14,
    padding: 16,
    display: "flex",
    justifyContent: "space-between",
    borderRadius: 11,
    background: "#F7F8FA",
  },

  warning: {
    marginTop: 12,
    padding: 13,
    borderRadius: 10,
    background: "#FEF2F2",
    color: "#991B1B",
    fontSize: 13,
  },

  switch: {
    width: 45,
    height: 25,
    border: "none",
    borderRadius: 999,
    padding: 2,
    cursor: "pointer",
  },

  switchCircle: {
    display: "block",
    width: 21,
    height: 21,
    borderRadius: "50%",
    background: "#fff",
    transition: "transform .2s",
  },
}