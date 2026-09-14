import {
  useEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react"

import type { Session } from "@supabase/supabase-js"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// AUTHENTIFICATION
// ============================================================

import Register from "./Register"
import Login from "./Login"

// ============================================================
// ESPACE CLIENT
// ============================================================

import ClientDashboard from "./ClientDashboard"
import ClientSidebar from "./ClientSidebar"

// ============================================================
// ESPACE CONCEPTEUR / ADMIN
// ============================================================

import AdminDashboard from "./AdminDashboard"
import AdminSidebar from "./AdminSidebar"
import AdminClients from "./AdminClients"
import AdminEtablissements from "./AdminEtablissements"
import AdminAbonnements from "./AdminAbonnements"
import AdminPaiements from "./AdminPaiements"
import AdminSuccursales from "./AdminSuccursales"
import AdminNouveautes from "./AdminNouveautes"
import AdminAnnonces from "./AdminAnnonces"
import AdminAudit from "./AdminAudit"
import AdminVersions from "./AdminVersions"
import AdminParametres from "./AdminParametres"

// ============================================================
// MODULES SCOLAIRES
// ============================================================

import DashboardPrincipal from "./DashboardPrincipal"
import DashboardDirection from "./DashboardDirection"
import Nouveautes from "./Nouveautes"
import AssistantJM from "./AssistantJM"
import Sections from "./Sections"
import Options from "./options"
import Classes from "./Classes"
import AnneesScolaires from "./AnneesScolaires"
import InscriptionEleve from "./InscriptionEleve"
import Eleves from "./Eleves"
import DoublonsEleves from "./DoublonsEleves"
import ListesEleves from "./ListesEleves"
import ImporterEleves from "./ImporterEleves"
import Promotions from "./Promotions"
import Parents from "./Parents"
import Enseignants from "./Enseignants"
import Matieres from "./Matieres"
import Presences from "./Presences"
import Notes from "./Notes"
import Bulletins from "./Bulletins"
import FraisScolaires from "./FraisScolaires"
import PaiementsScolaires from "./PaiementsScolaires"

// ============================================================
// MODULES GÉNÉRAUX
// ============================================================

import Stock from "./Stock"
import Clients from "./Clients"
import Factures from "./Factures"
import Ventes from "./Ventes"
import Depenses from "./Depenses"
import Paiements from "./Paiements"
import Rapports from "./Rapports"
import Journal from "./Journal"
import Parametres from "./Parametres"
import Reservations from "./Reservations"

// ============================================================
// COULEURS JM GESTION
// ============================================================

const GOLD = "#C9A227"
const GOLD_DARK = "#A77D08"
const GOLD_LIGHT = "#FBF6E6"

const RED = "#C62828"
const RED_DARK = "#991B1B"
const RED_LIGHT = "#FDECEC"

const BLACK = "#111111"
const DARK = "#181818"
const WHITE = "#FFFFFF"
const GRAY = "#6B7280"
const BORDER = "#E5E7EB"

// ============================================================
// TYPES DES PAGES
// ============================================================

type Page =
  | "home"
  | "login"
  | "register"

  | "dashboard"
  | "espace-client"
  | "nouveautes"
  | "infos-etablissement"
  | "succursales"
  | "dashboard-succursales"
  | "users"
  | "roles-permissions"
  | "audit"
  | "abonnement"
  | "paiements-abonnement"
  | "recus"
  | "achat-definitif"
  | "parametres"

  | "dashboard-principal"
  | "dashboard-direction"
  | "assistant-jm"
  | "sections"
  | "options"
  | "classes"
  | "matieres"
  | "annees-scolaires"
  | "inscription-eleve"
  | "eleves"
  | "doublons-eleves"
  | "listes-eleves"
  | "importer-eleves"
  | "promotions"
  | "parents"
  | "enseignants"
  | "presences"
  | "notes"
  | "bulletins"
  | "frais-scolaires"
  | "paiements-scolaires"

  | "clients"
  | "stock"
  | "ventes"
  | "factures"
  | "paiements"
  | "depenses"
  | "rapports"
  | "journal"
  | "reservations"

  | "admin-dashboard"
  | "admin-clients"
  | "admin-etablissements"
  | "admin-abonnements"
  | "admin-paiements"
  | "admin-succursales"
  | "admin-nouveautes"
  | "admin-annonces"
  | "admin-audit"
  | "admin-versions"
  | "admin-parametres"

type ActivityKey =
  | "ecole"
  | "guest-house"
  | "restaurant"
  | "terrasse"
  | "salle-fete"
  | "boutique"
  | "quincaillerie"
  | "pharmacie"
  | "salon"
  | "gestion-stock"
  | "general"

type Establishment = {
  id: string
  nom: string
  type_activite: string
  ville: string
  telephone: string
  responsable_nom: string
  responsable_fonction: string
  email: string
}

type CurrentUser = {
  id: string
  email: string
}

// ============================================================
// ABONNEMENT
// ============================================================

type SubscriptionPlan = "mensuel" | "annuel"

type SubscriptionInfo = {
  id?: string
  formule: SubscriptionPlan | null
  statut: string
  dateDebut: string | null
  dateExpiration: string | null
  montant: number | null
  devise: string
}

const SUBSCRIPTION_TABLE = "abonnements"

// ============================================================
// NORMALISATION
// ============================================================

function normalizeText(
  value: string | null | undefined,
): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

// ============================================================
// ACTIVITÉ
// ============================================================

function getActivityKey(
  type: string | null | undefined,
): ActivityKey {
  const value = normalizeText(type)

  if (value.includes("ecole")) return "ecole"

  if (
    value.includes("guest") ||
    value.includes("maison") ||
    value.includes("hotel") ||
    value.includes("hebergement")
  ) {
    return "guest-house"
  }

  if (value.includes("restaurant")) return "restaurant"
  if (value.includes("terrasse")) return "terrasse"

  if (
    value.includes("salle de fete") ||
    value.includes("salle fete")
  ) {
    return "salle-fete"
  }

  if (value.includes("boutique")) return "boutique"
  if (value.includes("quincaillerie")) return "quincaillerie"
  if (value.includes("pharmacie")) return "pharmacie"
  if (value.includes("salon")) return "salon"
  if (value.includes("stock")) return "gestion-stock"

  return "general"
}

// ============================================================
// NOM ACTIVITÉ
// ============================================================

function getActivityLabel(
  activity: ActivityKey,
): string {
  const labels: Record<ActivityKey, string> = {
    ecole: "École",
    "guest-house": "Maison d'hôtes",
    restaurant: "Restaurant",
    terrasse: "Terrasse",
    "salle-fete": "Salle de fête",
    boutique: "Boutique",
    quincaillerie: "Quincaillerie",
    pharmacie: "Pharmacie",
    salon: "Salon",
    "gestion-stock": "Gestion de stock",
    general: "Gestion professionnelle",
  }

  return labels[activity]
}

// ============================================================
// ICÔNES ACTIVITÉS
// ============================================================

function getActivityIcon(
  activity: ActivityKey,
): string {
  const icons: Record<ActivityKey, string> = {
    ecole: "🏫",
    "guest-house": "🏨",
    restaurant: "🍽️",
    terrasse: "🍻",
    "salle-fete": "🎉",
    boutique: "🛍️",
    quincaillerie: "🔧",
    pharmacie: "💊",
    salon: "💇",
    "gestion-stock": "📦",
    general: "📊",
  }

  return icons[activity]
}

// ============================================================
// ICÔNES PAGES
// ============================================================

function getPageIcon(page: Page): string {
  const icons: Partial<Record<Page, string>> = {
    dashboard: "📊",
    "espace-client": "👤",
    nouveautes: "✨",
    "infos-etablissement": "🏢",
    succursales: "🏬",
    "dashboard-succursales": "📈",
    users: "👥",
    "roles-permissions": "🔐",
    audit: "🔎",
    abonnement: "📦",
    "paiements-abonnement": "💳",
    recus: "🧾",
    "achat-definitif": "🔓",
    parametres: "⚙️",

    "dashboard-principal": "📊",
    "dashboard-direction": "🏫",
    "assistant-jm": "🤖",
    sections: "📚",
    options: "🎓",
    classes: "🏫",
    matieres: "📖",
    "annees-scolaires": "📅",
    "inscription-eleve": "📝",
    eleves: "🎒",
    "doublons-eleves": "♻️",
    "listes-eleves": "📋",
    "importer-eleves": "📥",
    promotions: "⬆️",
    parents: "👪",
    enseignants: "👨‍🏫",
    presences: "🕘",
    notes: "📝",
    bulletins: "📄",
    "frais-scolaires": "💰",
    "paiements-scolaires": "💳",

    clients: "👥",
    stock: "📦",
    ventes: "🛒",
    factures: "🧾",
    paiements: "💳",
    depenses: "💸",
    rapports: "📊",
    journal: "📔",
    reservations: "📅",

    "admin-dashboard": "📊",
    "admin-clients": "👥",
    "admin-etablissements": "🏢",
    "admin-abonnements": "📦",
    "admin-paiements": "💳",
    "admin-succursales": "🏬",
    "admin-nouveautes": "✨",
    "admin-annonces": "📢",
    "admin-audit": "🔎",
    "admin-versions": "🚀",
    "admin-parametres": "⚙️",
  }

  return icons[page] ?? "📌"
}

// ============================================================
// TITRES
// ============================================================

function getPageTitle(page: Page): string {
  const titles: Partial<Record<Page, string>> = {
    dashboard: "Tableau de bord",
    "espace-client": "Espace client",
    nouveautes: "Nouveautés",
    "infos-etablissement": "Informations de l'établissement",
    succursales: "Mes succursales",
    "dashboard-succursales": "Dashboard succursales",
    users: "Utilisateurs",
    "roles-permissions": "Rôles & permissions",
    audit: "Audit",
    abonnement: "Mon abonnement",
    "paiements-abonnement": "Payer / renouveler",
    recus: "Mes paiements & reçus",
    "achat-definitif": "Achat définitif",
    parametres: "Paramètres",

    "dashboard-principal": "Dashboard principal",
    "dashboard-direction": "Dashboard direction",
    "assistant-jm": "Assistant JM",
    sections: "Sections",
    options: "Options scolaires",
    classes: "Classes",
    matieres: "Matières",
    "annees-scolaires": "Années scolaires",
    "inscription-eleve": "Inscription élève",
    eleves: "Élèves",
    "doublons-eleves": "Doublons élèves",
    "listes-eleves": "Listes des élèves",
    "importer-eleves": "Importer les élèves",
    promotions: "Promotions",
    parents: "Parents",
    enseignants: "Enseignants",
    presences: "Présences",
    notes: "Notes",
    bulletins: "Bulletins",
    "frais-scolaires": "Frais scolaires",
    "paiements-scolaires": "Paiements scolaires",

    clients: "Clients",
    stock: "Stock",
    ventes: "Ventes",
    factures: "Factures",
    paiements: "Paiements",
    depenses: "Dépenses",
    rapports: "Rapports",
    journal: "Journal",
    reservations: "Réservations",

    "admin-dashboard": "Dashboard concepteur",
    "admin-clients": "Clients JM GESTION",
    "admin-etablissements": "Établissements",
    "admin-abonnements": "Abonnements",
    "admin-paiements": "Paiements",
    "admin-succursales": "Succursales",
    "admin-nouveautes": "Nouveautés",
    "admin-annonces": "Annonces",
    "admin-audit": "Audit global",
    "admin-versions": "Versions",
    "admin-parametres": "Paramètres plateforme",
  }

  return titles[page] ?? "JM GESTION"
}

// ============================================================
// ROUTES
// ============================================================

function pageToPath(page: Page): string {
  const routes: Record<Page, string> = {
    home: "/",
    login: "/connexion",
    register: "/inscription",

    dashboard: "/client/dashboard",
    "espace-client": "/client",
    nouveautes: "/client/nouveautes",
    "infos-etablissement": "/client/infos-etablissement",
    succursales: "/client/succursales",
    "dashboard-succursales": "/client/dashboard-succursales",
    users: "/client/utilisateurs",
    "roles-permissions": "/client/roles-permissions",
    audit: "/client/audit",
    abonnement: "/client/abonnement",
    "paiements-abonnement": "/client/payer-renouveler",
    recus: "/client/recus",
    "achat-definitif": "/client/achat-definitif",
    parametres: "/client/parametres",

    "dashboard-principal": "/client/ecole/dashboard",
    "dashboard-direction": "/client/ecole/direction",
    "assistant-jm": "/client/ecole/assistant",
    sections: "/client/ecole/sections",
    options: "/client/ecole/options",
    classes: "/client/ecole/classes",
    matieres: "/client/ecole/matieres",
    "annees-scolaires": "/client/ecole/annees-scolaires",
    "inscription-eleve": "/client/ecole/inscription",
    eleves: "/client/ecole/eleves",
    "doublons-eleves": "/client/ecole/doublons",
    "listes-eleves": "/client/ecole/listes",
    "importer-eleves": "/client/ecole/importer",
    promotions: "/client/ecole/promotions",
    parents: "/client/ecole/parents",
    enseignants: "/client/ecole/enseignants",
    presences: "/client/ecole/presences",
    notes: "/client/ecole/notes",
    bulletins: "/client/ecole/bulletins",
    "frais-scolaires": "/client/ecole/frais",
    "paiements-scolaires": "/client/ecole/paiements",

    clients: "/client/clients",
    stock: "/client/stock",
    ventes: "/client/ventes",
    factures: "/client/factures",
    paiements: "/client/paiements",
    depenses: "/client/depenses",
    rapports: "/client/rapports",
    journal: "/client/journal",
    reservations: "/client/reservations",

    "admin-dashboard": "/admin-jm/dashboard",
    "admin-clients": "/admin-jm/clients",
    "admin-etablissements": "/admin-jm/etablissements",
    "admin-abonnements": "/admin-jm/abonnements",
    "admin-paiements": "/admin-jm/paiements",
    "admin-succursales": "/admin-jm/succursales",
    "admin-nouveautes": "/admin-jm/nouveautes",
    "admin-annonces": "/admin-jm/annonces",
    "admin-audit": "/admin-jm/audit",
    "admin-versions": "/admin-jm/versions",
    "admin-parametres": "/admin-jm/parametres",
  }

  return routes[page]
}

// ============================================================
// ROUTE → PAGE
// ============================================================

function pathToPage(pathname: string): Page {
  const cleanPath =
    pathname.replace(/\/+$/, "") || "/"

  const routes: Array<[string, Page]> = [
    ["/connexion", "login"],
    ["/inscription", "register"],

    ["/client/dashboard", "dashboard"],
    ["/client", "espace-client"],
    ["/client/nouveautes", "nouveautes"],
    ["/client/infos-etablissement", "infos-etablissement"],
    ["/client/dashboard-succursales", "dashboard-succursales"],
    ["/client/succursales", "succursales"],
    ["/client/utilisateurs", "users"],
    ["/client/roles-permissions", "roles-permissions"],
    ["/client/audit", "audit"],
    ["/client/abonnement", "abonnement"],
    ["/client/payer-renouveler", "paiements-abonnement"],
    ["/client/recus", "recus"],
    ["/client/achat-definitif", "achat-definitif"],
    ["/client/parametres", "parametres"],

    ["/client/ecole/dashboard", "dashboard-principal"],
    ["/client/ecole/direction", "dashboard-direction"],
    ["/client/ecole/assistant", "assistant-jm"],
    ["/client/ecole/sections", "sections"],
    ["/client/ecole/options", "options"],
    ["/client/ecole/classes", "classes"],
    ["/client/ecole/matieres", "matieres"],
    ["/client/ecole/annees-scolaires", "annees-scolaires"],
    ["/client/ecole/inscription", "inscription-eleve"],
    ["/client/ecole/eleves", "eleves"],
    ["/client/ecole/doublons", "doublons-eleves"],
    ["/client/ecole/listes", "listes-eleves"],
    ["/client/ecole/importer", "importer-eleves"],
    ["/client/ecole/promotions", "promotions"],
    ["/client/ecole/parents", "parents"],
    ["/client/ecole/enseignants", "enseignants"],
    ["/client/ecole/presences", "presences"],
    ["/client/ecole/notes", "notes"],
    ["/client/ecole/bulletins", "bulletins"],
    ["/client/ecole/frais", "frais-scolaires"],
    ["/client/ecole/paiements", "paiements-scolaires"],

    ["/client/clients", "clients"],
    ["/client/stock", "stock"],
    ["/client/ventes", "ventes"],
    ["/client/factures", "factures"],
    ["/client/paiements", "paiements"],
    ["/client/depenses", "depenses"],
    ["/client/rapports", "rapports"],
    ["/client/journal", "journal"],
    ["/client/reservations", "reservations"],

    ["/admin-jm/dashboard", "admin-dashboard"],
    ["/admin-jm/clients", "admin-clients"],
    ["/admin-jm/etablissements", "admin-etablissements"],
    ["/admin-jm/abonnements", "admin-abonnements"],
    ["/admin-jm/paiements", "admin-paiements"],
    ["/admin-jm/succursales", "admin-succursales"],
    ["/admin-jm/nouveautes", "admin-nouveautes"],
    ["/admin-jm/annonces", "admin-annonces"],
    ["/admin-jm/audit", "admin-audit"],
    ["/admin-jm/versions", "admin-versions"],
    ["/admin-jm/parametres", "admin-parametres"],
  ]

  for (const [route, page] of routes) {
    if (cleanPath === route) {
      return page
    }
  }

  return "home"
}

// ============================================================
// SUPABASE — ÉTABLISSEMENT
// ============================================================

async function loadEstablishment(
  userId: string,
): Promise<Establishment | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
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
        email
      `)
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle()

    if (!error && data) {
      return data as Establishment
    }

    if (attempt < 2) {
      await new Promise<void>((resolve) =>
        setTimeout(resolve, 500),
      )
    }
  }

  return null
}

// ============================================================
// ABONNEMENT — CHARGEMENT
// ============================================================

function getField(
  row: Record<string, unknown>,
  names: string[],
): unknown {
  for (const name of names) {
    if (
      Object.prototype.hasOwnProperty.call(
        row,
        name,
      )
    ) {
      return row[name]
    }
  }

  return null
}

function parsePlan(
  value: unknown,
): SubscriptionPlan | null {
  const text = normalizeText(
    String(value ?? ""),
  )

  if (
    text.includes("annuel") ||
    text.includes("annual") ||
    text.includes("12 mois")
  ) {
    return "annuel"
  }

  if (
    text.includes("mensuel") ||
    text.includes("monthly") ||
    text.includes("1 mois")
  ) {
    return "mensuel"
  }

  return null
}

function formatDate(
  value: unknown,
): string {
  if (!value) return "Non définie"

  const date = new Date(String(value))

  if (Number.isNaN(date.getTime())) {
    return String(value)
  }

  return date.toLocaleDateString(
    "fr-FR",
    {
      day: "2-digit",
      month: "long",
      year: "numeric",
    },
  )
}

function calculateSubscriptionStatus(
  expiration: string | null,
  status: string,
): string {
  if (status) {
    const normalized = normalizeText(status)

    if (
      normalized.includes("expire") ||
      normalized.includes("inactif") ||
      normalized.includes("suspend")
    ) {
      return "Expiré"
    }

    if (
      normalized.includes("actif") ||
      normalized.includes("valide")
    ) {
      if (expiration) {
        const date = new Date(expiration)

        if (
          !Number.isNaN(date.getTime()) &&
          date.getTime() < Date.now()
        ) {
          return "Expiré"
        }
      }

      return "Actif"
    }
  }

  if (expiration) {
    const date = new Date(expiration)

    if (
      !Number.isNaN(date.getTime())
    ) {
      return date.getTime() >= Date.now()
        ? "Actif"
        : "Expiré"
    }
  }

  return "Non configuré"
}

async function loadSubscription(
  establishmentId: string,
): Promise<SubscriptionInfo> {
  const empty: SubscriptionInfo = {
    formule: null,
    statut: "Non configuré",
    dateDebut: null,
    dateExpiration: null,
    montant: null,
    devise: "CDF",
  }

  try {
    const { data, error } = await supabase
      .from(SUBSCRIPTION_TABLE)
      .select("*")
      .eq(
        "etablissement_id",
        establishmentId,
      )
      .limit(1)
      .maybeSingle()

    if (error || !data) {
      return empty
    }

    const row =
      data as Record<string, unknown>

    const formule = parsePlan(
      getField(row, [
        "formule",
        "plan",
        "type",
        "type_abonnement",
        "periode",
      ]),
    )

    const dateDebutRaw =
      getField(row, [
        "date_debut",
        "dateDebut",
        "start_date",
        "debut",
      ])

    const dateExpirationRaw =
      getField(row, [
        "date_expiration",
        "dateExpiration",
        "expiration",
        "date_fin",
        "end_date",
        "expires_at",
      ])

    const statusRaw =
      getField(row, [
        "statut",
        "status",
        "etat",
      ])

    const montantRaw =
      getField(row, [
        "montant",
        "prix",
        "amount",
      ])

    const deviseRaw =
      getField(row, [
        "devise",
        "currency",
      ])

    const dateExpiration =
      dateExpirationRaw
        ? String(dateExpirationRaw)
        : null

    const statut = calculateSubscriptionStatus(
      dateExpiration,
      String(statusRaw ?? ""),
    )

    return {
      id: String(
        getField(row, [
          "id",
        ]) ?? "",
      ) || undefined,
      formule,
      statut,
      dateDebut: dateDebutRaw
        ? String(dateDebutRaw)
        : null,
      dateExpiration,
      montant:
        typeof montantRaw === "number"
          ? montantRaw
          : montantRaw
            ? Number(montantRaw)
            : null,
      devise:
        String(
          deviseRaw ?? "CDF",
        ),
    }
  } catch (error) {
    console.error(
      "Erreur abonnement :",
      error,
    )

    return empty
  }
}

// ============================================================
// SÉCURITÉ ADMIN
// ============================================================

function isSuperAdmin(
  session: Session | null,
): boolean {
  if (!session) return false

  return (
    session.user.app_metadata?.role ===
    "super_admin"
  )
}

// ============================================================
// ÉCRAN DE CHARGEMENT
// ============================================================

function LoadingScreen() {
  return (
    <div style={styles.loadingScreen}>
      <div style={styles.loadingLogo}>
        JM
      </div>

      <div style={styles.loadingTitle}>
        JM GESTION
      </div>

      <div style={styles.loadingText}>
        Préparation de votre espace...
      </div>

      <div style={styles.spinner} />
    </div>
  )
}

// ============================================================
// PAGE ACCUEIL
// ============================================================

function HomePage({
  onNavigate,
}: {
  onNavigate: (page: Page) => void
}) {
  const activities = [
    ["🏫", "École"],
    ["🏨", "Maison d'hôtes"],
    ["🍽️", "Restaurant"],
    ["🍻", "Terrasse"],
    ["🎉", "Salle de fête"],
    ["🛍️", "Boutique"],
    ["🔧", "Quincaillerie"],
    ["💊", "Pharmacie"],
    ["💇", "Salon"],
    ["📦", "Stock"],
  ]

  return (
    <div style={styles.homePage}>
      <header style={styles.homeHeader}>
        <div style={styles.logoArea}>
          <div style={styles.logoBox}>
            JM
          </div>

          <div>
            <div style={styles.logoTitle}>
              JM GESTION
            </div>

            <div style={styles.logoSubtitle}>
              Gestion professionnelle
            </div>
          </div>
        </div>

        <div style={styles.homeHeaderActions}>
          <button
            style={styles.headerLoginButton}
            onClick={() =>
              onNavigate("login")
            }
          >
            Se connecter
          </button>

          <button
            style={styles.headerRegisterButton}
            onClick={() =>
              onNavigate("register")
            }
          >
            Créer mon espace
          </button>
        </div>
      </header>

      <main style={styles.homeMain}>
        <section style={styles.heroSection}>
          <div style={styles.heroBadge}>
            ✨ JM DIGITAL
          </div>

          <h1 style={styles.heroTitle}>
            Une seule plateforme
            <br />
            pour gérer vos activités
          </h1>

          <p style={styles.heroText}>
            JM GESTION accompagne les
            écoles, maisons d'hôtes,
            restaurants, terrasses, salles
            de fête, boutiques, pharmacies
            et autres activités
            professionnelles.
          </p>

          <div style={styles.heroActions}>
            <button
              style={styles.heroPrimaryButton}
              onClick={() =>
                onNavigate("register")
              }
            >
              Commencer maintenant →
            </button>

            <button
              style={styles.heroSecondaryButton}
              onClick={() =>
                onNavigate("login")
              }
            >
              J'ai déjà un compte
            </button>
          </div>

          <div style={styles.activityGrid}>
            {activities.map(
              ([icon, label]) => (
                <div
                  key={label}
                  style={styles.activityCard}
                >
                  <span
                    style={
                      styles.activityCardIcon
                    }
                  >
                    {icon}
                  </span>

                  <span>{label}</span>
                </div>
              ),
            )}
          </div>
        </section>
      </main>
    </div>
  )
}

// ============================================================
// MODULE NON DISPONIBLE
// ============================================================

function ModuleUnavailable({
  title = "Module non disponible",
  description =
    "Ce module n'est pas encore disponible pour cette activité.",
  onBack,
}: {
  title?: string
  description?: string
  onBack?: () => void
}) {
  return (
    <div style={styles.emptyPage}>
      <div style={styles.emptyIcon}>
        📊
      </div>

      <h2 style={styles.emptyTitle}>
        {title}
      </h2>

      <p style={styles.emptyText}>
        {description}
      </p>

      {onBack && (
        <button
          style={styles.primaryButton}
          onClick={onBack}
        >
          ← Retour
        </button>
      )}
    </div>
  )
}

// ============================================================
// MODULE AVEC EN-TÊTE
// ============================================================

function ModuleShell({
  page,
  establishment,
  children,
  onBack,
}: {
  page: Page
  establishment: Establishment
  children: ReactNode
  onBack: () => void
}) {
  const activity = getActivityKey(
    establishment.type_activite,
  )

  return (
    <div style={styles.modulePage}>
      <div style={styles.moduleHeader}>
        <div>
          <div style={styles.moduleBreadcrumb}>
            {getActivityIcon(activity)}{" "}
            {getActivityLabel(activity)}
          </div>

          <h1 style={styles.moduleTitle}>
            {getPageIcon(page)}{" "}
            {getPageTitle(page)}
          </h1>

          <p style={styles.moduleSubtitle}>
            {establishment.nom} •{" "}
            {establishment.ville}
          </p>
        </div>

        <button
          style={styles.backButton}
          onClick={onBack}
        >
          ← Retour
        </button>
      </div>

      <div style={styles.moduleBody}>
        {children}
      </div>
    </div>
  )
}

// ============================================================
// CARTE ABONNEMENT
// ============================================================

function SubscriptionBadge({
  status,
}: {
  status: string
}) {
  const active =
    normalizeText(status) === "actif"

  return (
    <span
      style={{
        ...styles.subscriptionStatus,
        ...(active
          ? styles.subscriptionStatusActive
          : styles.subscriptionStatusInactive),
      }}
    >
      {active ? "● Actif" : `● ${status}`}
    </span>
  )
}

// ============================================================
// PAGE MON ABONNEMENT
// ============================================================

function SubscriptionOverview({
  establishment,
  subscription,
  onRenew,
  onReceipts,
}: {
  establishment: Establishment
  subscription: SubscriptionInfo
  onRenew: () => void
  onReceipts: () => void
}) {
  const planLabel =
    subscription.formule === "annuel"
      ? "Annuel"
      : subscription.formule ===
          "mensuel"
        ? "Mensuel"
        : "Aucune formule"

  return (
    <div style={styles.subscriptionPage}>
      <div style={styles.subscriptionHero}>
        <div>
          <div style={styles.subscriptionEyebrow}>
            ABONNEMENT JM GESTION
          </div>

          <h2 style={styles.subscriptionHeroTitle}>
            Votre espace est protégé par
            votre abonnement
          </h2>

          <p style={styles.subscriptionHeroText}>
            Consultez votre formule et
            sa date d'expiration depuis
            un seul endroit.
          </p>
        </div>

        <div style={styles.subscriptionHeroIcon}>
          📦
        </div>
      </div>

      <div style={styles.subscriptionGrid}>
        <div style={styles.subscriptionMainCard}>
          <div style={styles.subscriptionCardTop}>
            <div>
              <div style={styles.subscriptionLabel}>
                FORMULE ACTUELLE
              </div>

              <div style={styles.subscriptionPlan}>
                {planLabel}
              </div>
            </div>

            <SubscriptionBadge
              status={subscription.statut}
            />
          </div>

          <div style={styles.subscriptionDetails}>
            <div style={styles.subscriptionDetail}>
              <span>
                📅 Date de début
              </span>

              <strong>
                {formatDate(
                  subscription.dateDebut,
                )}
              </strong>
            </div>

            <div style={styles.subscriptionDetail}>
              <span>
                ⏳ Date d'expiration
              </span>

              <strong>
                {formatDate(
                  subscription.dateExpiration,
                )}
              </strong>
            </div>

            <div style={styles.subscriptionDetail}>
              <span>
                🏢 Établissement
              </span>

              <strong>
                {establishment.nom}
              </strong>
            </div>
          </div>

          <div style={styles.subscriptionActions}>
            <button
              style={styles.subscriptionPrimaryButton}
              onClick={onRenew}
            >
              🔄 Renouveler mon abonnement
            </button>

            <button
              style={styles.subscriptionSecondaryButton}
              onClick={onReceipts}
            >
              🧾 Voir mes reçus
            </button>
          </div>
        </div>

        <div style={styles.subscriptionSideCard}>
          <div style={styles.sideCardIcon}>
            💡
          </div>

          <h3 style={styles.sideCardTitle}>
            Mensuel ou annuel ?
          </h3>

          <p style={styles.sideCardText}>
            Vous pouvez renouveler votre
            abonnement avec une formule
            mensuelle ou annuelle.
          </p>

          <div style={styles.planMiniList}>
            <div style={styles.planMiniItem}>
              <span>✓</span>
              <strong>Mensuel</strong>
            </div>

            <div style={styles.planMiniItem}>
              <span>✓</span>
              <strong>Annuel</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// PAGE PAIEMENT / RENOUVELLEMENT
// ============================================================

function SubscriptionPaymentPage({
  subscription,
  onBack,
  onReceipts,
}: {
  subscription: SubscriptionInfo
  onBack: () => void
  onReceipts: () => void
}) {
  const [
    selectedPlan,
    setSelectedPlan,
  ] = useState<SubscriptionPlan>(
    subscription.formule ??
      "mensuel",
  )

  return (
    <div style={styles.subscriptionPage}>
      <div style={styles.paymentHeader}>
        <button
          style={styles.simpleBackButton}
          onClick={onBack}
        >
          ← Mon abonnement
        </button>

        <div>
          <div style={styles.subscriptionEyebrow}>
            RENOUVELLEMENT
          </div>

          <h2 style={styles.paymentTitle}>
            Choisissez votre formule
          </h2>

          <p style={styles.paymentSubtitle}>
            Sélectionnez la durée de votre
            nouvel abonnement.
          </p>
        </div>
      </div>

      <div style={styles.planGrid}>
        <button
          type="button"
          style={{
            ...styles.planCard,
            ...(selectedPlan ===
            "mensuel"
              ? styles.planCardSelected
              : {}),
          }}
          onClick={() =>
            setSelectedPlan("mensuel")
          }
        >
          <div style={styles.planIcon}>
            📅
          </div>

          <div style={styles.planTitle}>
            Formule Mensuelle
          </div>

          <div style={styles.planDescription}>
            Abonnement valable pour
            un mois.
          </div>

          <div style={styles.planCheck}>
            {selectedPlan ===
            "mensuel"
              ? "✓ Sélectionnée"
              : "Sélectionner"}
          </div>
        </button>

        <button
          type="button"
          style={{
            ...styles.planCard,
            ...(selectedPlan ===
            "annuel"
              ? styles.planCardSelected
              : {}),
          }}
          onClick={() =>
            setSelectedPlan("annuel")
          }
        >
          <div style={styles.planIcon}>
            🗓️
          </div>

          <div style={styles.planTitle}>
            Formule Annuelle
          </div>

          <div style={styles.planDescription}>
            Abonnement valable pour
            douze mois.
          </div>

          <div style={styles.planCheck}>
            {selectedPlan ===
            "annuel"
              ? "✓ Sélectionnée"
              : "Sélectionner"}
          </div>
        </button>
      </div>

      <div style={styles.paymentNotice}>
        <div style={styles.paymentNoticeIcon}>
          💳
        </div>

        <div>
          <strong>
            Formule sélectionnée :{" "}
            {selectedPlan ===
            "annuel"
              ? "Annuelle"
              : "Mensuelle"}
          </strong>

          <p>
            La validation du paiement
            peut être effectuée depuis
            votre espace de paiement.
          </p>
        </div>
      </div>

      <div style={styles.paymentBottomActions}>
        <button
          style={styles.subscriptionPrimaryButton}
          onClick={() => {
            alert(
              "La demande de renouvellement a été préparée. Le paiement sera finalisé depuis le module de paiement JM GESTION.",
            )
          }}
        >
          Continuer le paiement →
        </button>

        <button
          style={styles.subscriptionSecondaryButton}
          onClick={onReceipts}
        >
          Voir mes reçus
        </button>
      </div>
    </div>
  )
}

// ============================================================
// PAGE REÇUS
// ============================================================

function SubscriptionReceiptsPage({
  subscription,
  onBack,
}: {
  subscription: SubscriptionInfo
  onBack: () => void
}) {
  return (
    <div style={styles.subscriptionPage}>
      <div style={styles.paymentHeader}>
        <button
          style={styles.simpleBackButton}
          onClick={onBack}
        >
          ← Mon abonnement
        </button>

        <div>
          <div style={styles.subscriptionEyebrow}>
            HISTORIQUE
          </div>

          <h2 style={styles.paymentTitle}>
            Mes paiements & reçus
          </h2>

          <p style={styles.paymentSubtitle}>
            Retrouvez ici les informations
            liées à votre abonnement.
          </p>
        </div>
      </div>

      <div style={styles.receiptCard}>
        <div style={styles.receiptIcon}>
          🧾
        </div>

        <div style={styles.receiptContent}>
          <div style={styles.receiptTitle}>
            Abonnement{" "}
            {subscription.formule ===
            "annuel"
              ? "annuel"
              : subscription.formule ===
                  "mensuel"
                ? "mensuel"
                : "non configuré"}
          </div>

          <div style={styles.receiptMeta}>
            Statut :{" "}
            <strong>
              {subscription.statut}
            </strong>
          </div>

          <div style={styles.receiptMeta}>
            Expiration :{" "}
            <strong>
              {formatDate(
                subscription.dateExpiration,
              )}
            </strong>
          </div>
        </div>

        <button
          style={styles.receiptButton}
          onClick={() =>
            alert(
              "Le reçu sera disponible après l'enregistrement du paiement.",
            )
          }
        >
          🧾 Reçu
        </button>
      </div>

      <div style={styles.emptyReceipt}>
        <div style={styles.emptyReceiptIcon}>
          📄
        </div>

        <h3>
          Historique des reçus
        </h3>

        <p>
          Les reçus de paiement
          apparaîtront ici après
          l'enregistrement des
          paiements.
        </p>
      </div>
    </div>
  )
}

// ============================================================
// MODULE COMMUN CLIENT
// ============================================================

function CommonClientModule({
  page,
  establishment,
  onBack,
}: {
  page: Page
  establishment: Establishment
  onBack: () => void
}) {
  const [
    subscription,
    setSubscription,
  ] = useState<SubscriptionInfo>({
    formule: null,
    statut: "Chargement...",
    dateDebut: null,
    dateExpiration: null,
    montant: null,
    devise: "CDF",
  })

  const [
    subscriptionLoading,
    setSubscriptionLoading,
  ] = useState(false)

  useEffect(() => {
    if (
      page !== "abonnement" &&
      page !==
        "paiements-abonnement" &&
      page !== "recus"
    ) {
      return
    }

    let mounted = true

    const load = async () => {
      setSubscriptionLoading(true)

      const result =
        await loadSubscription(
          establishment.id,
        )

      if (mounted) {
        setSubscription(result)
        setSubscriptionLoading(false)
      }
    }

    load()

    return () => {
      mounted = false
    }
  }, [page, establishment.id])

  if (
    page === "abonnement"
  ) {
    if (subscriptionLoading) {
      return (
        <ModuleShell
          page={page}
          establishment={establishment}
          onBack={onBack}
        >
          <div style={styles.inlineLoading}>
            <div style={styles.smallSpinner} />
            <span>
              Chargement de votre abonnement...
            </span>
          </div>
        </ModuleShell>
      )
    }

    return (
      <ModuleShell
        page={page}
        establishment={establishment}
        onBack={onBack}
      >
        <SubscriptionOverview
          establishment={establishment}
          subscription={subscription}
          onRenew={() =>
            onBack()
          }
          onReceipts={() =>
            window.history.pushState(
              {},
              "",
              pageToPath("recus"),
            )
          }
        />
      </ModuleShell>
    )
  }

  if (
    page === "paiements-abonnement"
  ) {
    return (
      <ModuleShell
        page={page}
        establishment={establishment}
        onBack={onBack}
      >
        <SubscriptionPaymentPage
          subscription={subscription}
          onBack={onBack}
          onReceipts={() =>
            window.history.pushState(
              {},
              "",
              pageToPath("recus"),
            )
          }
        />
      </ModuleShell>
    )
  }

  if (page === "recus") {
    return (
      <ModuleShell
        page={page}
        establishment={establishment}
        onBack={onBack}
      >
        <SubscriptionReceiptsPage
          subscription={subscription}
          onBack={onBack}
        />
      </ModuleShell>
    )
  }

  const descriptions: Partial<
    Record<Page, string>
  > = {
    "infos-etablissement":
      "Consultez et gérez les informations principales de votre établissement.",
    succursales:
      "Gérez vos différentes succursales et leurs informations.",
    "dashboard-succursales":
      "Suivez les performances de vos succursales.",
    users:
      "Gérez les utilisateurs de votre établissement.",
    "roles-permissions":
      "Configurez les rôles et les permissions.",
    audit:
      "Consultez l'historique des activités de votre établissement.",
    "achat-definitif":
      "Consultez les informations relatives à l'achat définitif.",
  }

  return (
    <ModuleShell
      page={page}
      establishment={establishment}
      onBack={onBack}
    >
      <div style={styles.infoGrid}>
        <div style={styles.infoCard}>
          <div style={styles.infoCardIcon}>
            {getPageIcon(page)}
          </div>

          <h2 style={styles.infoCardTitle}>
            {getPageTitle(page)}
          </h2>

          <p style={styles.infoCardText}>
            {descriptions[page] ??
              "Espace de gestion JM GESTION."}
          </p>
        </div>

        <div style={styles.infoCard}>
          <div style={styles.infoCardLabel}>
            Établissement
          </div>

          <div style={styles.infoCardValue}>
            {establishment.nom}
          </div>

          <div style={styles.infoCardSmall}>
            {establishment.type_activite}
          </div>

          <div style={styles.infoCardSmall}>
            📍 {establishment.ville}
          </div>
        </div>

        <div style={styles.infoCard}>
          <div style={styles.infoCardLabel}>
            Responsable
          </div>

          <div style={styles.infoCardValue}>
            {establishment.responsable_nom ||
              "Non renseigné"}
          </div>

          <div style={styles.infoCardSmall}>
            {establishment.responsable_fonction ||
              "Responsable"}
          </div>

          <div style={styles.infoCardSmall}>
            📞{" "}
            {establishment.telephone ||
              "Non renseigné"}
          </div>
        </div>
      </div>
    </ModuleShell>
  )
}

// ============================================================
// MODULES SCOLAIRES / GESTION
// ============================================================

function ModulePage({
  page,
  establishment,
  onBack,
}: {
  page: Page
  establishment: Establishment
  onBack: () => void
}) {
  const props = {
    establishmentId: establishment.id,
    onBack,
  }

  switch (page) {
    case "dashboard-principal":
      return <DashboardPrincipal {...props} />

    case "dashboard-direction":
      return <DashboardDirection {...props} />

    case "assistant-jm":
      return (
        <AssistantJM
          establishmentId={establishment.id}
          onBack={onBack}
        />
      )

    case "sections":
      return <Sections {...props} />

    case "options":
      return <Options {...props} />

    case "classes":
      return <Classes {...props} />

    case "matieres":
      return <Matieres {...props} />

    case "annees-scolaires":
      return <AnneesScolaires {...props} />

    case "inscription-eleve":
      return <InscriptionEleve {...props} />

    case "eleves":
      return <Eleves {...props} />

    case "doublons-eleves":
      return <DoublonsEleves {...props} />

    case "listes-eleves":
      return <ListesEleves {...props} />

    case "importer-eleves":
      return <ImporterEleves {...props} />

    case "promotions":
      return <Promotions {...props} />

    case "parents":
      return <Parents {...props} />

    case "enseignants":
      return <Enseignants {...props} />

    case "presences":
      return <Presences {...props} />

    case "notes":
      return <Notes {...props} />

    case "bulletins":
      return <Bulletins {...props} />

    case "frais-scolaires":
      return <FraisScolaires {...props} />

    case "paiements-scolaires":
      return <PaiementsScolaires {...props} />

    case "clients":
      return <Clients {...props} />

    case "stock":
      return <Stock {...props} />

    case "ventes":
      return <Ventes {...props} />

    case "factures":
      return <Factures {...props} />

    case "paiements":
      return <Paiements {...props} />

    case "depenses":
      return <Depenses {...props} />

    case "rapports":
      return <Rapports {...props} />

    case "journal":
      return <Journal {...props} />

    case "reservations":
      return <Reservations {...props} />

    case "infos-etablissement":
    case "succursales":
    case "dashboard-succursales":
    case "users":
    case "roles-permissions":
    case "audit":
    case "abonnement":
    case "paiements-abonnement":
    case "recus":
    case "achat-definitif":
      return (
        <CommonClientModule
          page={page}
          establishment={establishment}
          onBack={onBack}
        />
      )

    case "nouveautes":
      return <Nouveautes {...props} />

    case "parametres":
      return <Parametres {...props} />

    default:
      return (
        <ModuleUnavailable
          title="Module non disponible"
          description="Ce module n'est pas encore disponible pour cette activité."
          onBack={onBack}
        />
      )
  }
}

// ============================================================
// CONTENU ADMIN
// ============================================================

function AdminPageContent({
  page,
  onNavigate,
}: {
  page: Page
  onNavigate: (page: Page) => void
}) {
  switch (page) {
    case "admin-dashboard":
      return (
        <AdminDashboard
          onNavigate={(nextPage) =>
            onNavigate(
              nextPage as Page,
            )
          }
        />
      )

    case "admin-clients":
      return <AdminClients />

    case "admin-etablissements":
      return <AdminEtablissements />

    case "admin-abonnements":
      return <AdminAbonnements />

    case "admin-paiements":
      return <AdminPaiements />

    case "admin-succursales":
      return <AdminSuccursales />

    case "admin-nouveautes":
      return <AdminNouveautes />

    case "admin-annonces":
      return <AdminAnnonces />

    case "admin-audit":
      return <AdminAudit />

    case "admin-versions":
      return <AdminVersions />

    case "admin-parametres":
      return <AdminParametres />

    default:
      return (
        <ModuleUnavailable
          title="Page concepteur introuvable"
          description="Cette page de l'espace JM GESTION n'existe pas."
          onBack={() =>
            onNavigate(
              "admin-dashboard",
            )
          }
        />
      )
  }
}

// ============================================================
// ESPACE CONCEPTEUR
// ============================================================

function AdminArea({
  page,
  onNavigate,
  onLogout,
}: {
  page: Page
  onNavigate: (page: Page) => void
  onLogout: () => void
}) {
  return (
    <div
      style={styles.adminLayout}
      className="jm-admin-layout"
    >
      <AdminSidebar
        activePage={page}
        onNavigate={(nextPage) =>
          onNavigate(
            nextPage as Page,
          )
        }
        onLogout={onLogout}
      />

      <main style={styles.adminMain}>
        <header style={styles.adminTopbar}>
          <div>
            <div style={styles.adminTopbarLabel}>
              ESPACE CONCEPTEUR
            </div>

            <h1 style={styles.adminTopbarTitle}>
              {getPageIcon(page)}{" "}
              {getPageTitle(page)}
            </h1>
          </div>

          <div style={styles.adminBadge}>
            🛡️ Administrateur JM
          </div>
        </header>

        <section style={styles.adminContent}>
          <AdminPageContent
            page={page}
            onNavigate={onNavigate}
          />
        </section>
      </main>
    </div>
  )
}

// ============================================================
// ESPACE CLIENT
// ============================================================

function ClientArea({
  page,
  establishment,
  onNavigate,
  onLogout,
}: {
  page: Page
  establishment: Establishment
  onNavigate: (page: Page) => void
  onLogout: () => void
}) {
  const activity = getActivityKey(
    establishment.type_activite,
  )

  return (
    <div
      style={styles.clientLayout}
      className="jm-client-layout"
    >
      <ClientSidebar
        activePage={page}
        establishmentName={
          establishment.nom
        }
        activity={getActivityLabel(
          activity,
        )}
        onNavigate={(nextPage) =>
          onNavigate(
            nextPage as Page,
          )
        }
        onLogout={onLogout}
      />

      <main style={styles.clientMain}>
        <header style={styles.clientTopbar}>
          <div>
            <div style={styles.clientTopbarSmall}>
              {getActivityIcon(activity)}{" "}
              {getActivityLabel(activity)}
            </div>

            <h1 style={styles.clientTopbarTitle}>
              {getPageIcon(page)}{" "}
              {getPageTitle(page)}
            </h1>
          </div>

          <div style={styles.clientEstablishment}>
            <div
              style={
                styles.clientEstablishmentName
              }
            >
              {establishment.nom}
            </div>

            <div
              style={
                styles.clientEstablishmentCity
              }
            >
              📍 {establishment.ville}
            </div>
          </div>
        </header>

        <div style={styles.clientContent}>
          <ModulePage
            page={page}
            establishment={establishment}
            onBack={() => {
              const activity =
                getActivityKey(
                  establishment.type_activite,
                )

              onNavigate(
                activity === "ecole"
                  ? "dashboard-principal"
                  : "dashboard",
              )
            }}
          />
        </div>
      </main>
    </div>
  )
}
// ============================================================
// APPLICATION PRINCIPALE
// ============================================================

export default function App() {
  const [page, setPage] =
    useState<Page>(() =>
      pathToPage(
        window.location.pathname,
      ),
    )

  const [session, setSession] =
    useState<Session | null>(null)

  const [, setCurrentUser] =
    useState<CurrentUser | null>(null)

  const [establishment, setEstablishment] =
    useState<Establishment | null>(null)

  const [loading, setLoading] =
    useState(true)

  // IMPORTANT :
  // permet d'attendre getSession() avant
  // de considérer l'utilisateur déconnecté.
  const [authReady, setAuthReady] =
    useState(false)

  // ==========================================================
  // NAVIGATION
  // ==========================================================

  const navigate = (
    nextPage: Page,
    replace = false,
  ) => {
    const path =
      pageToPath(nextPage)

    if (replace) {
      window.history.replaceState(
        {},
        "",
        path,
      )
    } else {
      window.history.pushState(
        {},
        "",
        path,
      )
    }

    setPage(nextPage)

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    })
  }

  // ==========================================================
  // NAVIGATION NAVIGATEUR
  // ==========================================================

  useEffect(() => {
    const handlePopState = () => {
      setPage(
        pathToPage(
          window.location.pathname,
        ),
      )
    }

    window.addEventListener(
      "popstate",
      handlePopState,
    )

    return () => {
      window.removeEventListener(
        "popstate",
        handlePopState,
      )
    }
  }, [])

  // ==========================================================
  // AUTH SUPABASE
  // ==========================================================

  useEffect(() => {
    let mounted = true

    const initializeAuth =
      async () => {
        try {
          const {
            data,
            error,
          } =
            await supabase.auth.getSession()

          if (error) {
            console.error(
              "Erreur getSession :",
              error,
            )
          }

          if (!mounted) return

          setSession(
            data.session ?? null,
          )
        } catch (error) {
          console.error(
            "Erreur initialisation authentification :",
            error,
          )

          if (mounted) {
            setSession(null)
          }
        } finally {
          if (mounted) {
            setAuthReady(true)
          }
        }
      }

    initializeAuth()

    const {
      data: authListener,
    } =
      supabase.auth.onAuthStateChange(
        (_event, nextSession) => {
          if (!mounted) return

          setSession(
            nextSession ?? null,
          )
        },
      )

    return () => {
      mounted = false

      authListener.subscription.unsubscribe()
    }
  }, [])

  // ==========================================================
  // SYNCHRONISATION SESSION
  // ==========================================================

  useEffect(() => {
    if (!authReady) {
      return
    }

    let cancelled = false

    const synchronize =
      async () => {
        setLoading(true)

        const currentPath =
          window.location.pathname

        const currentPage =
          pathToPage(
            currentPath,
          )

        // ====================================================
        // PAS CONNECTÉ
        // ====================================================

        if (!session) {
          setCurrentUser(null)
          setEstablishment(null)

          if (
            currentPage !== "register" &&
            currentPage !== "login" &&
            currentPage !== "home"
          ) {
            navigate(
              "home",
              true,
            )
          }

          if (!cancelled) {
            setLoading(false)
          }

          return
        }

        // ====================================================
        // UTILISATEUR CONNECTÉ
        // ====================================================

        const user: CurrentUser = {
          id: session.user.id,
          email:
            session.user.email ?? "",
        }

        setCurrentUser(user)

        const admin =
          isSuperAdmin(session)

        // ====================================================
        // ADMIN JM
        // ====================================================

        if (admin) {
          const adminRoute =
            currentPath.startsWith(
              "/admin-jm",
            )

          if (
            !adminRoute &&
            (
              currentPage === "home" ||
              currentPage === "login" ||
              currentPage === "register"
            )
          ) {
            navigate(
              "admin-dashboard",
              true,
            )
          }

          if (!cancelled) {
            setLoading(false)
          }

          return
        }

        // ====================================================
        // CLIENT NORMAL
        // ====================================================

        if (
          currentPath.startsWith(
            "/admin-jm",
          )
        ) {
          navigate(
            "dashboard",
            true,
          )

          if (!cancelled) {
            setLoading(false)
          }

          return
        }

        // ====================================================
        // CHARGEMENT ÉTABLISSEMENT
        // ====================================================

        const establishmentData =
          await loadEstablishment(
            session.user.id,
          )

        if (cancelled) {
          return
        }

        if (establishmentData) {
          setEstablishment(
            establishmentData,
          )

          const activity =
            getActivityKey(
              establishmentData.type_activite,
            )

          // ==================================================
          // ÉCOLE → GESTION ÉCOLE DIRECTEMENT
          // ==================================================

          if (
            currentPage === "home" ||
            currentPage === "login" ||
            currentPage === "register"
          ) {
            navigate(
              activity === "ecole"
                ? "dashboard-principal"
                : "dashboard",
              true,
            )
          }

          // Si une école arrive sur /client/dashboard,
          // on la redirige vers Gestion École.
          else if (
            currentPage ===
              "dashboard" &&
            activity === "ecole"
          ) {
            navigate(
              "dashboard-principal",
              true,
            )
          }
        } else {
          setEstablishment(null)

          if (
            currentPage !==
            "register"
          ) {
            navigate(
              "register",
              true,
            )
          }
        }

        setLoading(false)
      }

    synchronize()

    return () => {
      cancelled = true
    }
  }, [session, authReady])

  // ==========================================================
  // DÉCONNEXION
  // ==========================================================

  const handleLogout =
    async () => {
      try {
        await supabase.auth.signOut()
      } catch (error) {
        console.error(
          "Erreur déconnexion :",
          error,
        )
      }

      setSession(null)
      setCurrentUser(null)
      setEstablishment(null)

      navigate(
        "home",
        true,
      )
    }

  // ==========================================================
  // NAVIGATION CLIENT
  // ==========================================================

  const handleClientNavigate = (
    nextPage: Page,
  ) => {
    if (
      nextPage.startsWith(
        "admin-",
      )
    ) {
      return
    }

    navigate(nextPage)
  }

  // ==========================================================
  // NAVIGATION ADMIN
  // ==========================================================

  const handleAdminNavigate = (
    nextPage: Page,
  ) => {
    if (
      !isSuperAdmin(session)
    ) {
      return
    }

    if (
      !nextPage.startsWith(
        "admin-",
      )
    ) {
      return
    }

    navigate(nextPage)
  }

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  if (!authReady || loading) {
    return <LoadingScreen />
  }

  // ==========================================================
  // ACCUEIL
  // ==========================================================

  if (page === "home") {
    return (
      <HomePage
        onNavigate={navigate}
      />
    )
  }

  // ==========================================================
  // LOGIN
  // ==========================================================

  if (page === "login") {
    return (
      <Login
        onBack={() =>
          navigate("home")
        }
      />
    )
  }

  // ==========================================================
  // REGISTER
  // ==========================================================

  if (page === "register") {
    return (
      <Register
        onBack={() =>
          navigate("home")
        }
      />
    )
  }

  // ==========================================================
  // ADMIN
  // ==========================================================

  const isAdminRoute =
    page.startsWith(
      "admin-",
    )

  if (isAdminRoute) {
    if (
      !isSuperAdmin(session)
    ) {
      return (
        <ModuleUnavailable
          title="Accès refusé"
          description="Vous n'avez pas l'autorisation d'accéder à l'espace concepteur de JM GESTION."
          onBack={() =>
            navigate("home")
          }
        />
      )
    }

    return (
      <AdminArea
        page={page}
        onNavigate={
          handleAdminNavigate
        }
        onLogout={
          handleLogout
        }
      />
    )
  }

  // ==========================================================
  // UTILISATEUR NON CONNECTÉ
  // ==========================================================

  if (!session) {
    return (
      <HomePage
        onNavigate={navigate}
      />
    )
  }

  // ==========================================================
  // SANS ÉTABLISSEMENT
  // ==========================================================

  if (!establishment) {
    return (
      <ModuleUnavailable
        title="Établissement introuvable"
        description="Votre espace établissement n'a pas encore été configuré."
        onBack={() =>
          navigate("register")
        }
      />
    )
  }

  // ==========================================================
  // DASHBOARD CLIENT
  // ==========================================================

  if (
    page === "dashboard"
  ) {
    const activity =
      getActivityKey(
        establishment.type_activite,
      )

    // Une école ne doit jamais rester
    // sur le dashboard générique.
    if (activity === "ecole") {
      navigate(
        "dashboard-principal",
        true,
      )

      return <LoadingScreen />
    }

    return (
      <ClientDashboard
        establishmentName={
          establishment.nom
        }
        activity={getActivityLabel(
          activity,
        )}
        responsibleName={
          establishment.responsable_nom
        }
        onNavigate={(nextPage) =>
          handleClientNavigate(
            nextPage as Page,
          )
        }
      />
    )
  }

  // ==========================================================
  // ESPACE CLIENT
  // ==========================================================

  return (
    <ClientArea
      page={page}
      establishment={
        establishment
      }
      onNavigate={
        handleClientNavigate
      }
      onLogout={
        handleLogout
      }
    />
  )
}

// ============================================================
// STYLES JM GESTION
// ============================================================

const styles: Record<
  string,
  CSSProperties
> = {
  // ==========================================================
  // LOADING
  // ==========================================================

  loadingScreen: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    background:
      "radial-gradient(circle at 20% 10%, rgba(201,162,39,.20), transparent 28%), radial-gradient(circle at 90% 80%, rgba(198,40,40,.16), transparent 30%), linear-gradient(135deg,#111111,#201616)",
    color: WHITE,
    padding: 30,
  },

  loadingLogo: {
    width: 78,
    height: 78,
    borderRadius: 22,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background:
      "linear-gradient(135deg,#C9A227,#8f6905)",
    color: WHITE,
    fontWeight: 950,
    fontSize: 27,
    boxShadow:
      "0 20px 55px rgba(0,0,0,.35)",
  },

  loadingTitle: {
    marginTop: 18,
    fontSize: 25,
    fontWeight: 950,
    letterSpacing: 1.2,
  },

  loadingText: {
    marginTop: 8,
    color: "#D1D5DB",
    fontSize: 14,
  },

  spinner: {
    marginTop: 25,
    width: 34,
    height: 34,
    borderRadius: "50%",
    border:
      "4px solid rgba(255,255,255,.18)",
    borderTopColor: GOLD,
    animation:
      "jm-spin 1s linear infinite",
  },

  smallSpinner: {
    width: 24,
    height: 24,
    borderRadius: "50%",
    border:
      "3px solid #eadfba",
    borderTopColor: GOLD,
    animation:
      "jm-spin 1s linear infinite",
  },

  inlineLoading: {
    minHeight: 280,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    color: GRAY,
    fontWeight: 700,
  },

  // ==========================================================
  // HOME
  // ==========================================================

  homePage: {
    minHeight: "100vh",
    background:
      "linear-gradient(135deg,#fffdf7 0%,#f8f8f8 52%,#fff3f3 100%)",
  },

  homeHeader: {
    minHeight: 78,
    padding: "14px 5%",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    background:
      "rgba(17,17,17,.98)",
    color: WHITE,
    boxShadow:
      "0 8px 30px rgba(0,0,0,.12)",
    position: "sticky",
    top: 0,
    zIndex: 20,
  },

  logoArea: {
    display: "flex",
    alignItems: "center",
    gap: 12,
  },

  logoBox: {
    width: 49,
    height: 49,
    borderRadius: 15,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background:
      "linear-gradient(135deg,#C9A227,#8f6905)",
    fontWeight: 950,
    fontSize: 18,
    boxShadow:
      "0 8px 20px rgba(201,162,39,.20)",
  },

  logoTitle: {
    fontWeight: 950,
    letterSpacing: 1,
  },

  logoSubtitle: {
    fontSize: 11,
    color: "#D1D5DB",
    marginTop: 2,
  },

  homeHeaderActions: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },

  headerLoginButton: {
    border:
      "1px solid rgba(201,162,39,.75)",
    background: "transparent",
    color: WHITE,
    borderRadius: 11,
    padding: "10px 17px",
    fontWeight: 800,
    cursor: "pointer",
  },

  headerRegisterButton: {
    border: "none",
    background:
      "linear-gradient(135deg,#C9A227,#9a7308)",
    color: WHITE,
    borderRadius: 11,
    padding: "10px 17px",
    fontWeight: 900,
    cursor: "pointer",
    boxShadow:
      "0 8px 20px rgba(201,162,39,.18)",
  },

  homeMain: {
    maxWidth: 1250,
    margin: "0 auto",
    padding: "76px 25px 60px",
  },

  heroSection: {
    textAlign: "center",
  },

  heroBadge: {
    display: "inline-flex",
    padding: "8px 15px",
    borderRadius: 999,
    background: GOLD_LIGHT,
    color: GOLD_DARK,
    border:
      "1px solid rgba(201,162,39,.45)",
    fontWeight: 900,
    fontSize: 12,
    boxShadow:
      "0 8px 20px rgba(201,162,39,.10)",
  },

  heroTitle: {
    margin: "22px 0 15px",
    fontSize:
      "clamp(38px,6vw,68px)",
    lineHeight: 1.04,
    fontWeight: 950,
    color: BLACK,
    letterSpacing: -2.4,
  },

  heroText: {
    maxWidth: 760,
    margin: "0 auto",
    color: GRAY,
    fontSize: 17,
    lineHeight: 1.75,
  },

  heroActions: {
    marginTop: 30,
    display: "flex",
    justifyContent: "center",
    gap: 12,
    flexWrap: "wrap",
  },

  heroPrimaryButton: {
    border: "none",
    borderRadius: 13,
    padding: "14px 24px",
    background:
      "linear-gradient(135deg,#C9A227,#9a7308)",
    color: WHITE,
    fontWeight: 900,
    cursor: "pointer",
    boxShadow:
      "0 12px 28px rgba(201,162,39,.23)",
  },

  heroSecondaryButton: {
    border:
      `1px solid ${BORDER}`,
    borderRadius: 13,
    padding: "14px 24px",
    background: WHITE,
    color: DARK,
    fontWeight: 800,
    cursor: "pointer",
    boxShadow:
      "0 8px 24px rgba(17,17,17,.05)",
  },

  activityGrid: {
    marginTop: 52,
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(145px,1fr))",
    gap: 14,
  },

  activityCard: {
    padding: "19px 12px",
    minHeight: 112,
    borderRadius: 18,
    background:
      "rgba(255,255,255,.92)",
    border:
      `1px solid ${BORDER}`,
    boxShadow:
      "0 12px 30px rgba(17,17,17,.055)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    fontWeight: 850,
    color: DARK,
  },

  activityCardIcon: {
    fontSize: 29,
  },

  // ==========================================================
  // CLIENT
  // ==========================================================

  clientLayout: {
    minHeight: "100vh",
    display: "flex",
    background:
      "linear-gradient(135deg,#f5f6f8,#fffdf8)",
  },

  clientMain: {
    flex: 1,
    minWidth: 0,
  },

  clientTopbar: {
    minHeight: 84,
    padding: "16px 28px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    background:
      "rgba(255,255,255,.96)",
    borderBottom:
      `1px solid ${BORDER}`,
    position: "sticky",
    top: 0,
    zIndex: 10,
    backdropFilter: "blur(12px)",
  },

  clientTopbarSmall: {
    color: RED,
    fontWeight: 900,
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: ".8px",
  },

  clientTopbarTitle: {
    margin: "4px 0 0",
    fontSize: 23,
    fontWeight: 950,
    color: BLACK,
  },

  clientEstablishment: {
    textAlign: "right",
    maxWidth: 300,
  },

  clientEstablishmentName: {
    fontWeight: 900,
    color: DARK,
  },

  clientEstablishmentCity: {
    marginTop: 3,
    color: GRAY,
    fontSize: 13,
  },

  clientContent: {
    padding: 25,
  },

  // ==========================================================
  // MODULE
  // ==========================================================

  modulePage: {
    maxWidth: 1250,
    margin: "0 auto",
  },

  moduleHeader: {
    padding: 25,
    borderRadius: 22,
    background:
      "linear-gradient(135deg,#151515,#261111)",
    color: WHITE,
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 20,
    boxShadow:
      "0 18px 40px rgba(17,17,17,.13)",
  },

  moduleBreadcrumb: {
    color: GOLD,
    fontWeight: 850,
    fontSize: 13,
  },

  moduleTitle: {
    margin: "8px 0 4px",
    fontSize: 27,
    fontWeight: 950,
  },

  moduleSubtitle: {
    margin: 0,
    color: "#D1D5DB",
  },

  moduleBody: {
    marginTop: 22,
  },

  backButton: {
    border:
      "1px solid rgba(255,255,255,.25)",
    background:
      "rgba(255,255,255,.08)",
    color: WHITE,
    borderRadius: 11,
    padding: "10px 15px",
    cursor: "pointer",
    fontWeight: 800,
  },

  // ==========================================================
  // INFORMATIONS
  // ==========================================================

  infoGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(250px,1fr))",
    gap: 18,
  },

  infoCard: {
    background: WHITE,
    borderRadius: 19,
    padding: 23,
    border:
      `1px solid ${BORDER}`,
    boxShadow:
      "0 12px 30px rgba(17,17,17,.055)",
  },

  infoCardIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: GOLD_LIGHT,
    fontSize: 22,
    marginBottom: 14,
  },

  infoCardTitle: {
    margin: 0,
    color: DARK,
    fontSize: 20,
  },

  infoCardText: {
    color: GRAY,
    lineHeight: 1.6,
  },

  infoCardLabel: {
    color: RED,
    fontSize: 11,
    fontWeight: 950,
    textTransform: "uppercase",
    letterSpacing: ".7px",
  },

  infoCardValue: {
    marginTop: 8,
    fontWeight: 950,
    fontSize: 19,
    color: DARK,
  },

  infoCardSmall: {
    marginTop: 7,
    color: GRAY,
    fontSize: 13,
  },

  // ==========================================================
  // ABONNEMENT
  // ==========================================================

  subscriptionPage: {
    width: "100%",
  },

  subscriptionHero: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 25,
    padding: 27,
    borderRadius: 22,
    background:
      "linear-gradient(135deg,#fff9e9,#fff,#fff3f3)",
    border:
      "1px solid #eee5ce",
    boxShadow:
      "0 14px 35px rgba(17,17,17,.06)",
  },

  subscriptionEyebrow: {
    fontSize: 11,
    fontWeight: 950,
    letterSpacing: 1,
    color: GOLD_DARK,
  },

  subscriptionHeroTitle: {
    margin: "8px 0 7px",
    fontSize: 25,
    fontWeight: 950,
    color: DARK,
  },

  subscriptionHeroText: {
    margin: 0,
    color: GRAY,
    lineHeight: 1.6,
  },

  subscriptionHeroIcon: {
    width: 70,
    height: 70,
    flexShrink: 0,
    borderRadius: 20,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: GOLD_LIGHT,
    fontSize: 33,
  },

  subscriptionGrid: {
    marginTop: 20,
    display: "grid",
    gridTemplateColumns:
      "minmax(0,2fr) minmax(260px,1fr)",
    gap: 20,
  },

  subscriptionMainCard: {
    background: WHITE,
    borderRadius: 20,
    padding: 25,
    border:
      `1px solid ${BORDER}`,
    boxShadow:
      "0 14px 35px rgba(17,17,17,.06)",
  },

  subscriptionCardTop: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 15,
    paddingBottom: 20,
    borderBottom:
      `1px solid ${BORDER}`,
  },

  subscriptionLabel: {
    fontSize: 11,
    fontWeight: 950,
    color: GRAY,
    letterSpacing: ".7px",
  },

  subscriptionPlan: {
    marginTop: 6,
    fontSize: 29,
    fontWeight: 950,
    color: DARK,
  },

  subscriptionStatus: {
    padding: "8px 13px",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 900,
    whiteSpace: "nowrap",
  },

  subscriptionStatusActive: {
    background: "#EAF8EF",
    color: "#18743A",
    border:
      "1px solid #BCE6C9",
  },

  subscriptionStatusInactive: {
    background: RED_LIGHT,
    color: RED_DARK,
    border:
      "1px solid #efc1c1",
  },

  subscriptionDetails: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(180px,1fr))",
    gap: 15,
    marginTop: 20,
  },

  subscriptionDetail: {
    padding: 15,
    borderRadius: 14,
    background: "#F8F9FA",
    display: "flex",
    flexDirection: "column",
    gap: 7,
  },

  subscriptionActions: {
    marginTop: 23,
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },

  subscriptionPrimaryButton: {
    border: "none",
    borderRadius: 12,
    padding: "12px 18px",
    background:
      "linear-gradient(135deg,#C9A227,#9a7308)",
    color: WHITE,
    fontWeight: 900,
    cursor: "pointer",
    boxShadow:
      "0 9px 22px rgba(201,162,39,.18)",
  },

  subscriptionSecondaryButton: {
    border:
      `1px solid ${BORDER}`,
    borderRadius: 12,
    padding: "12px 18px",
    background: WHITE,
    color: DARK,
    fontWeight: 850,
    cursor: "pointer",
  },

  subscriptionSideCard: {
    background:
      "linear-gradient(145deg,#171717,#2a1111)",
    borderRadius: 20,
    padding: 25,
    color: WHITE,
    boxShadow:
      "0 14px 35px rgba(17,17,17,.13)",
  },

  sideCardIcon: {
    fontSize: 28,
  },

  sideCardTitle: {
    margin: "14px 0 8px",
    fontSize: 20,
    fontWeight: 900,
  },

  sideCardText: {
    color: "#D1D5DB",
    lineHeight: 1.65,
  },

  planMiniList: {
    marginTop: 20,
    display: "grid",
    gap: 10,
  },

  planMiniItem: {
    display: "flex",
    gap: 9,
    alignItems: "center",
    padding: "10px 12px",
    borderRadius: 10,
    background:
      "rgba(255,255,255,.08)",
  },

  // ==========================================================
  // PAIEMENT
  // ==========================================================

  paymentHeader: {
    marginBottom: 20,
  },

  simpleBackButton: {
    border: "none",
    background: "transparent",
    color: RED,
    padding: "5px 0",
    fontWeight: 850,
    cursor: "pointer",
    marginBottom: 15,
  },

  paymentTitle: {
    margin: 0,
    fontSize: 28,
    fontWeight: 950,
    color: DARK,
  },

  paymentSubtitle: {
    marginTop: 7,
    color: GRAY,
  },

  planGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit,minmax(250px,1fr))",
    gap: 18,
  },

  planCard: {
    textAlign: "left",
    border:
      `1px solid ${BORDER}`,
    borderRadius: 20,
    padding: 24,
    background: WHITE,
    cursor: "pointer",
    boxShadow:
      "0 12px 28px rgba(17,17,17,.05)",
  },

  planCardSelected: {
    border:
      `2px solid ${GOLD}`,
    boxShadow:
      "0 14px 35px rgba(201,162,39,.16)",
    background:
      "linear-gradient(145deg,#fffdf5,#fff)",
  },

  planIcon: {
    width: 52,
    height: 52,
    borderRadius: 15,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: GOLD_LIGHT,
    fontSize: 25,
  },

  planTitle: {
    marginTop: 17,
    fontSize: 20,
    fontWeight: 950,
    color: DARK,
  },

  planDescription: {
    marginTop: 8,
    color: GRAY,
    lineHeight: 1.55,
  },

  planCheck: {
    marginTop: 18,
    color: GOLD_DARK,
    fontWeight: 900,
  },

  paymentNotice: {
    marginTop: 20,
    padding: 18,
    display: "flex",
    alignItems: "flex-start",
    gap: 14,
    background: GOLD_LIGHT,
    border:
      "1px solid #eadfba",
    borderRadius: 17,
  },

  paymentNoticeIcon: {
    fontSize: 25,
  },

 paymentNoticeP: {
    margin: "5px 0 0",
    color: GRAY,
  },

  paymentBottomActions: {
    marginTop: 20,
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
  },

  // ==========================================================
  // REÇUS
  // ==========================================================

  receiptCard: {
    display: "flex",
    alignItems: "center",
    gap: 15,
    padding: 20,
    background: WHITE,
    border:
      `1px solid ${BORDER}`,
    borderRadius: 18,
    boxShadow:
      "0 12px 30px rgba(17,17,17,.05)",
  },

  receiptIcon: {
    width: 52,
    height: 52,
    borderRadius: 15,
    background: GOLD_LIGHT,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 25,
    flexShrink: 0,
  },

  receiptContent: {
    flex: 1,
  },

  receiptTitle: {
    fontWeight: 950,
    color: DARK,
  },

  receiptMeta: {
    marginTop: 5,
    color: GRAY,
    fontSize: 13,
  },

  receiptButton: {
    border:
      `1px solid ${BORDER}`,
    background: WHITE,
    borderRadius: 10,
    padding: "9px 13px",
    cursor: "pointer",
    fontWeight: 800,
  },

  emptyReceipt: {
    marginTop: 18,
    padding: 35,
    textAlign: "center",
    border:
      `1px dashed ${BORDER}`,
    borderRadius: 18,
    background:
      "rgba(255,255,255,.65)",
    color: GRAY,
  },

  emptyReceiptIcon: {
    fontSize: 32,
  },

  // ==========================================================
  // EMPTY
  // ==========================================================

  emptyPage: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: 30,
    textAlign: "center",
    background:
      "linear-gradient(135deg,#f7f7f7,#fff8ed)",
  },

  emptyIcon: {
    width: 75,
    height: 75,
    borderRadius: 22,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: GOLD_LIGHT,
    fontSize: 35,
  },

  emptyTitle: {
    margin: "18px 0 8px",
    color: DARK,
  },

  emptyText: {
    maxWidth: 600,
    color: GRAY,
    lineHeight: 1.6,
  },

  primaryButton: {
    marginTop: 18,
    border: "none",
    borderRadius: 11,
    padding: "12px 19px",
    background:
      "linear-gradient(135deg,#C9A227,#9a7308)",
    color: WHITE,
    fontWeight: 800,
    cursor: "pointer",
  },

  // ==========================================================
  // ADMIN
  // ==========================================================

  adminLayout: {
    minHeight: "100vh",
    display: "flex",
    background:
      "linear-gradient(135deg,#f5f6f8,#fff8f8)",
  },

  adminMain: {
    flex: 1,
    minWidth: 0,
  },

  adminTopbar: {
    minHeight: 86,
    padding: "16px 28px",
    background: WHITE,
    borderBottom:
      `1px solid ${BORDER}`,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    position: "sticky",
    top: 0,
    zIndex: 10,
  },

  adminTopbarLabel: {
    fontSize: 11,
    color: RED,
    fontWeight: 950,
    letterSpacing: 1,
  },

  adminTopbarTitle: {
    margin: "4px 0 0",
    color: BLACK,
    fontSize: 24,
    fontWeight: 950,
  },

  adminBadge: {
    padding: "10px 15px",
    borderRadius: 999,
    background: RED_LIGHT,
    color: RED_DARK,
    fontWeight: 850,
    fontSize: 12,
    border:
      "1px solid #f2b7b7",
  },

  adminContent: {
    padding: 25,
  },
}

// ============================================================
// ANIMATIONS + STYLE GLOBAL
// ============================================================

if (
  typeof document !== "undefined" &&
  !document.getElementById(
    "jm-gestion-global-styles",
  )
) {
  const style =
    document.createElement("style")

  style.id =
    "jm-gestion-global-styles"

  style.innerHTML = `
    @keyframes jm-spin {
      from {
        transform: rotate(0deg);
      }

      to {
        transform: rotate(360deg);
      }
    }

    * {
      box-sizing: border-box;
    }

    html {
      scroll-behavior: smooth;
    }

    body {
      margin: 0;
      font-family:
        Inter,
        ui-sans-serif,
        system-ui,
        -apple-system,
        BlinkMacSystemFont,
        "Segoe UI",
        sans-serif;
      background: #f5f6f8;
      color: #181818;
    }

    button,
    input,
    select,
    textarea {
      font: inherit;
    }

    button {
      transition:
        transform .18s ease,
        box-shadow .18s ease,
        opacity .18s ease,
        border-color .18s ease;
    }

    button:hover {
      transform: translateY(-1px);
    }

    button:active {
      transform: translateY(0);
    }

    button:focus-visible {
      outline:
        3px solid rgba(201,162,39,.35);
      outline-offset: 2px;
    }

    @media (max-width: 900px) {
      .jm-client-layout,
      .jm-admin-layout {
        display: block !important;
      }

      .jm-client-layout main,
      .jm-admin-layout main {
        width: 100%;
      }
    }

    @media (max-width: 700px) {
      .jm-client-layout main,
      .jm-admin-layout main {
        width: 100%;
      }

      .jm-client-layout .jm-client-topbar,
      .jm-admin-layout .jm-admin-topbar {
        padding: 14px 16px;
      }
    }

    @media (max-width: 650px) {
      .jm-client-layout {
        display: block !important;
      }

      .jm-admin-layout {
        display: block !important;
      }

      header {
        flex-wrap: wrap;
      }
    }
  `

  document.head.appendChild(style)
}