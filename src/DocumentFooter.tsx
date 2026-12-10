
import type { CSSProperties } from "react"
import type { DocumentConfig } from "./documentTypes"

type Props = {
  config: DocumentConfig
  showSignature?: boolean
}

export default function DocumentFooter({
  config,
  showSignature = true,
}: Props) {
  const footerStyle: CSSProperties = {
    borderTop: `2px solid ${config.couleur_principale || "#8F1D1D"}`,
    marginTop: "28px",
    paddingTop: "14px",
    color: "#444",
    fontSize: "10px",
  }

  const afficherSignature =
    showSignature && config.afficher_signature

  const afficherCachet =
    showSignature && config.afficher_cachet

  return (
    <footer className="jm-doc-footer" style={footerStyle}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: "20px",
          flexWrap: "wrap",
        }}
      >
        <div style={{ flex: 1, minWidth: "180px" }}>
          {config.texte_pied_page && (
            <p style={{ margin: "0 0 5px" }}>
              {config.texte_pied_page}
            </p>
          )}

          {config.telephone && (
            <p style={{ margin: "3px 0" }}>
              Téléphone : {config.telephone}
            </p>
          )}

          {config.email && (
            <p style={{ margin: "3px 0" }}>
              E-mail : {config.email}
            </p>
          )}

          {config.numero_impot && (
            <p style={{ margin: "3px 0" }}>
              N° Impôt : {config.numero_impot}
            </p>
          )}

          {config.registre_commerce && (
            <p style={{ margin: "3px 0" }}>
              RCCM : {config.registre_commerce}
            </p>
          )}
        </div>

        {(afficherSignature || afficherCachet) && (
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "flex-end",
              gap: "20px",
              flexWrap: "wrap",
            }}
          >
            {afficherSignature && (
              <div style={{ textAlign: "center", minWidth: "110px" }}>
                {config.signature_url && (
                  <img
                    src={config.signature_url}
                    alt="Signature du responsable"
                    style={{
                      display: "block",
                      maxWidth: "120px",
                      maxHeight: "55px",
                      objectFit: "contain",
                      margin: "0 auto 5px",
                    }}
                  />
                )}

                <div
                  style={{
                    borderTop: "1px solid #777",
                    paddingTop: "5px",
                  }}
                >
                  <strong>
                    {config.responsable_nom || "Responsable"}
                  </strong>

                  {config.responsable_fonction && (
                    <div>{config.responsable_fonction}</div>
                  )}
                </div>
              </div>
            )}

            {afficherCachet && config.cachet_url && (
              <div style={{ textAlign: "center" }}>
                <img
                  src={config.cachet_url}
                  alt="Cachet de l'établissement"
                  style={{
                    maxWidth: "85px",
                    maxHeight: "85px",
                    objectFit: "contain",
                  }}
                />
              </div>
            )}
          </div>
        )}
      </div>
    </footer>
  )
}
