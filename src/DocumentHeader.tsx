import type { DocumentConfig } from "./documentTypes"

type Props = { config: DocumentConfig; title: string; reference?: string; date?: string }

export default function DocumentHeader({ config, title, reference, date }: Props) {
  const accent = config.couleur_principale || "#8F1D1D"
  return (
    <header className="jm-doc-header" style={{ borderBottom: `3px solid ${accent}` }}>
      <div className="jm-doc-brand">
        {config.afficher_logo && config.logo_url ? <img className="jm-doc-logo" src={config.logo_url} alt="Logo de l'établissement" /> : null}
        <div className="jm-doc-identity">
          <h2 style={{ color: accent }}>{config.nom_etablissement || "Nom de l'établissement"}</h2>
          {config.slogan ? <p className="jm-doc-slogan">{config.slogan}</p> : null}
          <p>{[config.adresse, config.ville].filter(Boolean).join(" · ")}</p>
          <p>{[config.telephone, config.email].filter(Boolean).join(" · ")}</p>
          {config.numero_impot ? <p>N° impôt : {config.numero_impot}</p> : null}
          {config.registre_commerce ? <p>RCCM : {config.registre_commerce}</p> : null}
        </div>
      </div>
      <div className="jm-doc-meta">
        <strong>{title.toLocaleUpperCase("fr-FR")}</strong>
        {reference ? <span>Référence : {reference}</span> : null}
        {date ? <span>Date : {date}</span> : null}
      </div>
    </header>
  )
}
