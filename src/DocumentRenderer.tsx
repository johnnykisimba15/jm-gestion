import type { DocumentConfig, DocumentPreviewData } from "./documentTypes"
import DocumentLayout from "./DocumentLayout"

type Props = { config: DocumentConfig; document: DocumentPreviewData }

const money = (amount: number, devise: string) => `${new Intl.NumberFormat("fr-FR").format(amount)} ${devise}`

export default function DocumentRenderer({ config, document }: Props) {
  const title = ({ facture: "Facture", recu: "Reçu de paiement", rapport: "Rapport", attestation: "Attestation", bulletin: "Bulletin", contrat: "Contrat" })[document.kind]
  return (
    <DocumentLayout config={config} title={title} reference={document.reference} date={document.date} showSignature={document.kind !== "rapport"}>
      <section className="jm-doc-recipient">
        <strong>{document.kind === "attestation" ? "Bénéficiaire" : "Destinataire"}</strong>
        <span>{document.destinataire}</span>
      </section>
      <h3 className="jm-doc-object" style={{ color: config.couleur_secondaire }}>{document.objet}</h3>
      {(document.kind === "facture" || document.kind === "recu" || document.kind === "bulletin") ? (
        <table className="jm-doc-table">
          <thead><tr><th>Désignation</th><th>Qté</th><th>Prix unitaire</th><th>Montant</th></tr></thead>
          <tbody>{document.lignes.map((line, index) => <tr key={`${line.designation}-${index}`}><td>{line.designation}</td><td>{line.quantite}</td><td>{money(line.prix_unitaire, document.devise)}</td><td>{money(line.montant, document.devise)}</td></tr>)}</tbody>
          <tfoot><tr><td colSpan={3}>TOTAL</td><td>{money(document.total, document.devise)}</td></tr></tfoot>
        </table>
      ) : (
        <div className="jm-doc-text"><p>{document.commentaire}</p><p>Le présent document est établi pour servir et valoir ce que de droit.</p></div>
      )}
      {document.commentaire ? <p className="jm-doc-note">{document.commentaire}</p> : null}
    </DocumentLayout>
  )
}
