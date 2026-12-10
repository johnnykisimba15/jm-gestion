
import { createClient } from "npm:@supabase/supabase-js@2";

// ============================================================
// CORS
// ============================================================

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// ============================================================
// TYPES
// ============================================================

type CreateUserBody = {
  email?: unknown;
  password?: unknown;
  nom?: unknown;
  telephone?: unknown;
  role?: unknown;
  etablissement_id?: unknown;
};

// ============================================================
// RÉPONSE JSON
// ============================================================

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

// ============================================================
// EDGE FUNCTION
// ============================================================

Deno.serve(async (req: Request) => {
  // OPTIONS
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      status: 200,
      headers: corsHeaders,
    });
  }

  // POST uniquement
  if (req.method !== "POST") {
    return jsonResponse(
      {
        success: false,
        message: "Méthode non autorisée.",
      },
      405,
    );
  }

  let createdUserId: string | null = null;

  try {
    // ========================================================
    // CONFIGURATION SUPABASE
    // ========================================================

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get(
      "SUPABASE_SERVICE_ROLE_KEY",
    );

    if (!supabaseUrl || !serviceRoleKey) {
      console.error("Configuration Supabase manquante.");

      return jsonResponse(
        {
          success: false,
          message: "Configuration Supabase manquante.",
        },
        500,
      );
    }

    const supabaseAdmin = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      },
    );

    // ========================================================
    // AUTHENTIFICATION
    // ========================================================

    const authHeader = req.headers.get("Authorization");

    if (!authHeader?.toLowerCase().startsWith("bearer ")) {
      return jsonResponse(
        {
          success: false,
          message: "Utilisateur non authentifié.",
        },
        401,
      );
    }

    const token = authHeader.substring(7).trim();

    if (!token) {
      return jsonResponse(
        {
          success: false,
          message: "Token d'authentification manquant.",
        },
        401,
      );
    }

    const {
      data: { user: currentUser },
      error: authError,
    } = await supabaseAdmin.auth.getUser(token);

    if (authError || !currentUser) {
      return jsonResponse(
        {
          success: false,
          message: "Session utilisateur invalide.",
        },
        401,
      );
    }

    // ========================================================
    // LECTURE DU BODY
    // ========================================================

    let body: CreateUserBody;

    try {
      body = await req.json() as CreateUserBody;
    } catch {
      return jsonResponse(
        {
          success: false,
          message: "Les données envoyées sont invalides.",
        },
        400,
      );
    }

    // ========================================================
    // RÉCUPÉRATION DES DONNÉES
    // ========================================================

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const password =
      typeof body.password === "string"
        ? body.password
        : "";

    const nom =
      typeof body.nom === "string"
        ? body.nom.trim()
        : "";

    const telephone =
      typeof body.telephone === "string"
        ? body.telephone.trim()
        : "";

    const role =
      typeof body.role === "string"
        ? body.role.trim().toLowerCase()
        : "";

    const etablissementId =
      typeof body.etablissement_id === "string"
        ? body.etablissement_id.trim()
        : "";

    // ========================================================
    // VALIDATION
    // ========================================================

    if (
      !email ||
      !password ||
      !nom ||
      !role ||
      !etablissementId
    ) {
      return jsonResponse(
        {
          success: false,
          message:
            "Tous les champs obligatoires doivent être renseignés.",
        },
        400,
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
      return jsonResponse(
        {
          success: false,
          message: "Adresse email invalide.",
        },
        400,
      );
    }

    if (password.length < 6) {
      return jsonResponse(
        {
          success: false,
          message:
            "Le mot de passe doit contenir au moins 6 caractères.",
        },
        400,
      );
    }

    if (role !== "gerant" && role !== "employe") {
      return jsonResponse(
        {
          success: false,
          message:
            "Rôle invalide. Les rôles autorisés sont : gerant ou employe.",
        },
        400,
      );
    }

    // ========================================================
    // VÉRIFICATION DES DROITS ADMINISTRATEUR
    // ========================================================

    const {
      data: adminProfile,
      error: adminError,
    } = await supabaseAdmin
      .from("profils")
      .select("id, etablissement_id, role, actif")
      .eq("id", currentUser.id)
      .eq("etablissement_id", etablissementId)
      .eq("role", "admin")
      .eq("actif", true)
      .maybeSingle();

    if (adminError) {
      console.error(
        "Erreur vérification administrateur:",
        adminError,
      );

      return jsonResponse(
        {
          success: false,
          message:
            "Impossible de vérifier les droits administrateur.",
        },
        500,
      );
    }

    if (!adminProfile) {
      return jsonResponse(
        {
          success: false,
          message:
            "Accès refusé : administrateur de cet établissement requis.",
        },
        403,
      );
    }

    // ========================================================
    // CRÉATION DU COMPTE AUTH
    // ========================================================

    const {
      data: authData,
      error: createAuthError,
    } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        nom,
        telephone: telephone || null,
        role,
        etablissement_id: etablissementId,
      },
    });

    if (createAuthError || !authData.user) {
      console.error(
        "Erreur création Auth:",
        createAuthError,
      );

      const duplicate =
        createAuthError?.code === "email_exists" ||
        createAuthError?.message
          ?.toLowerCase()
          .includes("already");

      return jsonResponse(
        {
          success: false,
          message: duplicate
            ? "Cet email existe déjà."
            : createAuthError?.message ||
              "Impossible de créer le compte utilisateur.",
        },
        duplicate ? 409 : 400,
      );
    }

    const newUser = authData.user;
    createdUserId = newUser.id;

    // ========================================================
    // CRÉATION DU PROFIL
    // ========================================================

    const { error: profileError } = await supabaseAdmin
      .from("profils")
      .insert({
        id: newUser.id,
        etablissement_id: etablissementId,
        nom,
        telephone: telephone || null,
        role,
        actif: true,
      });

    if (profileError) {
      console.error(
        "Erreur création profil:",
        profileError,
      );

      // Suppression du compte Auth en cas d'échec
      const { error: deleteError } =
        await supabaseAdmin.auth.admin.deleteUser(
          newUser.id,
        );

      if (deleteError) {
        console.error(
          "Erreur suppression compte Auth:",
          deleteError,
        );
      } else {
        createdUserId = null;
      }

      return jsonResponse(
        {
          success: false,
          message:
            "Impossible de créer le profil utilisateur.",
          details: profileError.message,
        },
        500,
      );
    }

    // Création terminée
    createdUserId = null;

    return jsonResponse(
      {
        success: true,
        message: "Utilisateur créé avec succès.",
        user_id: newUser.id,
        role,
        etablissement_id: etablissementId,
      },
      201,
    );
  } catch (error) {
    console.error("Erreur Edge Function:", error);

    return jsonResponse(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "Une erreur inattendue s'est produite.",
      },
      500,
    );
  }
});
