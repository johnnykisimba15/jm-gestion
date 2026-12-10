import { useEffect, useState } from "react"
import ConfigurationDocument from "./ConfigurationDocument"
import ApercuDocument from "./ApercuDocument"
import { getDocumentConfig, saveDocumentConfig } from "./documentService"
import { createDefaultDocumentConfig, type DocumentConfig } from "./documentTypes"
import "./documents.css"

type Props = {
  establishmentId: string
  onBack: () => void
  establishment?: { nom?: string; ville?: string; telephone?: string; email?: string; responsable_nom?: string; responsable_fonction?: string }
}

export default function GestionDocuments({ establishmentId, onBack, establishment }: Props) {
  const [config, setConfig] = useState<DocumentConfig>(() => createDefaultDocumentConfig(establishmentId, establishment))
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [tab, setTab] = useState<"configuration" | "apercu">("configuration")

  useEffect(() => {
    let active = true
    setLoading(true); setError("")
    getDocumentConfig(establishmentId, establishment)
      .then((value) => { if (active) setConfig(value) })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Erreur de chargement") })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [establishmentId, establishment?.nom, establishment?.ville, establishment?.telephone, establishment?.email, establishment?.responsable_nom, establishment?.responsable_fonction])

  const save = async (next: DocumentConfig) => {
    setSaving(true); setError("")
    try { const saved = await saveDocumentConfig({ ...next, establishment_id: establishmentId }); setConfig(saved) }
    catch (reason) { const message = reason instanceof Error ? reason.message : "Erreur d'enregistrement"; setError(message); throw reason }
    finally { setSaving(false) }
  }

  return (
    <div className="jm-doc-app">
      <button type="button" className="jm-doc-back" onClick={onBack}>← Retour</button>
      <header className="jm-doc-app-header"><div><span className="jm-doc-eyebrow">JM GESTION · OUTILS COMMUNS</span><h1>Gestion des documents</h1><p>Configurez une présentation professionnelle commune à tous les documents de votre établissement.</p></div><div className="jm-doc-mark">JM<br/><small>DOCS</small></div></header>
      <nav className="jm-doc-tabs" aria-label="Gestion des documents">
        <button type="button" className={tab === "configuration" ? "active" : ""} onClick={() => setTab("configuration")}>⚙️ Configuration</button>
        <button type="button" className={tab === "apercu" ? "active" : ""} onClick={() => setTab("apercu")}>▣ Aperçu des documents</button>
      </nav>
      {error ? <div className="jm-doc-error" role="alert">{error}{error.includes("document_configurations") ? " — Exécutez d'abord le script SQL fourni avec ce module." : ""}</div> : null}
      {loading ? <div className="jm-doc-panel">Chargement de la configuration…</div> : tab === "configuration" ? <ConfigurationDocument config={config} saving={saving} onSave={save} /> : <ApercuDocument config={config} />}
    </div>
  )
}
