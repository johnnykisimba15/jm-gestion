export type DocumentConfig = {
  id?: string
  establishment_id: string
  nom_etablissement: string
  slogan: string
  adresse: string
  ville: string
  telephone: string
  email: string
  numero_impot: string
  registre_commerce: string
  logo_url: string
  cachet_url: string
  signature_url: string
  responsable_nom: string
  responsable_fonction: string
  couleur_principale: string
  couleur_secondaire: string
  texte_pied_page: string
  afficher_logo: boolean
  afficher_cachet: boolean
  afficher_signature: boolean
  afficher_numero_page: boolean
  created_at?: string
  updated_at?: string
}

export type DocumentKind = "facture" | "recu" | "rapport" | "attestation" | "bulletin" | "contrat"

export type DocumentPreviewData = {
  kind: DocumentKind
  reference: string
  date: string
  destinataire: string
  objet: string
  lignes: Array<{ designation: string; quantite: number; prix_unitaire: number; montant: number }>
  total: number
  devise: string
  commentaire: string
}

export const DOCUMENT_KINDS: Array<{ value: DocumentKind; label: string }> = [
  { value: "facture", label: "Facture" },
  { value: "recu", label: "Reçu de paiement" },
  { value: "rapport", label: "Rapport" },
  { value: "attestation", label: "Attestation" },
  { value: "bulletin", label: "Bulletin" },
  { value: "contrat", label: "Contrat" },
]

export function createDefaultDocumentConfig(establishmentId: string, establishment?: Partial<{
  nom: string; ville: string; telephone: string; email: string; responsable_nom: string; responsable_fonction: string
}>): DocumentConfig {
  return {
    establishment_id: establishmentId,
    nom_etablissement: establishment?.nom ?? "",
    slogan: "",
    adresse: "",
    ville: establishment?.ville ?? "",
    telephone: establishment?.telephone ?? "",
    email: establishment?.email ?? "",
    numero_impot: "",
    registre_commerce: "",
    logo_url: "",
    cachet_url: "",
    signature_url: "",
    responsable_nom: establishment?.responsable_nom ?? "",
    responsable_fonction: establishment?.responsable_fonction ?? "Responsable",
    couleur_principale: "#8F1D1D",
    couleur_secondaire: "#5F0F0F",
    texte_pied_page: "Document généré par JM Gestion",
    afficher_logo: true,
    afficher_cachet: true,
    afficher_signature: true,
    afficher_numero_page: false,
  }
}

export function createSampleDocument(kind: DocumentKind): DocumentPreviewData {
  const lignes = [
    { designation: "Prestation / article exemple", quantite: 1, prix_unitaire: 50000, montant: 50000 },
    { designation: "Service complémentaire", quantite: 1, prix_unitaire: 25000, montant: 25000 },
  ]
  return {
    kind,
    reference: kind.toUpperCase().slice(0, 3) + "-2026-0001",
    date: new Date().toISOString().slice(0, 10),
    destinataire: "Nom du client / bénéficiaire",
    objet: kind === "attestation" ? "Attestation de service" : kind === "contrat" ? "Contrat de prestation" : "Document de démonstration",
    lignes,
    total: lignes.reduce((sum, line) => sum + line.montant, 0),
    devise: "CDF",
    commentaire: "Ceci est un aperçu. Les données réelles seront fournies par le module concerné.",
  }
}
