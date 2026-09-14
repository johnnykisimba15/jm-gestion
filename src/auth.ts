import { supabase } from "./lib/supabaseClient"

export type UserAccess = {
  userId: string
  email: string
  role: string | null
  isSuperAdmin: boolean
}

export type UserEstablishment = {
  id: string
  nom: string
  type_activite: string
  ville: string
  telephone: string
  responsable_nom: string
  responsable_fonction: string
  email: string
  actif: boolean
}

export async function getCurrentUserAccess(): Promise<UserAccess | null> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    return null
  }

  const role =
    user.app_metadata?.role ??
    null

  return {
    userId: user.id,
    email: user.email ?? "",
    role,
    isSuperAdmin: role === "super_admin",
  }
}


export async function getCurrentEstablishment(): Promise<UserEstablishment | null> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()

  if (userError || !user) {
    return null
  }

  const { data, error } = await supabase
    .from("etablissements")
    .select(`
      id,
      nom,
      type_activite,
      ville,
      telephone,
      responsable_nom,
      responsable_fonction,
      email,
      actif
    `)
    .eq("user_id", user.id)
    .maybeSingle()

  if (error) {
    console.error(
      "Erreur récupération établissement :",
      error.message
    )

    return null
  }

  return data
}