import type { CSSProperties, ReactNode } from "react"
import type { DocumentConfig } from "./documentTypes"
import DocumentHeader from "./DocumentHeader"
import DocumentFooter from "./DocumentFooter"
import "./documents.css"

type Props = {
  config: DocumentConfig
  title: string
  reference?: string
  date?: string
  children: ReactNode
  showSignature?: boolean
}

export default function DocumentLayout({ config, title, reference, date, children, showSignature = true }: Props) {
  const style = { "--jm-doc-accent": config.couleur_principale || "#8F1D1D", "--jm-doc-secondary": config.couleur_secondaire || "#5F0F0F" } as CSSProperties
  return (
    <article className="jm-document-page" style={style}>
      <DocumentHeader config={config} title={title} reference={reference} date={date} />
      <main className="jm-doc-content">{children}</main>
      <DocumentFooter config={config} showSignature={showSignature} />
    </article>
  )
}
