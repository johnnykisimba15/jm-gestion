
import { supabase } from "./lib/supabaseClient"
import {
  createDefaultDocumentConfig,
  type DocumentConfig,
} from "./documentTypes"

type EstablishmentDocumentInfo = Partial<{
  nom: string
  ville: string
  telephone: string
  email: string
  responsable_nom: string
  responsable_fonction: string
}>

const TABLE = "document_configurations"

export async function getDocumentConfig(
  establishmentId: string,
  establishment?: EstablishmentDocumentInfo,
): Promise<DocumentConfig> {
  const { data, error } = await supabase
    .from(TABLE)
    .select("*")
    .eq("establishment_id", establishmentId)
    .maybeSingle()

  if (error) {
    throw new Error(
      `Chargement de la configuration documentaire : ${error.message}`,
    )
  }

  return data
    ? (data as DocumentConfig)
    : createDefaultDocumentConfig(establishmentId, establishment)
}

export async function saveDocumentConfig(
  config: DocumentConfig,
): Promise<DocumentConfig> {
  const payload = {
    ...config,
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from(TABLE)
    .upsert(payload, { onConflict: "establishment_id" })
    .select("*")
    .single()

  if (error) {
    throw new Error(
      `Enregistrement de la configuration documentaire : ${error.message}`,
    )
  }

  return data as DocumentConfig
}
