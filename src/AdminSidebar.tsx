
import { type CSSProperties } from "react"

// ============================================================
// TYPES
// ============================================================

type AdminSidebarProps = {
  activePage?: string
  onNavigate?: (page: string) => void
  onLogout?: () => void
}

// ============================================================
// IDENTITÉ VISUELLE
// ============================================================

const RED = "#8F1D1D"
const RED_DARK = "#5F0F0F"

// ============================================================
// MENU ADMINISTRATEUR
// ============================================================

const menu = [
  ["admin-dashboard", "📊", "Tableau de bord"],
  ["admin-clients", "👥", "Clients"],
  ["admin-etablissements", "🏢", "Établissements"],
  ["admin-abonnements", "📦", "Abonnements"],
  ["admin-paiements", "💳", "Paiements"],
  ["admin-succursales", "🏬", "Succursales"],
  ["admin-nouveautes", "✨", "Nouveautés"],
  ["admin-annonces", "📢", "Annonces"],
  ["admin-audit", "🔎", "Audit global"],
  ["admin-versions", "📝", "Versions"],
  ["admin-parametres", "⚙️", "Paramètres"],
] as const

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function AdminSidebar({
  activePage = "admin-dashboard",
  onNavigate,
  onLogout,
}: AdminSidebarProps) {
  const navigate = (page: string) => {
    onNavigate?.(page)
  }

  return (
    <aside
      className="jm-admin-sidebar"
      style={styles.sidebar}
      aria-label="Navigation administrateur"
    >
      <style>{`
        .jm-admin-sidebar {
          --sidebar-red: ${RED};
          --sidebar-red-dark: ${RED_DARK};

          width: 270px;
          min-width: 270px;
          height: 100vh;
          min-height: 100vh;
          position: sticky;
          top: 0;
          display: flex;
          flex-direction: column;
          box-sizing: border-box;
          padding: 19px 15px;
          overflow: hidden;
          background:
            radial-gradient(
              ellipse at 100% 100%,
              #8F1D1D30,
              transparent 38%
            ),
            linear-gradient(
              180deg,
              #111111 0%,
              #191919 65%,
              #300d0d 100%
            );
          color: #ffffff;
          font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          z-index: 20;
        }

        .jm-admin-sidebar *,
        .jm-admin-sidebar *::before,
        .jm-admin-sidebar *::after {
          box-sizing: border-box;
        }

        .jm-admin-sidebar button {
          font: inherit;
        }

        /* IDENTITÉ */

        .jm-admin-sidebar .sidebar-logo {
          width: 46px;
          height: 46px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          border-radius: 13px;
          background: var(--sidebar-red);
          color: #ffffff;
          font-size: 19px;
          font-weight: 950;
          box-shadow: 0 6px 18px #8F1D1D55;
          border: 1px solid #ffffff20;
        }

        .jm-admin-sidebar .sidebar-brand-name {
          display: block;
          color: #ffffff;
          font-size: 14px;
          font-weight: 950;
          letter-spacing: .04em;
        }

        .jm-admin-sidebar .sidebar-brand-small {
          display: block;
          color: #e5a5a5;
          font-size: 8px;
          margin-top: 4px;
          font-weight: 850;
          letter-spacing: 1px;
        }

        /* PROFIL */

        .jm-admin-sidebar .sidebar-admin-badge {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px;
          border-radius: 11px;
          background: #8F1D1D25;
          border: 1px solid #8F1D1D66;
          color: #ffffff;
          margin-bottom: 17px;
          flex-shrink: 0;
        }

        .jm-admin-sidebar .sidebar-admin-icon {
          width: 31px;
          height: 31px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          border-radius: 9px;
          background: #8F1D1D45;
          font-size: 15px;
        }

        .jm-admin-sidebar .sidebar-admin-title {
          display: block;
          font-size: 10px;
          font-weight: 900;
          letter-spacing: .06em;
        }

        .jm-admin-sidebar .sidebar-admin-subtitle {
          display: block;
          color: #c5c5c5;
          font-size: 9px;
          margin-top: 4px;
        }

        /* NAVIGATION */

        .jm-admin-sidebar .sidebar-navigation {
          display: flex;
          flex-direction: column;
          gap: 5px;
          flex: 1;
          min-height: 0;
          overflow-x: hidden;
          overflow-y: auto;
          padding-right: 3px;
          scrollbar-width: thin;
          scrollbar-color: #8F1D1D80 transparent;
        }

        .jm-admin-sidebar .sidebar-navigation::-webkit-scrollbar {
          width: 5px;
        }

        .jm-admin-sidebar .sidebar-navigation::-webkit-scrollbar-track {
          background: transparent;
        }

        .jm-admin-sidebar .sidebar-navigation::-webkit-scrollbar-thumb {
          background: #8F1D1D80;
          border-radius: 10px;
        }

        .jm-admin-sidebar .sidebar-menu-button {
          width: 100%;
          min-height: 43px;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 11px 12px;
          border: 1px solid transparent;
          border-radius: 10px;
          background: transparent;
          color: #d1d5db;
          text-align: left;
          font-size: 12px;
          font-weight: 650;
          cursor: pointer;
          transition:
            background .2s,
            color .2s,
            border-color .2s,
            transform .2s;
        }

        .jm-admin-sidebar .sidebar-menu-button:hover {
          background: #ffffff12;
          border-color: #ffffff12;
          color: #ffffff;
          transform: translateX(2px);
        }

        .jm-admin-sidebar .sidebar-menu-button:focus-visible,
        .jm-admin-sidebar .sidebar-footer-button:focus-visible {
          outline: 2px solid #E5AAAA;
          outline-offset: 2px;
        }

        .jm-admin-sidebar .sidebar-menu-button.active {
          background: var(--sidebar-red);
          border-color: #a94a4a;
          color: #ffffff;
          font-weight: 850;
          box-shadow: 0 5px 14px #8F1D1D35;
        }

        .jm-admin-sidebar .sidebar-menu-icon {
          width: 23px;
          display: inline-flex;
          justify-content: center;
          align-items: center;
          text-align: center;
          font-size: 16px;
          flex-shrink: 0;
        }

        .jm-admin-sidebar .sidebar-menu-label {
          flex: 1;
          min-width: 0;
        }

        .jm-admin-sidebar .sidebar-active-indicator {
          margin-left: auto;
          color: #ffffff;
          font-size: 8px;
          flex-shrink: 0;
        }

        /* PIED DE MENU */

        .jm-admin-sidebar .sidebar-footer {
          border-top: 1px solid #ffffff20;
          padding-top: 13px;
          margin-top: 15px;
          display: flex;
          flex-direction: column;
          gap: 7px;
          flex-shrink: 0;
        }

        .jm-admin-sidebar .sidebar-footer-button {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 11px 12px;
          border: 1px solid transparent;
          border-radius: 9px;
          background: transparent;
          color: #d1d5db;
          text-align: left;
          font-size: 11px;
          font-weight: 750;
          cursor: pointer;
          transition: .2s;
        }

        .jm-admin-sidebar .sidebar-footer-button:hover {
          background: #ffffff12;
          color: white;
        }

        .jm-admin-sidebar .sidebar-logout {
          background: var(--sidebar-red);
          color: white;
        }

        .jm-admin-sidebar .sidebar-logout:hover {
          background: var(--sidebar-red-dark);
          border-color: #a94a4a;
        }

        .jm-admin-sidebar .sidebar-version {
          color: #777777;
          text-align: center;
          font-size: 8px;
          padding-top: 9px;
          line-height: 1.5;
        }

        /* TABLETTES ET PETITS ÉCRANS */

        @media (max-width: 850px) {
          .jm-admin-sidebar {
            position: relative;
            top: auto;
            width: 100%;
            min-width: 0;
            height: auto;
            min-height: auto;
            padding: 13px;
            overflow: visible;
          }

          .jm-admin-sidebar .sidebar-navigation {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 7px;
            flex: none;
            min-height: auto;
            max-height: 280px;
            overflow-y: auto;
            padding: 2px;
          }

          .jm-admin-sidebar .sidebar-menu-button {
            min-width: 0;
            min-height: 42px;
            padding: 10px;
          }

          .jm-admin-sidebar .sidebar-footer {
            margin-top: 12px;
          }
        }

        @media (max-width: 420px) {
          .jm-admin-sidebar .sidebar-navigation {
            grid-template-columns: 1fr;
            max-height: 250px;
          }

          .jm-admin-sidebar .sidebar-menu-button {
            min-height: 40px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .jm-admin-sidebar *,
          .jm-admin-sidebar *::before,
          .jm-admin-sidebar *::after {
            transition-duration: .01ms !important;
          }
        }
      `}</style>

      {/* ======================================================
          IDENTITÉ JM DIGITAL
      ====================================================== */}

      <div style={styles.logoArea}>
        <div className="sidebar-logo">JM</div>

        <div>
          <strong className="sidebar-brand-name">
            JM DIGITAL
          </strong>

          <span className="sidebar-brand-small">
            CONCEPTEUR NUMÉRIQUE
          </span>
        </div>
      </div>

      {/* ======================================================
          PROFIL ADMINISTRATEUR
      ====================================================== */}

      <div className="sidebar-admin-badge">
        <span className="sidebar-admin-icon">🔐</span>

        <div>
          <strong className="sidebar-admin-title">
            SUPER ADMIN
          </strong>

          <span className="sidebar-admin-subtitle">
            Espace de supervision
          </span>
        </div>
      </div>

      {/* ======================================================
          NAVIGATION PRINCIPALE
      ====================================================== */}

      <nav
        className="sidebar-navigation"
        aria-label="Menu principal"
      >
        {menu.map(([id, icon, label]) => {
          const active = activePage === id

          return (
            <button
              key={id}
              type="button"
              title={label}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={`sidebar-menu-button ${
                active ? "active" : ""
              }`}
              onClick={() => navigate(id)}
            >
              <span className="sidebar-menu-icon" aria-hidden="true">
                {icon}
              </span>

              <span className="sidebar-menu-label">
                {label}
              </span>

              {active && (
                <span
                  className="sidebar-active-indicator"
                  aria-hidden="true"
                >
                  ●
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {/* ======================================================
          ACTIONS ET DÉCONNEXION
      ====================================================== */}

      <div className="sidebar-footer">
        <button
          type="button"
          className="sidebar-footer-button"
          onClick={() => navigate("client-espace")}
        >
          <span aria-hidden="true">↗</span>
          <span>Voir espace client</span>
        </button>

        <button
          type="button"
          className="sidebar-footer-button sidebar-logout"
          onClick={() => onLogout?.()}
          disabled={!onLogout}
        >
          <span aria-hidden="true">↪</span>
          <span>Déconnexion</span>
        </button>

        <div className="sidebar-version">
          JM DIGITAL · Administration
        </div>
      </div>
    </aside>
  )
}

// ============================================================
// STYLES INLINE
// ============================================================

const styles: Record<string, CSSProperties> = {
  sidebar: {
    flexShrink: 0,
  },

  logoArea: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    padding: "5px 7px 20px",
    borderBottom: "1px solid #ffffff18",
    marginBottom: 15,
  },
}
