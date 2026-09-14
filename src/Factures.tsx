import { useEffect, useState } from "react"
import { supabase } from "./lib/supabaseClient"

type Props = {
  establishmentId: string
  onBack: () => void
}

type Facture = {
  id: string
  vente_id: string
  numero_facture: string
  client_id: string | null
  devise: "CDF" | "USD"
  sous_total: number
  remise: number
  total: number
  montant_paye: number
  reste_a_payer: number
  date_facture: string
  client?: {
    nom: string
    postnom: string | null
    prenom: string | null
    telephone: string | null
  } | null
  vente?: {
    mode_paiement: string
    numero_vente: string
  } | null
}

type Ligne = {
  id: string
  nom_produit: string
  unite: string
  quantite: number
  prix_unitaire: number
  total_ligne: number
}

type Etablissement = {
  id: string
  nom: string
  adresse?: string | null
  ville?: string | null
  telephone?: string | null
  email?: string | null
  email_facture?: string | null
  logo_url?: string | null
  pied_facture?: string | null
}

export default function Factures({
  establishmentId,
  onBack,
}: Props) {
  const [factures, setFactures] = useState<Facture[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<Facture | null>(null)
  const [lignes, setLignes] = useState<Ligne[]>([])
  const [etablissement, setEtablissement] =
    useState<Etablissement | null>(null)

  useEffect(() => {
    charger()
  }, [establishmentId])

  async function charger() {
    setLoading(true)

    try {
      // ============================
      // CHARGER L'ÉTABLISSEMENT
      // ============================

      const { data: establishment, error: establishmentError } =
        await supabase
          .from("etablissements")
          .select(`
            id,
            nom,
            adresse,
            ville,
            telephone,
            email,
            email_facture,
            logo_url,
            pied_facture
          `)
          .eq("id", establishmentId)
          .single()

      if (establishmentError) {
        console.error(
          "Erreur établissement :",
          establishmentError
        )
      } else {
        setEtablissement(establishment)
      }

      // ============================
      // CHARGER LES FACTURES
      // ============================

      const { data, error } = await supabase
        .from("factures")
        .select(`
          *,
          client:clients(
            nom,
            postnom,
            prenom,
            telephone
          ),
          vente:ventes(
            mode_paiement,
            numero_vente
          )
        `)
        .eq("etablissement_id", establishmentId)
        .order("date_facture", {
          ascending: false,
        })

      if (error) {
        console.error(error)
        alert(error.message)
      } else {
        setFactures(data || [])
      }
    } catch (error) {
      console.error(error)
      alert(
        "Une erreur est survenue lors du chargement des factures."
      )
    } finally {
      setLoading(false)
    }
  }

  // ============================
  // OUVRIR UNE FACTURE
  // ============================

  async function ouvrirFacture(facture: Facture) {
    setSelected(facture)
    setLignes([])

    const { data, error } = await supabase
      .from("lignes_vente")
      .select(`
        id,
        nom_produit,
        unite,
        quantite,
        prix_unitaire,
        total_ligne
      `)
      .eq("vente_id", facture.vente_id)
      .order("id", {
        ascending: true,
      })

    if (error) {
      console.error(error)

      alert(
        "Impossible de charger les produits de cette facture."
      )

      return
    }

    setLignes(data || [])
  }

  // ============================
  // IMPRESSION
  // ============================

  function imprimer() {
    window.print()
  }

  // ============================
  // FORMAT MONTANT
  // ============================

  function montant(
    value: number | null | undefined,
    devise: string
  ) {
    const valeur = Number(value || 0)

    return `${valeur.toLocaleString("fr-FR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    })} ${devise}`
  }

  // ============================
  // NOM CLIENT
  // ============================

  function nomClient(
    client: Facture["client"]
  ) {
    if (!client) {
      return "Client comptoir"
    }

    return [
      client.prenom,
      client.postnom,
      client.nom,
    ]
      .filter(Boolean)
      .join(" ")
  }

  // ============================
  // STATUT FACTURE
  // ============================

  function statutFacture(facture: Facture) {
    const total = Number(facture.total || 0)
    const paye = Number(facture.montant_paye || 0)
    const reste = Number(facture.reste_a_payer || 0)

    if (total <= 0) {
      return {
        label: "N/A",
        background: "#e2e8f0",
        color: "#334155",
      }
    }

    if (reste <= 0 || paye >= total) {
      return {
        label: "PAYÉ",
        background: "#dcfce7",
        color: "#166534",
      }
    }

    if (paye > 0 && reste > 0) {
      return {
        label: "PARTIEL",
        background: "#fef3c7",
        color: "#92400e",
      }
    }

    return {
      label: "CRÉDIT",
      background: "#fee2e2",
      color: "#991b1b",
    }
  }

  // ============================
  // RECHERCHE
  // ============================

  const filtrées = factures.filter((f) => {
    const texte = search.toLowerCase().trim()

    if (!texte) {
      return true
    }

    return (
      f.numero_facture
        ?.toLowerCase()
        .includes(texte) ||
      f.client?.nom
        ?.toLowerCase()
        .includes(texte) ||
      f.client?.postnom
        ?.toLowerCase()
        .includes(texte) ||
      f.client?.prenom
        ?.toLowerCase()
        .includes(texte) ||
      f.client?.telephone
        ?.toLowerCase()
        .includes(texte) ||
      f.vente?.numero_vente
        ?.toLowerCase()
        .includes(texte)
    )
  })

  return (
    <div style={pageStyle}>
      {/* =====================================================
          STYLE IMPRESSION CORRIGÉ
      ===================================================== */}

      <style>
        {`
          @media print {

            @page {
              size: A4;
              margin: 10mm;
            }

            html,
            body {
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
            }

            body {
              overflow: visible !important;
            }

            /* Cacher l'interface normale */
            .no-print {
              display: none !important;
            }

            /*
              IMPORTANT :
              On ne fait plus "body * { visibility: hidden }".
              Cela provoquait la feuille blanche.
            */

            .print-zone {
              display: block !important;
              position: relative !important;
              width: 100% !important;
              max-width: none !important;
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
              box-shadow: none !important;
              border-radius: 0 !important;
              overflow: visible !important;
            }

            .print-zone * {
              visibility: visible !important;
            }

            table {
              width: 100% !important;
              page-break-inside: auto;
            }

            tr {
              page-break-inside: avoid;
              page-break-after: auto;
            }

            .invoice-footer {
              margin-top: 35px !important;
            }
          }
        `}
      </style>

      {/* =====================================================
          EN-TÊTE
      ===================================================== */}

      <header
        style={headerStyle}
        className="no-print"
      >
        <div>
          <h1 style={titleStyle}>
            🧾 Factures
          </h1>

          <p style={subtitleStyle}>
            Gestion, recherche et impression
            des factures
          </p>
        </div>

        <button
          onClick={onBack}
          style={secondaryButton}
        >
          ← Retour
        </button>
      </header>

      {/* =====================================================
          LISTE DES FACTURES
      ===================================================== */}

      <main
        style={mainStyle}
        className="no-print"
      >
        <div style={toolbar}>
          <input
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
            placeholder="🔎 Rechercher facture, client, téléphone..."
            style={inputStyle}
          />

          <button
            onClick={charger}
            style={secondaryButton}
          >
            🔄 Actualiser
          </button>
        </div>

        {/* STATISTIQUES */}

        <div style={statsGrid}>
          <div style={statCard}>
            <div style={statIcon}>🧾</div>

            <div>
              <div style={statLabel}>
                Factures
              </div>

              <div style={statValue}>
                {factures.length}
              </div>
            </div>
          </div>

          <div style={statCard}>
            <div style={statIcon}>✅</div>

            <div>
              <div style={statLabel}>
                Payées
              </div>

              <div style={statValue}>
                {
                  factures.filter(
                    (f) =>
                      statutFacture(f).label ===
                      "PAYÉ"
                  ).length
                }
              </div>
            </div>
          </div>

          <div style={statCard}>
            <div style={statIcon}>🟠</div>

            <div>
              <div style={statLabel}>
                Partiellement payées
              </div>

              <div style={statValue}>
                {
                  factures.filter(
                    (f) =>
                      statutFacture(f).label ===
                      "PARTIEL"
                  ).length
                }
              </div>
            </div>
          </div>

          <div style={statCard}>
            <div style={statIcon}>🔴</div>

            <div>
              <div style={statLabel}>
                Crédits
              </div>

              <div style={statValue}>
                {
                  factures.filter(
                    (f) =>
                      statutFacture(f).label ===
                      "CRÉDIT"
                  ).length
                }
              </div>
            </div>
          </div>
        </div>

        {/* TABLEAU */}

        {loading ? (
          <div style={loadingBox}>
            <div style={loadingIcon}>
              ⏳
            </div>

            <p>
              Chargement des factures...
            </p>
          </div>
        ) : filtrées.length === 0 ? (
          <div style={emptyBox}>
            <div style={emptyIcon}>
              🧾
            </div>

            <h3>
              Aucune facture trouvée
            </h3>

            <p>
              Aucune facture ne correspond
              à votre recherche.
            </p>
          </div>
        ) : (
          <div style={tableWrapper}>
            <table style={tableStyle}>
              <thead>
                <tr>
                  <th style={th}>
                    N° Facture
                  </th>

                  <th style={th}>
                    Date
                  </th>

                  <th style={th}>
                    Client
                  </th>

                  <th style={th}>
                    Vente
                  </th>

                  <th style={th}>
                    Total
                  </th>

                  <th style={th}>
                    Payé
                  </th>

                  <th style={th}>
                    Reste
                  </th>

                  <th style={th}>
                    Statut
                  </th>

                  <th style={th}>
                    Action
                  </th>
                </tr>
              </thead>

              <tbody>
                {filtrées.map((facture) => {
                  const statut =
                    statutFacture(facture)

                  return (
                    <tr
                      key={facture.id}
                      style={rowStyle}
                    >
                      <td style={td}>
                        <strong
                          style={{
                            color: "#1d4ed8",
                          }}
                        >
                          {
                            facture.numero_facture
                          }
                        </strong>
                      </td>

                      <td style={td}>
                        {new Date(
                          facture.date_facture
                        ).toLocaleDateString(
                          "fr-FR"
                        )}
                      </td>

                      <td style={td}>
                        <strong>
                          {nomClient(
                            facture.client
                          )}
                        </strong>

                        {facture.client
                          ?.telephone && (
                          <div
                            style={{
                              color: "#64748b",
                              fontSize: 12,
                              marginTop: 3,
                            }}
                          >
                            {
                              facture.client
                                .telephone
                            }
                          </div>
                        )}
                      </td>

                      <td style={td}>
                        {facture.vente
                          ?.numero_vente ||
                          "-"}
                      </td>

                      <td style={td}>
                        <strong>
                          {montant(
                            facture.total,
                            facture.devise
                          )}
                        </strong>
                      </td>

                      <td style={td}>
                        {montant(
                          facture.montant_paye,
                          facture.devise
                        )}
                      </td>

                      <td style={td}>
                        <strong
                          style={{
                            color:
                              facture.reste_a_payer >
                              0
                                ? "#dc2626"
                                : "#16a34a",
                          }}
                        >
                          {montant(
                            facture.reste_a_payer,
                            facture.devise
                          )}
                        </strong>
                      </td>

                      <td style={td}>
                        <span
                          style={{
                            ...statusBadge,
                            background:
                              statut.background,
                            color:
                              statut.color,
                          }}
                        >
                          {statut.label}
                        </span>
                      </td>

                      <td style={td}>
                        <button
                          onClick={() =>
                            ouvrirFacture(
                              facture
                            )
                          }
                          style={
                            primaryButton
                          }
                        >
                          👁️ Voir
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* =====================================================
          MODALE FACTURE
      ===================================================== */}

      {selected && (
        <div
          style={modalOverlay}
          onClick={() =>
            setSelected(null)
          }
        >
          {/* =================================================
              ZONE QUI SERA IMPRIMÉE
          ================================================= */}

          <div
            className="print-zone"
            onClick={(e) =>
              e.stopPropagation()
            }
            style={invoiceStyle}
          >
            {/* =================================================
                EN-TÊTE DE LA FACTURE
            ================================================= */}

            <div style={invoiceHeader}>
              {/* LOGO */}

              <div style={logoContainer}>
                {etablissement?.logo_url ? (
                  <img
                    src={
                      etablissement.logo_url
                    }
                    alt="Logo de l'établissement"
                    style={logoStyle}
                  />
                ) : (
                  <div style={logoPlaceholder}>
                    JM
                  </div>
                )}
              </div>

              {/* INFORMATIONS ÉTABLISSEMENT */}

              <div style={companyInfo}>
                <h1
                  style={{
                    margin: 0,
                    fontSize: 24,
                    color: "#111827",
                  }}
                >
                  {etablissement?.nom ||
                    "JM GESTION"}
                </h1>

                {etablissement?.adresse && (
                  <div
                    style={companyLine}
                  >
                    📍{" "}
                    {
                      etablissement.adresse
                    }
                  </div>
                )}

                {etablissement?.ville && (
                  <div
                    style={companyLine}
                  >
                    {
                      etablissement.ville
                    }
                  </div>
                )}

                {etablissement?.telephone && (
                  <div
                    style={companyLine}
                  >
                    ☎️{" "}
                    {
                      etablissement.telephone
                    }
                  </div>
                )}

                {(etablissement?.email_facture ||
                  etablissement?.email) && (
                  <div
                    style={companyLine}
                  >
                    ✉️{" "}
                    {etablissement.email_facture ||
                      etablissement.email}
                  </div>
                )}
              </div>

              {/* NUMÉRO FACTURE */}

              <div style={invoiceNumberBox}>
                <div
                  style={{
                    fontSize: 14,
                    color: "#64748b",
                    fontWeight: "bold",
                    letterSpacing: 1,
                  }}
                >
                  FACTURE
                </div>

                <div
                  style={{
                    fontSize: 23,
                    fontWeight: "bold",
                    color: "#1d4ed8",
                    marginTop: 5,
                  }}
                >
                  {
                    selected.numero_facture
                  }
                </div>

                <div
                  style={{
                    marginTop: 8,
                    color: "#475569",
                  }}
                >
                  Date :{" "}
                  {new Date(
                    selected.date_facture
                  ).toLocaleDateString(
                    "fr-FR"
                  )}
                </div>

                {selected.vente
                  ?.numero_vente && (
                  <div
                    style={{
                      marginTop: 4,
                      color: "#475569",
                    }}
                  >
                    Vente :{" "}
                    {
                      selected.vente
                        .numero_vente
                    }
                  </div>
                )}
              </div>
            </div>

            <div style={separator} />

            {/* =================================================
                CLIENT + STATUT
            ================================================= */}

            <div style={clientBox}>
              <div>
                <div
                  style={sectionLabel}
                >
                  FACTURÉ À
                </div>

                <div
                  style={{
                    fontSize: 17,
                    fontWeight: "bold",
                    marginTop: 5,
                  }}
                >
                  {nomClient(
                    selected.client
                  )}
                </div>

                {selected.client
                  ?.telephone && (
                  <div
                    style={{
                      marginTop: 4,
                      color: "#64748b",
                    }}
                  >
                    Téléphone :{" "}
                    {
                      selected.client
                        .telephone
                    }
                  </div>
                )}
              </div>

              <div
                style={{
                  marginLeft: "auto",
                  textAlign: "right",
                }}
              >
                <div
                  style={sectionLabel}
                >
                  STATUT
                </div>

                <div
                  style={{
                    marginTop: 7,
                  }}
                >
                  {(() => {
                    const statut =
                      statutFacture(
                        selected
                      )

                    return (
                      <span
                        style={{
                          ...statusBadgeLarge,
                          background:
                            statut.background,
                          color:
                            statut.color,
                        }}
                      >
                        {statut.label}
                      </span>
                    )
                  })()}
                </div>
              </div>
            </div>

            {/* =================================================
                PRODUITS
            ================================================= */}

            <div
              style={{
                overflowX: "auto",
              }}
            >
              <table
                style={{
                  ...tableStyle,
                  marginTop: 10,
                  minWidth: 650,
                }}
              >
                <thead>
                  <tr>
                    <th style={th}>
                      Produit / Service
                    </th>

                    <th style={th}>
                      Unité
                    </th>

                    <th
                      style={{
                        ...th,
                        textAlign:
                          "center",
                      }}
                    >
                      Qté
                    </th>

                    <th
                      style={{
                        ...th,
                        textAlign:
                          "right",
                      }}
                    >
                      Prix unitaire
                    </th>

                    <th
                      style={{
                        ...th,
                        textAlign:
                          "right",
                      }}
                    >
                      Total
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {lignes.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        style={{
                          ...td,
                          textAlign:
                            "center",
                          padding: 25,
                          color:
                            "#64748b",
                        }}
                      >
                        Aucune ligne trouvée
                      </td>
                    </tr>
                  ) : (
                    lignes.map(
                      (ligne) => (
                        <tr
                          key={
                            ligne.id
                          }
                        >
                          <td style={td}>
                            <strong>
                              {
                                ligne.nom_produit
                              }
                            </strong>
                          </td>

                          <td style={td}>
                            {
                              ligne.unite ||
                              "-"
                            }
                          </td>

                          <td
                            style={{
                              ...td,
                              textAlign:
                                "center",
                            }}
                          >
                            {
                              ligne.quantite
                            }
                          </td>

                          <td
                            style={{
                              ...td,
                              textAlign:
                                "right",
                            }}
                          >
                            {montant(
                              ligne.prix_unitaire,
                              selected.devise
                            )}
                          </td>

                          <td
                            style={{
                              ...td,
                              textAlign:
                                "right",
                              fontWeight:
                                "bold",
                            }}
                          >
                            {montant(
                              ligne.total_ligne,
                              selected.devise
                            )}
                          </td>
                        </tr>
                      )
                    )
                  )}
                </tbody>
              </table>
            </div>

            {/* =================================================
                PAIEMENT + TOTAUX
            ================================================= */}

            <div style={bottomSection}>
              <div style={paymentInfo}>
                <div
                  style={sectionLabel}
                >
                  PAIEMENT
                </div>

                <div
                  style={{
                    marginTop: 8,
                  }}
                >
                  Mode de paiement :

                  <strong
                    style={{
                      marginLeft: 5,
                    }}
                  >
                    {selected.vente
                      ?.mode_paiement ||
                      "-"}
                  </strong>
                </div>

                <div
                  style={{
                    marginTop: 8,
                  }}
                >
                  Devise :

                  <strong
                    style={{
                      marginLeft: 5,
                    }}
                  >
                    {selected.devise}
                  </strong>
                </div>
              </div>

              <div style={totals}>
                <div style={totalLine}>
                  <span>
                    Sous-total
                  </span>

                  <strong>
                    {montant(
                      selected.sous_total,
                      selected.devise
                    )}
                  </strong>
                </div>

                <div style={totalLine}>
                  <span>
                    Remise
                  </span>

                  <strong>
                    {montant(
                      selected.remise,
                      selected.devise
                    )}
                  </strong>
                </div>

                <div
                  style={{
                    ...totalLine,
                    fontSize: 20,
                    borderTop:
                      "2px solid #111827",
                    paddingTop: 10,
                    marginTop: 8,
                  }}
                >
                  <span>
                    TOTAL
                  </span>

                  <strong>
                    {montant(
                      selected.total,
                      selected.devise
                    )}
                  </strong>
                </div>

                <div style={totalLine}>
                  <span>
                    Montant payé
                  </span>

                  <strong
                    style={{
                      color: "#16a34a",
                    }}
                  >
                    {montant(
                      selected.montant_paye,
                      selected.devise
                    )}
                  </strong>
                </div>

                <div
                  style={{
                    ...totalLine,
                    color:
                      selected.reste_a_payer >
                      0
                        ? "#dc2626"
                        : "#16a34a",
                  }}
                >
                  <span>
                    Reste à payer
                  </span>

                  <strong>
                    {montant(
                      selected.reste_a_payer,
                      selected.devise
                    )}
                  </strong>
                </div>
              </div>
            </div>

            {/* =================================================
                PIED DE FACTURE
            ================================================= */}

            <div
              className="invoice-footer"
              style={invoiceFooter}
            >
              <div
                style={{
                  fontWeight: "bold",
                  marginBottom: 8,
                }}
              >
                {etablissement?.pied_facture ||
                  "Merci pour votre confiance."}
              </div>

              <div
                style={{
                  fontSize: 12,
                  color: "#94a3b8",
                }}
              >
                Facture générée par JM GESTION
              </div>
            </div>

            {/* =================================================
                BOUTONS
            ================================================= */}

            <div
              className="no-print"
              style={printButtons}
            >
              <button
                onClick={imprimer}
                style={primaryButton}
              >
                🖨️ Imprimer
              </button>

              <button
                onClick={() =>
                  setSelected(null)
                }
                style={secondaryButton}
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// =====================================================
// STYLES
// =====================================================

const pageStyle: React.CSSProperties = {
  minHeight: "100vh",
  background: "#f8fafc",
  fontFamily:
    "Arial, Helvetica, sans-serif",
  color: "#0f172a",
}

const headerStyle: React.CSSProperties = {
  background: "#ffffff",
  borderBottom:
    "1px solid #e5e7eb",
  padding: "20px 30px",
  display: "flex",
  justifyContent:
    "space-between",
  alignItems: "center",
  gap: 20,
}

const titleStyle: React.CSSProperties = {
  margin: 0,
  fontSize: 28,
  color: "#111827",
}

const subtitleStyle: React.CSSProperties = {
  margin: "5px 0 0",
  color: "#64748b",
}

const mainStyle: React.CSSProperties = {
  maxWidth: 1400,
  margin: "auto",
  padding: 30,
}

const toolbar: React.CSSProperties = {
  display: "flex",
  gap: 10,
  marginBottom: 20,
  flexWrap: "wrap",
}

const inputStyle: React.CSSProperties = {
  flex: 1,
  minWidth: 250,
  padding: "13px 15px",
  border:
    "1px solid #cbd5e1",
  borderRadius: 9,
  fontSize: 15,
  outline: "none",
  background: "#ffffff",
}

const statsGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(210px, 1fr))",
  gap: 15,
  marginBottom: 25,
}

const statCard: React.CSSProperties = {
  background: "#ffffff",
  border:
    "1px solid #e5e7eb",
  borderRadius: 12,
  padding: 18,
  display: "flex",
  alignItems: "center",
  gap: 15,
  boxShadow:
    "0 2px 8px rgba(15,23,42,.04)",
}

const statIcon: React.CSSProperties = {
  fontSize: 28,
}

const statLabel: React.CSSProperties = {
  color: "#64748b",
  fontSize: 13,
}

const statValue: React.CSSProperties = {
  fontSize: 24,
  fontWeight: "bold",
  marginTop: 3,
}

const tableWrapper: React.CSSProperties = {
  overflowX: "auto",
  background: "#ffffff",
  borderRadius: 12,
  border:
    "1px solid #e5e7eb",
  boxShadow:
    "0 2px 10px rgba(15,23,42,.04)",
}

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse:
    "collapse",
  minWidth: 900,
}

const th: React.CSSProperties = {
  padding: 13,
  textAlign: "left",
  background: "#f1f5f9",
  borderBottom:
    "1px solid #e2e8f0",
  fontSize: 13,
  color: "#334155",
  whiteSpace: "nowrap",
}

const td: React.CSSProperties = {
  padding: 13,
  borderBottom:
    "1px solid #e5e7eb",
  verticalAlign: "middle",
}

const rowStyle: React.CSSProperties = {
  background: "#ffffff",
}

const primaryButton: React.CSSProperties = {
  border: "none",
  background: "#2563eb",
  color: "#ffffff",
  padding: "10px 15px",
  borderRadius: 8,
  cursor: "pointer",
  fontWeight: "bold",
  whiteSpace: "nowrap",
}

const secondaryButton: React.CSSProperties = {
  border:
    "1px solid #cbd5e1",
  background: "#ffffff",
  color: "#334155",
  padding: "10px 15px",
  borderRadius: 8,
  cursor: "pointer",
  fontWeight: 600,
  whiteSpace: "nowrap",
}

const statusBadge: React.CSSProperties = {
  display: "inline-block",
  padding: "5px 9px",
  borderRadius: 999,
  fontSize: 11,
  fontWeight: "bold",
  whiteSpace: "nowrap",
}

const statusBadgeLarge: React.CSSProperties = {
  display: "inline-block",
  padding: "7px 13px",
  borderRadius: 999,
  fontSize: 12,
  fontWeight: "bold",
}

const loadingBox: React.CSSProperties = {
  background: "#ffffff",
  borderRadius: 12,
  padding: 50,
  textAlign: "center",
  border:
    "1px solid #e5e7eb",
}

const loadingIcon: React.CSSProperties = {
  fontSize: 35,
}

const emptyBox: React.CSSProperties = {
  background: "#ffffff",
  borderRadius: 12,
  padding: 60,
  textAlign: "center",
  border:
    "1px solid #e5e7eb",
}

const emptyIcon: React.CSSProperties = {
  fontSize: 45,
}

const modalOverlay: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background:
    "rgba(15,23,42,.65)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 20,
  overflowY: "auto",
  zIndex: 1000,
}

const invoiceStyle: React.CSSProperties = {
  background: "#ffffff",
  padding: 35,
  maxWidth: 950,
  width: "100%",
  borderRadius: 10,
  boxShadow:
    "0 20px 60px rgba(0,0,0,.25)",
  margin: "30px auto",
}

const invoiceHeader: React.CSSProperties = {
  display: "flex",
  gap: 20,
  alignItems: "flex-start",
}

const logoContainer: React.CSSProperties = {
  width: 90,
  minWidth: 90,
  height: 90,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
}

const logoStyle: React.CSSProperties = {
  width: 90,
  height: 90,
  objectFit: "contain",
}

const logoPlaceholder: React.CSSProperties = {
  width: 75,
  height: 75,
  borderRadius: 12,
  background: "#eff6ff",
  color: "#2563eb",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: 24,
  fontWeight: "bold",
}

const companyInfo: React.CSSProperties = {
  flex: 1,
}

const companyLine: React.CSSProperties = {
  marginTop: 5,
  color: "#64748b",
  fontSize: 13,
}

const invoiceNumberBox: React.CSSProperties = {
  textAlign: "right",
  minWidth: 210,
}

const separator: React.CSSProperties = {
  borderTop:
    "1px solid #e2e8f0",
  margin:
    "25px 0",
}

const clientBox: React.CSSProperties = {
  padding: 17,
  background: "#f8fafc",
  border:
    "1px solid #e2e8f0",
  borderRadius: 9,
  marginBottom: 20,
  display: "flex",
  justifyContent:
    "space-between",
  gap: 20,
}

const sectionLabel: React.CSSProperties = {
  fontSize: 11,
  fontWeight: "bold",
  color: "#64748b",
  letterSpacing: 1,
}

const bottomSection: React.CSSProperties = {
  display: "flex",
  justifyContent:
    "space-between",
  alignItems: "flex-start",
  gap: 30,
  marginTop: 25,
}

const paymentInfo: React.CSSProperties = {
  flex: 1,
  color: "#475569",
}

const totals: React.CSSProperties = {
  width: 360,
  maxWidth: "100%",
}

const totalLine: React.CSSProperties = {
  display: "flex",
  justifyContent:
    "space-between",
  gap: 20,
  lineHeight: 1.8,
  marginBottom: 5,
}

const invoiceFooter: React.CSSProperties = {
  textAlign: "center",
  marginTop: 45,
  paddingTop: 20,
  borderTop:
    "1px solid #e2e8f0",
  color: "#64748b",
}

const printButtons: React.CSSProperties = {
  display: "flex",
  justifyContent:
    "center",
  gap: 10,
  marginTop: 25,
  paddingTop: 20,
  borderTop:
    "1px solid #e2e8f0",
}