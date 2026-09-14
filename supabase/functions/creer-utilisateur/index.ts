import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders,
    })
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")

    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error("Configuration Supabase manquante.")
    }

    // Client administrateur
    // IMPORTANT : cette clé reste uniquement côté serveur.
    const supabaseAdmin = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      },
    )

    // Vérifier la session de l'utilisateur qui appelle la fonction
    const authHeader = req.headers.get("Authorization")

    if (!authHeader) {
      throw new Error("Utilisateur non authentifié.")
    }

    const token = authHeader.replace("Bearer ", "")

    const {
      data: { user: currentUser },
      error: currentUserError,
    } = await supabaseAdmin.auth.getUser(token)

    if (currentUserError || !currentUser) {
      throw new Error("Session utilisateur invalide.")
    }

    // Récupérer les données envoyées par Users.tsx
    const body = await req.json()

    const {
      email,
      password,
      nom,
      telephone,
      role,
      etablissement_id,
    } = body

    // Vérifications
    if (
      !email ||
      !password ||
      !nom ||
      !role ||
      !etablissement_id
    ) {
      throw new Error(
        "Tous les champs obligatoires doivent être renseignés.",
      )
    }

    if (role !== "gerant" && role !== "employe") {
      throw new Error("Rôle invalide.")
    }

    if (String(password).length < 6) {
      throw new Error(
        "Le mot de passe doit contenir au moins 6 caractères.",
      )
    }

    // Vérifier que l'utilisateur connecté est ADMIN
    // de cet établissement
    const {
      data: adminProfile,
      error: adminError,
    } = await supabaseAdmin
      .from("profils")
      .select(
        "id, etablissement_id, role, actif",
      )
      .eq("id", currentUser.id)
      .eq("etablissement_id", etablissement_id)
      .eq("role", "admin")
      .eq("actif", true)
      .maybeSingle()

    if (adminError) {
      console.error(
        "Erreur vérification admin :",
        adminError,
      )

      throw new Error(
        "Impossible de vérifier les droits administrateur.",
      )
    }

    if (!adminProfile) {
      throw new Error(
        "Accès refusé : administrateur requis.",
      )
    }

    // Normaliser l'adresse email
    const normalizedEmail = String(email)
      .trim()
      .toLowerCase()

    // Vérifier si l'email existe déjà
    const {
      data: existingUsers,
      error: listUsersError,
    } = await supabaseAdmin.auth.admin.listUsers()

    if (listUsersError) {
      throw new Error(
        "Impossible de vérifier l'adresse email.",
      )
    }

    const emailExists = existingUsers.users.some(
      (user) =>
        user.email?.toLowerCase() ===
        normalizedEmail,
    )

    if (emailExists) {
      throw new Error(
        "Cet email existe déjà.",
      )
    }

    // Créer le compte Auth
    const {
      data: authData,
      error: authError,
    } = await supabaseAdmin.auth.admin.createUser({
      email: normalizedEmail,
      password: String(password),
      email_confirm: true,

      user_metadata: {
        nom: String(nom).trim(),
        telephone: telephone
          ? String(telephone).trim()
          : "",
      },
    })

    if (authError || !authData.user) {
      console.error(
        "Erreur création Auth :",
        authError,
      )

      throw new Error(
        authError?.message ||
          "Impossible de créer le compte utilisateur.",
      )
    }

    const newUser = authData.user

    // Créer le profil correspondant
    const {
      error: profileError,
    } = await supabaseAdmin
      .from("profils")
      .insert({
        id: newUser.id,
        etablissement_id: etablissement_id,
        nom: String(nom).trim(),
        telephone: telephone
          ? String(telephone).trim()
          : null,
        role: role,
        actif: true,
      })

    // Si la création du profil échoue,
    // supprimer également le compte Auth
    if (profileError) {
      console.error(
        "Erreur création profil :",
        profileError,
      )

      await supabaseAdmin.auth.admin.deleteUser(
        newUser.id,
      )

      throw new Error(
        "Impossible de créer le profil : " +
          profileError.message,
      )
    }

    // Succès
    return new Response(
      JSON.stringify({
        success: true,
        message: "Utilisateur créé avec succès.",
        user_id: newUser.id,
        role: role,
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      },
    )
  } catch (error) {
    console.error(
      "Erreur Edge Function :",
      error,
    )

    return new Response(
      JSON.stringify({
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Une erreur inattendue s'est produite.",
      }),
      {
        status: 400,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      },
    )
  }
})