
import { useState } from "react"
import DocumentRenderer from "./DocumentRenderer"
import {
  createSampleDocument,
  DOCUMENT_KINDS,
  type DocumentConfig,
  type DocumentKind,
} from "./documentTypes"

type Props = {
  config: DocumentConfig
}

export default function ApercuDocument({ config }: Props) {
  const [kind, setKind] = useState<DocumentKind>("facture")

  const sample = createSampleDocument(kind)

  return (
    <section className="jm-doc-panel">
      <div className="jm-doc-panel-heading">
        <div>
          <h2>Aperçu des documents</h2>
          <p>
            Visualisez le rendu avec l'identité de votre établissement.
          </p>
        </div>

        <div className="jm-doc-preview-actions">
          <select
            value={kind}
            onChange={(event) =>
              setKind(event.target.value as DocumentKind)
            }
          >
            {DOCUMENT_KINDS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="jm-doc-button jm-doc-button-primary"
            onClick={() => window.print()}
          >
            Imprimer / PDF
          </button>
        </div>
      </div>

      <div className="jm-doc-preview-stage">
        <DocumentRenderer
          config={config}
          document={sample}
        />
      </div>
    </section>
  )
}
