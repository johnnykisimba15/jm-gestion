import {
  useEffect,
  useState,
  useCallback,
  useMemo,
  lazy,
  type FormEvent,
  type CSSProperties,
  type ReactNode,
} from "react"

import type { Session } from "@supabase/supabase-js"

import { supabase } from "./lib/supabaseClient"
const JMOffice = lazy(() => import("./JMOffice"))

import "./responsive.css";

import "./design-system/index.css";
// ============================================================
// AUTHENTIFICATION
// ============================================================

const Register = lazy(() => import("./Register"))
const Login = lazy(() => import("./Login"))
const ResetPassword = lazy(() => import("./ResetPassword"))
const InscriptionParent = lazy(() => import("./InscriptionParent"))
const EspaceParent = lazy(() => import("./EspaceParent"))
const MessageParents = lazy(() => import("./MessageParents"))
const WhatsAppParents = lazy(() => import("./WhatsAppParents"))
// ============================================================
// ESPACE CLIENT
// ============================================================


// ============================================================
// ESPACE CONCEPTEUR / ADMIN
// ============================================================

const AdminDashboard = lazy(() => import("./AdminDashboard"))
const AdminSidebar = lazy(() => import("./AdminSidebar"))
const AdminClients = lazy(() => import("./AdminClients"))
const AdminEtablissements = lazy(() => import("./AdminEtablissements"))
const AdminAbonnements = lazy(() => import("./AdminAbonnements"))
const AdminPaiements = lazy(() => import("./AdminPaiements"))
const AdminSuccursales = lazy(() => import("./AdminSuccursales"))
const AdminNouveautes = lazy(() => import("./AdminNouveautes"))
const AdminAnnonces = lazy(() => import("./AdminAnnonces"))
const AdminAudit = lazy(() => import("./AdminAudit"))
const AdminVersions = lazy(() => import("./AdminVersions"))
const AdminParametres = lazy(() => import("./AdminParametres"))
const EspaceParentAuth = lazy(() => import("./EspaceParentAuth"))
// ============================================================
// MODULES SCOLAIRES
// ============================================================

const DashboardPrincipal = lazy(() => import("./DashboardPrincipal"))
const DashboardDirection = lazy(() => import("./DashboardDirection"))
// Ressources humaines
const PersonnelRH = lazy(() => import("./PersonnelRH"))
const Salaires = lazy(() => import("./Salaires"))
// Administration et documents
const DocumentsScolaires = lazy(() => import("./DocumentsScolaires"))
const ArchivesDocumentaires = lazy(() => import("./ArchivesDocumentaires"))
const Horaires = lazy(() => import("./Horaires"))
const Annonces = lazy(() => import("./Annonces"))
const Nouveautes = lazy(() => import("./Nouveautes"))
const AssistantJM = lazy(() => import("./AssistantJM"))
// Organisation scolaire
const Sections = lazy(() => import("./Sections"))
const Options = lazy(() => import("./Options"))
const Classes = lazy(() => import("./Classes"))
const AnneesScolaires = lazy(() => import("./AnneesScolaires"))
// Élèves
const InscriptionEleve = lazy(() => import("./InscriptionEleve"))
const Eleves = lazy(() => import("./Eleves"))
const DoublonsEleves = lazy(() => import("./DoublonsEleves"))
const ListesEleves = lazy(() => import("./ListesEleves"))
const ImporterEleves = lazy(() => import("./ImporterEleves"))
const Promotions = lazy(() => import("./Promotions"))
const Parents = lazy(() => import("./Parents"))
// Personnel enseignant
const Enseignants = lazy(() => import("./Enseignants"))
const AttributionCours = lazy(() => import("./AttributionCours"))
const Matieres = lazy(() => import("./Matieres"))
// Présences
const Presences = lazy(() => import("./Presences"))
const RapportPresences = lazy(() => import("./RapportPresences"))
const PresenceEnseignants = lazy(() => import("./PresenceEnseignants"))
// Évaluations et résultats
const NotesEvaluations = lazy(() => import("./NotesEvaluations"))
const ControleAcademique = lazy(() => import("./ControleAcademique"))
const EvaluationsEnLigne = lazy(() => import("./EvaluationsEnLigne"))
const Cotations = lazy(() => import("./Cotations"))
const Bulletins = lazy(() => import("./Bulletins"))
// Finances scolaires
const FraisScolaires = lazy(() => import("./FraisScolaires"))
const PaiementsScolaires = lazy(() => import("./PaiementsScolaires"))
const DashboardFrais = lazy(() => import("./DashboardFrais"))
const SuiviFraisEleves = lazy(() => import("./SuiviFraisEleves"))
const DeviseTaux = lazy(() => import("./DeviseTaux"))
const RapportsFinanciers = lazy(() => import("./RapportsFinanciers"))
const MesSuccursales = lazy(() => import("./MesSuccursales"))
const Users = lazy(() => import("./Users"))
const RolesPermissions = lazy(() => import("./RolesPermissions"))
const AchatDefinitif = lazy(() => import("./AchatDefinitif"))
const AlertesPromoteur = lazy(() => import("./AlertesPromoteur"))
const OptionsSuccursale = lazy(() => import("./OptionsSuccursale"))
const ConfigurationBaremes = lazy(() => import("./ConfigurationBaremes"))
// ============================================================
// MODULES GÉNÉRAUX
// ============================================================

const Stock = lazy(() => import("./Stock"))
const Clients = lazy(() => import("./Clients"))
const Factures = lazy(() => import("./Factures"))
const Ventes = lazy(() => import("./Ventes"))
const Depenses = lazy(() => import("./Depenses"))
const Paiements = lazy(() => import("./Paiements"))
const Rapports = lazy(() => import("./Rapports"))
const Journal = lazy(() => import("./Journal"))
const Parametres = lazy(() => import("./Parametres"))
const GestionDocuments = lazy(() => import("./GestionDocuments"))
const Reservations = lazy(() => import("./Reservations"))
const Medicaments = lazy(() => import("./Medicaments"))
// ============================================================
// MODULES SPÉCIALISÉS — PHARMACIE
// ============================================================
const AchatsPharmacie = lazy(() => import("./AchatsPharmacie"))
const VentesPharmacie = lazy(() => import("./VentesPharmacie"))
const LotsMedicaments = lazy(() => import("./LotsMedicaments"))
const InventairePharmacie = lazy(() => import("./InventairePharmacie"))
const AlertesPharmacie = lazy(() => import("./AlertesPharmacie"))
const RapportsPharmacie = lazy(() => import("./RapportsPharmacie"))
const FournisseursPharmacie = lazy(() => import("./FournisseursPharmacie"))
// ============================================================
// MODULES SPÉCIALISÉS — MAISON COSMÉTIQUE
// ============================================================
const TableauBordCosmetique = lazy(() => import("./TableauBordCosmetique"))
const ProduitsCosmetique = lazy(() => import("./ProduitsCosmetique"))
const VentesCosmetique = lazy(() => import("./VentesCosmetique"))
const AchatsCosmetique = lazy(() => import("./AchatsCosmetique"))
const ClientsCosmetique = lazy(() => import("./ClientsCosmetique"))
const FournisseursCosmetique = lazy(() => import("./FournisseursCosmetique"))
const InventaireCosmetique = lazy(() => import("./InventaireCosmetique"))
const AlertesCosmetique = lazy(() => import("./AlertesCosmetique"))
const DepensesCosmetique = lazy(() => import("./DepensesCosmetique"))
const FacturesCosmetique = lazy(() => import("./FacturesCosmetique"))
const RapportsCosmetique = lazy(() => import("./RapportsCosmetique"))
const MouvementsStockCosmetique = lazy(() => import("./MouvementsStockCosmetique"))
const HistoriqueAchatsCosmetique = lazy(() => import("./HistoriqueAchatsCosmetique"))
const HistoriqueVentesCosmetique = lazy(() => import("./HistoriqueVentesCosmetique"))
const JournalCosmetique = lazy(() => import("./JournalCosmetique"))
const CaisseCosmetique = lazy(() => import("./CaisseCosmetique"))
const PaiementsDettesCosmetique = lazy(() => import("./PaiementsDettesCosmetique"))
const DettesClientsCosmetique = lazy(() => import("./DettesClientsCosmetique"))
const EtiquettesProduitsCosmetique = lazy(() => import("./EtiquettesProduitsCosmetique"))
const RetoursCosmetique = lazy(() => import("./RetoursCosmetique"))
// ============================================================
// MODULES SPÉCIALISÉS — MAISON D'HÔTES / HÔTEL
// ============================================================
const TableauBordHotel = lazy(() => import("./TableauBordHotel"))
const Chambres = lazy(() => import("./Chambres"))
const ReservationsHotel = lazy(() => import("./ReservationsHotel"))
const Sejours = lazy(() => import("./Sejours"))
const StockHotel = lazy(() => import("./StockHotel"))
const ClientsHotel = lazy(() => import("./ClientsHotel"))
const DepensesHotel = lazy(() => import("./DepensesHotel"))
const FacturesHotel = lazy(() => import("./FacturesHotel"))
const PaiementsHotel = lazy(() => import("./PaiementsHotel"))
const RapportsHotel = lazy(() => import("./RapportsHotel"))
const PersonnelHotel = lazy(() => import("./PersonnelHotel"))
// ============================================================
// MODULES SPÉCIALISÉS — TERRASSE
// ============================================================
const TableauBordTerrasse = lazy(() => import("./TableauBordTerrasse"))
const TablesTerrasse = lazy(() => import("./TablesTerrasse"))
const ReservationsTerrasse = lazy(() => import("./ReservationsTerrasse"))
const VentesTerrasse = lazy(() => import("./VentesTerrasse"))
const DepensesTerrasse = lazy(() => import("./DepensesTerrasse"))
const RapportsTerrasse = lazy(() => import("./RapportsTerrasse"))
const ProduitsTerrasse = lazy(() => import("./ProduitsTerrasse"))
const ComptesTablesTerrasse = lazy(() => import("./ComptesTablesTerrasse"))
const PaiementsTerrasse = lazy(() => import("./PaiementsTerrasse"))
const PersonnelTerrasse = lazy(() => import("./PersonnelTerrasse"))
const ServiceTerrasse = lazy(() => import("./ServiceTerrasse"))
const DettesTerrasse = lazy(() => import("./DettesTerrasse"))
const SecuriteTerrasse = lazy(() => import("./SecuriteTerrasse"))
// ============================================================
// MODULES SPÉCIALISÉS — RESTAURANT
// ============================================================
const Restaurant = lazy(() => import("./Restaurant"))
const RestaurantMenu = lazy(() => import("./RestaurantMenu"))
const RestaurantCommandes = lazy(() => import("./RestaurantCommandes"))
const RestaurantTables = lazy(() => import("./RestaurantTables"))
const RestaurantFactures = lazy(() => import("./RestaurantFactures"))
const RestaurantPaiements = lazy(() => import("./RestaurantPaiements"))
const RestaurantRapports = lazy(() => import("./RestaurantRapports"))
const RestaurantRecettes = lazy(() => import("./RestaurantRecettes"))
const RestaurantJournal = lazy(() => import("./RestaurantJournal"))
const RestaurantIngredientsDeduits = lazy(() => import("./RestaurantIngredientsDeduits"))
// ============================================================
// MODULES SPÉCIALISÉS — RÉSERVATIONS / SALLE DE FÊTE
// ============================================================
const TableauBordReservations = lazy(() => import("./TableauBordReservations"))
const DepensesReservations = lazy(() => import("./DepensesReservations"))
const DocumentsReservations = lazy(() => import("./DocumentsReservations"))
const PaiementsReservations = lazy(() => import("./PaiementsReservations"))
const RapportsReservations = lazy(() => import("./RapportsReservations"))
const Inventaire = lazy(() => import("./Inventaire"))
// ============================================================
// COULEURS JM GESTION
// ============================================================

const RED = "#8F1D1D"
const RED_DARK = "#5F0F0F"
const RED_LIGHT = "#F4E2E2"

const BLACK = "#111111"
const DARK = "#171313"
const WHITE = "#FFFFFF"
const GRAY = "#111111"
const BORDER = "rgba(17,17,17,.12)"

// Logo officiel JM GESTION intégré directement dans App.tsx
const JM_LOGO_SRC = "/logo-jm-digital.webp"

// ============================================================
// TYPES DES PAGES
// ============================================================

type Page =
  | "home"
  | "login"
  | "register"
  | "reset-password"
  | "parent-signup"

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
  | "methode-paiement"
  | "recus"
  | "achat-definitif"
  | "parametres"
  | "gestion-documents"
  | "dashboard-principal"
  | "dashboard-direction"
  | "personnel-rh"
  | "salaires"
  | "documents-scolaires"
  | "archives-documentaires"
  | "horaires"
  | "annonces"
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
  | "message-parents"
  | "whatsapp-parents"
  | "enseignants"
  | "presences"
  | "notes"
  | "bulletins"
  | "frais-scolaires"
  | "suivi-frais-eleves"
  | "paiements-scolaires"
  | "attribution-cours"
  | "rapport-presences"
  | "presence-enseignant"
  | "evaluations-en-ligne"
  | "codes-acces-eleves"
  | "evaluation-enseignants"
  | "periodes"
  | "types-epreuves"
  | "cotations"
  | "configuration-baremes"
  | "controle-academique"
  | "espace-parent"
  | "dashboard-frais"
  | "situation-financiere"
  | "rapports-financiers"
  | "devise-taux"
  | "options-succursale"
  | "alertes-promoteur"

  | "clients"
  | "stock"
  | "medicaments"
  | "ventes"
  | "factures"
  | "paiements"
  | "depenses"
  | "rapports"
  | "journal"
  | "reservations"
  | "office-dashboard"
  | "office-produits"
  | "office-categories"
  | "office-fournisseurs"
  | "office-achats"
  | "office-ventes"
  | "office-stock"
  | "office-caisse"
  | "office-paiements"
  | "office-depenses"
  | "office-rapports"
  | "office-taux"

  | "inventaire"
  | "pharmacie-achats"
  | "pharmacie-ventes"
  | "pharmacie-lots"
  | "pharmacie-inventaire"
  | "pharmacie-alertes"
  | "pharmacie-rapports"
  | "pharmacie-fournisseurs"
  | "cosmetique-dashboard"
  | "cosmetique-produits"
  | "cosmetique-ventes"
  | "cosmetique-achats"
  | "cosmetique-clients"
  | "cosmetique-fournisseurs"
  | "cosmetique-inventaire"
  | "cosmetique-alertes"
  | "cosmetique-depenses"
  | "cosmetique-factures"
  | "cosmetique-rapports"
  | "cosmetique-mouvements"
  | "cosmetique-historique-achats"
  | "cosmetique-historique-ventes"
  | "cosmetique-journal"
  | "cosmetique-caisse"
  | "cosmetique-paiements-dettes"
  | "cosmetique-dettes-clients"
  | "cosmetique-etiquettes"
  | "cosmetique-retours"
  | "hotel-dashboard"
  | "hotel-chambres"
  | "hotel-reservations"
  | "hotel-sejours"
  | "hotel-stock"
  | "hotel-clients"
  | "hotel-depenses"
  | "hotel-factures"
  | "hotel-paiements"
  | "hotel-rapports"
  | "hotel-personnel"
  | "terrasse-dashboard"
  | "terrasse-tables"
  | "terrasse-reservations"
  | "terrasse-ventes"
  | "terrasse-depenses"
  | "terrasse-rapports"
  | "terrasse-produits"
  | "terrasse-comptes"
  | "terrasse-paiements"
  | "terrasse-personnel"
  | "terrasse-service"
  | "terrasse-dettes"
  | "terrasse-securite"
  | "restaurant-accueil"
  | "restaurant-menu"
  | "restaurant-commandes"
  | "restaurant-tables"
  | "restaurant-factures"
  | "restaurant-paiements"
  | "restaurant-rapports"
  | "restaurant-recettes"
  | "restaurant-journal"
  | "restaurant-ingredients"
  | "salle-fete-dashboard"
  | "salle-fete-depenses"
  | "salle-fete-documents"
  | "salle-fete-paiements"
  | "salle-fete-rapports"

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
  | "cosmetique"
  | "universite"
  | "gestion-stock"
  | "office"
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
  code_etablissement?: string | null
  est_siege_principal?: boolean | null
}

type CurrentUser = {
  id: string
  email: string
}

// ============================================================
// ABONNEMENT
// ============================================================

type SubscriptionPlan = "essai" | "mensuel" | "annuel"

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

  if (value.includes("ecole") || value.includes("scolaire") || value.includes("enseignement")) return "ecole"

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

  if (value.includes("fourniture de bureau") || value.includes("fournitures de bureau") || value.includes("jm office")) return "office"
  if (value.includes("boutique")) return "boutique"
  if (value.includes("quincaillerie")) return "quincaillerie"
  if (value.includes("pharmacie")) return "pharmacie"
  if (value.includes("salon")) return "salon"
  if (value.includes("cosmetique") || value.includes("cosmétique")) return "cosmetique"
  if (value.includes("universite") || value.includes("université") || value.includes("faculte") || value.includes("faculté")) return "universite"
  if (value.includes("stock")) return "gestion-stock"

  return "general"
}

// ============================================================
// IDENTITÉ DE L'ESPACE
// ============================================================

// Chaque activité affiche sa propre identité de plateforme.
function getPlatformBrand(
  activityOrType: ActivityKey | string | null | undefined,
): string {
  const activity = getActivityKey(activityOrType)
  if (activity === "ecole") return "JM SCHOOL"
  if (activity === "office") return "JM OFFICE"
  if (activity === "pharmacie") return "JM GESTION"
  return "JM GESTION"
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
    cosmetique: "Maison cosmétique",
    universite: "Université",
    "gestion-stock": "Gestion de stock",
    office: "Fournitures de bureau · JM OFFICE",
    general: "Gestion professionnelle",
  }

  return labels[activity]
}

// ============================================================
// ICÔNES ACTIVITÉS
// ============================================================

function getActivityIcon(activity: ActivityKey): string {
  const icons: Record<ActivityKey, string> = {
    ecole: "\u{1F3EB}",
    "guest-house": "\u{1F3E8}",
    restaurant: "\u{1F37D}\u{FE0F}",
    terrasse: "\u{1F37B}",
    "salle-fete": "\u{1F389}",
    boutique: "\u{1F6CD}\u{FE0F}",
    quincaillerie: "\u{1F527}",
    pharmacie: "\u{1F48A}",
    salon: "\u{1F487}",
    cosmetique: "\u{1F484}",
    universite: "\u{1F393}",
    "gestion-stock": "\u{1F4E6}",
    office: "\u{1F5C2}\u{FE0F}",
    general: "\u{1F4CA}",
  }

  return icons[activity] ?? "\u{1F4CC}"
}

function getPageIcon(page: Page): string {
  const icons: Partial<Record<Page, string>> = {
    "dashboard": "\u{1F4CA}",
    "espace-client": "\u{1F464}",
    "nouveautes": "\u{2728}",
    "infos-etablissement": "\u{1F3E2}",
    "succursales": "\u{1F3EC}",
    "dashboard-succursales": "\u{1F4C8}",
    "users": "\u{1F465}",
    "roles-permissions": "\u{1F510}",
    "audit": "\u{1F50E}",
    "abonnement": "\u{1F4E6}",
    "paiements-abonnement": "\u{1F4B3}",
    "methode-paiement": "\u{1F4B0}",
    "recus": "\u{1F9FE}",
    "achat-definitif": "\u{1F513}",
    "parametres": "\u{2699}\u{FE0F}",
    "gestion-documents": "\u{1F4C4}",
    "dashboard-principal": "\u{1F4CA}",
    "dashboard-direction": "\u{1F3EB}",
    "personnel-rh": "\u{1F465}",
    "salaires": "\u{1F4B0}",
    "documents-scolaires": "\u{1F4C4}",
    "suivi-frais-eleves": "\u{1F9FE}",
    "archives-documentaires": "\u{1F5C2}\u{FE0F}",
    "horaires": "\u{1F552}",
    "annonces": "\u{1F4E2}",
    "assistant-jm": "\u{1F916}",
    "sections": "\u{1F4DA}",
    "options": "\u{1F393}",
    "classes": "\u{1F3EB}",
    "matieres": "\u{1F4D6}",
    "annees-scolaires": "\u{1F4C5}",
    "inscription-eleve": "\u{1F4DD}",
    "eleves": "\u{1F392}",
    "doublons-eleves": "\u{267B}\u{FE0F}",
    "listes-eleves": "\u{1F4CB}",
    "importer-eleves": "\u{1F4E5}",
    "promotions": "\u{2B06}\u{FE0F}",
    "parents": "\u{1F46A}",
    "message-parents": "\u{1F4AC}",
    "whatsapp-parents": "\u{1F4F1}",
    "enseignants": "\u{1F468}\u{200D}\u{1F3EB}",
    "presences": "\u{1F558}",
    "notes": "\u{1F4DD}",
    "bulletins": "\u{1F4C4}",
    "frais-scolaires": "\u{1F4B0}",
    "paiements-scolaires": "\u{1F4B3}",
    "attribution-cours": "\u{1F9E9}",
    "rapport-presences": "\u{1F4CA}",
    "presence-enseignant": "\u{1F468}\u{200D}\u{1F3EB}",
    "evaluations-en-ligne": "\u{1F310}",
    "codes-acces-eleves": "\u{1F511}",
    "evaluation-enseignants": "\u{1F9D1}\u{200D}\u{1F3EB}",
    "periodes": "\u{1F4C5}",
    "types-epreuves": "\u{1F4DD}",
    "cotations": "\u{1F4D0}",
    "controle-academique": "\u{1F393}",
    "espace-parent": "\u{1F468}\u{200D}\u{1F469}\u{200D}\u{1F467}",
    "dashboard-frais": "\u{1F4C8}",
    "situation-financiere": "\u{1F4B9}",
    "rapports-financiers": "\u{1F4CA}",
    "devise-taux": "\u{1F4B1}",
    "options-succursale": "\u{2699}\u{FE0F}",
    "alertes-promoteur": "\u{1F514}",
    "configuration-baremes": "\u{2699}\u{FE0F}",
    "clients": "\u{1F465}",
    "stock": "\u{1F4E6}",
    "medicaments": "\u{1F48A}",
    "ventes": "\u{1F6D2}",
    "factures": "\u{1F9FE}",
    "paiements": "\u{1F4B3}",
    "depenses": "\u{1F4B8}",
    "rapports": "\u{1F4CA}",
    "journal": "\u{1F4D4}",
    "reservations": "\u{1F4C5}",
    "office-dashboard": "\u{1F4CA}",
    "office-produits": "\u{1F4E6}",
    "office-categories": "\u{1F5C2}\u{FE0F}",
    "office-fournisseurs": "\u{1F69A}",
    "office-achats": "\u{1F4E5}",
    "office-ventes": "\u{1F6D2}",
    "office-stock": "\u{1F4CB}",
    "office-caisse": "\u{1F4B0}",
    "office-paiements": "\u{1F4B3}",
    "office-depenses": "\u{1F4B8}",
    "office-rapports": "\u{1F4C8}",
    "office-taux": "\u{1F4B1}",
    "inventaire": "\u{1F4CB}",
    "pharmacie-achats": "\u{1F4E5}",
    "pharmacie-ventes": "\u{1F6D2}",
    "pharmacie-lots": "\u{1F3F7}\u{FE0F}",
    "pharmacie-inventaire": "\u{1F4CB}",
    "pharmacie-alertes": "\u{26A0}\u{FE0F}",
    "pharmacie-rapports": "\u{1F4CA}",
    "pharmacie-fournisseurs": "\u{1F69A}",
    "cosmetique-dashboard": "\u{1F4CA}",
    "cosmetique-produits": "\u{1F484}",
    "cosmetique-ventes": "\u{1F6CD}\u{FE0F}",
    "cosmetique-achats": "\u{1F4E5}",
    "cosmetique-clients": "\u{1F465}",
    "cosmetique-fournisseurs": "\u{1F69A}",
    "cosmetique-inventaire": "\u{1F4CB}",
    "cosmetique-alertes": "\u{26A0}\u{FE0F}",
    "cosmetique-depenses": "\u{1F4B8}",
    "cosmetique-factures": "\u{1F9FE}",
    "cosmetique-rapports": "\u{1F4CA}",
    "cosmetique-mouvements": "\u{1F504}",
    "cosmetique-historique-achats": "\u{1F558}",
    "cosmetique-historique-ventes": "\u{1F558}",
    "cosmetique-journal": "\u{1F4D4}",
    "cosmetique-caisse": "\u{1F4B0}",
    "cosmetique-paiements-dettes": "\u{1F4B3}",
    "cosmetique-dettes-clients": "\u{1F4D2}",
    "cosmetique-etiquettes": "\u{1F3F7}\u{FE0F}",
    "cosmetique-retours": "\u{21A9}\u{FE0F}",
    "hotel-dashboard": "\u{1F4CA}",
    "hotel-chambres": "\u{1F6CF}\u{FE0F}",
    "hotel-reservations": "\u{1F4C5}",
    "hotel-sejours": "\u{1F9F3}",
    "hotel-stock": "\u{1F4E6}",
    "hotel-clients": "\u{1F465}",
    "hotel-depenses": "\u{1F4B8}",
    "hotel-factures": "\u{1F9FE}",
    "hotel-paiements": "\u{1F4B3}",
    "hotel-rapports": "\u{1F4CA}",
    "hotel-personnel": "\u{1F468}\u{200D}\u{1F4BC}",
    "terrasse-dashboard": "\u{1F4CA}",
    "terrasse-tables": "\u{1F37B}",
    "terrasse-reservations": "\u{1F4C5}",
    "terrasse-ventes": "\u{1F6D2}",
    "terrasse-depenses": "\u{1F4B8}",
    "terrasse-rapports": "\u{1F4CA}",
    "terrasse-produits": "\u{1F4E6}",
    "terrasse-comptes": "\u{1F9FE}",
    "terrasse-paiements": "\u{1F4B3}",
    "terrasse-personnel": "\u{1F465}",
    "terrasse-service": "\u{1F37D}\u{FE0F}",
    "terrasse-dettes": "\u{1F4D2}",
    "terrasse-securite": "\u{1F510}",
    "restaurant-accueil": "\u{1F37D}\u{FE0F}",
    "restaurant-menu": "\u{1F4CB}",
    "restaurant-commandes": "\u{1F6CE}\u{FE0F}",
    "restaurant-tables": "\u{1FA91}",
    "restaurant-factures": "\u{1F9FE}",
    "restaurant-paiements": "\u{1F4B3}",
    "restaurant-rapports": "\u{1F4CA}",
    "restaurant-recettes": "\u{1F4B0}",
    "restaurant-journal": "\u{1F4D4}",
    "restaurant-ingredients": "\u{1F955}",
    "salle-fete-dashboard": "\u{1F389}",
    "salle-fete-depenses": "\u{1F4B8}",
    "salle-fete-documents": "\u{1F9FE}",
    "salle-fete-paiements": "\u{1F4B3}",
    "salle-fete-rapports": "\u{1F4CA}",
    "admin-dashboard": "\u{1F4CA}",
    "admin-clients": "\u{1F465}",
    "admin-etablissements": "\u{1F3E2}",
    "admin-abonnements": "\u{1F4E6}",
    "admin-paiements": "\u{1F4B3}",
    "admin-succursales": "\u{1F3EC}",
    "admin-nouveautes": "\u{2728}",
    "admin-annonces": "\u{1F4E2}",
    "admin-audit": "\u{1F50E}",
    "admin-versions": "\u{1F680}",
    "admin-parametres": "\u{2699}\u{FE0F}",
  }
  return icons[page] ?? "\u{1F4CC}"
}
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
    "methode-paiement": "Méthode de paiement",
    recus: "Mes paiements & reçus",
    "achat-definitif": "Achat définitif",
    parametres: "Paramètres",
    "gestion-documents": "Gestion des documents",

    "dashboard-principal": "Dashboard principal",
    "dashboard-direction": "Dashboard direction",
    "personnel-rh": "Personnel et ressources humaines",
    salaires: "Salaires du personnel",
    "documents-scolaires": "Documents scolaires",
    "archives-documentaires": "Archives documentaires",
    horaires: "Emplois du temps",
    annonces: "Annonces et communications",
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
    "message-parents": "Messages aux parents",
    "whatsapp-parents": "WhatsApp Parents",
    enseignants: "Enseignants",
    presences: "Présences",
    notes: "Notes",
    bulletins: "Bulletins",
    "configuration-baremes": "Configuration des barèmes",
    "frais-scolaires": "Frais scolaires",
    "suivi-frais-eleves": "Suivi frais élèves",
    "paiements-scolaires": "Paiements scolaires",
    "dashboard-frais": "Dashboard frais",
    "situation-financiere": "Situation financière",
    "rapports-financiers": "Rapports financiers",
    "devise-taux": "Devise & taux",

    "attribution-cours": "Attribution des cours",
    "rapport-presences": "Rapport des présences",
    "presence-enseignant": "Présence des enseignants",
    "evaluations-en-ligne": "Évaluations en ligne",
    "codes-acces-eleves": "Codes d’accès élèves",
    "evaluation-enseignants": "Évaluation des enseignants",
    periodes: "Périodes d’évaluation",
    "types-epreuves": "Types d’épreuves",
    cotations: "Cotations",
    "controle-academique": "Contrôle académique",
    "espace-parent": "Espace parent",
    "options-succursale": "Options par succursale",
    "alertes-promoteur": "Alertes au promoteur",

    clients: "Clients",
    stock: "Stock",
    medicaments: "Gestion des médicaments",
    ventes: "Ventes",
    factures: "Factures",
    paiements: "Paiements",
    depenses: "Dépenses",
    rapports: "Rapports",
    journal: "Journal",
    reservations: "Réservations",
    "office-dashboard": "Tableau de bord JM OFFICE",
    "office-produits": "Catalogue des produits",
    "office-categories": "Catégories de produits",
    "office-fournisseurs": "Fournisseurs",
    "office-achats": "Achats fournisseurs",
    "office-ventes": "Ventes",
    "office-stock": "Gestion du stock",
    "office-caisse": "Caisses & sessions",
    "office-paiements": "Paiements & soldes",
    "office-depenses": "Dépenses",
    "office-rapports": "Rapports commerciaux",
    "office-taux": "Taux de change",

    inventaire: "Inventaire général",
    "pharmacie-achats": "Achats de médicaments",
    "pharmacie-ventes": "Ventes de la pharmacie",
    "pharmacie-lots": "Lots et dates de péremption",
    "pharmacie-inventaire": "Inventaire de la pharmacie",
    "pharmacie-alertes": "Alertes de la pharmacie",
    "pharmacie-rapports": "Rapports de la pharmacie",
    "pharmacie-fournisseurs": "Fournisseurs de la pharmacie",
    "cosmetique-dashboard": "Tableau de bord cosmétique",
    "cosmetique-produits": "Produits cosmétiques",
    "cosmetique-ventes": "Ventes cosmétiques",
    "cosmetique-achats": "Achats cosmétiques",
    "cosmetique-clients": "Clients cosmétiques",
    "cosmetique-fournisseurs": "Fournisseurs cosmétiques",
    "cosmetique-inventaire": "Inventaire cosmétique",
    "cosmetique-alertes": "Alertes cosmétiques",
    "cosmetique-depenses": "Dépenses cosmétiques",
    "cosmetique-factures": "Factures cosmétiques",
    "cosmetique-rapports": "Rapports cosmétiques",
    "cosmetique-mouvements": "Mouvements de stock cosmétiques",
    "cosmetique-historique-achats": "Historique des achats cosmétiques",
    "cosmetique-historique-ventes": "Historique des ventes cosmétiques",
    "cosmetique-journal": "Journal cosmétique",
    "cosmetique-caisse": "Caisse cosmétique",
    "cosmetique-paiements-dettes": "Paiements des dettes cosmétiques",
    "cosmetique-dettes-clients": "Dettes des clients cosmétiques",
    "cosmetique-etiquettes": "Étiquettes des produits",
    "cosmetique-retours": "Retours cosmétiques",
    "hotel-dashboard": "Tableau de bord maison d'hôtes",
    "hotel-chambres": "Chambres",
    "hotel-reservations": "Réservations de la maison d'hôtes",
    "hotel-sejours": "Séjours",
    "hotel-stock": "Stock de la maison d'hôtes",
    "hotel-clients": "Clients de la maison d'hôtes",
    "hotel-depenses": "Dépenses de la maison d'hôtes",
    "hotel-factures": "Factures de la maison d'hôtes",
    "hotel-paiements": "Paiements de la maison d'hôtes",
    "hotel-rapports": "Rapports de la maison d'hôtes",
    "hotel-personnel": "Personnel de la maison d'hôtes",
    "terrasse-dashboard": "Tableau de bord terrasse",
    "terrasse-tables": "Tables de la terrasse",
    "terrasse-reservations": "Réservations de la terrasse",
    "terrasse-ventes": "Ventes de la terrasse",
    "terrasse-depenses": "Dépenses de la terrasse",
    "terrasse-rapports": "Rapports de la terrasse",
    "terrasse-produits": "Produits de la terrasse",
    "terrasse-comptes": "Comptes des tables",
    "terrasse-paiements": "Paiements de la terrasse",
    "terrasse-personnel": "Personnel de la terrasse",
    "terrasse-service": "Service de la terrasse",
    "terrasse-dettes": "Dettes de la terrasse",
    "terrasse-securite": "Sécurité de la terrasse",
    "restaurant-accueil": "Gestion du restaurant",
    "restaurant-menu": "Menu du restaurant",
    "restaurant-commandes": "Commandes du restaurant",
    "restaurant-tables": "Tables du restaurant",
    "restaurant-factures": "Factures du restaurant",
    "restaurant-paiements": "Paiements du restaurant",
    "restaurant-rapports": "Rapports du restaurant",
    "restaurant-recettes": "Recettes du restaurant",
    "restaurant-journal": "Journal du restaurant",
    "restaurant-ingredients": "Déduction des ingrédients",
    "salle-fete-dashboard": "Tableau de bord salle de fête",
    "salle-fete-depenses": "Dépenses de la salle de fête",
    "salle-fete-documents": "Documents et reçus des réservations",
    "salle-fete-paiements": "Paiements des réservations",
    "salle-fete-rapports": "Rapports de la salle de fête",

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
    "reset-password": "/reinitialiser-mot-de-passe",
    "parent-signup": "/espace-parent/inscription",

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
    "methode-paiement": "/client/methode-paiement",
    recus: "/client/recus",
    "achat-definitif": "/client/achat-definitif",
    parametres: "/client/parametres",
    "gestion-documents": "/client/documents",

    "dashboard-principal": "/client/ecole/dashboard",
    "dashboard-direction": "/client/ecole/direction",
    "personnel-rh": "/client/ecole/personnel",
"salaires": "/client/ecole/salaires",
"documents-scolaires": "/client/ecole/documents",
"archives-documentaires": "/client/ecole/archives",
"horaires": "/client/ecole/horaires",
"annonces": "/client/ecole/annonces",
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
    "message-parents": "/client/ecole/messages-parents",
    "whatsapp-parents": "/client/ecole/whatsapp-parents",
    enseignants: "/client/ecole/enseignants",
    presences: "/client/ecole/presences",
    notes: "/client/ecole/notes",
    bulletins: "/client/ecole/bulletins",
    "frais-scolaires": "/client/ecole/frais",
    "suivi-frais-eleves": "/client/ecole/suivi-frais-eleves",
    "paiements-scolaires": "/client/ecole/paiements",
    "attribution-cours": "/client/ecole/attribution-cours",
    "rapport-presences": "/client/ecole/rapport-presences",
    "presence-enseignant": "/client/ecole/presence-enseignant",
    "evaluations-en-ligne": "/client/ecole/evaluations-en-ligne",
    "codes-acces-eleves": "/client/ecole/codes-acces-eleves",
    "evaluation-enseignants": "/client/ecole/evaluation-enseignants",
    periodes: "/client/ecole/periodes",
    "types-epreuves": "/client/ecole/types-epreuves",
    "configuration-baremes": "/client/ecole/configuration-baremes",
    cotations: "/client/ecole/cotations",
    "controle-academique": "/client/ecole/controle-academique",
    "espace-parent": "/client/ecole/espace-parent",
    "dashboard-frais": "/client/ecole/dashboard-frais",
    "situation-financiere": "/client/ecole/situation-financiere",
    "rapports-financiers": "/client/ecole/rapports-financiers",
    "devise-taux": "/client/ecole/devise-taux",
    "options-succursale": "/client/ecole/options-succursale",
    "alertes-promoteur": "/client/ecole/alertes-promoteur",

    clients: "/client/clients",
    stock: "/client/stock",
    medicaments: "/client/pharmacie/medicaments",
    ventes: "/client/ventes",
    factures: "/client/factures",
    paiements: "/client/paiements",
    depenses: "/client/depenses",
    rapports: "/client/rapports",
    journal: "/client/journal",
    reservations: "/client/reservations",
    "office-dashboard": "/client/jm-office/dashboard",
    "office-produits": "/client/jm-office/produits",
    "office-categories": "/client/jm-office/categories",
    "office-fournisseurs": "/client/jm-office/fournisseurs",
    "office-achats": "/client/jm-office/achats",
    "office-ventes": "/client/jm-office/ventes",
    "office-stock": "/client/jm-office/stock",
    "office-caisse": "/client/jm-office/caisse",
    "office-paiements": "/client/jm-office/paiements",
    "office-depenses": "/client/jm-office/depenses",
    "office-rapports": "/client/jm-office/rapports",
    "office-taux": "/client/jm-office/taux",
    "inventaire": "/client/inventaire",
    "pharmacie-achats": "/client/pharmacie/achats",
    "pharmacie-ventes": "/client/pharmacie/ventes",
    "pharmacie-lots": "/client/pharmacie/lots",
    "pharmacie-inventaire": "/client/pharmacie/inventaire",
    "pharmacie-alertes": "/client/pharmacie/alertes",
    "pharmacie-rapports": "/client/pharmacie/rapports",
    "pharmacie-fournisseurs": "/client/pharmacie/fournisseurs",
    "cosmetique-dashboard": "/client/cosmetique/dashboard",
    "cosmetique-produits": "/client/cosmetique/produits",
    "cosmetique-ventes": "/client/cosmetique/ventes",
    "cosmetique-achats": "/client/cosmetique/achats",
    "cosmetique-clients": "/client/cosmetique/clients",
    "cosmetique-fournisseurs": "/client/cosmetique/fournisseurs",
    "cosmetique-inventaire": "/client/cosmetique/inventaire",
    "cosmetique-alertes": "/client/cosmetique/alertes",
    "cosmetique-depenses": "/client/cosmetique/depenses",
    "cosmetique-factures": "/client/cosmetique/factures",
    "cosmetique-rapports": "/client/cosmetique/rapports",
    "cosmetique-mouvements": "/client/cosmetique/mouvements",
    "cosmetique-historique-achats": "/client/cosmetique/historique-achats",
    "cosmetique-historique-ventes": "/client/cosmetique/historique-ventes",
    "cosmetique-journal": "/client/cosmetique/journal",
    "cosmetique-caisse": "/client/cosmetique/caisse",
    "cosmetique-paiements-dettes": "/client/cosmetique/paiements-dettes",
    "cosmetique-dettes-clients": "/client/cosmetique/dettes-clients",
    "cosmetique-etiquettes": "/client/cosmetique/etiquettes",
    "cosmetique-retours": "/client/cosmetique/retours",
    "hotel-dashboard": "/client/hotel/dashboard",
    "hotel-chambres": "/client/hotel/chambres",
    "hotel-reservations": "/client/hotel/reservations",
    "hotel-sejours": "/client/hotel/sejours",
    "hotel-stock": "/client/hotel/stock",
    "hotel-clients": "/client/hotel/clients",
    "hotel-depenses": "/client/hotel/depenses",
    "hotel-factures": "/client/hotel/factures",
    "hotel-paiements": "/client/hotel/paiements",
    "hotel-rapports": "/client/hotel/rapports",
    "hotel-personnel": "/client/hotel/personnel",
    "terrasse-dashboard": "/client/terrasse/dashboard",
    "terrasse-tables": "/client/terrasse/tables",
    "terrasse-reservations": "/client/terrasse/reservations",
    "terrasse-ventes": "/client/terrasse/ventes",
    "terrasse-depenses": "/client/terrasse/depenses",
    "terrasse-rapports": "/client/terrasse/rapports",
    "terrasse-produits": "/client/terrasse/produits",
    "terrasse-comptes": "/client/terrasse/comptes",
    "terrasse-paiements": "/client/terrasse/paiements",
    "terrasse-personnel": "/client/terrasse/personnel",
    "terrasse-service": "/client/terrasse/service",
    "terrasse-dettes": "/client/terrasse/dettes",
    "terrasse-securite": "/client/terrasse/securite",
    "restaurant-accueil": "/client/restaurant/accueil",
    "restaurant-menu": "/client/restaurant/menu",
    "restaurant-commandes": "/client/restaurant/commandes",
    "restaurant-tables": "/client/restaurant/tables",
    "restaurant-factures": "/client/restaurant/factures",
    "restaurant-paiements": "/client/restaurant/paiements",
    "restaurant-rapports": "/client/restaurant/rapports",
    "restaurant-recettes": "/client/restaurant/recettes",
    "restaurant-journal": "/client/restaurant/journal",
    "restaurant-ingredients": "/client/restaurant/ingredients",
    "salle-fete-dashboard": "/client/salle-fete/dashboard",
    "salle-fete-depenses": "/client/salle-fete/depenses",
    "salle-fete-documents": "/client/salle-fete/documents",
    "salle-fete-paiements": "/client/salle-fete/paiements",
    "salle-fete-rapports": "/client/salle-fete/rapports",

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
    ["/reinitialiser-mot-de-passe", "reset-password"],
    ["/espace-parent/inscription", "parent-signup"],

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
    ["/client/methode-paiement", "methode-paiement"],
    ["/client/recus", "recus"],
    ["/client/achat-definitif", "achat-definitif"],
    ["/client/parametres", "parametres"],
    ["/client/documents", "gestion-documents"],

    ["/client/ecole/dashboard", "dashboard-principal"],
    ["/client/ecole/direction", "dashboard-direction"],
    ["/client/ecole/personnel", "personnel-rh"],
    ["/client/ecole/salaires", "salaires"],
    ["/client/ecole/documents", "documents-scolaires"],
    ["/client/ecole/archives", "archives-documentaires"],
    ["/client/ecole/horaires", "horaires"],
    ["/client/ecole/annonces", "annonces"],
    ["/client/assistant", "assistant-jm"],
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
    ["/client/ecole/messages-parents", "message-parents"],
    ["/client/ecole/whatsapp-parents", "whatsapp-parents"],
    ["/client/ecole/enseignants", "enseignants"],
    ["/client/ecole/presences", "presences"],
    ["/client/ecole/notes", "notes"],
    ["/client/ecole/bulletins", "bulletins"],
    ["/client/ecole/configuration-baremes", "configuration-baremes"],
    ["/client/ecole/frais", "frais-scolaires"],
    ["/client/ecole/suivi-frais-eleves", "suivi-frais-eleves"],
    ["/client/ecole/paiements", "paiements-scolaires"],
    ["/client/ecole/attribution-cours", "attribution-cours"],
    ["/client/ecole/rapport-presences", "rapport-presences"],
    ["/client/ecole/presence-enseignant", "presence-enseignant"],
    ["/client/ecole/evaluations-en-ligne", "evaluations-en-ligne"],
    ["/client/ecole/codes-acces-eleves", "codes-acces-eleves"],
    ["/client/ecole/evaluation-enseignants", "evaluation-enseignants"],
    ["/client/ecole/periodes", "periodes"],
    ["/client/ecole/types-epreuves", "types-epreuves"],
    ["/client/ecole/cotations", "cotations"],
    ["/client/ecole/controle-academique", "controle-academique"],
    ["/client/ecole/espace-parent", "espace-parent"],
    ["/client/ecole/dashboard-frais", "dashboard-frais"],
    ["/client/ecole/situation-financiere", "situation-financiere"],
    ["/client/ecole/rapports-financiers", "rapports-financiers"],
    ["/client/ecole/devise-taux", "devise-taux"],
    ["/client/ecole/options-succursale", "options-succursale"],
    ["/client/ecole/alertes-promoteur", "alertes-promoteur"],

    ["/client/clients", "clients"],
    ["/client/stock", "stock"],
    ["/client/pharmacie/medicaments", "medicaments"],
    ["/client/ventes", "ventes"],
    ["/client/factures", "factures"],
    ["/client/paiements", "paiements"],
    ["/client/depenses", "depenses"],
    ["/client/rapports", "rapports"],
    ["/client/journal", "journal"],
    ["/client/reservations", "reservations"],
    ["/client/jm-office/dashboard", "office-dashboard"],
    ["/client/jm-office/produits", "office-produits"],
    ["/client/jm-office/categories", "office-categories"],
    ["/client/jm-office/fournisseurs", "office-fournisseurs"],
    ["/client/jm-office/achats", "office-achats"],
    ["/client/jm-office/ventes", "office-ventes"],
    ["/client/jm-office/stock", "office-stock"],
    ["/client/jm-office/caisse", "office-caisse"],
    ["/client/jm-office/paiements", "office-paiements"],
    ["/client/jm-office/depenses", "office-depenses"],
    ["/client/jm-office/rapports", "office-rapports"],
    ["/client/jm-office/taux", "office-taux"],
    ["/client/inventaire", "inventaire"],
    ["/client/pharmacie/achats", "pharmacie-achats"],
    ["/client/pharmacie/ventes", "pharmacie-ventes"],
    ["/client/pharmacie/lots", "pharmacie-lots"],
    ["/client/pharmacie/inventaire", "pharmacie-inventaire"],
    ["/client/pharmacie/alertes", "pharmacie-alertes"],
    ["/client/pharmacie/rapports", "pharmacie-rapports"],
    ["/client/pharmacie/fournisseurs", "pharmacie-fournisseurs"],
    ["/client/cosmetique/dashboard", "cosmetique-dashboard"],
    ["/client/cosmetique/produits", "cosmetique-produits"],
    ["/client/cosmetique/ventes", "cosmetique-ventes"],
    ["/client/cosmetique/achats", "cosmetique-achats"],
    ["/client/cosmetique/clients", "cosmetique-clients"],
    ["/client/cosmetique/fournisseurs", "cosmetique-fournisseurs"],
    ["/client/cosmetique/inventaire", "cosmetique-inventaire"],
    ["/client/cosmetique/alertes", "cosmetique-alertes"],
    ["/client/cosmetique/depenses", "cosmetique-depenses"],
    ["/client/cosmetique/factures", "cosmetique-factures"],
    ["/client/cosmetique/rapports", "cosmetique-rapports"],
    ["/client/cosmetique/mouvements", "cosmetique-mouvements"],
    ["/client/cosmetique/historique-achats", "cosmetique-historique-achats"],
    ["/client/cosmetique/historique-ventes", "cosmetique-historique-ventes"],
    ["/client/cosmetique/journal", "cosmetique-journal"],
    ["/client/cosmetique/caisse", "cosmetique-caisse"],
    ["/client/cosmetique/paiements-dettes", "cosmetique-paiements-dettes"],
    ["/client/cosmetique/dettes-clients", "cosmetique-dettes-clients"],
    ["/client/cosmetique/etiquettes", "cosmetique-etiquettes"],
    ["/client/cosmetique/retours", "cosmetique-retours"],
    ["/client/hotel/dashboard", "hotel-dashboard"],
    ["/client/hotel/chambres", "hotel-chambres"],
    ["/client/hotel/reservations", "hotel-reservations"],
    ["/client/hotel/sejours", "hotel-sejours"],
    ["/client/hotel/stock", "hotel-stock"],
    ["/client/hotel/clients", "hotel-clients"],
    ["/client/hotel/depenses", "hotel-depenses"],
    ["/client/hotel/factures", "hotel-factures"],
    ["/client/hotel/paiements", "hotel-paiements"],
    ["/client/hotel/rapports", "hotel-rapports"],
    ["/client/hotel/personnel", "hotel-personnel"],
    ["/client/terrasse/dashboard", "terrasse-dashboard"],
    ["/client/terrasse/tables", "terrasse-tables"],
    ["/client/terrasse/reservations", "terrasse-reservations"],
    ["/client/terrasse/ventes", "terrasse-ventes"],
    ["/client/terrasse/depenses", "terrasse-depenses"],
    ["/client/terrasse/rapports", "terrasse-rapports"],
    ["/client/terrasse/produits", "terrasse-produits"],
    ["/client/terrasse/comptes", "terrasse-comptes"],
    ["/client/terrasse/paiements", "terrasse-paiements"],
    ["/client/terrasse/personnel", "terrasse-personnel"],
    ["/client/terrasse/service", "terrasse-service"],
    ["/client/terrasse/dettes", "terrasse-dettes"],
    ["/client/terrasse/securite", "terrasse-securite"],
    ["/client/restaurant/accueil", "restaurant-accueil"],
    ["/client/restaurant/menu", "restaurant-menu"],
    ["/client/restaurant/commandes", "restaurant-commandes"],
    ["/client/restaurant/tables", "restaurant-tables"],
    ["/client/restaurant/factures", "restaurant-factures"],
    ["/client/restaurant/paiements", "restaurant-paiements"],
    ["/client/restaurant/rapports", "restaurant-rapports"],
    ["/client/restaurant/recettes", "restaurant-recettes"],
    ["/client/restaurant/journal", "restaurant-journal"],
    ["/client/restaurant/ingredients", "restaurant-ingredients"],
    ["/client/salle-fete/dashboard", "salle-fete-dashboard"],
    ["/client/salle-fete/depenses", "salle-fete-depenses"],
    ["/client/salle-fete/documents", "salle-fete-documents"],
    ["/client/salle-fete/paiements", "salle-fete-paiements"],
    ["/client/salle-fete/rapports", "salle-fete-rapports"],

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
        email,
        code_etablissement,
        est_siege_principal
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
    text.includes("essai") ||
    text.includes("trial") ||
    text.includes("gratuit")
  ) {
    return "essai"
  }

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
    devise: "USD",
  }

  try {
    const { data, error } = await supabase.rpc(
      "jm_subscription_access",
      {
        p_establishment_id: establishmentId,
      },
    )

    if (error || !data) {
      console.error("Erreur vérification abonnement :", error)
      return empty
    }

    const row = data as Record<string, unknown>

    const formule = parsePlan(
      getField(row, [
        "formule",
        "plan",
        "type_abonnement",
        "type",
        "periode",
      ]),
    )

    const rawDateDebut = getField(row, [
      "date_debut",
      "dateDebut",
      "start_date",
      "debut",
    ])
    const dateDebut = rawDateDebut
      ? String(rawDateDebut)
      : null

    const rawDateExpiration = getField(row, [
      "date_expiration",
      "dateExpiration",
      "expiration",
      "date_fin",
      "end_date",
      "expires_at",
    ])
    const dateExpiration = rawDateExpiration
      ? String(rawDateExpiration)
      : null

    const rawStatus = getField(row, [
      "statut",
      "status",
      "etat",
    ])
    const statut = String(
      rawStatus ?? (
        row.allowed === true
          ? "Actif"
          : dateExpiration
            ? "Expiré"
            : "Non configuré"
      ),
    )

    const rawAmount = getField(row, [
      "montant",
      "prix",
      "amount",
    ])
    const parsedAmount =
      typeof rawAmount === "number"
        ? rawAmount
        : rawAmount != null
          ? Number(rawAmount)
          : null

    return {
      id: row.id ? String(row.id) : undefined,
      formule,
      statut,
      dateDebut,
      dateExpiration,
      montant:
        parsedAmount != null && Number.isFinite(parsedAmount)
          ? parsedAmount
          : null,
      devise: String(
        getField(row, ["devise", "currency"]) ?? "USD",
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

function isSubscriptionActive(
  subscription: SubscriptionInfo | null | undefined,
): boolean {
  if (!subscription) return false

  const calculatedStatus = calculateSubscriptionStatus(
    subscription.dateExpiration,
    subscription.statut,
  )

  return calculatedStatus === "Actif"
}

const SUBSCRIPTION_UNLOCKED_PAGES: Page[] = [
  "infos-etablissement",
  "abonnement",
  "paiements-abonnement",
  "methode-paiement",
  "recus",
]

function isSubscriptionUnlockedPage(
  page: Page,
): boolean {
  return SUBSCRIPTION_UNLOCKED_PAGES.includes(page)
}

function PaymentMethodPage({
  establishmentId,
  selectedPlan,
  onBack,
}: {
  establishmentId: string
  selectedPlan: "mensuel" | "annuel"
  onBack: () => void
}) {
  const [method, setMethod] = useState("airtel-money")
  const [number, setNumber] = useState("")
  const [reference, setReference] = useState("")
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState("")

  const submit = async () => {
    setMessage("")
    if (!number.trim()) {
      setMessage("Veuillez saisir le numéro utilisé pour le paiement.")
      return
    }

    setLoading(true)
    try {
      const { data: subscription } = await supabase
        .from(SUBSCRIPTION_TABLE)
        .select("id")
        .eq("establishment_id", establishmentId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()
const { error } = await supabase
  .from("demandes_paiement_abonnement")
  .insert({
    establishment_id: establishmentId,
    abonnement_id: subscription?.id ?? null,
    formule: selectedPlan,
    moyen_paiement: method,
    montant: selectedPlan === "annuel" ? 120 : 10,
    devise: "USD",
    numero_paiement: number.trim(),

    // Référence de transaction saisie dans le formulaire
    reference_paiement: reference.trim() || null,
    numero_recu: reference.trim() || null,

    statut: "en_attente",
  });

if (error) throw error;

setMessage(
  "Votre demande de paiement a été enregistrée. JM DIGITAL pourra la vérifier et vous contacter."
);
setReference("");
} catch (error) {
  console.error("Erreur demande paiement :", error);
  setMessage(
    "Impossible d'enregistrer la demande pour le moment. Veuillez réessayer ou contacter JM DIGITAL sur WhatsApp."
  );
} finally {
  setLoading(false);
}
}
  return (
    <div style={styles.subscriptionPage}>
      <div style={styles.paymentHeader}>
        <button style={styles.simpleBackButton} onClick={onBack}>
          ← Retour
        </button>
        <div>
          <div style={styles.subscriptionEyebrow}>PAIEMENT</div>
          <h2 style={styles.paymentTitle}>Choisissez votre moyen de paiement</h2>
          <p style={styles.paymentSubtitle}>
            Formule sélectionnée : {selectedPlan === "annuel" ? "Annuelle" : "Mensuelle"}.
          </p>
        </div>
      </div>

      <div style={{ ...styles.infoGrid, gridTemplateColumns: "minmax(0,1fr) minmax(260px, .7fr)" }}>
        <div style={styles.infoCard}>
          <div style={styles.infoCardIcon}>💳</div>
          <h3 style={styles.infoCardTitle}>Informations du paiement</h3>

          <label style={{ display: "block", marginTop: 18, fontWeight: 800 }}>Moyen de paiement</label>
          <select
            value={method}
            onChange={(event) => setMethod(event.target.value)}
            style={{ width: "100%", marginTop: 7, padding: "12px", border: `1px solid ${BORDER}`, borderRadius: 10 }}
          >
            <option value="airtel-money">Airtel Money</option>
            <option value="mpesa">M-Pesa</option>
            <option value="orange-money">Orange Money</option>
            <option value="autre">Autre moyen</option>
          </select>

          <label style={{ display: "block", marginTop: 16, fontWeight: 800 }}>Numéro utilisé pour le paiement</label>
          <input
            value={number}
            onChange={(event) => setNumber(event.target.value)}
            placeholder="Ex. 08XXXXXXXX"
            style={{ width: "100%", marginTop: 7, padding: "12px", border: `1px solid ${BORDER}`, borderRadius: 10 }}
          />

          <label style={{ display: "block", marginTop: 16, fontWeight: 800 }}>Référence de paiement (facultatif)</label>
          <input
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="Référence reçue après paiement"
            style={{ width: "100%", marginTop: 7, padding: "12px", border: `1px solid ${BORDER}`, borderRadius: 10 }}
          />

          {message && (
            <div style={{ marginTop: 16, padding: 13, borderRadius: 10, background: RED_LIGHT, color: DARK, lineHeight: 1.5 }}>
              {message}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={submit}
            style={{ ...styles.subscriptionPrimaryButton, marginTop: 18, opacity: loading ? .6 : 1 }}
          >
            {loading ? "Enregistrement..." : "✓ Envoyer ma demande de paiement"}
          </button>
        </div>

        <div style={styles.subscriptionSideCard}>
          <div style={styles.sideCardIcon}>💬</div>
          <h3 style={styles.sideCardTitle}>Besoin d'aide ?</h3>
          <p style={styles.sideCardText}>
            Pour connaître les coordonnées de paiement de JM DIGITAL ou obtenir un accompagnement, contactez-nous directement.
          </p>
          <strong style={{ color: RED_LIGHT }}>{JM_WHATSAPP_DISPLAY}</strong>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// ESSAI GRATUIT + SUPPORT WHATSAPP
// ============================================================

const JM_WHATSAPP_NUMBER = "243817259728"
const JM_WHATSAPP_DISPLAY = "0817259728"
const TRIAL_DAYS = 7

function getRemainingTrialDays(
  subscription: SubscriptionInfo | null,
): number {
  if (
    !subscription ||
    subscription.formule !== "essai" ||
    !subscription.dateExpiration
  ) {
    return 0
  }

  const expiration = new Date(
    subscription.dateExpiration,
  ).getTime()
  const diff = expiration - Date.now()

  if (diff <= 0) return 0

  return Math.min(
    TRIAL_DAYS,
    Math.ceil(diff / 86400000),
  )
}

function buildWhatsAppMessage(
  establishment: Establishment,
  subscription: SubscriptionInfo,
): string {
  const responsable =
    establishment.responsable_nom || "Client"
  const jours = getRemainingTrialDays(subscription)
  const joursText = jours === 1 ? "1 jour" : `${jours} jours`

  return `Bonjour ${responsable},\n\nNous espérons que votre découverte de JM GESTION avec ${establishment.nom} se passe bien. Il vous reste ${joursText} d’essai gratuit, jusqu’au ${formatDate(subscription.dateExpiration)}.\n\nComment trouvez-vous l’utilisation de la plateforme ? Rencontrez-vous une difficulté ou avez-vous besoin d’un accompagnement sur une fonctionnalité ? Vous pouvez nous répondre directement.\n\nSi vous souhaitez poursuivre après l’essai, notre équipe peut également préparer votre activation sans interruption.\n\nJM DIGITAL — JM GESTION\nAssistance / activation : ${JM_WHATSAPP_DISPLAY}`
}

function openWhatsAppSupport(
  establishment: Establishment,
  subscription: SubscriptionInfo,
): void {
  const message = buildWhatsAppMessage(
    establishment,
    subscription,
  )
  const url = `https://wa.me/${JM_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
  window.open(url, "_blank", "noopener,noreferrer")
}


function TrialBanner({
  establishment,
}: {
  establishment: Establishment
}) {
  const [subscription, setSubscription] =
    useState<SubscriptionInfo | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let mounted = true

    loadSubscription(establishment.id)
      .then((result) => {
        if (mounted) {
          setSubscription(result)
          setLoaded(true)
        }
      })
      .catch((error) => {
        console.error(
          "Erreur de chargement de l'abonnement :",
          error,
        )
        if (mounted) setLoaded(true)
      })

    return () => {
      mounted = false
    }
  }, [establishment.id])

  if (
    !loaded ||
    !subscription ||
    subscription.formule !== "essai"
  ) {
    return null
  }

  const days = getRemainingTrialDays(subscription)
  const expired = days <= 0

  return (
    <div
      style={{
        marginBottom: 18,
        padding: "14px 16px",
        borderRadius: 15,
        background: RED_LIGHT,
        border: "1px solid #F4E2E2",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 14,
        flexWrap: "wrap",
      }}
    >
      <div>
        <strong style={{ color: DARK }}>
          {expired
            ? "⚠️ Essai gratuit expiré"
            : `🎁 Essai gratuit — ${days} ${
                days === 1 ? "jour" : "jours"
              } restant${days === 1 ? "" : "s"}`}
        </strong>

        <div
          style={{
            color: GRAY,
            fontSize: 13,
            marginTop: 4,
          }}
        >
          Expiration : {formatDate(subscription.dateExpiration)}
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          const message =
            "Bonjour JM DIGITAL, j'ai besoin d'assistance concernant JM GESTION."
          const url =
            `https://wa.me/${JM_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`

          window.open(
            url,
            "_blank",
            "noopener,noreferrer",
          )
        }}
        style={{
          border: "none",
          borderRadius: 10,
          padding: "10px 14px",
          background: RED,
          color: WHITE,
          fontWeight: 900,
          cursor: "pointer",
        }}
      >
        💬 Assistance WhatsApp
      </button>
    </div>
  )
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
        <img src={JM_LOGO_SRC} alt="JM GESTION" style={styles.loadingLogoImage} />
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
    ["🏨", "Maison d'hôtel"],
    ["🍽️", "Restaurant"],
    ["🍻", "Terrasse"],
    ["🎉", "Salle de fête"],
    ["🛍️", "Boutique"],
    ["🔧", "Quincaillerie"],
    ["💊", "Pharmacie"],
    ["💇", "Salon"],
    ["💄", "Maison cosmétique"],
    ["🎓", "Université"],
    ["📦", "Gestion de stock"],
  ]

  return (
    <div style={styles.homePage}>
      <header style={styles.homeHeader}>
        <div style={styles.logoArea}>
          <div style={styles.logoBox}>
            <img src={JM_LOGO_SRC} alt="JM GESTION" style={styles.headerLogoImage} />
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

      <nav style={{ ...styles.publicNav, position: "static" }} aria-label="Navigation JM GESTION">
        <a href="#mise-a-jour" style={styles.publicNavLink}>Mise à jour</a>
        <a href="#fonctionnalites" style={styles.publicNavLink}>Fonctionnalités</a>
        <a href="#applications" style={styles.publicNavLink}>Applications</a>
        <a href="#aide-manuel" style={styles.publicNavLink}>Aide & manuel</a>
        <a href="#abonnement-public" style={styles.publicNavLink}>Abonnement</a>
        <a href="#pos" style={styles.publicNavLink}>POS</a>
        <button style={styles.publicLoginLink} onClick={() => onNavigate("login")}>CONNEXION</button>
        <button style={styles.publicTrialLink} onClick={() => onNavigate("register")}>ESSAI GRATUIT</button>
      </nav>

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

          <div style={{ ...styles.activityGrid, display: "none" }} className="jm-home-activity-grid">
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
  const remainingDays = getRemainingTrialDays(subscription)
  const planLabel =
    subscription.formule === "essai"
      ? remainingDays > 0
        ? `Essai gratuit — ${remainingDays} ${remainingDays === 1 ? "jour" : "jours"} restant${remainingDays === 1 ? "" : "s"}`
        : "Essai gratuit — expiré"
      : subscription.formule === "annuel"
        ? "Annuel"
        : subscription.formule === "mensuel"
          ? "Mensuel"
          : "Aucune formule"
  return (
    <div style={styles.subscriptionPage}>
      <div style={styles.subscriptionHero}>
        <div>
          <div style={styles.subscriptionEyebrow}>
            ABONNEMENT {getPlatformBrand(establishment.type_activite)}
          </div>

          <h2 style={styles.subscriptionHeroTitle}>
            Votre espace est protégé par votre abonnement
          </h2>

          <p style={styles.subscriptionHeroText}>
            Consultez votre formule et sa date d'expiration depuis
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

            <SubscriptionBadge status={subscription.statut} />
          </div>

          <div style={styles.subscriptionDetails}>
            <div style={styles.subscriptionDetail}>
              <span>📅 Date de début</span>
              <strong>
                {formatDate(subscription.dateDebut)}
              </strong>
            </div>

            <div style={styles.subscriptionDetail}>
              <span>⏳ Date d'expiration</span>
              <strong>
                {formatDate(subscription.dateExpiration)}
              </strong>
            </div>

            <div style={styles.subscriptionDetail}>
              <span>🏢 Établissement</span>
              <strong>{establishment.nom}</strong>
            </div>
          </div>

          <div style={styles.subscriptionActions}>
            <button
              type="button"
              style={styles.subscriptionPrimaryButton}
              onClick={onRenew}
            >
              🔄 Renouveler mon abonnement
            </button>

            <button
              type="button"
              style={styles.subscriptionSecondaryButton}
              onClick={onReceipts}
            >
              🧾 Voir mes reçus
            </button>

            {subscription.formule === "essai" && (
              <button
                type="button"
                style={{
                  ...styles.subscriptionSecondaryButton,
                  background: RED,
                  color: WHITE,
                  borderColor: "#8F1D1D",
                }}
                onClick={() =>
                  openWhatsAppSupport(establishment, subscription)
                }
              >
                💬 WhatsApp
              </button>
            )}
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
            Vous pouvez renouveler votre abonnement avec une formule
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
function SubscriptionBlockedPage({
  establishment,
  subscription,
  onRenew,
  onLogout,
}: {
  establishment: Establishment
  subscription: SubscriptionInfo | null
  onRenew: () => void
  onLogout: () => void
}) {
  const expired = Boolean(subscription?.dateExpiration)

  return (
    <div
      style={{
        minHeight: "100vh",
        background: WHITE,
        color: BLACK,
        display: "grid",
        placeItems: "center",
        padding: 28,
      }}
    >
      <div
        style={{
          width: "min(760px, 100%)",
          background: WHITE,
          border: `2px solid ${RED}`,
          borderRadius: 22,
          overflow: "hidden",
          boxShadow: "0 18px 50px rgba(17,17,17,.12)",
        }}
      >
        <div
          style={{
            background: BLACK,
            color: WHITE,
            padding: "30px 30px 24px",
          }}
        >
          <div
            style={{
              color: RED_LIGHT,
              fontSize: 11,
              fontWeight: 950,
              letterSpacing: 1.2,
            }}
          >
            {getPlatformBrand(establishment.type_activite)}
          </div>
          <h1
            style={{
              margin: "8px 0 0",
              fontSize: 30,
              lineHeight: 1.15,
              fontWeight: 950,
            }}
          >
            {expired
              ? "Votre abonnement a expiré"
              : "Aucun abonnement actif"}
          </h1>
        </div>

        <div style={{ padding: 30 }}>
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: 16,
              display: "grid",
              placeItems: "center",
              background: RED_LIGHT,
              color: RED_DARK,
              fontSize: 28,
              fontWeight: 950,
              marginBottom: 18,
            }}
          >
            🔒
          </div>

          <h2
            style={{
              margin: "0 0 10px",
              fontSize: 22,
              fontWeight: 950,
              color: BLACK,
            }}
          >
            Compte bloqué
          </h2>

          <p
            style={{
              margin: 0,
              color: BLACK,
              opacity: 0.72,
              lineHeight: 1.7,
              fontSize: 15,
            }}
          >
            Renouvelez l’abonnement pour réactiver les fonctionnalités.
            Votre espace de travail « {establishment.nom} » reste accessible pour le renouvellement.
          </p>

          {subscription?.dateExpiration && (
            <div
              style={{
                marginTop: 20,
                padding: "14px 16px",
                background: WHITE,
                border: `1px solid ${BORDER}`,
                borderRadius: 13,
              }}
            >
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 950,
                  letterSpacing: 0.9,
                  color: RED,
                }}
              >
                DATE D'EXPIRATION
              </div>
              <div
                style={{
                  marginTop: 5,
                  fontSize: 17,
                  fontWeight: 900,
                  color: BLACK,
                }}
              >
                {formatDate(subscription.dateExpiration)}
              </div>
            </div>
          )}

          <div
            style={{
              display: "flex",
              gap: 12,
              flexWrap: "wrap",
              marginTop: 24,
            }}
          >
            <button
              type="button"
              onClick={onRenew}
              style={{
                border: "none",
                borderRadius: 11,
                padding: "12px 18px",
                background: RED,
                color: WHITE,
                fontWeight: 950,
                cursor: "pointer",
              }}
            >
              Renouveler maintenant →
            </button>

            <button
              type="button"
              onClick={onLogout}
              style={{
                border: `1px solid ${BLACK}`,
                borderRadius: 11,
                padding: "12px 18px",
                background: WHITE,
                color: BLACK,
                fontWeight: 900,
                cursor: "pointer",
              }}
            >
              Se déconnecter
            </button>
          </div>

          <div
            style={{
              marginTop: 22,
              color: BLACK,
              opacity: 0.62,
              fontSize: 13,
              lineHeight: 1.6,
            }}
          >
            {establishment.nom}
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
  onContinue,
}: {
  subscription: SubscriptionInfo
  onBack: () => void
  onReceipts: () => void
  onContinue: (plan: "mensuel" | "annuel") => void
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
          onClick={() => onContinue(selectedPlan as "mensuel" | "annuel")}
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

function SubscriptionExpiredPage({
  establishment,
  subscription,
  onRenew,
  onReceipts,
  onLogout,
}: {
  establishment: Establishment
  subscription: SubscriptionInfo | null
  onRenew: () => void
  onReceipts: () => void
  onLogout: () => void
}) {
  return (
    <div style={styles.subscriptionPage}>
      <div style={styles.expiredHero}>
        <div style={styles.expiredIcon}>⚠️</div>
        <div>
          <div style={styles.subscriptionEyebrow}>ACCÈS SUSPENDU</div>
          <h2 style={styles.expiredTitle}>Votre abonnement a expiré</h2>
          <p style={styles.expiredText}>
            Votre période d’essai ou votre abonnement est arrivé à expiration.
            Les modules de gestion sont temporairement verrouillés.
          </p>
        </div>
      </div>

      <div style={styles.expiredCard}>
        <div style={styles.expiredCardTop}>
          <div>
            <div style={styles.subscriptionLabel}>ÉTABLISSEMENT</div>
            <div style={styles.subscriptionPlan}>{establishment.nom}</div>
          </div>
          <div style={styles.subscriptionStatusExpired}>⚠️ Expiré</div>
        </div>

        <div style={styles.expiredDetails}>
          <div style={styles.subscriptionDetail}>
            <div style={styles.subscriptionLabel}>FORMULE</div>
            <strong>{subscription?.formule === "essai" ? "Essai gratuit" : subscription?.formule || "Non configuré"}</strong>
          </div>
          <div style={styles.subscriptionDetail}>
            <div style={styles.subscriptionLabel}>EXPIRATION</div>
            <strong>{subscription?.dateExpiration ? formatDate(subscription.dateExpiration) : "Non définie"}</strong>
          </div>
          <div style={styles.subscriptionDetail}>
            <div style={styles.subscriptionLabel}>ACCÈS</div>
            <strong>Modules verrouillés</strong>
          </div>
        </div>

        <div style={styles.expiredMessage}>
          <strong>Pour continuer à utiliser JM GESTION :</strong>
          <span>renouvelez votre abonnement et attendez sa validation par JM DIGITAL.</span>
        </div>

        <div style={styles.subscriptionActions}>
          <button type="button" style={styles.subscriptionPrimaryButton} onClick={onRenew}>
            🔄 Renouveler mon abonnement
          </button>
          <button type="button" style={styles.subscriptionSecondaryButton} onClick={onReceipts}>
            🧾 Voir mes reçus
          </button>
          <button type="button" style={styles.subscriptionSecondaryButton} onClick={onLogout}>
            Déconnexion
          </button>
        </div>
      </div>
    </div>
  )
}


// ============================================================
// MODULE : INFORMATIONS DE L'ETABLISSEMENT
// ============================================================

function EstablishmentInfoModule({
  establishment,
  onBack,
}: {
  establishment: Establishment
  onBack: () => void
}) {
  const [form, setForm] = useState({
    nom: establishment.nom ?? "",
    type_activite: establishment.type_activite ?? "",
    ville: establishment.ville ?? "",
    telephone: establishment.telephone ?? "",
    email: establishment.email ?? "",
    responsable_nom: establishment.responsable_nom ?? "",
    responsable_fonction: establishment.responsable_fonction ?? "",
  })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  useEffect(() => {
    setForm({
      nom: establishment.nom ?? "",
      type_activite: establishment.type_activite ?? "",
      ville: establishment.ville ?? "",
      telephone: establishment.telephone ?? "",
      email: establishment.email ?? "",
      responsable_nom: establishment.responsable_nom ?? "",
      responsable_fonction: establishment.responsable_fonction ?? "",
    })
  }, [establishment])

  const change = (field: keyof typeof form, value: string) => {
    setForm((previous) => ({ ...previous, [field]: value }))
  }

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")
    setMessage("")

    if (!form.nom.trim() || !form.ville.trim()) {
      setError("Le nom de l'établissement et la ville sont obligatoires.")
      return
    }

    setSaving(true)
    const { error: updateError } = await supabase
      .from("etablissements")
      .update({
        nom: form.nom.trim(),
        type_activite: form.type_activite.trim(),
        ville: form.ville.trim(),
        telephone: form.telephone.trim(),
        email: form.email.trim(),
        responsable_nom: form.responsable_nom.trim(),
        responsable_fonction: form.responsable_fonction.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", establishment.id)

    setSaving(false)

    if (updateError) {
      console.error("Erreur mise à jour établissement :", updateError)
      setError(updateError.message || "Impossible d'enregistrer les informations.")
      return
    }

    setMessage("Les informations de l'établissement ont été enregistrées.")
    // Le contexte global de l'établissement est chargé au démarrage de l'application.
    // Un rechargement permet de synchroniser immédiatement l'en-tête et les menus.
    window.setTimeout(() => window.location.reload(), 700)
  }

  const fieldStyle: CSSProperties = {
    display: "flex", flexDirection: "column", gap: 6,
    fontSize: 13, fontWeight: 700, color: "#475569",
  }
  const inputStyle: CSSProperties = {
    width: "100%", boxSizing: "border-box", padding: "11px 12px",
    border: "1px solid #cbd5e1", borderRadius: 9,
    background: "#fff", color: "#172033", fontSize: 14,
  }

  return (
    <ModuleShell page="infos-etablissement" establishment={establishment} onBack={onBack}>
      <form onSubmit={save} style={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 14, padding: 20 }}>
        <h2 style={{ margin: "0 0 6px", fontSize: 20 }}>Informations générales</h2>
        <p style={{ margin: "0 0 20px", color: "#64748b", fontSize: 13 }}>
          Modifiez les coordonnées et les informations du siège de votre établissement.
        </p>
        {error && <div role="alert" style={{ marginBottom: 14, padding: 12, borderRadius: 9, background: "#fee2e2", color: "#991b1b" }}>{error}</div>}
        {message && <div role="status" style={{ marginBottom: 14, padding: 12, borderRadius: 9, background: "#dcfce7", color: "#166534" }}>{message}</div>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 15 }}>
          <label style={fieldStyle}>Nom de l'établissement *<input required style={inputStyle} value={form.nom} onChange={(e) => change("nom", e.target.value)} disabled={saving} /></label>
          <label style={fieldStyle}>Type d'activité<input style={inputStyle} value={form.type_activite} onChange={(e) => change("type_activite", e.target.value)} disabled={saving} /></label>
          <label style={fieldStyle}>Ville *<input required style={inputStyle} value={form.ville} onChange={(e) => change("ville", e.target.value)} disabled={saving} /></label>
          <label style={fieldStyle}>Téléphone<input style={inputStyle} value={form.telephone} onChange={(e) => change("telephone", e.target.value)} disabled={saving} /></label>
          <label style={fieldStyle}>E-mail<input type="email" style={inputStyle} value={form.email} onChange={(e) => change("email", e.target.value)} disabled={saving} /></label>
          <label style={fieldStyle}>Nom du responsable<input style={inputStyle} value={form.responsable_nom} onChange={(e) => change("responsable_nom", e.target.value)} disabled={saving} /></label>
          <label style={fieldStyle}>Fonction du responsable<input style={inputStyle} value={form.responsable_fonction} onChange={(e) => change("responsable_fonction", e.target.value)} disabled={saving} /></label>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
          <button type="button" onClick={onBack} style={{ border: "1px solid #cbd5e1", borderRadius: 9, padding: "10px 15px", background: "#fff", cursor: "pointer", fontWeight: 700 }}>Retour</button>
          <button type="submit" disabled={saving} style={{ border: 0, borderRadius: 9, padding: "11px 17px", background: "#8f1d1d", color: "#fff", cursor: saving ? "wait" : "pointer", fontWeight: 800, opacity: saving ? .65 : 1 }}>{saving ? "Enregistrement..." : "💾 Enregistrer les modifications"}</button>
        </div>
      </form>
    </ModuleShell>
  )
}

// ============================================================
// MODULE : TABLEAU DE BORD DES SUCCURSALES
// ============================================================

type SuccursaleDashboardRow = {
  id: string
  nom: string
  code: string | null
  ville: string | null
  adresse: string | null
  telephone: string | null
  responsable: string | null
  actif: boolean
}

function SuccursalesDashboardModule({
  establishment,
  onBack,
}: {
  establishment: Establishment
  onBack: () => void
}) {
  const [rows, setRows] = useState<SuccursaleDashboardRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let mounted = true
    const load = async () => {
      setLoading(true)
      setError("")
      const { data, error: queryError } = await supabase
        .from("succursales")
        .select("id, nom, code, ville, adresse, telephone, responsable, actif")
        .eq("establishment_id", establishment.id)
        .order("created_at", { ascending: false })

      if (!mounted) return
      if (queryError) {
        console.error("Erreur chargement succursales :", queryError)
        setError(queryError.message || "Impossible de charger les succursales.")
        setRows([])
      } else {
        setRows((data ?? []) as SuccursaleDashboardRow[])
      }
      setLoading(false)
    }
    void load()
    return () => { mounted = false }
  }, [establishment.id])

  const activeCount = rows.filter((row) => row.actif).length
  const inactiveCount = rows.length - activeCount
  const cardStyle: CSSProperties = {
    background: "#fff", border: "1px solid #e2e8f0", borderRadius: 13,
    padding: 18, boxShadow: "0 2px 8px rgba(15,23,42,.04)",
  }

  return (
    <ModuleShell page="dashboard-succursales" establishment={establishment} onBack={onBack}>
      {error && <div role="alert" style={{ ...cardStyle, marginBottom: 14, color: "#991b1b", background: "#fef2f2" }}>{error}</div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 13, marginBottom: 18 }}>
        <div style={cardStyle}><div style={{ color: "#64748b", fontSize: 13 }}>Total succursales</div><strong style={{ display: "block", fontSize: 28, marginTop: 6 }}>{loading ? "…" : rows.length}</strong></div>
        <div style={cardStyle}><div style={{ color: "#64748b", fontSize: 13 }}>Succursales actives</div><strong style={{ display: "block", fontSize: 28, marginTop: 6, color: "#15803d" }}>{loading ? "…" : activeCount}</strong></div>
        <div style={cardStyle}><div style={{ color: "#64748b", fontSize: 13 }}>Succursales désactivées</div><strong style={{ display: "block", fontSize: 28, marginTop: 6, color: "#b91c1c" }}>{loading ? "…" : inactiveCount}</strong></div>
      </div>
      <section style={{ ...cardStyle, padding: 0, overflow: "hidden" }}>
        <div style={{ padding: 17, borderBottom: "1px solid #e2e8f0" }}><h2 style={{ margin: 0, fontSize: 17 }}>Performance et état des succursales</h2><p style={{ margin: "5px 0 0", color: "#64748b", fontSize: 13 }}>Vue d'ensemble des sites rattachés à cet établissement.</p></div>
        {loading ? <div style={{ padding: 28, textAlign: "center", color: "#64748b" }}>Chargement des succursales...</div>
          : rows.length === 0 ? <div style={{ padding: 30, textAlign: "center", color: "#64748b" }}>Aucune succursale enregistrée. Ajoutez d'abord une succursale dans « Mes succursales ».</div>
          : <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", minWidth: 620 }}><thead><tr style={{ background: "#f8fafc", textAlign: "left" }}><th style={{ padding: 13 }}>Succursale</th><th style={{ padding: 13 }}>Ville</th><th style={{ padding: 13 }}>Responsable</th><th style={{ padding: 13 }}>Téléphone</th><th style={{ padding: 13 }}>Statut</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id} style={{ borderTop: "1px solid #e2e8f0" }}><td style={{ padding: 13 }}><strong>{row.nom}</strong>{row.code ? <div style={{ color: "#64748b", fontSize: 12 }}>Code : {row.code}</div> : null}</td><td style={{ padding: 13 }}>{row.ville || "—"}</td><td style={{ padding: 13 }}>{row.responsable || "—"}</td><td style={{ padding: 13 }}>{row.telephone || "—"}</td><td style={{ padding: 13 }}><span style={{ display: "inline-block", borderRadius: 99, padding: "5px 9px", background: row.actif ? "#dcfce7" : "#fee2e2", color: row.actif ? "#166534" : "#991b1b", fontSize: 12, fontWeight: 800 }}>{row.actif ? "Active" : "Désactivée"}</span></td></tr>)}</tbody></table></div>}
      </section>
    </ModuleShell>
  )
}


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
    devise: "USD",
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
      page !== "recus" &&
      page !== "methode-paiement"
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

    if (!isSubscriptionActive(subscription)) {
      return (
        <ModuleShell
          page={page}
          establishment={establishment}
          onBack={onBack}
        >
          <SubscriptionExpiredPage
            establishment={establishment}
            subscription={subscription}
            onRenew={() => {
              window.history.pushState({}, "", pageToPath("paiements-abonnement"))
              window.dispatchEvent(new PopStateEvent("popstate"))
            }}
            onReceipts={() => {
              window.history.pushState({}, "", pageToPath("recus"))
              window.dispatchEvent(new PopStateEvent("popstate"))
            }}
            onLogout={() => {
              void supabase.auth.signOut()
            }}
          />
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
          onContinue={(plan) => {
            window.sessionStorage.setItem("jm_selected_plan", plan)
            window.history.pushState({}, "", pageToPath("methode-paiement"))
            window.dispatchEvent(new PopStateEvent("popstate"))
          }}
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


  if (page === "methode-paiement") {
    const plan = window.sessionStorage.getItem("jm_selected_plan") as "mensuel" | "annuel" | null
    return (
      <ModuleShell
        page={page}
        establishment={establishment}
        onBack={onBack}
      >
        <PaymentMethodPage
          establishmentId={establishment.id}
          selectedPlan={plan ?? "mensuel"}
          onBack={onBack}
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
              `Espace de gestion ${getPlatformBrand(establishment.type_activite)}.`}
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

// ============================================================
// TYPES
// ============================================================

type EvaluationEnseignantsProps = {
  establishmentId: string
  onBack: () => void
}

type Enseignant = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
  actif: boolean
}

type StatutEvaluation = "brouillon" | "validee"

type EvaluationEnseignant = {
  id: string
  establishment_id: string
  enseignant_id: string
  date_evaluation: string
  periode: string | null
  ponctualite: number
  discipline: number
  preparation_cours: number
  pedagogie: number
  resultats_eleves: number
  comportement_professionnel: number
  score_total: number
  appreciation: string | null
  points_forts: string | null
  axes_amelioration: string | null
  recommandations: string | null
  evaluateur: string | null
  statut: StatutEvaluation
  created_at: string
  updated_at: string
}

type EvaluationForm = {
  enseignant_id: string
  date_evaluation: string
  periode: string
  ponctualite: string
  discipline: string
  preparation_cours: string
  pedagogie: string
  resultats_eleves: string
  comportement_professionnel: string
  appreciation: string
  points_forts: string
  axes_amelioration: string
  recommandations: string
  evaluateur: string
}

type CritereKey =
  | "ponctualite"
  | "discipline"
  | "preparation_cours"
  | "pedagogie"
  | "resultats_eleves"
  | "comportement_professionnel"

const CRITERES: { key: CritereKey; label: string; aide: string }[] = [
  { key: "ponctualite", label: "Ponctualité et assiduité", aide: "Respect des horaires, présence et régularité" },
  { key: "discipline", label: "Discipline et gestion de classe", aide: "Respect du règlement et bonne tenue de la classe" },
  { key: "preparation_cours", label: "Préparation des cours", aide: "Préparation des leçons et maîtrise des contenus" },
  { key: "pedagogie", label: "Pédagogie et méthode d’enseignement", aide: "Clarté, participation et adaptation aux élèves" },
  { key: "resultats_eleves", label: "Suivi et résultats des élèves", aide: "Évaluation, accompagnement et progression des élèves" },
  { key: "comportement_professionnel", label: "Comportement professionnel", aide: "Éthique, collaboration et relation avec les élèves" },
]

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

const emptyForm = (): EvaluationForm => ({
  enseignant_id: "",
  date_evaluation: today(),
  periode: "",
  ponctualite: "10",
  discipline: "10",
  preparation_cours: "10",
  pedagogie: "10",
  resultats_eleves: "10",
  comportement_professionnel: "10",
  appreciation: "",
  points_forts: "",
  axes_amelioration: "",
  recommandations: "",
  evaluateur: "",
})

function eeNomComplet(e: Enseignant) {
  return [e.nom, e.postnom, e.prenom].filter(Boolean).join(" ").trim()
}

function eeDateFR(value: string) {
  if (!value) return "—"
  const [y, m, d] = value.slice(0, 10).split("-")
  return y && m && d ? `${d}/${m}/${y}` : value
}

function eeNoteColor(score: number) {
  if (score >= 80) return "#15803d"
  if (score >= 60) return "#b45309"
  return "#b91c1c"
}

function eeAppreciationAutomatique(score: number) {
  if (score >= 90) return "Excellent"
  if (score >= 80) return "Très bien"
  if (score >= 70) return "Bien"
  if (score >= 60) return "Assez bien"
  if (score >= 50) return "Passable"
  return "Insuffisant"
}

// ============================================================
// COMPOSANT
// ============================================================

function EvaluationEnseignants({
  establishmentId,
  onBack,
}: EvaluationEnseignantsProps) {
  const [enseignants, setEnseignants] = useState<Enseignant[]>([])
  const [evaluations, setEvaluations] = useState<EvaluationEnseignant[]>([])
  const [chargement, setChargement] = useState(true)
  const [actualisation, setActualisation] = useState(false)
  const [sauvegarde, setSauvegarde] = useState(false)
  const [erreur, setErreur] = useState("")
  const [message, setMessage] = useState("")
  const [recherche, setRecherche] = useState("")
  const [filtreStatut, setFiltreStatut] = useState<"tous" | StatutEvaluation>("tous")
  const [filtreEnseignant, setFiltreEnseignant] = useState("tous")
  const [dateDebut, setDateDebut] = useState("")
  const [dateFin, setDateFin] = useState("")
  const [formulaireOuvert, setFormulaireOuvert] = useState(false)
  const [editionId, setEditionId] = useState<string | null>(null)
  const [detail, setDetail] = useState<EvaluationEnseignant | null>(null)
  const [form, setForm] = useState<EvaluationForm>(emptyForm)

  const chargerDonnees = useCallback(async (modeActualisation = false) => {
    if (!establishmentId) {
      setErreur("Identifiant de l’établissement manquant.")
      setChargement(false)
      return
    }
    if (modeActualisation) setActualisation(true)
    else setChargement(true)
    setErreur("")

    try {
      const [enseignantsResult, evaluationsResult] = await Promise.all([
        supabase
          .from("enseignants")
          .select("id, nom, postnom, prenom, matricule, actif")
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),
        supabase
          .from("evaluations_enseignants")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("date_evaluation", { ascending: false })
          .order("created_at", { ascending: false }),
      ])

      if (enseignantsResult.error) {
        throw new Error(`Chargement des enseignants : ${enseignantsResult.error.message}`)
      }
      if (evaluationsResult.error) {
        throw new Error(`Chargement des évaluations : ${evaluationsResult.error.message}`)
      }
      setEnseignants((enseignantsResult.data ?? []) as Enseignant[])
      setEvaluations((evaluationsResult.data ?? []) as EvaluationEnseignant[])
    } catch (e) {
      console.error(e)
      setErreur(e instanceof Error ? e.message : "Impossible de charger les évaluations.")
    } finally {
      setChargement(false)
      setActualisation(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void chargerDonnees()
  }, [chargerDonnees])

  const enseignantsMap = useMemo(() => {
    const map = new Map<string, Enseignant>()
    enseignants.forEach((e) => map.set(e.id, e))
    return map
  }, [enseignants])

  const evaluationsFiltrees = useMemo(() => {
    const q = recherche.trim().toLocaleLowerCase("fr")
    return evaluations.filter((evaluation) => {
      const enseignant = enseignantsMap.get(evaluation.enseignant_id)
      const nom = enseignant ? eeNomComplet(enseignant) : "Enseignant inconnu"
      const texte = `${nom} ${enseignant?.matricule ?? ""} ${evaluation.periode ?? ""} ${evaluation.appreciation ?? ""}`.toLocaleLowerCase("fr")
      const rechercheOK = !q || texte.includes(q)
      const statutOK = filtreStatut === "tous" || evaluation.statut === filtreStatut
      const enseignantOK = filtreEnseignant === "tous" || evaluation.enseignant_id === filtreEnseignant
      const debutOK = !dateDebut || evaluation.date_evaluation >= dateDebut
      const finOK = !dateFin || evaluation.date_evaluation <= dateFin
      return rechercheOK && statutOK && enseignantOK && debutOK && finOK
    })
  }, [evaluations, enseignantsMap, recherche, filtreStatut, filtreEnseignant, dateDebut, dateFin])

  const statistiques = useMemo(() => {
    const total = evaluations.length
    const validees = evaluations.filter((e) => e.statut === "validee").length
    const brouillons = total - validees
    const moyenne = total
      ? evaluations.reduce((sum, e) => sum + Number(e.score_total || 0), 0) / total
      : 0
    const enseignantsEvalues = new Set(evaluations.map((e) => e.enseignant_id)).size
    return { total, validees, brouillons, moyenne, enseignantsEvalues }
  }, [evaluations])

  const scoreFormulaire = useMemo(() => {
    return (CRITERES.reduce((sum, c) => sum + (Number(form[c.key]) || 0), 0) / 120) * 100
  }, [form])

  function ouvrirCreation() {
    setEditionId(null)
    setForm(emptyForm())
    setErreur("")
    setMessage("")
    setFormulaireOuvert(true)
  }

  function ouvrirModification(evaluation: EvaluationEnseignant) {
    setEditionId(evaluation.id)
    setForm({
      enseignant_id: evaluation.enseignant_id,
      date_evaluation: evaluation.date_evaluation,
      periode: evaluation.periode ?? "",
      ponctualite: String(evaluation.ponctualite),
      discipline: String(evaluation.discipline),
      preparation_cours: String(evaluation.preparation_cours),
      pedagogie: String(evaluation.pedagogie),
      resultats_eleves: String(evaluation.resultats_eleves),
      comportement_professionnel: String(evaluation.comportement_professionnel),
      appreciation: evaluation.appreciation ?? "",
      points_forts: evaluation.points_forts ?? "",
      axes_amelioration: evaluation.axes_amelioration ?? "",
      recommandations: evaluation.recommandations ?? "",
      evaluateur: evaluation.evaluateur ?? "",
    })
    setDetail(null)
    setErreur("")
    setMessage("")
    setFormulaireOuvert(true)
  }

  function modifierNote(key: CritereKey, value: string) {
    if (value === "") {
      setForm((old) => ({ ...old, [key]: "" }))
      return
    }
    const number = Number(value)
    if (!Number.isFinite(number)) return
    setForm((old) => ({ ...old, [key]: String(Math.min(20, Math.max(0, number))) }))
  }

  async function enregistrer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setErreur("")
    setMessage("")

    if (!establishmentId) return setErreur("Identifiant de l’établissement manquant.")
    if (!form.enseignant_id) return setErreur("Veuillez sélectionner un enseignant.")
    if (!form.date_evaluation) return setErreur("Veuillez sélectionner la date de l’évaluation.")

    const notes = CRITERES.map((c) => Number(form[c.key]))
    if (notes.some((n) => !Number.isFinite(n) || n < 0 || n > 20)) {
      return setErreur("Chaque critère doit être noté entre 0 et 20.")
    }
    const score = (notes.reduce((sum, n) => sum + n, 0) / 120) * 100

    const donnees = {
      establishment_id: establishmentId,
      enseignant_id: form.enseignant_id,
      date_evaluation: form.date_evaluation,
      periode: form.periode.trim() || null,
      ponctualite: notes[0],
      discipline: notes[1],
      preparation_cours: notes[2],
      pedagogie: notes[3],
      resultats_eleves: notes[4],
      comportement_professionnel: notes[5],
      score_total: score,
      appreciation: form.appreciation.trim() || null,
      points_forts: form.points_forts.trim() || null,
      axes_amelioration: form.axes_amelioration.trim() || null,
      recommandations: form.recommandations.trim() || null,
      evaluateur: form.evaluateur.trim() || null,
    }

    try {
      setSauvegarde(true)
      if (editionId) {
        const { data, error } = await supabase
          .from("evaluations_enseignants")
          .update(donnees)
          .eq("id", editionId)
          .eq("establishment_id", establishmentId)
          .select("id")
          .maybeSingle()
        if (error) throw error
        if (!data) throw new Error("Aucune évaluation modifiée. Vérifiez vos droits d’accès.")
        setMessage("Évaluation modifiée avec succès.")
      } else {
        const { data, error } = await supabase
          .from("evaluations_enseignants")
          .insert({ ...donnees, statut: "brouillon" })
          .select("id")
          .single()
        if (error) throw error
        if (!data) throw new Error("L’évaluation n’a pas été enregistrée.")
        setMessage("Évaluation enregistrée en brouillon.")
      }
      setFormulaireOuvert(false)
      setEditionId(null)
      await chargerDonnees(true)
    } catch (e) {
      console.error(e)
      setErreur(e instanceof Error ? e.message : "Erreur pendant l’enregistrement.")
    } finally {
      setSauvegarde(false)
    }
  }

  async function changerStatut(evaluation: EvaluationEnseignant, statut: StatutEvaluation) {
    const confirmation = statut === "validee"
      ? window.confirm("Valider définitivement cette évaluation ?")
      : window.confirm("Remettre cette évaluation en brouillon ?")
    if (!confirmation) return
    setErreur("")
    setMessage("")
    const { data, error } = await supabase
      .from("evaluations_enseignants")
      .update({ statut })
      .eq("id", evaluation.id)
      .eq("establishment_id", establishmentId)
      .select("id")
      .maybeSingle()
    if (error || !data) {
      setErreur(error?.message ?? "Le statut n’a pas été modifié. Vérifiez vos droits d’accès.")
      return
    }
    setMessage(statut === "validee" ? "Évaluation validée." : "Évaluation remise en brouillon.")
    await chargerDonnees(true)
    setDetail(null)
  }

  async function supprimer(evaluation: EvaluationEnseignant) {
    if (!window.confirm("Supprimer définitivement cette évaluation ? Cette action est irréversible.")) return
    setErreur("")
    setMessage("")
    const { data, error } = await supabase
      .from("evaluations_enseignants")
      .delete()
      .eq("id", evaluation.id)
      .eq("establishment_id", establishmentId)
      .select("id")
      .maybeSingle()
    if (error || !data) {
      setErreur(error?.message ?? "Aucune évaluation supprimée. Vérifiez vos droits d’accès.")
      return
    }
    setMessage("Évaluation supprimée.")
    setDetail(null)
    await chargerDonnees(true)
  }

  function imprimer() {
    window.print()
  }

  return (
    <div style={stylesEE.page}>
      '        <style>{`'
        * { box-sizing: border-box; }
        .ee-stats { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; }
        .ee-filters { display:grid; grid-template-columns:2fr 1fr 1fr 1fr 1fr; gap:12px; }
        .ee-table-wrap { overflow-x:auto; }
        .ee-table { width:100%; min-width:850px; border-collapse:collapse; }
        .ee-table th { text-align:left; color:#64748b; font-size:12px; font-weight:700; padding:13px 12px; background:#f8fafc; border-bottom:1px solid #e2e8f0; }
        .ee-table td { padding:14px 12px; border-bottom:1px solid #edf2f7; color:#263449; font-size:13px; vertical-align:middle; }
        .ee-table tr:last-child td { border-bottom:0; }
        .ee-modal-backdrop { position:fixed; inset:0; z-index:1000; background:rgba(15,23,42,.55); display:flex; align-items:center; justify-content:center; padding:18px; overflow:auto; }
        .ee-modal { width:min(850px,100%); max-height:94vh; overflow:auto; background:white; border-radius:18px; box-shadow:0 24px 70px rgba(0,0,0,.22); }
        .ee-criteria { display:grid; grid-template-columns:1fr 120px; gap:12px; align-items:center; padding:12px 0; border-bottom:1px solid #edf2f7; }
        .ee-two-cols { display:grid; grid-template-columns:1fr 1fr; gap:12px; }
        @media(max-width:900px) { .ee-filters { grid-template-columns:repeat(2,minmax(0,1fr)); } .ee-stats { grid-template-columns:repeat(2,minmax(0,1fr)); } }
        @media(max-width:600px) { .ee-filters,.ee-two-cols { grid-template-columns:1fr; } .ee-header { flex-direction:column; align-items:stretch !important; } .ee-actions { display:grid !important; grid-template-columns:1fr 1fr; } .ee-stats { gap:8px; } .ee-stat { padding:13px !important; } .ee-criteria { grid-template-columns:1fr 90px; } }
        @media print { body { background:white !important; } .no-print { display:none !important; } .ee-page { padding:0 !important; } .ee-card { border:0 !important; box-shadow:none !important; } .ee-table { min-width:0 !important; } .ee-table th,.ee-table td { padding:7px 5px !important; font-size:10px !important; } }
      '      `}</style>'

      <div className="ee-page" style={stylesEE.container}>
        <div className="ee-header" style={stylesEE.header}>
          <div>
            <button className="no-print" onClick={onBack} style={stylesEE.backButton}>← Retour</button>
            <div style={stylesEE.titleRow}>
              <div style={stylesEE.titleIcon}>🧑‍🏫</div>
              <div>
                <h1 style={stylesEE.title}>Évaluation des enseignants</h1>
                <p style={stylesEE.subtitle}>Suivi des performances, appréciations et recommandations du personnel enseignant</p>
              </div>
            </div>
          </div>
          <div className="ee-actions no-print" style={stylesEE.actions}>
            <button onClick={() => void chargerDonnees(true)} disabled={actualisation} style={stylesEE.secondaryButton}>{actualisation ? "Actualisation…" : "↻ Actualiser"}</button>
            <button onClick={imprimer} style={stylesEE.secondaryButton}>🖨 Imprimer</button>
            <button onClick={ouvrirCreation} style={stylesEE.primaryButton}>＋ Nouvelle évaluation</button>
          </div>
        </div>

        {erreur && <div className="no-print" style={stylesEE.error}>⚠️ {erreur}</div>}
        {message && <div className="no-print" style={stylesEE.success}>✓ {message}</div>}

        <div className="ee-stats" style={{ marginBottom: 18 }}>
          <StatCard icon="📋" label="Évaluations" value={statistiques.total} detail="Enregistrées" />
          <StatCard icon="✓" label="Validées" value={statistiques.validees} detail="Évaluations confirmées" />
          <StatCard icon="📝" label="Brouillons" value={statistiques.brouillons} detail="En attente de validation" />
          <StatCard icon="📊" label="Moyenne générale" value={`${statistiques.moyenne.toFixed(1)}/100`} detail={`${statistiques.enseignantsEvalues} enseignant(s) évalué(s)`} />
        </div>

        <section className="ee-card" style={stylesEE.card}>
          <div style={stylesEE.sectionHeader}>
            <div>
              <h2 style={stylesEE.sectionTitle}>Historique des évaluations</h2>
              <p style={stylesEE.sectionSubtitle}>Consultez, modifiez, validez ou imprimez les fiches d’évaluation.</p>
            </div>
            <span style={stylesEE.counter}>{evaluationsFiltrees.length} résultat(s)</span>
          </div>

          <div className="ee-filters no-print" style={stylesEE.filterPanel}>
            <Field label="Recherche">
              <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Nom, matricule, période…" style={stylesEE.input} />
            </Field>
            <Field label="Enseignant">
              <select value={filtreEnseignant} onChange={(e) => setFiltreEnseignant(e.target.value)} style={stylesEE.input}>
                <option value="tous">Tous</option>
                {enseignants.map((e) => <option key={e.id} value={e.id}>{eeNomComplet(e)}</option>)}
              </select>
            </Field>
            <Field label="Statut">
              <select value={filtreStatut} onChange={(e) => setFiltreStatut(e.target.value as "tous" | StatutEvaluation)} style={stylesEE.input}>
                <option value="tous">Tous</option><option value="brouillon">Brouillon</option><option value="validee">Validée</option>
              </select>
            </Field>
            <Field label="Du">
              <input type="date" value={dateDebut} onChange={(e) => setDateDebut(e.target.value)} style={stylesEE.input} />
            </Field>
            <Field label="Au">
              <input type="date" value={dateFin} onChange={(e) => setDateFin(e.target.value)} style={stylesEE.input} />
            </Field>
          </div>

          {chargement ? (
            <div style={stylesEE.empty}>Chargement des évaluations…</div>
          ) : enseignants.length === 0 ? (
            <div style={stylesEE.empty}>Aucun enseignant n’est enregistré dans cet établissement.</div>
          ) : evaluationsFiltrees.length === 0 ? (
            <div style={stylesEE.empty}>
              <div style={{ fontSize: 34, marginBottom: 8 }}>📋</div>
              <strong>Aucune évaluation trouvée</strong>
              <p style={{ margin: "7px 0 14px", color: "#64748b" }}>Créez une première fiche ou modifiez vos filtres.</p>
              <button onClick={ouvrirCreation} style={stylesEE.primaryButton}>＋ Créer une évaluation</button>
            </div>
          ) : (
            <div className="ee-table-wrap">
              <table className="ee-table">
                <thead><tr><th>ENSEIGNANT</th><th>DATE</th><th>PÉRIODE</th><th>SCORE</th><th>APPRÉCIATION</th><th>STATUT</th><th className="no-print">ACTIONS</th></tr></thead>
                <tbody>
                  {evaluationsFiltrees.map((evaluation) => {
                    const enseignant = enseignantsMap.get(evaluation.enseignant_id)
                    return (
                      <tr key={evaluation.id}>
                        <td><strong>{enseignant ? eeNomComplet(enseignant) : "Enseignant inconnu"}</strong><div style={stylesEE.muted}>{enseignant?.matricule || "Sans matricule"}</div></td>
                        <td>{eeDateFR(evaluation.date_evaluation)}</td>
                        <td>{evaluation.periode || "—"}</td>
                        <td><strong style={{ color: eeNoteColor(Number(evaluation.score_total)) }}>{Number(evaluation.score_total).toFixed(1)}/100</strong></td>
                        <td>{evaluation.appreciation || eeAppreciationAutomatique(Number(evaluation.score_total))}</td>
                        <td><Status statut={evaluation.statut} /></td>
                        <td className="no-print"><div style={stylesEE.rowActions}>
                          <button title="Consulter" onClick={() => setDetail(evaluation)} style={stylesEE.iconButton}>👁</button>
                          <button title="Modifier" onClick={() => ouvrirModification(evaluation)} style={stylesEE.iconButton}>✏️</button>
                          {evaluation.statut === "brouillon" ? <button title="Valider" onClick={() => void changerStatut(evaluation, "validee")} style={stylesEE.iconButton}>✓</button> : <button title="Remettre en brouillon" onClick={() => void changerStatut(evaluation, "brouillon")} style={stylesEE.iconButton}>↶</button>}
                          <button title="Supprimer" onClick={() => void supprimer(evaluation)} style={stylesEE.iconButton}>🗑</button>
                        </div></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {formulaireOuvert && (
          <div className="ee-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !sauvegarde) setFormulaireOuvert(false) }}>
            <div className="ee-modal" role="dialog" aria-modal="true" aria-labelledby="ee-form-title">
              <div style={stylesEE.modalHeader}>
                <div><h2 id="ee-form-title" style={stylesEE.modalTitle}>{editionId ? "Modifier l’évaluation" : "Nouvelle évaluation"}</h2><p style={stylesEE.sectionSubtitle}>Attribuez une note de 0 à 20 à chaque critère.</p></div>
                <button onClick={() => setFormulaireOuvert(false)} disabled={sauvegarde} style={stylesEE.closeButton}>×</button>
              </div>
              <form onSubmit={enregistrer}>
                <div style={stylesEE.modalBody}>
                  <div className="ee-two-cols">
                    <Field label="Enseignant *">
                      <select required value={form.enseignant_id} onChange={(e) => setForm((old) => ({ ...old, enseignant_id: e.target.value }))} style={stylesEE.input}>
                        <option value="">Sélectionner un enseignant</option>
                        {enseignants.map((e) => <option key={e.id} value={e.id}>{eeNomComplet(e)}{e.matricule ? ` · ${e.matricule}` : ""}{!e.actif ? " (inactif)" : ""}</option>)}
                      </select>
                    </Field>
                    <Field label="Date d’évaluation *"><input required type="date" value={form.date_evaluation} onChange={(e) => setForm((old) => ({ ...old, date_evaluation: e.target.value }))} style={stylesEE.input} /></Field>
                    <Field label="Période"><input value={form.periode} onChange={(e) => setForm((old) => ({ ...old, periode: e.target.value }))} placeholder="Ex. : 1er trimestre 2026-2027" style={stylesEE.input} /></Field>
                    <Field label="Évaluateur"><input value={form.evaluateur} onChange={(e) => setForm((old) => ({ ...old, evaluateur: e.target.value }))} placeholder="Nom du directeur / évaluateur" style={stylesEE.input} /></Field>
                  </div>

                  <div style={stylesEE.criteriaHeader}><div><h3 style={stylesEE.subTitle}>Grille de notation</h3><p style={stylesEE.sectionSubtitle}>Chaque critère est noté sur 20 points.</p></div><div style={stylesEE.scorePill}><span style={{ color: eeNoteColor(scoreFormulaire * 1) }}>{scoreFormulaire.toFixed(1)}</span><small>/ 100</small></div></div>
                  {CRITERES.map((critere) => (
                    <div className="ee-criteria" key={critere.key}>
                      <div><strong style={{ fontSize: 13, color: "#243247" }}>{critere.label}</strong><div style={stylesEE.muted}>{critere.aide}</div></div>
                      <div><input aria-label={`${critere.label}, sur 20`} type="number" min="0" max="20" step="0.5" required value={form[critere.key]} onChange={(e) => modifierNote(critere.key, e.target.value)} style={{ ...stylesEE.input, textAlign: "center", fontWeight: 800 }} /><div style={{ textAlign: "center", fontSize: 10, color: "#94a3b8", marginTop: 3 }}>sur 20</div></div>
                    </div>
                  ))}

                  <div style={{ ...stylesEE.autoAppreciation, marginTop: 12 }}>Appréciation indicative : <strong>{eeAppreciationAutomatique(scoreFormulaire)}</strong></div>
                  <div style={{ marginTop: 16 }} className="ee-two-cols">
                    <Field label="Appréciation générale"><textarea value={form.appreciation} onChange={(e) => setForm((old) => ({ ...old, appreciation: e.target.value }))} rows={3} placeholder="Votre appréciation globale…" style={stylesEE.textarea} /></Field>
                    <Field label="Points forts"><textarea value={form.points_forts} onChange={(e) => setForm((old) => ({ ...old, points_forts: e.target.value }))} rows={3} placeholder="Compétences et réussites constatées…" style={stylesEE.textarea} /></Field>
                    <Field label="Axes d’amélioration"><textarea value={form.axes_amelioration} onChange={(e) => setForm((old) => ({ ...old, axes_amelioration: e.target.value }))} rows={3} placeholder="Points à renforcer…" style={stylesEE.textarea} /></Field>
                    <Field label="Recommandations"><textarea value={form.recommandations} onChange={(e) => setForm((old) => ({ ...old, recommandations: e.target.value }))} rows={3} placeholder="Mesures d’accompagnement proposées…" style={stylesEE.textarea} /></Field>
                  </div>
                </div>
                <div style={stylesEE.modalFooter}><button type="button" onClick={() => setFormulaireOuvert(false)} disabled={sauvegarde} style={stylesEE.secondaryButton}>Annuler</button><button type="submit" disabled={sauvegarde} style={stylesEE.primaryButton}>{sauvegarde ? "Enregistrement…" : editionId ? "Enregistrer les modifications" : "Enregistrer en brouillon"}</button></div>
              </form>
            </div>
          </div>
        )}

        {detail && (
          <div className="ee-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setDetail(null) }}>
            <div className="ee-modal" role="dialog" aria-modal="true" aria-labelledby="ee-detail-title">
              <div style={stylesEE.modalHeader}>
                <div><h2 id="ee-detail-title" style={stylesEE.modalTitle}>Fiche d’évaluation</h2><p style={stylesEE.sectionSubtitle}>{eeNomComplet(enseignantsMap.get(detail.enseignant_id) ?? { id: "", nom: "Enseignant inconnu", postnom: null, prenom: null, matricule: null, actif: false })}</p></div>
                <button onClick={() => setDetail(null)} style={stylesEE.closeButton}>×</button>
              </div>
              <div style={stylesEE.modalBody}>
                <div style={stylesEE.detailTop}><div><span style={stylesEE.muted}>Date</span><strong>{eeDateFR(detail.date_evaluation)}</strong></div><div><span style={stylesEE.muted}>Période</span><strong>{detail.periode || "—"}</strong></div><div><span style={stylesEE.muted}>Évaluateur</span><strong>{detail.evaluateur || "—"}</strong></div><div><span style={stylesEE.muted}>Statut</span><Status statut={detail.statut} /></div></div>
                <div style={stylesEE.detailScore}><strong style={{ fontSize: 34, color: eeNoteColor(Number(detail.score_total)) }}>{Number(detail.score_total).toFixed(1)}<small style={{ fontSize: 15, color: "#64748b" }}>/100</small></strong><span>{detail.appreciation || eeAppreciationAutomatique(Number(detail.score_total))}</span></div>
                {CRITERES.map((c) => <div key={c.key} style={stylesEE.detailCriterion}><span>{c.label}</span><strong>{Number(detail[c.key]).toFixed(1)}/20</strong></div>)}
                <DetailText title="Appréciation générale" value={detail.appreciation} /><DetailText title="Points forts" value={detail.points_forts} /><DetailText title="Axes d’amélioration" value={detail.axes_amelioration} /><DetailText title="Recommandations" value={detail.recommandations} />
              </div>
              <div className="no-print" style={stylesEE.modalFooter}><button onClick={() => { setDetail(null); window.setTimeout(imprimer, 0) }} style={stylesEE.secondaryButton}>🖨 Imprimer</button><button onClick={() => ouvrirModification(detail)} style={stylesEE.secondaryButton}>✏️ Modifier</button>{detail.statut === "brouillon" ? <button onClick={() => void changerStatut(detail, "validee")} style={stylesEE.primaryButton}>✓ Valider</button> : <button onClick={() => void changerStatut(detail, "brouillon")} style={stylesEE.secondaryButton}>Remettre en brouillon</button>}</div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label style={stylesEE.field}><span style={stylesEE.label}>{label}</span>{children}</label>
}

function StatCard({ icon, label, value, detail }: { icon: string; label: string; value: string | number; detail: string }) {
  return <div className="ee-stat" style={stylesEE.statCard}><div style={stylesEE.statTop}><span style={stylesEE.statIcon}>{icon}</span><span style={stylesEE.statLabel}>{label}</span></div><div style={stylesEE.statValue}>{value}</div><div style={stylesEE.statDetail}>{detail}</div></div>
}

function Status({ statut }: { statut: StatutEvaluation }) {
  const validee = statut === "validee"
  return <span style={{ ...stylesEE.status, background: validee ? "#dcfce7" : "#fff7ed", color: validee ? "#166534" : "#9a3412" }}>{validee ? "✓ Validée" : "● Brouillon"}</span>
}

function DetailText({ title, value }: { title: string; value: string | null }) {
  if (!value) return null
  return <div style={stylesEE.detailText}><strong>{title}</strong><p>{value}</p></div>
}

// ============================================================
// STYLES
// ============================================================

const stylesEE: Record<string, CSSProperties> = {
  page: { minHeight: "100%", background: "#f4f7fb", padding: "24px 16px 40px", color: "#1e293b" },
  container: { width: "100%", maxWidth: 1450, margin: "0 auto" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 20, marginBottom: 22 },
  backButton: { border: 0, background: "transparent", color: "#475569", fontWeight: 700, cursor: "pointer", padding: "7px 0", marginBottom: 10 },
  titleRow: { display: "flex", alignItems: "center", gap: 14 },
  titleIcon: { width: 54, height: 54, borderRadius: 16, background: "#e8efff", display: "grid", placeItems: "center", fontSize: 27 },
  title: { margin: 0, fontSize: 25, fontWeight: 850, letterSpacing: "-0.5px", color: "#172554" },
  subtitle: { margin: "5px 0 0", fontSize: 13, color: "#64748b" },
  actions: { display: "flex", flexWrap: "wrap", gap: 9, alignItems: "center" },
  primaryButton: { border: 0, borderRadius: 9, background: "#2457d6", color: "white", fontWeight: 750, padding: "11px 15px", cursor: "pointer", fontSize: 13 },
  secondaryButton: { border: "1px solid #d7dfeb", borderRadius: 9, background: "white", color: "#334155", fontWeight: 700, padding: "10px 13px", cursor: "pointer", fontSize: 13 },
  error: { border: "1px solid #fecaca", background: "#fef2f2", color: "#991b1b", padding: "12px 15px", borderRadius: 10, marginBottom: 14, fontSize: 13 },
  success: { border: "1px solid #bbf7d0", background: "#f0fdf4", color: "#166534", padding: "12px 15px", borderRadius: 10, marginBottom: 14, fontSize: 13 },
  card: { background: "white", border: "1px solid #e5eaf2", borderRadius: 15, boxShadow: "0 3px 14px rgba(15,23,42,.035)", padding: 20 },
  statCard: { background: "white", border: "1px solid #e5eaf2", borderRadius: 13, padding: 17, boxShadow: "0 3px 12px rgba(15,23,42,.025)" },
  statTop: { display: "flex", alignItems: "center", gap: 8 },
  statIcon: { width: 30, height: 30, display: "grid", placeItems: "center", borderRadius: 9, background: "#eef2ff", color: "#3155b7", fontWeight: 800 },
  statLabel: { color: "#64748b", fontSize: 12, fontWeight: 700 },
  statValue: { marginTop: 12, fontSize: 27, fontWeight: 850, color: "#172554" },
  statDetail: { marginTop: 3, fontSize: 11, color: "#94a3b8" },
  sectionHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 17 },
  sectionTitle: { margin: 0, fontSize: 17, color: "#1e293b", fontWeight: 800 },
  sectionSubtitle: { margin: "4px 0 0", fontSize: 12, color: "#8491a5" },
  counter: { background: "#f1f5f9", color: "#475569", padding: "6px 10px", borderRadius: 20, fontSize: 11, fontWeight: 750, whiteSpace: "nowrap" },
  filterPanel: { background: "#f8fafc", border: "1px solid #e8edf4", borderRadius: 11, padding: 13, marginBottom: 16 },
  field: { display: "flex", flexDirection: "column", gap: 6, minWidth: 0 },
  label: { fontSize: 11, fontWeight: 750, color: "#526176" },
  input: { width: "100%", minWidth: 0, border: "1px solid #dbe3ee", borderRadius: 8, background: "white", color: "#1e293b", padding: "10px 11px", fontSize: 13, outlineColor: "#7c9cf4" },
  textarea: { width: "100%", resize: "vertical", border: "1px solid #dbe3ee", borderRadius: 8, background: "white", color: "#1e293b", padding: "10px 11px", fontSize: 13, fontFamily: "inherit", outlineColor: "#7c9cf4" },
  muted: { color: "#94a3b8", fontSize: 11, marginTop: 4 },
  rowActions: { display: "flex", alignItems: "center", gap: 4 },
  iconButton: { border: "1px solid #e2e8f0", background: "white", borderRadius: 7, width: 30, height: 30, cursor: "pointer", display: "grid", placeItems: "center" },
  status: { display: "inline-flex", alignItems: "center", borderRadius: 20, padding: "5px 8px", fontSize: 10, fontWeight: 800, whiteSpace: "nowrap" },
  empty: { textAlign: "center", padding: "48px 15px", color: "#64748b", fontSize: 13 },
  modalHeader: { padding: "19px 22px", borderBottom: "1px solid #e8edf4", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 15, position: "sticky", top: 0, background: "white", zIndex: 2 },
  modalTitle: { margin: 0, fontSize: 19, fontWeight: 850, color: "#172554" },
  closeButton: { border: 0, background: "#f1f5f9", color: "#475569", borderRadius: 9, width: 34, height: 34, fontSize: 23, cursor: "pointer" },
  modalBody: { padding: "20px 22px" },
  modalFooter: { padding: "15px 22px", borderTop: "1px solid #e8edf4", display: "flex", justifyContent: "flex-end", gap: 9, position: "sticky", bottom: 0, background: "white" },
  criteriaHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 22, paddingBottom: 9, borderBottom: "1px solid #e2e8f0" },
  subTitle: { margin: 0, fontSize: 14, fontWeight: 850, color: "#263449" },
  scorePill: { background: "#eff6ff", borderRadius: 10, padding: "7px 12px", fontSize: 19, fontWeight: 900, color: "#1d4ed8" },
  autoAppreciation: { padding: "10px 12px", borderRadius: 8, background: "#f8fafc", color: "#64748b", fontSize: 12 },
  detailTop: { display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 10, padding: 13, background: "#f8fafc", borderRadius: 10 },
  detailScore: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 4px", borderBottom: "1px solid #e2e8f0", color: "#475569", fontWeight: 750 },
  detailCriterion: { display: "flex", justifyContent: "space-between", gap: 12, padding: "10px 3px", borderBottom: "1px solid #f1f5f9", fontSize: 13 },
  detailText: { marginTop: 14, padding: 12, borderRadius: 9, background: "#f8fafc", fontSize: 12, color: "#475569" },
}



// ============================================================
// MODULES SCOLAIRES INTÉGRÉS DIRECTEMENT DANS APP.TSX
// ============================================================

type ModuleScolaireProps = { establishmentId: string; onBack: () => void }
type EleveCodeRow = { id: string; eleve_id: string; code_acces: string; actif: boolean; date_expiration: string | null; created_at: string; eleves?: { nom: string; postnom: string | null; prenom: string | null; matricule: string | null } | null }
type EleveOptionCode = {
  id?: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
}

function codeEleveAleatoire() {
  const bytes = new Uint32Array(1)
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes)
  else bytes[0] = Math.floor(Math.random() * 0xffffffff)
  return String(bytes[0] % 100000000).padStart(8, "0")
}

function CodesAccesEleves({ establishmentId, onBack }: ModuleScolaireProps) {
  const [eleves, setEleves] = useState<EleveOptionCode[]>([])
  const [codes, setCodes] = useState<EleveCodeRow[]>([])
  const [eleveId, setEleveId] = useState("")
  const [expiration, setExpiration] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  const charger = async () => {
    setLoading(true); setError("")
    const [e, c] = await Promise.all([
      supabase.from("eleves").select("id,nom,postnom,prenom,matricule").eq("establishment_id", establishmentId).eq("actif", true).order("nom"),
      supabase.from("codes_acces_eleves").select("id,eleve_id,code_acces,actif,date_expiration,created_at,eleves(nom,postnom,prenom,matricule)").eq("establishment_id", establishmentId).order("created_at", { ascending: false }),
    ])
    if (e.error) setError(e.error.message)
    else setEleves((e.data || []) as EleveOptionCode[])
    if (c.error) setError(c.error.message)
    else setCodes((c.data || []) as unknown as EleveCodeRow[])
    setLoading(false)
  }
  useEffect(() => { void charger() }, [establishmentId])

  const creerCode = async () => {
    if (!eleveId) { setError("Sélectionnez d’abord un élève."); return }
    setSaving(true); setError(""); setMessage("")
    const code = codeEleveAleatoire()
    // Un seul code actif par élève : l'ancien est désactivé lors d'une régénération.
    const { error: disableError } = await supabase.from("codes_acces_eleves").update({ actif: false }).eq("establishment_id", establishmentId).eq("eleve_id", eleveId).eq("actif", true)
    if (disableError) { setError(disableError.message); setSaving(false); return }
    const { error: insertError } = await supabase.from("codes_acces_eleves").insert({ establishment_id: establishmentId, eleve_id: eleveId, code_acces: code, actif: true, date_expiration: expiration || null })
    if (insertError) setError(insertError.message)
    else { setMessage(`Nouveau code créé : ${code} — l’ancien code de cet élève a été désactivé.`); setEleveId(""); setExpiration(""); await charger() }
    setSaving(false)
  }
  const basculer = async (row: EleveCodeRow) => {
    const { error } = await supabase.from("codes_acces_eleves").update({ actif: !row.actif }).eq("id", row.id).eq("establishment_id", establishmentId)
    if (error) setError(error.message); else await charger()
  }
  const supprimer = async (row: EleveCodeRow) => {
    if (!window.confirm("Supprimer définitivement ce code d’accès ?")) return
    const { error } = await supabase.from("codes_acces_eleves").delete().eq("id", row.id).eq("establishment_id", establishmentId)
    if (error) setError(error.message); else await charger()
  }
  const nom = (e?: EleveOptionCode | null) => e ? [e.nom,e.postnom,e.prenom].filter(Boolean).join(" ") : "Élève introuvable"
  return <div style={schoolUI.page}><button style={schoolUI.back} onClick={onBack}>← Retour</button><header style={schoolUI.header}><div><div style={schoolUI.icon}>🔑</div><h1 style={schoolUI.h1}>Codes d’accès élèves</h1><p style={schoolUI.muted}>Générez, désactivez et gérez les codes individuels des élèves.</p></div><button style={schoolUI.secondary} onClick={() => void charger()}>↻ Actualiser</button></header>
    {error && <p style={schoolUI.error}>{error}</p>}{message && <p style={schoolUI.success}>{message}</p>}
    <section style={schoolUI.card}><h3 style={schoolUI.h3}>Créer un code d’accès</h3><div style={schoolUI.formGrid}><label style={schoolUI.label}>Élève<select style={schoolUI.input} value={eleveId} onChange={e=>setEleveId(e.target.value)}><option value="">Choisir un élève…</option>{eleves.map(e=><option key={e.id} value={e.id}>{nom(e)} {e.matricule ? `(${e.matricule})` : ""}</option>)}</select></label><label style={schoolUI.label}>Date d’expiration (facultatif)<input style={schoolUI.input} type="date" value={expiration} onChange={e=>setExpiration(e.target.value)}/></label><button style={schoolUI.primary} disabled={saving} onClick={()=>void creerCode()}>{saving?"Création…":"＋ Générer un code"}</button></div><p style={schoolUI.hint}>Le code généré comporte 8 chiffres. Conservez-le et transmettez-le de manière confidentielle.</p></section>
    <section style={schoolUI.card}><h3 style={schoolUI.h3}>Codes enregistrés ({codes.length})</h3>{loading?<p>Chargement…</p>:codes.length===0?<p style={schoolUI.muted}>Aucun code créé pour le moment.</p>:<div style={{overflowX:"auto"}}><table style={schoolUI.table}><thead><tr><th>ÉLÈVE</th><th>MATRICULE</th><th>CODE</th><th>EXPIRATION</th><th>STATUT</th><th>ACTIONS</th></tr></thead><tbody>{codes.map(c=><tr key={c.id}><td>{nom(c.eleves)}</td><td>{c.eleves?.matricule || "—"}</td><td><strong style={{letterSpacing:2}}>{c.code_acces}</strong></td><td>{c.date_expiration || "Aucune"}</td><td>{c.actif?"Actif":"Désactivé"}</td><td><button style={schoolUI.small} onClick={()=>void basculer(c)}>{c.actif?"Désactiver":"Activer"}</button> <button style={schoolUI.smallDanger} onClick={()=>void supprimer(c)}>Supprimer</button></td></tr>)}</tbody></table></div>}</section>
  </div>
}

type PeriodeRow = { id: string; nom: string; annee_scolaire: string; date_debut: string; date_fin: string; ordre: number; actif: boolean }
function PeriodesScolaires({ establishmentId, onBack }: ModuleScolaireProps) {
  const [rows,setRows]=useState<PeriodeRow[]>([]); const [nom,setNom]=useState(""); const [annee,setAnnee]=useState(""); const [debut,setDebut]=useState(""); const [fin,setFin]=useState(""); const [ordre,setOrdre]=useState("1"); const [loading,setLoading]=useState(true); const [error,setError]=useState(""); const [saving,setSaving]=useState(false)
  const charger=async()=>{setLoading(true);const {data,error}=await supabase.from("periodes").select("id,nom,annee_scolaire,date_debut,date_fin,ordre,actif").eq("establishment_id",establishmentId).order("ordre");if(error)setError(error.message);else setRows((data||[]) as PeriodeRow[]);setLoading(false)}
  useEffect(()=>{void charger()},[establishmentId])
  const ajouter=async(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();setSaving(true);setError("");const {error}=await supabase.from("periodes").insert({establishment_id:establishmentId,nom:nom.trim(),annee_scolaire:annee.trim(),date_debut:debut,date_fin:fin,ordre:Number(ordre),actif:true});if(error)setError(error.message);else{setNom("");setDebut("");setFin("");await charger()}setSaving(false)}
  const toggle=async(r:PeriodeRow)=>{const {error}=await supabase.from("periodes").update({actif:!r.actif}).eq("id",r.id).eq("establishment_id",establishmentId);if(error)setError(error.message);else await charger()}
  const remove=async(r:PeriodeRow)=>{if(!window.confirm(`Supprimer la période « ${r.nom} » ?`))return;const {error}=await supabase.from("periodes").delete().eq("id",r.id).eq("establishment_id",establishmentId);if(error)setError(error.message);else await charger()}
  return <div style={schoolUI.page}><button style={schoolUI.back} onClick={onBack}>← Retour</button><header style={schoolUI.header}><div><div style={schoolUI.icon}>📅</div><h1 style={schoolUI.h1}>Périodes scolaires</h1><p style={schoolUI.muted}>Définissez les trimestres, semestres ou périodes de cotation.</p></div><button style={schoolUI.secondary} onClick={()=>void charger()}>↻ Actualiser</button></header>{error&&<p style={schoolUI.error}>{error}</p>}
    <section style={schoolUI.card}><h3 style={schoolUI.h3}>Ajouter une période</h3><form onSubmit={ajouter} style={schoolUI.formGrid}><label style={schoolUI.label}>Nom<input required style={schoolUI.input} placeholder="Ex. Premier trimestre" value={nom} onChange={e=>setNom(e.target.value)}/></label><label style={schoolUI.label}>Année scolaire<input required style={schoolUI.input} placeholder="2026-2027" value={annee} onChange={e=>setAnnee(e.target.value)}/></label><label style={schoolUI.label}>Date de début<input required type="date" style={schoolUI.input} value={debut} onChange={e=>setDebut(e.target.value)}/></label><label style={schoolUI.label}>Date de fin<input required type="date" min={debut||undefined} style={schoolUI.input} value={fin} onChange={e=>setFin(e.target.value)}/></label><label style={schoolUI.label}>Ordre<input type="number" min="1" style={schoolUI.input} value={ordre} onChange={e=>setOrdre(e.target.value)}/></label><button style={schoolUI.primary} disabled={saving}>{saving?"Enregistrement…":"＋ Ajouter"}</button></form></section>
    <section style={schoolUI.card}><h3 style={schoolUI.h3}>Périodes enregistrées ({rows.length})</h3>{loading?<p>Chargement…</p>:rows.length===0?<p style={schoolUI.muted}>Aucune période enregistrée.</p>:<div style={{overflowX:"auto"}}><table style={schoolUI.table}><thead><tr><th>PÉRIODE</th><th>ANNÉE</th><th>DU</th><th>AU</th><th>ORDRE</th><th>STATUT</th><th>ACTIONS</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.nom}</td><td>{r.annee_scolaire}</td><td>{r.date_debut}</td><td>{r.date_fin}</td><td>{r.ordre}</td><td>{r.actif?"Active":"Inactive"}</td><td><button style={schoolUI.small} onClick={()=>void toggle(r)}>{r.actif?"Désactiver":"Activer"}</button> <button style={schoolUI.smallDanger} onClick={()=>void remove(r)}>Supprimer</button></td></tr>)}</tbody></table></div>}</section></div>
}

type TypeEpreuveRow = { id:string; nom:string; code:string|null; description:string|null; coefficient:number; note_max:number; actif:boolean }
function TypesEpreuves({ establishmentId, onBack }: ModuleScolaireProps) {
  const [rows,setRows]=useState<TypeEpreuveRow[]>([]); const [nom,setNom]=useState(""); const [code,setCode]=useState(""); const [description,setDescription]=useState(""); const [coefficient,setCoefficient]=useState("1"); const [noteMax,setNoteMax]=useState("20"); const [loading,setLoading]=useState(true); const [saving,setSaving]=useState(false); const [error,setError]=useState("")
  const charger=async()=>{setLoading(true);const {data,error}=await supabase.from("types_epreuves").select("id,nom,code,description,coefficient,note_max,actif").eq("establishment_id",establishmentId).order("nom");if(error)setError(error.message);else setRows((data||[]) as TypeEpreuveRow[]);setLoading(false)}
  useEffect(()=>{void charger()},[establishmentId])
  const ajouter=async(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();setSaving(true);setError("");const {error}=await supabase.from("types_epreuves").insert({establishment_id:establishmentId,nom:nom.trim(),code:code.trim()||null,description:description.trim()||null,coefficient:Number(coefficient),note_max:Number(noteMax),actif:true});if(error)setError(error.message);else{setNom("");setCode("");setDescription("");setCoefficient("1");setNoteMax("20");await charger()}setSaving(false)}
  const toggle=async(r:TypeEpreuveRow)=>{const {error}=await supabase.from("types_epreuves").update({actif:!r.actif}).eq("id",r.id).eq("establishment_id",establishmentId);if(error)setError(error.message);else await charger()}
  const remove=async(r:TypeEpreuveRow)=>{if(!window.confirm(`Supprimer le type « ${r.nom} » ?`))return;const {error}=await supabase.from("types_epreuves").delete().eq("id",r.id).eq("establishment_id",establishmentId);if(error)setError(error.message);else await charger()}
  return <div style={schoolUI.page}><button style={schoolUI.back} onClick={onBack}>← Retour</button><header style={schoolUI.header}><div><div style={schoolUI.icon}>📝</div><h1 style={schoolUI.h1}>Types d’épreuves</h1><p style={schoolUI.muted}>Configurez les interrogations, devoirs, examens et leurs barèmes.</p></div><button style={schoolUI.secondary} onClick={()=>void charger()}>↻ Actualiser</button></header>{error&&<p style={schoolUI.error}>{error}</p>}
    <section style={schoolUI.card}><h3 style={schoolUI.h3}>Ajouter un type d’épreuve</h3><form onSubmit={ajouter} style={schoolUI.formGrid}><label style={schoolUI.label}>Nom<input required style={schoolUI.input} placeholder="Ex. Examen" value={nom} onChange={e=>setNom(e.target.value)}/></label><label style={schoolUI.label}>Code (facultatif)<input style={schoolUI.input} placeholder="EXAM" value={code} onChange={e=>setCode(e.target.value)}/></label><label style={schoolUI.label}>Coefficient<input required type="number" min="0.01" step="0.01" style={schoolUI.input} value={coefficient} onChange={e=>setCoefficient(e.target.value)}/></label><label style={schoolUI.label}>Note maximale<input required type="number" min="0.01" step="0.01" style={schoolUI.input} value={noteMax} onChange={e=>setNoteMax(e.target.value)}/></label><label style={{...schoolUI.label,gridColumn:"1 / -1"}}>Description<textarea style={schoolUI.input} value={description} onChange={e=>setDescription(e.target.value)}/></label><button style={schoolUI.primary} disabled={saving}>{saving?"Enregistrement…":"＋ Ajouter"}</button></form></section>
    <section style={schoolUI.card}><h3 style={schoolUI.h3}>Types enregistrés ({rows.length})</h3>{loading?<p>Chargement…</p>:rows.length===0?<p style={schoolUI.muted}>Aucun type d’épreuve enregistré.</p>:<div style={{overflowX:"auto"}}><table style={schoolUI.table}><thead><tr><th>NOM</th><th>CODE</th><th>COEFFICIENT</th><th>NOTE MAX.</th><th>STATUT</th><th>ACTIONS</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td><strong>{r.nom}</strong>{r.description&&<div style={schoolUI.muted}>{r.description}</div>}</td><td>{r.code||"—"}</td><td>{r.coefficient}</td><td>{r.note_max}</td><td>{r.actif?"Actif":"Inactif"}</td><td><button style={schoolUI.small} onClick={()=>void toggle(r)}>{r.actif?"Désactiver":"Activer"}</button> <button style={schoolUI.smallDanger} onClick={()=>void remove(r)}>Supprimer</button></td></tr>)}</tbody></table></div>}</section></div>
}

const schoolUI: Record<string, CSSProperties> = {
 page:{minHeight:"100%",padding:"24px 18px 40px",background:"#f5f7fb",color:"#172033"},back:{border:0,background:"transparent",color:"#475569",fontWeight:700,cursor:"pointer",padding:"6px 0 16px"},header:{display:"flex",justifyContent:"space-between",alignItems:"center",gap:16,marginBottom:20,flexWrap:"wrap"},icon:{fontSize:28,marginBottom:6},h1:{fontSize:25,margin:"0 0 5px",fontWeight:800},muted:{color:"#64748b",fontSize:13,margin:"5px 0 0"},card:{background:"white",border:"1px solid #e2e8f0",borderRadius:13,padding:18,marginBottom:16,boxShadow:"0 2px 8px rgba(15,23,42,.03)"},h3:{margin:"0 0 14px",fontSize:16,fontWeight:800},formGrid:{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:12,alignItems:"end"},label:{display:"flex",flexDirection:"column",gap:6,fontSize:12,fontWeight:700,color:"#475569"},input:{width:"100%",padding:"10px 11px",border:"1px solid #cbd5e1",borderRadius:8,fontSize:13,background:"white",color:"#172033"},primary:{border:0,borderRadius:8,background:"#8f1d1d",color:"white",padding:"11px 15px",fontWeight:750,cursor:"pointer",minHeight:39},secondary:{border:"1px solid #cbd5e1",borderRadius:8,background:"white",padding:"9px 13px",cursor:"pointer",fontWeight:700},small:{border:"1px solid #cbd5e1",background:"white",borderRadius:6,padding:"6px 8px",cursor:"pointer",fontSize:11},smallDanger:{border:"1px solid #fecaca",background:"#fff7f7",color:"#b91c1c",borderRadius:6,padding:"6px 8px",cursor:"pointer",fontSize:11},table:{width:"100%",borderCollapse:"collapse",fontSize:13},error:{padding:11,background:"#fef2f2",color:"#991b1b",borderRadius:8},success:{padding:11,background:"#f0fdf4",color:"#166534",borderRadius:8},hint:{fontSize:12,color:"#64748b",marginBottom:0}
}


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
  // Les modules spécialisés n'ont pas tous exactement les mêmes props.
  // Le spread flexible permet de transmettre l'identifiant et le retour sans
  // bloquer la compilation des modules qui n'utilisent qu'une partie des props.
  const specializedProps: any = props

  switch (page) {
    case "dashboard":
      return (
        <ActivityDashboard
          establishment={establishment}
          activity={getActivityKey(establishment.type_activite)}
          onNavigate={(nextPage) => {
            if (nextPage === "dashboard") return
            window.history.pushState({}, "", pageToPath(nextPage))
            window.dispatchEvent(new PopStateEvent("popstate"))
          }}
        />
      )

    case "dashboard-principal":
      return <DashboardPrincipal {...props} />

    case "dashboard-direction":
      return <DashboardDirection {...props} />

case "personnel-rh":
  return <PersonnelRH {...props} />

case "salaires":
  return <Salaires {...props} />

case "documents-scolaires":
  return <DocumentsScolaires {...props} />

case "archives-documentaires":
  return <ArchivesDocumentaires {...props} />

case "horaires":
  return <Horaires {...props} />

case "annonces":
  return <Annonces {...props} />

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

case "message-parents":
  return (
    <MessageParents
      establishmentId={establishment.id}
      onBack={onBack}
    />
  )

case "whatsapp-parents":
  return (
    <WhatsAppParents
      establishmentId={establishment.id}
      onBack={onBack}
    />
  )

case "enseignants":
      return <Enseignants {...props} />

    case "presences":
      return <Presences {...props} />

    case "rapport-presences":
      return <RapportPresences {...props} />

    case "presence-enseignant":
      return <PresenceEnseignants {...props} />

    case "attribution-cours":
      return <AttributionCours {...props} />

    case "notes":
  return <NotesEvaluations {...props} />

case "controle-academique":
  return <ControleAcademique {...props} />
case "evaluations-en-ligne":
  return <EvaluationsEnLigne {...props} />

case "codes-acces-eleves":
  return <CodesAccesEleves {...props} />

case "evaluation-enseignants":
  return <EvaluationEnseignants {...props} />

case "periodes":
  return <PeriodesScolaires {...props} />

case "types-epreuves":
  return <TypesEpreuves {...props} />

  case "configuration-baremes":
  return <ConfigurationBaremes {...props} />

case "cotations":
  return <Cotations {...props} />

case "bulletins":
  return <Bulletins {...props} />
    case "frais-scolaires":
      return <FraisScolaires {...props} />

    case "paiements-scolaires":
      return <PaiementsScolaires {...props} />

    case "inventaire":
      return <Inventaire {...specializedProps} />

    case "pharmacie-achats":
      return <AchatsPharmacie {...specializedProps} />

    case "pharmacie-ventes":
      return <VentesPharmacie {...specializedProps} />

    case "pharmacie-lots":
      return <LotsMedicaments {...specializedProps} />

    case "pharmacie-inventaire":
      return <InventairePharmacie {...specializedProps} />

    case "pharmacie-alertes":
      return <AlertesPharmacie {...specializedProps} />

    case "pharmacie-rapports":
      return <RapportsPharmacie {...specializedProps} />

    case "pharmacie-fournisseurs":
      return <FournisseursPharmacie {...specializedProps} />

    case "cosmetique-dashboard":
      return <TableauBordCosmetique {...specializedProps} />

    case "cosmetique-produits":
      return <ProduitsCosmetique {...specializedProps} />

    case "cosmetique-ventes":
      return <VentesCosmetique {...specializedProps} />

    case "cosmetique-achats":
      return <AchatsCosmetique {...specializedProps} />

    case "cosmetique-clients":
      return <ClientsCosmetique {...specializedProps} />

    case "cosmetique-fournisseurs":
      return <FournisseursCosmetique {...specializedProps} />

    case "cosmetique-inventaire":
      return <InventaireCosmetique {...specializedProps} />

    case "cosmetique-alertes":
      return <AlertesCosmetique {...specializedProps} />

    case "cosmetique-depenses":
      return <DepensesCosmetique {...specializedProps} />

    case "cosmetique-factures":
      return <FacturesCosmetique {...specializedProps} />

    case "cosmetique-rapports":
      return <RapportsCosmetique {...specializedProps} />

    case "cosmetique-mouvements":
      return <MouvementsStockCosmetique {...specializedProps} />

    case "cosmetique-historique-achats":
      return <HistoriqueAchatsCosmetique {...specializedProps} />

    case "cosmetique-historique-ventes":
      return <HistoriqueVentesCosmetique {...specializedProps} />

    case "cosmetique-journal":
      return <JournalCosmetique {...specializedProps} />

    case "cosmetique-caisse":
      return <CaisseCosmetique {...specializedProps} />

    case "cosmetique-paiements-dettes":
      return <PaiementsDettesCosmetique {...specializedProps} />

    case "cosmetique-dettes-clients":
      return <DettesClientsCosmetique {...specializedProps} />

    case "cosmetique-etiquettes":
      return <EtiquettesProduitsCosmetique {...specializedProps} />

    case "cosmetique-retours":
      return <RetoursCosmetique {...specializedProps} />

    case "hotel-dashboard":
      return <TableauBordHotel {...specializedProps} />

    case "hotel-chambres":
      return <Chambres {...specializedProps} />

    case "hotel-reservations":
      return <ReservationsHotel {...specializedProps} />

    case "hotel-sejours":
      return <Sejours {...specializedProps} />

    case "hotel-stock":
      return <StockHotel {...specializedProps} />

    case "hotel-clients":
      return <ClientsHotel {...specializedProps} />

    case "hotel-depenses":
      return <DepensesHotel {...specializedProps} />

    case "hotel-factures":
      return <FacturesHotel {...specializedProps} />

    case "hotel-paiements":
      return <PaiementsHotel {...specializedProps} />

    case "hotel-rapports":
      return <RapportsHotel {...specializedProps} />

    case "hotel-personnel":
      return <PersonnelHotel {...specializedProps} />

    case "terrasse-dashboard":
      return <TableauBordTerrasse {...specializedProps} />

    case "terrasse-tables":
      return <TablesTerrasse {...specializedProps} />

    case "terrasse-reservations":
      return <ReservationsTerrasse {...specializedProps} />

    case "terrasse-ventes":
      return <VentesTerrasse {...specializedProps} />

    case "terrasse-depenses":
      return <DepensesTerrasse {...specializedProps} />

    case "terrasse-rapports":
      return <RapportsTerrasse {...specializedProps} />

    case "terrasse-produits":
      return <ProduitsTerrasse {...specializedProps} />

    case "terrasse-comptes":
      return <ComptesTablesTerrasse {...specializedProps} />

    case "terrasse-paiements":
      return <PaiementsTerrasse {...specializedProps} />

    case "terrasse-personnel":
      return <PersonnelTerrasse {...specializedProps} />

    case "terrasse-service":
      return <ServiceTerrasse {...specializedProps} />

    case "terrasse-dettes":
      return <DettesTerrasse {...specializedProps} />

    case "terrasse-securite":
      return <SecuriteTerrasse {...specializedProps} />

    case "restaurant-accueil":
      return <Restaurant {...specializedProps} />

    case "restaurant-menu":
      return <RestaurantMenu {...specializedProps} />

    case "restaurant-commandes":
      return <RestaurantCommandes {...specializedProps} />

    case "restaurant-tables":
      return <RestaurantTables {...specializedProps} />

    case "restaurant-factures":
      return <RestaurantFactures {...specializedProps} />

    case "restaurant-paiements":
      return <RestaurantPaiements {...specializedProps} />

    case "restaurant-rapports":
      return <RestaurantRapports {...specializedProps} />

    case "restaurant-recettes":
      return <RestaurantRecettes {...specializedProps} />

    case "restaurant-journal":
      return <RestaurantJournal {...specializedProps} />

    case "restaurant-ingredients":
      return <RestaurantIngredientsDeduits {...specializedProps} />

    case "salle-fete-dashboard":
      return <TableauBordReservations {...specializedProps} />

    case "salle-fete-depenses":
      return <DepensesReservations {...specializedProps} />

    case "salle-fete-documents":
      return <DocumentsReservations {...specializedProps} />

    case "salle-fete-paiements":
      return <PaiementsReservations {...specializedProps} />

    case "salle-fete-rapports":
      return <RapportsReservations {...specializedProps} />

    case "office-dashboard":
    case "office-produits":
    case "office-categories":
    case "office-fournisseurs":
    case "office-achats":
    case "office-ventes":
    case "office-stock":
    case "office-caisse":
    case "office-paiements":
    case "office-depenses":
    case "office-rapports":
    case "office-taux":
      return <JMOffice page={page} establishmentId={establishment.id} onBack={onBack} />

    case "clients":
      return <Clients {...props} />

    case "medicaments":
      return <Medicaments establishmentId={establishment.id} />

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

    case "dashboard-frais":
      return <DashboardFrais {...props} />

    case "suivi-frais-eleves":
      return <SuiviFraisEleves {...props} />

    case "situation-financiere":
    case "rapports-financiers":
      return <RapportsFinanciers {...props} />

    case "journal":
      return <Journal {...props} />

    case "reservations":
      return <Reservations {...props} />

   case "espace-parent":
  return (
    <EspaceParentAuth
      onBack={onBack}
    />
  )

    case "options-succursale":
  return (
    <OptionsSuccursale
      establishmentId={establishment.id}
      onBack={onBack}
    />
  )

case "alertes-promoteur":
  return (
    <AlertesPromoteur
      establishmentId={establishment.id}
      onBack={onBack}
    />
  )

    case "espace-client":
      return (
        <ActivityDashboard
          establishment={establishment}
          activity={getActivityKey(establishment.type_activite)}
          onNavigate={(nextPage) => {
            if (nextPage === "dashboard") return
            window.history.pushState({}, "", pageToPath(nextPage))
            window.dispatchEvent(new PopStateEvent("popstate"))
          }}
        />
      )

    case "infos-etablissement":
      return <EstablishmentInfoModule establishment={establishment} onBack={onBack} />

    case "dashboard-succursales":
      return <SuccursalesDashboardModule establishment={establishment} onBack={onBack} />

    case "users":
      return <Users establishmentId={establishment.id} onBack={onBack} />

    case "audit":
      return <Journal {...props} />

    case "roles-permissions":
      return <RolesPermissions establishmentId={establishment.id} onBack={onBack} />

case "achat-definitif":
  return (
    <AchatDefinitif
      establishmentId={establishment.id}
      onBack={onBack}
    />
  )
    case "abonnement":
    case "paiements-abonnement":
    case "methode-paiement":
    case "recus":
      return (
        <CommonClientModule
          page={page}
          establishment={establishment}
          onBack={onBack}
        />
      )

    case "succursales":
      return (
        <MesSuccursales
          establishmentId={establishment.id}
          onBack={onBack}
        />
      )

    case "nouveautes":
      return <Nouveautes {...props} />

    case "parametres":
      return <Parametres {...props} />

    case "gestion-documents":
      return <GestionDocuments establishmentId={establishment.id} onBack={onBack} establishment={establishment} />

    case "devise-taux":
      return <DeviseTaux {...props} />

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
// TABLEAU DE BORD ADAPTÉ À L'ACTIVITÉ
// ============================================================

type DashboardStat = {
  label: string
  value: number
  icon: string
}

type ActivityMenuItem = {
  page: Page
  label: string
  icon: string
}

type ActivityMenuGroup = {
  title: string
  icon: string
  items: ActivityMenuItem[]
}

function getActivityMenu(activity: ActivityKey): ActivityMenuGroup[] {
  const common: ActivityMenuGroup[] = [
    {
      title: "Mon établissement",
      icon: "🏢",
      items: [
        { page: "infos-etablissement", label: "Infos établissement", icon: "🏢" },
        { page: "succursales", label: "Mes succursales", icon: "🏬" },
        { page: "users", label: "Utilisateurs", icon: "👥" },
        { page: "gestion-documents", label: "Gestion des documents", icon: "📄" },
      ],
    },
  ]

  const compte: ActivityMenuGroup = {
    title: "Compte & abonnement",
    icon: "👤",
    items: [
      { page: "nouveautes", label: "Nouveautés", icon: "✨" },
      { page: "abonnement", label: "Mon abonnement", icon: "📦" },
      { page: "paiements-abonnement", label: "Payer / renouveler", icon: "💳" },
      { page: "recus", label: "Mes paiements & reçus", icon: "🧾" },
      { page: "achat-definitif", label: "Achat définitif", icon: "🔓" },
      { page: "parametres", label: "Paramètres", icon: "⚙️" },
    ],
  }


  if (activity === "ecole") {
    return [
      {
        title: "Accueil",
        icon: "🏠",
        items: [
          { page: "dashboard-direction", label: "Dashboard directeur", icon: "🏫" },
          { page: "assistant-jm", label: "Assistant JM", icon: "🤖" },
        ],
      },
      {
        title: "Élèves",
        icon: "🎒",
               items: [
          { page: "eleves", label: "Liste des élèves", icon: "👨‍🎓" },
          { page: "inscription-eleve", label: "Inscription élève", icon: "📝" },
          { page: "doublons-eleves", label: "Vérifier les doublons", icon: "♻️" },
          { page: "importer-eleves", label: "Importer Excel", icon: "📥" },
          { page: "promotions", label: "Promotion / Redoublement", icon: "⬆️" },
        ],
      },
      {
        title: "Structure scolaire",
        icon: "🏛️",
        items: [
          { page: "sections", label: "Sections", icon: "📚" },
          { page: "options", label: "Options", icon: "🎓" },
          { page: "classes", label: "Classes", icon: "🏫" },
          { page: "annees-scolaires", label: "Années scolaires", icon: "📅" },
        ],
      },
      {
        title: "Pédagogie",
        icon: "📖",
        items: [
          { page: "enseignants", label: "Enseignants", icon: "👨‍🏫" },
          { page: "attribution-cours", label: "Attribution des cours", icon: "🧩" },
          { page: "matieres", label: "Matières", icon: "📘" },
          { page: "presences", label: "Présences élèves", icon: "🕘" },
          { page: "rapport-presences", label: "Rapport des présences", icon: "📊" },
          { page: "presence-enseignant", label: "Présence enseignant", icon: "👨‍🏫" },
        ],
      },
      {
        title: "Évaluations",
        icon: "📝",
        items: [
          { page: "evaluations-en-ligne", label: "Évaluations en ligne", icon: "🌐" },
          { page: "codes-acces-eleves", label: "Codes d’accès élèves", icon: "🔑" },
          { page: "evaluation-enseignants", label: "Évaluation enseignants", icon: "🧑‍🏫" },
          { page: "periodes", label: "Périodes", icon: "📅" },
          { page: "types-epreuves", label: "Types d’épreuves", icon: "📝" },
                    {
            page: "configuration-baremes",
            label: "Configuration des barèmes",
            icon: "⚙️",
          },
          { page: "cotations", label: "Cotations", icon: "📐" },
          { page: "notes", label: "Notes / évaluations", icon: "📊" },
          { page: "controle-academique", label: "Contrôle académique", icon: "🎓" },
          { page: "bulletins", label: "Bulletins", icon: "📄" },
        ],
      },
      {
        title: "Parents & Communication",
        icon: "👨‍👩‍👧",
        items: [
          { page: "parents", label: "Liste des parents", icon: "👪" },
          { page: "espace-parent", label: "Espace parent", icon: "👨‍👩‍👧" },
          { page: "message-parents", label: "Messages aux parents", icon: "💬" },
          { page: "whatsapp-parents", label: "WhatsApp Parents", icon: "📱" },
          { page: "annonces", label: "Communiqués", icon: "📢" },
        ],
      },
      {
        title: "Finances",
        icon: "💰",
        items: [
          { page: "situation-financiere", label: "Situation financière", icon: "💹" },
          { page: "frais-scolaires", label: "Frais scolaires", icon: "💰" },
          { page: "paiements-scolaires", label: "Paiements", icon: "💳" },
          { page: "suivi-frais-eleves", label: "Suivi frais élèves", icon: "🧾" },
          { page: "dashboard-frais", label: "Dashboard frais", icon: "📈" },
          { page: "rapports-financiers", label: "Rapports financiers", icon: "📊" },
          { page: "devise-taux", label: "Devise & taux", icon: "💱" },
          { page: "journal", label: "Journal financier", icon: "📒" },
        ],
      },
      {
        title: "Administration",
        icon: "⚙️",
        items: [
          { page: "infos-etablissement", label: "Infos établissement", icon: "🏢" },
          { page: "succursales", label: "Mes succursales", icon: "🏬" },
          { page: "users", label: "Utilisateurs école", icon: "👥" },
          { page: "roles-permissions", label: "Rôles & permissions", icon: "🔐" },
          { page: "audit", label: "Audit", icon: "🔎" },
          { page: "parametres", label: "Paramètres école", icon: "⚙️" },
          { page: "gestion-documents", label: "Gestion des documents", icon: "📄" },
        ],
      },
      {
        title: "Direction & ressources",
        icon: "📋",
        items: [
          { page: "personnel-rh", label: "Personnel & RH", icon: "👥" },
          { page: "salaires", label: "Salaires & fiches de paie / reçus", icon: "💰" },
          { page: "documents-scolaires", label: "Cartes & documents professionnels", icon: "🪪" },
          { page: "archives-documentaires", label: "Archives documentaires", icon: "🗂️" },
          { page: "inventaire", label: "Inventaire", icon: "📦" },
          { page: "horaires", label: "Emplois du temps", icon: "🕒" },
        ],
      },
      {
        title: "Compte & abonnement",
        icon: "👤",
        items: [
          { page: "espace-client", label: "Espace client", icon: "👤" },
          { page: "infos-etablissement", label: "Infos établissement", icon: "🏢" },
          { page: "succursales", label: "Mes succursales", icon: "🏬" },
          { page: "dashboard-succursales", label: "Dashboard succursales", icon: "📈" },
          { page: "options-succursale", label: "Options par succursale", icon: "⚙️" },
          { page: "alertes-promoteur", label: "Alertes au promoteur", icon: "🔔" },
          { page: "nouveautes", label: "Nouveautés", icon: "✨" },
          { page: "abonnement", label: "Mon abonnement", icon: "📦" },
          { page: "paiements-abonnement", label: "Payer / renouveler", icon: "💳" },
          { page: "recus", label: "Mes paiements & reçus", icon: "🧾" },
          { page: "achat-definitif", label: "Achat définitif", icon: "🔒" },
        ],
      },
    ]
  }

  if (activity === "universite") {
    return [
      {
        title: "Étudiants & inscriptions",
        icon: "🎓",
        items: [
          { page: "eleves", label: "Étudiants", icon: "🎓" },
          { page: "inscription-eleve", label: "Inscriptions", icon: "📝" },
          { page: "parents", label: "Parents / contacts", icon: "👪" },
          { page: "promotions", label: "Promotions", icon: "⬆️" },
        ],
      },
      {
        title: "Pédagogique",
        icon: "📚",
        items: [
          { page: "sections", label: "Facultés / sections", icon: "🏛️" },
          { page: "options", label: "Départements / options", icon: "🎓" },
          { page: "classes", label: "Promotions / classes", icon: "🏫" },
          { page: "enseignants", label: "Enseignants", icon: "👨‍🏫" },
          { page: "matieres", label: "Cours / matières", icon: "📖" },
          { page: "presences", label: "Présences", icon: "🕘" },
          { page: "notes", label: "Évaluations & notes", icon: "📝" },
          { page: "bulletins", label: "Résultats / relevés", icon: "📄" },
        ],
      },
      {
        title: "Finances académiques",
        icon: "💰",
        items: [
          { page: "frais-scolaires", label: "Frais académiques", icon: "💰" },
          { page: "paiements-scolaires", label: "Paiements", icon: "💳" },
          { page: "rapports", label: "Rapports", icon: "📊" },
        ],
      },
      ...common,
      compte,
    ]
  }

  if (activity === "pharmacie") {
    return [
      {
        title: "Médicaments & stock",
        icon: "💊",
        items: [
          { page: "medicaments", label: "Médicaments", icon: "💊" },
          { page: "pharmacie-lots", label: "Lots & péremptions", icon: "🏷️" },
          { page: "pharmacie-inventaire", label: "Inventaire pharmacie", icon: "📋" },
          { page: "pharmacie-alertes", label: "Alertes stock / péremption", icon: "⚠️" },
          { page: "pharmacie-fournisseurs", label: "Fournisseurs", icon: "🚚" },
          { page: "pharmacie-achats", label: "Achats médicaments", icon: "📥" },
        ],
      },
      {
        title: "Ventes & finances",
        icon: "💳",
        items: [
          { page: "pharmacie-ventes", label: "Ventes pharmacie", icon: "🛒" },
          { page: "factures", label: "Factures", icon: "🧾" },
          { page: "paiements", label: "Paiements", icon: "💳" },
          { page: "depenses", label: "Dépenses", icon: "💸" },
          { page: "pharmacie-rapports", label: "Rapports pharmacie", icon: "📊" },
          { page: "journal", label: "Journal", icon: "📔" },
        ],
      },
      ...common,
      compte,
    ]
  }

  if (activity === "cosmetique") {
    return [
      { title: "Produits & stock", icon: "💄", items: [
        { page: "cosmetique-dashboard", label: "Tableau de bord", icon: "📊" },
        { page: "cosmetique-produits", label: "Produits cosmétiques", icon: "💄" },
        { page: "cosmetique-inventaire", label: "Inventaire", icon: "📋" },
        { page: "cosmetique-mouvements", label: "Mouvements de stock", icon: "🔄" },
        { page: "cosmetique-alertes", label: "Alertes stock", icon: "⚠️" },
        { page: "cosmetique-etiquettes", label: "Étiquettes produits", icon: "🏷️" },
        { page: "cosmetique-retours", label: "Retours produits", icon: "↩️" },
        { page: "cosmetique-fournisseurs", label: "Fournisseurs", icon: "🚚" },
        { page: "cosmetique-achats", label: "Achats", icon: "📥" },
        { page: "cosmetique-historique-achats", label: "Historique achats", icon: "🕘" },
      ] },
      { title: "Ventes & finances", icon: "🛍️", items: [
        { page: "cosmetique-ventes", label: "Ventes", icon: "🛒" },
        { page: "cosmetique-clients", label: "Clients", icon: "👥" },
        { page: "cosmetique-historique-ventes", label: "Historique ventes", icon: "🕘" },
        { page: "cosmetique-factures", label: "Factures", icon: "🧾" },
        { page: "cosmetique-caisse", label: "Caisse", icon: "💰" },
        { page: "cosmetique-paiements-dettes", label: "Paiements des dettes", icon: "💳" },
        { page: "cosmetique-dettes-clients", label: "Dettes clients", icon: "📒" },
        { page: "cosmetique-depenses", label: "Dépenses", icon: "💸" },
        { page: "cosmetique-rapports", label: "Rapports", icon: "📊" },
        { page: "cosmetique-journal", label: "Journal", icon: "📔" },
      ] },
      ...common,
      compte,
    ]
  }

  if (activity === "guest-house") {
    return [
      { title: "Hébergement", icon: "🏨", items: [
        { page: "hotel-dashboard", label: "Tableau de bord hôtel", icon: "📊" },
        { page: "hotel-chambres", label: "Chambres", icon: "🛏️" },
        { page: "hotel-reservations", label: "Réservations", icon: "📅" },
        { page: "hotel-sejours", label: "Séjours", icon: "🧳" },
        { page: "hotel-clients", label: "Clients", icon: "👥" },
        { page: "hotel-stock", label: "Stock hôtel", icon: "📦" },
        { page: "hotel-personnel", label: "Personnel", icon: "👨‍💼" },
      ] },
      { title: "Finances", icon: "💰", items: [
        { page: "hotel-factures", label: "Factures", icon: "🧾" },
        { page: "hotel-paiements", label: "Paiements", icon: "💳" },
        { page: "hotel-depenses", label: "Dépenses", icon: "💸" },
        { page: "hotel-rapports", label: "Rapports", icon: "📊" },
      ] }, ...common, compte,
    ]
  }

  if (activity === "terrasse") {
    return [
      { title: "Gestion de la terrasse", icon: "🍻", items: [
        { page: "terrasse-dashboard", label: "Tableau de bord", icon: "📊" },
        { page: "terrasse-tables", label: "Tables", icon: "🍻" },
        { page: "terrasse-reservations", label: "Réservations", icon: "📅" },
        { page: "terrasse-produits", label: "Produits terrasse", icon: "📦" },
        { page: "terrasse-ventes", label: "Ventes", icon: "🛒" },
        { page: "terrasse-comptes", label: "Comptes des tables", icon: "🧾" },
        { page: "terrasse-paiements", label: "Paiements", icon: "💳" },
        { page: "terrasse-personnel", label: "Personnel", icon: "👥" },
        { page: "terrasse-service", label: "Service", icon: "🍽️" },
        { page: "terrasse-depenses", label: "Dépenses", icon: "💸" },
        { page: "terrasse-dettes", label: "Dettes", icon: "📒" },
        { page: "terrasse-rapports", label: "Rapports", icon: "📊" },
        { page: "terrasse-securite", label: "Sécurité", icon: "🔐" },
      ] }, ...common, compte,
    ]
  }

  if (activity === "restaurant") {
    return [
      { title: "Gestion du restaurant", icon: "🍽️", items: [
        { page: "restaurant-accueil", label: "Accueil restaurant", icon: "🍽️" },
        { page: "restaurant-menu", label: "Menu", icon: "📋" },
        { page: "restaurant-commandes", label: "Commandes", icon: "🛎️" },
        { page: "restaurant-tables", label: "Tables", icon: "🪑" },
        { page: "restaurant-ingredients", label: "Ingrédients déduits", icon: "🥕" },
        { page: "restaurant-factures", label: "Factures", icon: "🧾" },
        { page: "restaurant-paiements", label: "Paiements", icon: "💳" },
        { page: "restaurant-recettes", label: "Recettes", icon: "💰" },
        { page: "restaurant-rapports", label: "Rapports", icon: "📊" },
        { page: "restaurant-journal", label: "Journal", icon: "📔" },
      ] }, ...common, compte,
    ]
  }

  if (activity === "salle-fete") {
    return [
      { title: "Réservations de la salle", icon: "🎉", items: [
        { page: "salle-fete-dashboard", label: "Tableau de bord", icon: "📊" },
        { page: "reservations", label: "Réservations", icon: "📅" },
        { page: "salle-fete-documents", label: "Documents & reçus", icon: "🧾" },
        { page: "salle-fete-paiements", label: "Acomptes & paiements", icon: "💳" },
        { page: "salle-fete-depenses", label: "Dépenses événement", icon: "💸" },
        { page: "salle-fete-rapports", label: "Rapports", icon: "📊" },
        { page: "inventaire", label: "Inventaire matériel", icon: "📋" },
      ] }, ...common, compte,
    ]
  }

  const commercial: ActivityMenuGroup = {
    title: "Gestion commerciale",
    icon: "🛒",
    items: [
      { page: "clients", label: "Clients", icon: "👥" },
      { page: "stock", label: "Stock", icon: "📦" },
      { page: "ventes", label: "Ventes", icon: "🛒" },
      { page: "factures", label: "Factures", icon: "🧾" },
      { page: "paiements", label: "Paiements", icon: "💳" },
      { page: "depenses", label: "Dépenses", icon: "💸" },
      { page: "rapports", label: "Rapports", icon: "📊" },
      { page: "journal", label: "Journal", icon: "📔" },
    ],
  }

  if (activity === "office") {
    return [
      { title: "JM OFFICE · Magasin", icon: "🗂️", items: [
        { page: "office-dashboard", label: "Tableau de bord", icon: "📊" },
        { page: "office-produits", label: "Produits & tarifs", icon: "📦" },
        { page: "office-categories", label: "Catégories", icon: "🗂️" },
        { page: "office-fournisseurs", label: "Fournisseurs", icon: "🚚" },
        { page: "office-achats", label: "Achats fournisseurs", icon: "📥" },
        { page: "office-ventes", label: "Ventes", icon: "🛒" },
        { page: "office-stock", label: "Stock & mouvements", icon: "📋" },
      ] },
      { title: "Finances", icon: "💰", items: [
        { page: "office-caisse", label: "Caisses & sessions", icon: "💰" },
        { page: "office-paiements", label: "Paiements & soldes", icon: "💳" },
        { page: "office-depenses", label: "Dépenses", icon: "💸" },
        { page: "office-rapports", label: "Rapports", icon: "📈" },
        { page: "office-taux", label: "Taux USD / CDF", icon: "💱" },
      ] },
      ...common,
      compte,
    ]
  }

  if (activity === "salon") {
    return [
      {
        title: activity === "salon" ? "Clients & rendez-vous" : "Activité",
        icon: activity === "salon" ? "💇" : "📅",
        items: [
          { page: "clients", label: "Clients", icon: "👥" },
          { page: "reservations", label: activity === "salon" ? "Rendez-vous" : "Réservations", icon: "📅" },
          { page: "stock", label: "Stock", icon: "📦" },
          { page: "ventes", label: "Ventes", icon: "🛒" },
          { page: "factures", label: "Factures", icon: "🧾" },
          { page: "paiements", label: "Paiements", icon: "💳" },
          { page: "depenses", label: "Dépenses", icon: "💸" },
          { page: "rapports", label: "Rapports", icon: "📊" },
        ],
      },
      ...common,
      compte,
    ]
  }

  return [commercial, ...common, compte]
}

function ActivityDashboard({
  establishment,
  activity,
  onNavigate,
}: {
  establishment: Establishment
  activity: ActivityKey
  onNavigate: (page: Page) => void
}) {
  const [stats, setStats] = useState<DashboardStat[]>([])
  const [recent, setRecent] = useState<Array<{ label: string; date: string; type: string }>>([])
  const [payments, setPayments] = useState<Array<{ label: string; date: string; type: string }>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    const countTable = async (table: string) => {
      const { count } = await supabase
        .from(table)
        .select("*", { count: "exact", head: true })
        .eq("establishment_id", establishment.id)
      return count ?? 0
    }

    const load = async () => {
      setLoading(true)

      const definitions: Array<{ table: string; label: string; icon: string }> =
        activity === "ecole"
          ? [
              { table: "eleves", label: "Élèves", icon: "🎒" },
              { table: "parents", label: "Parents", icon: "👪" },
              { table: "enseignants", label: "Enseignants", icon: "👨‍🏫" },
              { table: "presences", label: "Présences", icon: "🕘" },
              { table: "notes", label: "Notes", icon: "📝" },
            ]
          : activity === "universite"
            ? [
                { table: "eleves", label: "Étudiants", icon: "🎓" },
                { table: "enseignants", label: "Enseignants", icon: "👨‍🏫" },
                { table: "classes", label: "Promotions / classes", icon: "🏫" },
                { table: "presences", label: "Présences", icon: "🕘" },
                { table: "notes", label: "Évaluations", icon: "📝" },
              ]
            : activity === "cosmetique"
              ? [
                  { table: "clients", label: "Clients", icon: "👥" },
                  { table: "stock", label: "Produits / stock", icon: "💄" },
                  { table: "ventes", label: "Ventes", icon: "🛍️" },
                  { table: "factures", label: "Factures", icon: "🧾" },
                  { table: "depenses", label: "Dépenses", icon: "💸" },
                ]
              : activity === "pharmacie"
                ? [
                    { table: "stock", label: "Médicaments / stock", icon: "💊" },
                    { table: "ventes", label: "Ventes pharmacie", icon: "🛒" },
                    { table: "clients", label: "Clients / patients", icon: "👥" },
                    { table: "factures", label: "Factures", icon: "🧾" },
                    { table: "depenses", label: "Dépenses", icon: "💸" },
                  ]
                : [
                    { table: "clients", label: "Clients", icon: "👥" },
                    { table: "ventes", label: "Ventes", icon: "🛒" },
                    { table: "stock", label: "Stock", icon: "📦" },
                  ]

      const counted = await Promise.all(
        definitions.map(async (item) => ({
          ...item,
          value: await countTable(item.table),
        })),
      )

      if (!mounted) return
      setStats(counted.map(({ label, icon, value }) => ({ label, icon, value })))

      const paymentTable = activity === "ecole" || activity === "universite"
        ? "paiements_scolaires"
        : "paiements"

      const { data: paymentRows } = await supabase
        .from(paymentTable)
        .select("*")
        .eq("establishment_id", establishment.id)
        .order("created_at", { ascending: false })
        .limit(5)

      const mappedPayments = (paymentRows ?? []).map((row: Record<string, unknown>) => ({
        label: String(row.reference ?? row.numero ?? row.description ?? row.motif ?? "Paiement enregistré"),
        date: formatDate(row.created_at ?? row.date_paiement ?? row.date),
        type: String(row.statut ?? row.status ?? "Enregistré"),
      }))

      const recentTable = activity === "ecole" || activity === "universite"
        ? "eleves"
        : "ventes"

      const { data: recentRows } = await supabase
        .from(recentTable)
        .select("*")
        .eq("establishment_id", establishment.id)
        .order("created_at", { ascending: false })
        .limit(5)

      const mappedRecent = (recentRows ?? []).map((row: Record<string, unknown>) => ({
        label: String(row.nom ?? row.name ?? row.reference ?? row.description ?? "Nouvelle opération"),
        date: formatDate(row.created_at ?? row.date ?? row.date_operation),
        type: activity === "ecole" || activity === "universite"
          ? "Nouvelle inscription"
          : activity === "pharmacie"
            ? "Opération de pharmacie"
            : "Nouvelle opération",
      }))

      if (mounted) {
        setPayments(mappedPayments)
        setRecent(mappedRecent)
        setLoading(false)
      }
    }

    load().catch((error) => {
      console.error("Erreur tableau de bord activité :", error)
      if (mounted) setLoading(false)
    })

    return () => {
      mounted = false
    }
  }, [establishment.id, activity])

  const menu = getActivityMenu(activity)

  return (
    <div className="jm-activity-dashboard">
      <div style={styles.dashboardWelcome} className="jm-dashboard-welcome">
        <div>
          <div style={styles.dashboardEyebrow}>{getActivityIcon(activity)} {getPlatformBrand(activity)} • {getActivityLabel(activity)}</div>
          <h2 style={styles.dashboardWelcomeTitle}>Bienvenue dans votre espace {getPlatformBrand(activity)}</h2>
          <p style={styles.dashboardWelcomeText}>
            Gérez les opérations propres à votre activité depuis un espace organisé. Les fonctions proposées ci-dessous sont adaptées à votre établissement.
          </p>
        </div>
        <button style={styles.primaryButton} onClick={() => onNavigate("assistant-jm")}>
          🤖 Assistance JM
        </button>
      </div>

      <div style={styles.dashboardStatsGrid}>
        {stats.map((stat) => (
          <div style={styles.dashboardMetricCard} key={stat.label}>
            <div style={styles.dashboardMetricIcon}>{stat.icon}</div>
            <div style={styles.dashboardMetricValue}>{loading ? "…" : stat.value}</div>
            <div style={styles.dashboardMetricLabel}>{stat.label}</div>
          </div>
        ))}
      </div>

      <div style={styles.dashboardTwoColumns}>
        <div style={styles.dashboardPanel}>
          <div style={styles.dashboardPanelHeader}>
            <div>
              <div style={styles.dashboardPanelEyebrow}>SUIVI</div>
              <h3 style={styles.dashboardPanelTitle}>Activités récentes</h3>
            </div>
          </div>
          {loading && <div style={styles.dashboardEmpty}>Chargement des opérations…</div>}
          {!loading && recent.length === 0 && <div style={styles.dashboardEmpty}>Aucune activité récente enregistrée.</div>}
          {recent.map((item, index) => (
            <div style={styles.dashboardRow} key={`${item.label}-${index}`}>
              <div><strong>{item.label}</strong><div style={styles.dashboardRowSmall}>{item.type}</div></div>
              <span style={styles.dashboardRowDate}>{item.date}</span>
            </div>
          ))}
        </div>

        <div style={styles.dashboardPanel}>
          <div style={styles.dashboardPanelHeader}>
            <div>
              <div style={styles.dashboardPanelEyebrow}>FINANCES</div>
              <h3 style={styles.dashboardPanelTitle}>Évaluation des paiements</h3>
            </div>
            <button style={styles.dashboardMiniButton} onClick={() => onNavigate(activity === "ecole" || activity === "universite" ? "paiements-scolaires" : "paiements")}>Voir</button>
          </div>
          {!loading && payments.length === 0 && <div style={styles.dashboardEmpty}>Aucun paiement récent enregistré.</div>}
          {payments.map((item, index) => (
            <div style={styles.dashboardRow} key={`${item.label}-${index}`}>
              <div><strong>{item.label}</strong><div style={styles.dashboardRowSmall}>{item.type}</div></div>
              <span style={styles.dashboardRowDate}>{item.date}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={styles.dashboardPanel}>
        <div style={styles.dashboardPanelHeader}>
          <div>
            <div style={styles.dashboardPanelEyebrow}>ACCÈS RAPIDE</div>
            <h3 style={styles.dashboardPanelTitle}>Fonctions de votre activité</h3>
          </div>
        </div>
        <div style={styles.dashboardQuickGrid}>
          {menu.flatMap((group) => group.items.slice(0, 4)).slice(0, 12).map((item) => (
            <button key={item.page + item.label} style={styles.dashboardQuickButton} onClick={() => onNavigate(item.page)}>
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// ESPACE CLIENT
// ============================================================

function JMClientSidebar({
  activePage,
  establishment,
  activity,
  onNavigate,
  onLogout,
  mobileMenuOpen,
}: {
  activePage: Page
  establishment: Establishment
  activity: ActivityKey
  onNavigate: (page: Page) => void
  onLogout: () => void
  mobileMenuOpen: boolean
}) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    [getActivityMenu(activity)[0]?.title ?? "Activité"]: true,
  })

  const groups = getActivityMenu(activity)

  return (
    <aside
      style={styles.clientSidebar}
      className={`jm-client-sidebar${mobileMenuOpen ? " is-open" : ""}`}
    >
      <div style={styles.sidebarBrand}>
        <img src={JM_LOGO_SRC} alt="JM GESTION" style={styles.sidebarLogoImage} />
        <div>
          <div style={styles.sidebarBrandTitle}>{getPlatformBrand(activity)}</div>
          <div style={styles.sidebarBrandSub}>{getActivityLabel(activity)}</div>
        </div>
      </div>

      <button className="jm-sidebar-dashboard-button" style={styles.sidebarDashboardButton} onClick={() => onNavigate(activity === "ecole" ? "dashboard-principal" : "dashboard")}>
        📊 <span>Tableau de bord</span>
      </button>

      <div style={styles.sidebarGroups}>
        {groups.map((group) => {
          const open = !!openGroups[group.title]
          return (
            <div key={group.title}>
              <button
                className="jm-sidebar-group-button"
                style={styles.sidebarGroupButton}
                onClick={() => setOpenGroups((current) => ({ ...current, [group.title]: !open }))}
              >
                <span>{group.icon}</span>
                <span style={{ flex: 1, textAlign: "left" }}>{group.title}</span>
                <span>{open ? "⌃" : "⌄"}</span>
              </button>
              {open && (
                <div style={styles.sidebarItems}>
                  {group.items.map((item) => (
                    <button
                      key={item.page + item.label}
                      className={activePage === item.page ? "jm-sidebar-item-active" : "jm-sidebar-item"}
                      style={{ ...styles.sidebarItemButton, ...(activePage === item.page ? styles.sidebarItemActive : {}) }}
                      onClick={() => onNavigate(item.page)}
                    >
                      <span>{item.icon}</span><span>{item.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>

      <div style={styles.sidebarBottom}>
        <div style={styles.sidebarEstablishment}>{establishment.nom}</div>
        <button style={styles.sidebarLogoutButton} onClick={onLogout}>↪ Déconnexion</button>
      </div>
    </aside>
  )
}

function ClientArea({
  page,
  establishment,
  subscription,
  onNavigate,
  onLogout,
}: {
  page: Page
  establishment: Establishment
  subscription: SubscriptionInfo | null
  onNavigate: (page: Page) => void
  onLogout: () => void
}) {
  const [showGuide, setShowGuide] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const isPhone =
  typeof navigator !== "undefined" &&
  /Android.*Mobile|iPhone|iPod/i.test(navigator.userAgent)
  const activity = getActivityKey(
    establishment.type_activite,
  )

  return (
    <div
      style={styles.clientLayout}
           className={`jm-client-layout jm-theme-${activity}`}
    >
      <JMClientSidebar
        activePage={page}
        establishment={establishment}
                activity={activity}
               onNavigate={(nextPage) => {
          onNavigate(nextPage)
          setMobileMenuOpen(false)
          
        }}
        onLogout={onLogout}
        mobileMenuOpen={mobileMenuOpen}
      />
      {mobileMenuOpen && (
        <button
          type="button"
          className="jm-mobile-sidebar-backdrop"
          aria-label="Fermer le menu"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <main style={styles.clientMain}>
                <button
          type="button"
          className={`jm-mobile-menu-toggle ${isPhone ? "jm-phone-menu-toggle" : ""}`}
          aria-label={mobileMenuOpen ? "Fermer le menu" : "Ouvrir le menu"}
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          <span aria-hidden="true">{mobileMenuOpen ? "✕" : "☰"}</span>
          <span>Menu</span>
        </button>
         {!isPhone && (
            <header style={styles.clientTopbar} className="jm-client-topbar">
          <div className="jm-client-topbar-heading">
            <div style={styles.clientTopbarSmall}>
              {getActivityIcon(activity)}{" "}
              {getPlatformBrand(activity)} • {getActivityLabel(activity)}
            </div>

            <h1 style={styles.clientTopbarTitle}>
              {getPageIcon(page)}{" "}
              {getPageTitle(page)}
            </h1>
          </div>

          <div style={styles.clientEstablishment} className="jm-client-establishment">
            <div style={styles.clientBrandBadge}>
              {getPlatformBrand(activity)}
            </div>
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
          )}

        <div style={styles.clientContent} className="jm-client-content">
          <section style={{
            marginBottom: 18,
            padding: "14px 18px",
            borderRadius: 15,
            border: `1px solid ${BORDER}`,
            background: WHITE,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 14,
            flexWrap: "wrap",
            boxShadow: "0 4px 16px rgba(17,17,17,.04)",
          }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 900, color: RED, textTransform: "uppercase", letterSpacing: ".08em" }}>Site de travail</div>
              <div style={{ fontSize: 16, fontWeight: 950, color: DARK, marginTop: 4 }}>{establishment.nom}</div>
              <div style={{ fontSize: 13, fontWeight: 850, color: DARK, marginTop: 4 }}>Siège principal</div>
<div style={{ fontSize: 12, color: GRAY, marginTop: 3 }}>Compte principal · opérations du siège · #1819</div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span style={{
                display: "inline-flex", alignItems: "center", gap: 7,
                padding: "8px 11px", borderRadius: 999,
                background: isSubscriptionActive(subscription) ? "#E8F5EC" : "#FCE8E8",
                color: isSubscriptionActive(subscription) ? "#176B36" : RED_DARK,
                fontSize: 12, fontWeight: 900,
              }}>
                <span>{isSubscriptionActive(subscription) ? "●" : "●"}</span>
                {isSubscriptionActive(subscription) ? "Compte actif" : "Compte bloqué"}
              </span>
              <button type="button" onClick={() => setShowGuide((value) => !value)} style={{
                border: `1px solid ${BORDER}`, borderRadius: 10, padding: "9px 13px",
                background: WHITE, color: DARK, fontWeight: 850, cursor: "pointer",
              }}>📘 Aide & manuel · Guide</button>
            </div>
          </section>
          {showGuide && (
            <section style={{ marginBottom: 18, padding: 18, borderRadius: 15, background: WHITE, border: `1px solid ${BORDER}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                <strong style={{ color: DARK, fontSize: 16 }}>Guide d’utilisation JM GESTION</strong>
                <button type="button" onClick={() => setShowGuide(false)} style={{ border: 0, background: "transparent", color: RED, cursor: "pointer", fontWeight: 900 }}>Fermer ✕</button>
              </div>
              <ol style={{ color: DARK, lineHeight: 1.8, paddingLeft: 22, marginBottom: 0 }}>
                <li>Utilisez le menu à gauche pour ouvrir les modules de votre activité.</li>
                <li>Commencez par vérifier les informations de l’établissement et les utilisateurs.</li>
                <li>Dans l’espace école, gérez les élèves, les classes, les présences, les évaluations et les finances depuis les rubriques correspondantes.</li>
                <li>Consultez « Mon abonnement » pour voir son état et « Payer / renouveler » pour le renouveler.</li>
              </ol>
            </section>
          )}
          <TrialBanner establishment={establishment} />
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

      <style>{`
        .jm-mobile-floating-controls { display: none; }
        @media (max-width: 650px) {
        .jm-home-activity-grid {
  display: none !important;
  grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
  gap: 10px !important;
  margin-top: 24px !important;
  width: 100% !important;
}
.jm-home-activity-grid > div {
  min-width: 0 !important;
  min-height: 72px !important;
  padding: 10px 9px !important;
  gap: 7px !important;
  box-sizing: border-box !important;
  font-size: 12px !important;
  overflow-wrap: anywhere !important;
}
.jm-home-activity-grid > div > span:first-child {
  flex: 0 0 auto !important;
  font-size: 22px !important;
}
          .jm-client-layout { min-height: 100dvh !important; }
          .jm-client-layout > main {
            height: 100dvh !important;
            min-height: 100dvh !important;
            overflow-y: auto !important;
            padding-bottom: 0 !important;
          }
          .jm-client-layout .jm-client-content {
            padding: 54px 10px 52px !important;
          }
          .jm-client-layout .jm-client-content {
            min-height: calc(100dvh - 54px);
            box-sizing: border-box !important;
          }

          .jm-client-layout .jm-client-content > section:first-child {
            margin-bottom: 9px !important;
            padding: 9px 11px !important;
            gap: 7px !important;
            border-radius: 12px !important;
          }

          .jm-client-layout .jm-client-content > section:first-child > div:first-child > div:nth-child(2) {
            font-size: 14px !important;
            margin-top: 2px !important;
          }

          .jm-client-layout .jm-client-content > section:first-child > div:first-child > div:nth-child(3),
          .jm-client-layout .jm-client-content > section:first-child > div:first-child > div:nth-child(4) {
            font-size: 10px !important;
            margin-top: 2px !important;
          }

          .jm-client-layout .jm-client-content > section:first-child button {
            padding: 7px 9px !important;
            font-size: 11px !important;
          }

          .jm-client-layout .jm-client-content > section {
            margin-bottom: 10px !important;
          }

          .jm-client-layout .jm-client-content h1 {
            font-size: 22px !important;
            line-height: 1.2 !important;
          }

          .jm-client-layout .jm-client-content h2 {
            font-size: 19px !important;
            line-height: 1.25 !important;
          }

          .jm-client-layout .jm-client-content h3 {
            font-size: 16px !important;
            line-height: 1.3 !important;
          }
          .jm-mobile-floating-controls {
            display: flex;
            position: fixed;
            right: 14px;
            bottom: 14px;
            z-index: 10050;
            gap: 8px;
          }
          .jm-mobile-floating-controls button {
            border: 0;
            border-radius: 12px;
            padding: 12px 16px;
            background: #111827;
            color: #ffffff;
            font-size: 13px;
            font-weight: 800;
            box-shadow: 0 4px 16px rgba(0,0,0,.22);
            cursor: pointer;
          }
        }
      `}</style>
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

  const [parentPortal, setParentPortal] = useState<{
    establishmentId: string
    parentId: string
  } | null>(null)

  const [subscription, setSubscription] =
    useState<SubscriptionInfo | null>(null)

  const [subscriptionReady, setSubscriptionReady] =
    useState(false)

  const [loading, setLoading] =
    useState(true)

  // IMPORTANT :
  // permet d'attendre getSession() avant
  // de considérer l'utilisateur déconnecté.
  const [authReady, setAuthReady] =
    useState(false)

  // ==========================================================
  // IDENTITÉ DU DOCUMENT
  // ==========================================================

  useEffect(() => {
    const brand = establishment
      ? getPlatformBrand(establishment.type_activite)
      : "JM GESTION"

    document.title = establishment?.nom
      ? `${brand} — ${establishment.nom}`
      : brand
  }, [establishment])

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
          setParentPortal(null)
          setEstablishment(null)
          setSubscription(null)
          setSubscriptionReady(false)

          if (
            currentPage !== "register" &&
            currentPage !== "login" &&
            currentPage !== "home" &&
            currentPage !== "parent-signup"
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
          setSubscription(null)
          setSubscriptionReady(false)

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
        // COMPTE PARENT : AVANT LE CHARGEMENT ETABLISSEMENT
        // ====================================================
        const { data: parentAccount, error: parentAccountError } = await supabase
          .from("parents")
          .select("id, establishment_id")
          .eq("auth_user_id", session.user.id)
          .maybeSingle()

        if (parentAccountError) {
          console.error("Erreur détection compte parent :", parentAccountError)
        }

        if (cancelled) return

        if (parentAccount?.id && parentAccount?.establishment_id) {
          setParentPortal({
            parentId: parentAccount.id,
            establishmentId: parentAccount.establishment_id,
          })
          setEstablishment(null)
          setSubscription(null)
          setSubscriptionReady(false)
          if (currentPath !== "/espace-parent") {
            window.history.replaceState({}, "", "/espace-parent")
          }
          if (!cancelled) setLoading(false)
          return
        }

        setParentPortal(null)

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

          const subscriptionData =
            await loadSubscription(
              establishmentData.id,
            )

          if (cancelled) return

          setSubscription(subscriptionData)
          setSubscriptionReady(true)

          const activity =
            getActivityKey(
              establishmentData.type_activite,
            )

          const subscriptionActive =
            isSubscriptionActive(
              subscriptionData,
            )

          // ==================================================
          // ABONNEMENT : BLOCAGE GLOBAL CLIENT
          // ==================================================

          if (
            !subscriptionActive &&
            !isSubscriptionUnlockedPage(currentPage)
          ) {
            navigate(
              "abonnement",
              true,
            )
          }

          // ==================================================
          // ÉCOLE → GESTION ÉCOLE DIRECTEMENT
          // ==================================================

          else if (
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
          setSubscription(null)
          setSubscriptionReady(false)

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
  // ==========================================================
  // SURVEILLANCE AUTOMATIQUE DE L'EXPIRATION
  // ==========================================================

  useEffect(() => {
    if (
      !authReady ||
      !session ||
      !establishment ||
      isSuperAdmin(session)
    ) {
      return
    }

    let mounted = true

    const refreshSubscription = async () => {
      const nextSubscription =
        await loadSubscription(
          establishment.id,
        )

      if (!mounted) return

      setSubscription(nextSubscription)
      setSubscriptionReady(true)

      if (
        !isSubscriptionActive(nextSubscription) &&
        !isSubscriptionUnlockedPage(page)
      ) {
        const target = pageToPath("abonnement")
        window.history.replaceState({}, "", target)
        setPage("abonnement")
        window.scrollTo({ top: 0 })
      }
    }

    const intervalId = window.setInterval(
      refreshSubscription,
      60_000,
    )

    return () => {
      mounted = false
      window.clearInterval(intervalId)
    }
  }, [
    authReady,
    session,
    establishment?.id,
    page,
  ])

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
      setParentPortal(null)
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

    if (
      subscriptionReady &&
      !isSubscriptionActive(subscription) &&
      !isSubscriptionUnlockedPage(nextPage)
    ) {
      navigate("abonnement")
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
  // INSCRIPTION PARENT PAR INVITATION
  // ==========================================================
  if (page === "parent-signup") {
    return <InscriptionParent onBack={() => navigate("login")} />
  }

  // ==========================================================
  // ESPACE PARENT
  // ==========================================================
  if (session && parentPortal) {
    return (
      <EspaceParent
        establishmentId={parentPortal.establishmentId}
        parentId={parentPortal.parentId}
        onBack={handleLogout}
      />
    )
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

  if (page === "reset-password") {
    return <ResetPassword onBack={() => navigate("login")} />
  }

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
  // ==========================================================
  // VERROUILLAGE ABONNEMENT CÔTÉ INTERFACE
  // ==========================================================

  if (
    !isSuperAdmin(session) &&
    subscriptionReady &&
    !isSubscriptionActive(subscription) &&
    !isSubscriptionUnlockedPage(page)
  ) {
    return (
      <SubscriptionBlockedPage
        establishment={establishment}
        subscription={subscription}
        onRenew={() => navigate("paiements-abonnement")}
        onLogout={handleLogout}
      />
    )
  }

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
      <ClientArea
        page={page}
        establishment={establishment}
        subscription={subscription}
        onNavigate={handleClientNavigate}
        onLogout={handleLogout}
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
      subscription={subscription}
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
  publicNav: {
    position: "sticky",
    top: 78,
    zIndex: 19,
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
    padding: "10px 16px",
    background: WHITE,
    borderBottom: `1px solid ${BORDER}`,
  },

  publicNavLink: {
    color: DARK,
    textDecoration: "none",
    fontSize: 12,
    fontWeight: 800,
    padding: "8px 10px",
    borderRadius: 8,
  },

  publicLoginLink: {
    border: `1px solid ${RED}`,
    background: WHITE,
    color: RED,
    borderRadius: 8,
    padding: "8px 12px",
    fontWeight: 900,
    cursor: "pointer",
  },

  publicTrialLink: {
    border: "none",
    background: RED,
    color: WHITE,
    borderRadius: 8,
    padding: "8px 12px",
    fontWeight: 900,
    cursor: "pointer",
  },

  publicInfoSection: {
    marginTop: 28,
    padding: "34px 25px",
    background: WHITE,
    border: `1px solid ${BORDER}`,
    borderRadius: 18,
    textAlign: "left",
  },

  publicSectionTag: {
    color: RED,
    fontSize: 11,
    fontWeight: 900,
    letterSpacing: 1.3,
    marginBottom: 8,
  },

  publicSectionTitle: {
    margin: 0,
    fontSize: "clamp(25px,4vw,38px)",
    fontWeight: 950,
    color: BLACK,
  },

  publicSectionText: {
    color: GRAY,
    lineHeight: 1.7,
    maxWidth: 900,
  },

  publicFeatureGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4,minmax(0,1fr))",
    gap: 12,
    marginTop: 20,
  },

  publicFeatureCard: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
    padding: 16,
    border: `1px solid ${BORDER}`,
    borderRadius: 12,
    background: "#FFFFFF",
    color: DARK,
  },

  loadingLogoImage: {
    width: "144px",
    height: "100px",
    objectFit: "contain",
    borderRadius: "10px",
  },

  headerLogoImage: {
    width: "92px",
    height: "64px",
    objectFit: "contain",
    borderRadius: "8px",
  },

  sidebarLogoImage: {
    width: "88px",
    height: "62px",
    objectFit: "contain",
    borderRadius: "7px",
    flexShrink: 0,
    background: WHITE,
    padding: 3,
  },

  dashboardWelcome: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "24px",
    background: WHITE,
    border: `1px solid ${BORDER}`,
    borderRadius: "18px",
    padding: "28px",
    marginBottom: "22px",
    boxShadow: "0 10px 30px rgba(17,17,17,0.06)",
  },

  dashboardEyebrow: {
    color: RED,
    fontSize: "12px",
    fontWeight: 900,
    textTransform: "uppercase",
    letterSpacing: "1.4px",
    marginBottom: "8px",
  },

  dashboardWelcomeTitle: {
    margin: 0,
    fontSize: "32px",
    lineHeight: 1.15,
    fontWeight: 900,
  },

  dashboardWelcomeText: {
    margin: "10px 0 0",
    color: GRAY,
    lineHeight: 1.6,
    maxWidth: "780px",
  },

  dashboardStatsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: "16px",
    marginBottom: "22px",
  },

  dashboardMetricCard: {
    background: WHITE,
    border: `1px solid ${BORDER}`,
    borderRadius: "15px",
    padding: "20px",
  },

  dashboardMetricIcon: {
    fontSize: "24px",
    marginBottom: "8px",
  },

  dashboardMetricValue: {
    fontSize: "30px",
    fontWeight: 900,
    color: RED,
  },

  dashboardMetricLabel: {
    color: GRAY,
    fontSize: "13px",
    marginTop: "3px",
  },

  dashboardTwoColumns: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "18px",
    marginBottom: "22px",
  },

  dashboardPanel: {
    background: WHITE,
    border: `1px solid ${BORDER}`,
    borderRadius: "16px",
    padding: "22px",
    marginBottom: "18px",
  },

  dashboardPanelHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    marginBottom: "14px",
  },

  dashboardPanelEyebrow: {
    color: RED,
    fontSize: "11px",
    fontWeight: 900,
    letterSpacing: "1.2px",
    marginBottom: "4px",
  },

  dashboardPanelTitle: {
    margin: 0,
    fontSize: "22px",
    fontWeight: 900,
  },

  dashboardEmpty: {
    padding: "18px 0",
    color: GRAY,
    fontSize: "14px",
  },

  dashboardRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
    padding: "13px 0",
    borderTop: `1px solid ${BORDER}`,
  },

  dashboardRowSmall: {
    color: GRAY,
    fontSize: "12px",
    marginTop: "4px",
  },

  dashboardRowDate: {
    color: GRAY,
    fontSize: "12px",
    whiteSpace: "nowrap",
  },

  dashboardMiniButton: {
    background: RED_LIGHT,
    color: RED_DARK,
    border: `1px solid ${RED}`,
    borderRadius: "8px",
    padding: "7px 11px",
    fontWeight: 800,
    cursor: "pointer",
  },

  dashboardQuickGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "10px",
  },

  dashboardQuickButton: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
    textAlign: "left",
    background: "#FFFFFF",
    border: `1px solid ${BORDER}`,
    borderRadius: "10px",
    padding: "12px",
    cursor: "pointer",
    fontWeight: 800,
    color: BLACK,
  },

clientDashboardPage: {
  width: "100%",
  maxWidth: "none",
  margin: 0,
},

  clientSidebar: {
    width: "276px",
    minWidth: "276px",
    height: "100vh",
    position: "sticky",
    top: 0,
    background: BLACK,
    color: WHITE,
    display: "flex",
    flexDirection: "column",
    borderRight: `1px solid ${BLACK}`,
    overflowY: "auto",
  },

  sidebarBrand: {
    display: "flex",
    alignItems: "center",
    gap: "11px",
    padding: "18px 16px",
    borderBottom: "1px solid #333333",
  },

  sidebarBrandTitle: {
    fontWeight: 900,
    fontSize: "17px",
  },

  sidebarBrandSub: {
    color: RED_LIGHT,
    fontSize: "11px",
    marginTop: "3px",
    fontWeight: 800,
  },

  sidebarDashboardButton: {
    margin: "14px 12px 8px",
    border: "none",
    borderRadius: "10px",
    background: RED,
    color: WHITE,
    padding: "13px 14px",
    display: "flex",
    alignItems: "center",
    gap: "9px",
    fontWeight: 900,
    cursor: "pointer",
    textAlign: "left",
  },

  sidebarGroups: {
    padding: "4px 10px 18px",
    flex: 1,
  },

  sidebarGroupButton: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: "9px",
    background: "rgba(255,255,255,.045)",
    border: "1px solid rgba(255,255,255,.09)",
    color: WHITE,
    padding: "12px 9px",
    fontWeight: 900,
    cursor: "pointer",
    borderRadius: "8px",
  },

  sidebarItems: {
    padding: "0 0 7px 10px",
  },

  sidebarItemButton: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: "9px",
    border: "none",
    background: "transparent",
    color: "#FFFFFF",
    padding: "11px 12px",
    borderRadius: "8px",
    cursor: "pointer",
    textAlign: "left",
    fontSize: "14px",
  },

  sidebarItemActive: {
    background: RED,
    color: WHITE,
    fontWeight: 900,
  },

  sidebarBottom: {
    borderTop: "1px solid #333333",
    padding: "14px",
  },

  sidebarEstablishment: {
    fontSize: "12px",
    color: "#FFFFFF",
    marginBottom: "10px",
    lineHeight: 1.4,
  },

  sidebarLogoutButton: {
    width: "100%",
    border: "1px solid #FFFFFF",
    background: "transparent",
    color: WHITE,
    borderRadius: "8px",
    padding: "10px",
    cursor: "pointer",
    fontWeight: 800,
  },

  // ==========================================================
  // LOADING
  // ==========================================================

  loadingScreen: {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    background: RED,
    gap: 9,
    fontWeight: 850,
    color: WHITE,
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
    background: WHITE,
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
    fontSize: 28,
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
      "1px solid #F4E2E2",
  },

adminContent: {
  width: "100%",
  maxWidth: "none",
  padding: "28px 32px 60px",
  boxSizing: "border-box",
},
}


// ============================================================
// DESIGN SYSTEM JM GESTION — couche de finition
// ============================================================
// Les styles sont centralisés ici afin que toutes les vues utilisent
// la même identité visuelle sans modifier la logique métier existante.
Object.assign(styles, {
  homePage: {
    minHeight: "100vh",
    background: "#FFFFFF",
    color: BLACK,
  },
  homeHeader: {
    minHeight: 82,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    padding: "14px clamp(18px, 4vw, 56px)",
    borderBottom: `1px solid ${RED_LIGHT}`,
    background: WHITE,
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
    width: 54,
    height: 54,
    borderRadius: 14,
    display: "grid",
    placeItems: "center",
    background: WHITE,
    border: `2px solid ${RED}`,
    overflow: "hidden",
  },
  logoTitle: { fontSize: 18, fontWeight: 950, letterSpacing: -0.4 },
  logoSubtitle: { marginTop: 2, fontSize: 13, color: "#555555" },
  homeHeaderActions: { display: "flex", gap: 10, alignItems: "center" },
  headerLoginButton: {
    border: `1px solid ${RED}`,
    background: WHITE,
    color: RED,
    borderRadius: 10,
    padding: "10px 15px",
    fontWeight: 900,
    cursor: "pointer",
  },
  headerRegisterButton: {
    border: `1px solid ${RED}`,
    background: RED,
    color: WHITE,
    borderRadius: 10,
    padding: "10px 15px",
    fontWeight: 900,
    cursor: "pointer",
  },
  publicNav: {
    position: "sticky",
    top: 82,
    zIndex: 19,
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: 4,
    flexWrap: "wrap",
    padding: "9px 14px",
    background: BLACK,
    borderBottom: `1px solid ${BLACK}`,
  },
  publicNavLink: {
    color: WHITE,
    textDecoration: "none",
    fontSize: 12,
    fontWeight: 850,
    padding: "9px 11px",
    borderRadius: 8,
  },
  publicLoginLink: {
    border: `1px solid ${WHITE}`,
    background: WHITE,
    color: RED,
    borderRadius: 8,
    padding: "8px 12px",
    fontWeight: 950,
    cursor: "pointer",
  },
  publicTrialLink: {
    border: `1px solid ${RED}`,
    background: RED,
    color: WHITE,
    borderRadius: 8,
    padding: "8px 12px",
    fontWeight: 950,
    cursor: "pointer",
  },
homeMain: {
  width: "100%",
  maxWidth: "none",
  margin: 0,
  padding: "60px 5vw 90px",
  boxSizing: "border-box",
},
  heroSection: {
    minHeight: "calc(100vh - 170px)",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    textAlign: "center",
    padding: "32px 0 56px",
  },
  heroBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: 7,
    padding: "8px 13px",
    borderRadius: 999,
    background: RED_LIGHT,
    border: `1px solid ${RED}`,
    color: RED_DARK,
    fontSize: 12,
    fontWeight: 950,
    letterSpacing: 0.8,
  },
  heroTitle: {
    margin: "22px 0 14px",
    maxWidth: 900,
    fontSize: "clamp(40px, 7vw, 76px)",
    lineHeight: 0.98,
    letterSpacing: -3,
    fontWeight: 950,
    color: BLACK,
  },
  heroText: {
    maxWidth: 760,
    margin: 0,
    color: "#444444",
    fontSize: 17,
    lineHeight: 1.7,
  },
  heroActions: {
    display: "flex",
    justifyContent: "center",
    gap: 12,
    flexWrap: "wrap",
    marginTop: 28,
  },
  heroPrimaryButton: {
    border: `1px solid ${RED}`,
    background: RED,
    color: WHITE,
    borderRadius: 11,
    padding: "13px 18px",
    fontWeight: 950,
    cursor: "pointer",
    boxShadow: "0 10px 24px rgba(198,40,40,.18)",
  },
  heroSecondaryButton: {
    border: `1px solid ${BLACK}`,
    background: WHITE,
    color: BLACK,
    borderRadius: 11,
    padding: "13px 18px",
    fontWeight: 900,
    cursor: "pointer",
  },
  activityGrid: {
    width: "100%",
   maxWidth: 1200,
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: 16,
    marginTop: 42,
  },
  activityCard: {
    minHeight: 78,
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "14px 16px",
    border: `1px solid #DDDDDD`,
    borderRadius: 13,
    background: WHITE,
    color: BLACK,
    fontWeight: 900,
    textAlign: "left",
    boxShadow: "0 8px 24px rgba(17,17,17,.05)",
  },
  activityCardIcon: { fontSize: 25 },

  clientLayout: {
    minHeight: "100vh",
    display: "flex",
    background: "#F2F4F8",
    color: BLACK,
  },
  clientSidebar: {
  width: 310,
  minWidth: 310,
    height: "100vh",
    position: "sticky",
    top: 0,
    background: "#111111",
    color: WHITE,
    display: "flex",
    flexDirection: "column",
    borderRight: "1px solid #292929",
    overflowY: "auto",
  },
  sidebarBrand: {
    display: "flex",
    alignItems: "center",
    gap: 11,
    padding: "19px 17px",
    borderBottom: "1px solid rgba(255,255,255,.22)",
  },
  sidebarBrandTitle: { fontWeight: 950, fontSize: 17, color: WHITE },
  sidebarBrandSub: { color: WHITE, opacity: .86, fontSize: 11, marginTop: 3, fontWeight: 800 },
  sidebarDashboardButton: {
    margin: "14px 12px 9px",
    border: `1px solid rgba(255,255,255,.5)`,
    borderRadius: 11,
    background: RED,
    color: WHITE,
    padding: "13px 14px",
    display: "flex",
    alignItems: "center",
    gap: 9,
    fontWeight: 950,
    cursor: "pointer",
    textAlign: "left",
  },
  sidebarGroups: { padding: "4px 10px 18px", flex: 1 },
  sidebarGroupButton: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 9,
    background: "rgba(255,255,255,.045)",
    border: "1px solid rgba(255,255,255,.09)",
    color: WHITE,
    padding: "12px 9px",
    fontWeight: 950,
    cursor: "pointer",
    borderRadius: 8,
  },
  sidebarItems: { padding: "0 0 8px 10px" },
  sidebarItemButton: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 9,
    border: "none",
    background: "transparent",
    color: WHITE,
    padding: "9px 10px",
    borderRadius: 8,
    cursor: "pointer",
    textAlign: "left",
    fontSize: 13,
  },
  sidebarItemActive: { background: RED, color: WHITE, fontWeight: 950 },
  sidebarBottom: { borderTop: "1px solid rgba(255,255,255,.22)", padding: 14 },
  sidebarEstablishment: { fontSize: 12, color: WHITE, marginBottom: 10, lineHeight: 1.4, fontWeight: 800 },
  sidebarLogoutButton: {
    width: "100%",
    border: `1px solid ${WHITE}`,
    background: "transparent",
    color: WHITE,
    borderRadius: 9,
    padding: 10,
    cursor: "pointer",
    fontWeight: 900,
  },
  clientMain: { flex: 1, minWidth: 0, background: "#F2F4F8" },
  clientTopbar: {
  minHeight: 104,
  padding: "18px 34px",
    background: "linear-gradient(115deg, #09164A 0%, #102A73 72%, #453064 100%)",
    borderBottom: "1px solid #0B1748",
    borderRadius: 0,
    color: WHITE,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    position: "sticky",
    top: 0,
    zIndex: 10,
  },
  clientTopbarSmall: { fontSize: 11, color: "#D5DDF8", fontWeight: 950, letterSpacing: 1 },
  clientTopbarTitle: { margin: "5px 0 0", color: WHITE, fontSize: 29, fontWeight: 950 },
  clientEstablishment: { textAlign: "right", maxWidth: 330 },
  clientBrandBadge: {
    display: "inline-block",
    color: "#0B1748",
    background: WHITE,
    borderRadius: 999,
    padding: "8px 13px",
    fontSize: 11,
    fontWeight: 950,
    letterSpacing: .8,
  },
  clientEstablishmentName: { marginTop: 3, fontWeight: 950, color: WHITE },
  clientEstablishmentCity: { marginTop: 3, fontSize: 12, color: "#D5DDF8" },
clientContent: {
  width: "100%",
  maxWidth: "none",
  margin: 0,
  padding: "28px 32px 60px",
  boxSizing: "border-box",
},
  primaryButton: {
    border: `1px solid ${RED}`,
    background: RED,
    color: WHITE,
    borderRadius: 10,
    padding: "11px 15px",
    fontWeight: 950,
    cursor: "pointer",
  },
  dashboardWelcome: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 24,
    background: BLACK,
    color: WHITE,
    border: `1px solid ${BLACK}`,
    borderRadius: 18,
    padding: 28,
    marginBottom: 22,
    boxShadow: "0 15px 35px rgba(17,17,17,.12)",
  },
  dashboardEyebrow: { color: RED_LIGHT, fontSize: 11, fontWeight: 950, textTransform: "uppercase", letterSpacing: 1.4, marginBottom: 8 },
  dashboardWelcomeTitle: { margin: 0, fontSize: 28, lineHeight: 1.15, fontWeight: 950, color: WHITE },
  dashboardWelcomeText: { margin: "10px 0 0", color: "#EEEEEE", lineHeight: 1.6, maxWidth: 780 },
  dashboardStatsGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 14, marginBottom: 22 },
  dashboardMetricCard: { background: WHITE, border: `1px solid #DDDDDD`, borderRadius: 15, padding: 19, boxShadow: "0 7px 22px rgba(17,17,17,.04)" },
  dashboardMetricIcon: { fontSize: 23, marginBottom: 8 },
  dashboardMetricValue: { fontSize: 30, fontWeight: 950, color: RED },
  dashboardMetricLabel: { color: "#555555", fontSize: 13, marginTop: 3, fontWeight: 700 },
  dashboardTwoColumns: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 18, marginBottom: 4 },
  dashboardPanel: { background: WHITE, border: `1px solid #DDDDDD`, borderRadius: 16, padding: 22, marginBottom: 18, boxShadow: "0 7px 22px rgba(17,17,17,.035)" },
  dashboardPanelHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 14 },
  dashboardPanelEyebrow: { color: RED, fontSize: 11, fontWeight: 950, letterSpacing: 1.2, marginBottom: 4 },
  dashboardPanelTitle: { margin: 0, fontSize: 19, fontWeight: 950, color: BLACK },
  dashboardEmpty: { padding: "18px 0", color: "#666666", fontSize: 14 },
  dashboardRow: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 15, padding: "13px 0", borderTop: `1px solid #E5E5E5` },
  dashboardRowSmall: { color: "#666666", fontSize: 12, marginTop: 4 },
  dashboardRowDate: { color: "#666666", fontSize: 12, whiteSpace: "nowrap" },
  dashboardMiniButton: { background: RED_LIGHT, color: RED_DARK, border: `1px solid ${RED}`, borderRadius: 8, padding: "7px 11px", fontWeight: 900, cursor: "pointer" },
  dashboardQuickGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))", gap: 10 },
  dashboardQuickButton: { display: "flex", alignItems: "center", gap: 9, textAlign: "left", background: WHITE, border: `1px solid #DCDCDC`, borderRadius: 10, padding: 12, cursor: "pointer", fontWeight: 850, color: BLACK },

  modulePage: { minHeight: "100%", background: "#F7F7F7" },
  moduleHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20, padding: "4px 0 22px" },
  moduleBreadcrumb: { color: RED, fontSize: 12, fontWeight: 950, textTransform: "uppercase", letterSpacing: 1 },
  moduleTitle: { margin: "6px 0 4px", color: BLACK, fontSize: 30, fontWeight: 950 },
  moduleSubtitle: { margin: 0, color: "#666666", fontSize: 13 },
  moduleBody: { minWidth: 0 },
  backButton: { border: `1px solid ${BLACK}`, background: WHITE, color: BLACK, borderRadius: 9, padding: "10px 14px", fontWeight: 900, cursor: "pointer" },
  infoGrid: { display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 16 },
  infoCard: { background: WHITE, border: `1px solid #DDDDDD`, borderRadius: 16, padding: 22, boxShadow: "0 7px 22px rgba(17,17,17,.035)" },
  infoCardIcon: { width: 42, height: 42, borderRadius: 11, display: "grid", placeItems: "center", background: RED_LIGHT, color: RED, marginBottom: 12 },
  infoCardTitle: { margin: "0 0 8px", fontSize: 20, fontWeight: 950, color: BLACK },
  infoCardText: { margin: 0, color: "#555555", lineHeight: 1.6 },
  infoCardLabel: { color: RED, fontSize: 11, fontWeight: 950, letterSpacing: 1 },
  infoCardValue: { marginTop: 8, fontSize: 20, fontWeight: 950, color: BLACK },
  infoCardSmall: { marginTop: 6, color: "#666666", fontSize: 13 },
  emptyPage: { minHeight: 420, display: "grid", placeItems: "center", alignContent: "center", textAlign: "center", padding: 40, background: WHITE, border: `1px solid #DDDDDD`, borderRadius: 18 },
  emptyIcon: { fontSize: 42, marginBottom: 8 },
  emptyTitle: { margin: "0 0 8px", fontSize: 24, fontWeight: 950 },
  emptyText: { maxWidth: 620, color: "#666666", lineHeight: 1.6 },
  inlineLoading: { minHeight: 280, display: "flex", alignItems: "center", justifyContent: "center", gap: 12, color: "#555555", fontWeight: 800 },
  loadingLogo: { width: 160, height: 116, borderRadius: 16, background: WHITE, display: "grid", placeItems: "center", border: `2px solid ${RED}` },
  loadingLogoImage: { width: 144, height: 100, objectFit: "contain", borderRadius: 10 },
  loadingTitle: { color: WHITE, fontSize: 24, fontWeight: 950 },
  loadingText: { color: "#EEEEEE", fontSize: 13 },
  spinner: { width: 28, height: 28, borderRadius: "50%", border: "3px solid rgba(255,255,255,.3)", borderTopColor: WHITE, animation: "jm-spin .8s linear infinite", marginTop: 5 },
  smallSpinner: { width: 18, height: 18, borderRadius: "50%", border: "2px solid #DDDDDD", borderTopColor: RED, animation: "jm-spin .8s linear infinite" },

  expiredHero: { background: BLACK, color: WHITE, borderRadius: 18, padding: 28, display: "flex", alignItems: "center", gap: 18, border: `1px solid ${BLACK}` },
  expiredIcon: { width: 58, height: 58, borderRadius: 16, display: "grid", placeItems: "center", background: RED, color: WHITE, fontSize: 28, flexShrink: 0 },
  expiredTitle: { margin: "8px 0 6px", fontSize: 29, fontWeight: 950, color: WHITE },
  expiredText: { margin: 0, maxWidth: 760, color: "#FFFFFF", opacity: .9, lineHeight: 1.6 },
  expiredCard: { background: WHITE, border: `2px solid ${RED}`, borderRadius: 16, padding: 24 },
  expiredCardTop: { display: "flex", justifyContent: "space-between", gap: 15, alignItems: "center" },
  subscriptionStatusExpired: { display: "inline-flex", padding: "8px 12px", borderRadius: 999, fontSize: 12, fontWeight: 950, background: RED, color: WHITE, border: `1px solid ${RED}` },
  expiredDetails: { display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 12, marginTop: 22 },
  expiredMessage: { marginTop: 20, padding: 15, borderRadius: 11, background: RED_LIGHT, border: `1px solid ${RED}`, color: BLACK, display: "flex", flexDirection: "column", gap: 5, lineHeight: 1.5 },
  subscriptionPage: { display: "flex", flexDirection: "column", gap: 18 },
  subscriptionHero: { background: BLACK, color: WHITE, borderRadius: 18, padding: 26, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20 },
  subscriptionEyebrow: { color: RED_LIGHT, fontSize: 11, fontWeight: 950, letterSpacing: 1.2 },
  subscriptionHeroTitle: { margin: "8px 0", fontSize: 28, fontWeight: 950, color: WHITE },
  subscriptionHeroText: { margin: 0, color: "#EEEEEE", lineHeight: 1.5 },
  subscriptionHeroIcon: { fontSize: 42 },
  subscriptionGrid: { display: "grid", gridTemplateColumns: "minmax(0,1fr) 320px", gap: 18 },
  subscriptionMainCard: { background: WHITE, border: `1px solid #DDDDDD`, borderRadius: 16, padding: 22 },
  subscriptionSideCard: { background: RED, color: WHITE, borderRadius: 16, padding: 22 },
  subscriptionCardTop: { display: "flex", justifyContent: "space-between", gap: 15, alignItems: "center" },
  subscriptionLabel: { color: RED, fontSize: 11, fontWeight: 950, letterSpacing: 1.1 },
  subscriptionPlan: { marginTop: 7, fontSize: 22, fontWeight: 950, color: BLACK },
  subscriptionStatus: { display: "inline-flex", padding: "7px 10px", borderRadius: 999, fontSize: 12, fontWeight: 900 },
  subscriptionStatusActive: { background: RED_LIGHT, color: RED_DARK, border: `1px solid ${RED}` },
  subscriptionStatusInactive: { background: WHITE, color: RED_DARK, border: `1px solid ${RED}` },
  subscriptionDetails: { display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 12, marginTop: 22 },
  subscriptionDetail: { padding: 13, borderRadius: 11, background: WHITE, border: `1px solid #E2E2E2` },
  subscriptionActions: { display: "flex", flexWrap: "wrap", gap: 10, marginTop: 20 },
  subscriptionPrimaryButton: { border: `1px solid ${RED}`, background: RED, color: WHITE, borderRadius: 10, padding: "11px 15px", fontWeight: 950, cursor: "pointer" },
  subscriptionSecondaryButton: { border: `1px solid ${BLACK}`, background: WHITE, color: BLACK, borderRadius: 10, padding: "11px 15px", fontWeight: 900, cursor: "pointer" },
  sideCardIcon: { fontSize: 28 },
  sideCardTitle: { margin: "10px 0 8px", fontSize: 19, fontWeight: 950, color: WHITE },
  sideCardText: { margin: 0, color: "#FFFFFF", opacity: .92, lineHeight: 1.6 },
  planMiniList: { marginTop: 18, display: "grid", gap: 8 },
  planMiniItem: { display: "flex", alignItems: "center", gap: 8, padding: "9px 10px", borderRadius: 9, background: "rgba(255,255,255,.12)" },
  paymentHeader: { display: "flex", alignItems: "flex-start", gap: 18, marginBottom: 4 },
  simpleBackButton: { border: `1px solid #BBBBBB`, background: WHITE, color: BLACK, borderRadius: 9, padding: "9px 12px", fontWeight: 850, cursor: "pointer" },
  paymentTitle: { margin: 0, fontSize: 26, fontWeight: 950, color: BLACK },
  paymentSubtitle: { margin: "6px 0 0", color: "#666666" },
  planGrid: { display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 15 },
  planCard: { textAlign: "left", background: WHITE, border: `1px solid #D8D8D8`, borderRadius: 15, padding: 20, cursor: "pointer" },
  planCardSelected: { border: `2px solid ${RED}`, background: RED_LIGHT },
  planIcon: { fontSize: 26 },
  planTitle: { marginTop: 10, fontSize: 18, fontWeight: 950, color: BLACK },
  planDescription: { marginTop: 6, color: "#666666", lineHeight: 1.5 },
  planCheck: { marginTop: 14, color: RED_DARK, fontWeight: 950 },
  paymentNotice: { display: "flex", gap: 12, alignItems: "flex-start", padding: 15, borderRadius: 12, background: RED_LIGHT, border: `1px solid ${RED}` },
  paymentNoticeIcon: { fontSize: 23 },
  paymentBottomActions: { display: "flex", gap: 10, flexWrap: "wrap" },
  receiptCard: { display: "flex", alignItems: "center", gap: 15, background: WHITE, border: `1px solid #DDDDDD`, borderRadius: 15, padding: 18 },
  receiptIcon: { fontSize: 28 },
  receiptContent: { flex: 1 },
  receiptTitle: { fontWeight: 950, color: BLACK },
  receiptMeta: { marginTop: 5, color: "#666666", fontSize: 13 },
  receiptButton: { border: `1px solid ${RED}`, background: RED, color: WHITE, borderRadius: 9, padding: "9px 12px", fontWeight: 900, cursor: "pointer" },
  emptyReceipt: { textAlign: "center", padding: 38, background: WHITE, border: `1px dashed #CCCCCC`, borderRadius: 15, color: "#666666" },
  emptyReceiptIcon: { fontSize: 34, marginBottom: 8 },

  adminLayout: { minHeight: "100vh", display: "flex", background: "#F7F7F7" },
  adminMain: { flex: 1, minWidth: 0 },
  adminTopbar: { minHeight: 86, padding: "16px 28px", background: WHITE, borderBottom: `1px solid #DDDDDD`, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20, position: "sticky", top: 0, zIndex: 10 },
  adminTopbarLabel: { fontSize: 11, color: RED, fontWeight: 950, letterSpacing: 1 },
  adminTopbarTitle: { margin: "4px 0 0", color: BLACK, fontSize: 24, fontWeight: 950 },
  adminBadge: { padding: "10px 15px", borderRadius: 999, background: RED, color: WHITE, fontWeight: 900, fontSize: 12, border: `1px solid ${RED}` },
  adminContent: { padding: 25 },
})

// ============================================================
// ANIMATIONS + STYLE GLOBAL
// ============================================================

if (typeof document !== "undefined") {
  // Réutiliser et actualiser la feuille de styles à chaque chargement/HMR.
  // Sans cela, le navigateur peut conserver l'ancienne feuille après modification.
  let style = document.getElementById(
    "jm-gestion-global-styles",
  ) as HTMLStyleElement | null

  if (!style) {
    style = document.createElement("style")
    style.id = "jm-gestion-global-styles"
    document.head.appendChild(style)
  }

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
      background: #F7F7F7;
      color: #111111;
    }

    ::selection {
      background: rgba(143,29,29,.92);
      color: #FFFFFF;
    }

    ::-webkit-scrollbar { width: 10px; height: 10px; }
    ::-webkit-scrollbar-track { background: #F7F7F7; }
    ::-webkit-scrollbar-thumb { background: #8F1D1D; border-radius: 999px; border: 2px solid #F7F7F7; }
    ::-webkit-scrollbar-thumb:hover { background: #5F0F0F; }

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
        3px solid rgba(29,101,216,.28);
      outline-offset: 2px;
    }



    /* =====================================================
       THÈMES VISUELS PAR ACTIVITÉ — JM GESTION
       Les sélecteurs sont limités à l'espace client.
       ===================================================== */

    .jm-theme-pharmacie { --jm-primary: #8F1D1D; --jm-accent: #8F1D1D; --jm-soft: #F4E2E2; }
    .jm-theme-pharmacie .jm-client-sidebar { background: #111111 !important; border-right-color: #333333 !important; }
    .jm-theme-pharmacie .jm-sidebar-dashboard-button { background: #8F1D1D !important; border-color: #8F1D1D !important; color: #FFFFFF !important; }
    .jm-theme-pharmacie .jm-sidebar-group-button { color: #FFFFFF !important; }
    .jm-theme-pharmacie .jm-client-sidebar button { border-color: rgba(255,255,255,.18); }
    .jm-theme-pharmacie .jm-client-sidebar button:hover { background: #2A2A2A !important; color: #FFFFFF !important; }
    .jm-theme-pharmacie .jm-client-sidebar .jm-sidebar-item-active:hover { background: #5F0F0F !important; color: #FFFFFF !important; }
    .jm-theme-pharmacie .jm-client-sidebar .jm-sidebar-item-active { background: #8F1D1D !important; color: #FFFFFF !important; }
    .jm-theme-pharmacie .jm-client-sidebar .jm-sidebar-item { background: transparent !important; color: #FFFFFF !important; }
    .jm-theme-pharmacie button:focus-visible { outline-color: rgba(143,29,29,.45) !important; }

    .jm-theme-ecole { --jm-primary: #8F1D1D; --jm-accent: #8F1D1D; --jm-soft: #F4E2E2; }
    .jm-theme-ecole .jm-client-sidebar { background: #111111 !important; border-right-color: #333333 !important; }
    .jm-theme-ecole .jm-sidebar-dashboard-button { background: #8F1D1D !important; border-color: #8F1D1D !important; color: #FFFFFF !important; }

    .jm-theme-restaurant, .jm-theme-terrasse { --jm-primary: #176B45; --jm-accent: #238653; --jm-soft: #E6F4EC; }
    .jm-theme-restaurant .jm-client-sidebar, .jm-theme-terrasse .jm-client-sidebar { background: #176B45 !important; border-right-color: #104B31 !important; }
    .jm-theme-restaurant .jm-sidebar-dashboard-button, .jm-theme-terrasse .jm-sidebar-dashboard-button { background: #238653 !important; border-color: #FFFFFF !important; color: #FFFFFF !important; }

    .jm-theme-guest-house, .jm-theme-salle-fete { --jm-primary: #704214; --jm-accent: #B58A36; --jm-soft: #F7EEDC; }
    .jm-theme-guest-house .jm-client-sidebar, .jm-theme-salle-fete .jm-client-sidebar { background: #42280D !important; border-right-color: #704214 !important; }
    .jm-theme-guest-house .jm-sidebar-dashboard-button, .jm-theme-salle-fete .jm-sidebar-dashboard-button { background: #704214 !important; border-color: #D4AF37 !important; color: #FFFFFF !important; }

    .jm-theme-boutique, .jm-theme-quincaillerie, .jm-theme-gestion-stock { --jm-primary: #344767; --jm-accent: #536D9A; --jm-soft: #E9EEF6; }
    .jm-theme-boutique .jm-client-sidebar, .jm-theme-quincaillerie .jm-client-sidebar, .jm-theme-gestion-stock .jm-client-sidebar { background: #202E46 !important; border-right-color: #344767 !important; }
    .jm-theme-boutique .jm-sidebar-dashboard-button, .jm-theme-quincaillerie .jm-sidebar-dashboard-button, .jm-theme-gestion-stock .jm-sidebar-dashboard-button { background: #344767 !important; border-color: #FFFFFF !important; color: #FFFFFF !important; }

    .jm-theme-salon, .jm-theme-cosmetique { --jm-primary: #087F8C; --jm-accent: #12A0A8; --jm-soft: #E2F5F5; }
    .jm-theme-salon .jm-client-sidebar, .jm-theme-cosmetique .jm-client-sidebar { background: #07545B !important; border-right-color: #087F8C !important; }
    .jm-theme-salon .jm-sidebar-dashboard-button, .jm-theme-cosmetique .jm-sidebar-dashboard-button { background: #087F8C !important; border-color: #FFFFFF !important; color: #FFFFFF !important; }

    .jm-theme-universite { --jm-primary: #173B70; --jm-accent: #2F65A8; --jm-soft: #E8EFF9; }
    .jm-theme-universite .jm-client-sidebar { background: #102746 !important; border-right-color: #173B70 !important; }
    .jm-theme-universite .jm-sidebar-dashboard-button { background: #173B70 !important; border-color: #FFFFFF !important; color: #FFFFFF !important; }

    .jm-theme-pharmacie .jm-client-sidebar,
    .jm-theme-ecole .jm-client-sidebar,
    .jm-theme-restaurant .jm-client-sidebar,
    .jm-theme-terrasse .jm-client-sidebar,
    .jm-theme-guest-house .jm-client-sidebar,
    .jm-theme-salle-fete .jm-client-sidebar,
    .jm-theme-boutique .jm-client-sidebar,
    .jm-theme-quincaillerie .jm-client-sidebar,
    .jm-theme-salon .jm-client-sidebar,
    .jm-theme-cosmetique .jm-client-sidebar,
    .jm-theme-universite .jm-client-sidebar { color: #FFFFFF !important; }

    /* DESIGN UNIQUE JM GESTION — identique pour toutes les activités */
    .jm-client-layout[class*="jm-theme-"] {
      --jm-primary: #102A73 !important;
      --jm-accent: #1D65D8 !important;
      --jm-soft: #E8EDFA !important;
      background: #F5F5F5 !important;
      color: #171717;
    }
    .jm-client-layout { background: #F5F5F5 !important; color: #171717; }
    .jm-client-layout .jm-client-sidebar { background: #09164A !important; color: #FFFFFF !important; border-right: 1px solid #102A73 !important; }
    .jm-client-layout .jm-sidebar-dashboard-button { background: #102A73 !important; color: #FFFFFF !important; border: 1px solid #102A73 !important; border-radius: 15px !important; box-shadow: 0 6px 16px rgba(16,42,115,.22); }
    .jm-client-layout .jm-sidebar-group-button { background: rgba(255,255,255,.045) !important; color: #FFFFFF !important; border: 1px solid rgba(255,255,255,.10) !important; border-radius: 17px !important; margin: 5px 0; padding: 13px 12px !important; }
    .jm-client-layout .jm-sidebar-item { color: #F1F1F1 !important; background: transparent !important; border: 1px solid transparent !important; border-radius: 13px !important; margin: 3px 0; padding: 12px !important; }
    .jm-client-layout .jm-sidebar-item-active { color: #FFFFFF !important; background: #102A73 !important; border: 1px solid #102A73 !important; border-radius: 15px !important; box-shadow: 0 5px 14px rgba(16,42,115,.22); }
    .jm-client-layout .jm-sidebar-group-button:hover, .jm-client-layout .jm-sidebar-item:hover { background: rgba(255,255,255,.13) !important; color: #FFFFFF !important; }
    .jm-client-layout .jm-sidebar-item-active:hover { background: #09164A !important; }
    .jm-client-layout .jm-client-topbar { background: linear-gradient(115deg, #09164A 0%, #102A73 72%, #453064 100%) !important; color: #FFFFFF !important; border: 0 !important; box-shadow: 0 10px 28px rgba(0,0,0,.12); }
    .jm-client-layout .jm-client-topbar h1 { color: #FFFFFF !important; }
    .jm-client-layout .jm-client-topbar small, .jm-client-layout .jm-client-topbar span { color: inherit; }
    .jm-client-layout .jm-client-content { background: #F5F5F5; }
    .jm-client-layout button:focus-visible { outline: 3px solid rgba(29,101,216,.28) !important; }
    .jm-client-layout input, .jm-client-layout select, .jm-client-layout textarea { border-radius: 10px; }
    .jm-client-layout table { border-collapse: separate; border-spacing: 0; }
    .jm-client-layout th { background: #E8EDFA; color: #171717; }
    .jm-client-layout td, .jm-client-layout th { border-color: #E1E1E1; }
    .jm-client-layout .jm-sidebar-item-active,
    .jm-client-layout .jm-sidebar-dashboard-button,
    .jm-client-layout .jm-primary-button,
    .jm-client-layout button[data-variant="primary"] {
      background-color: #102A73 !important;
      border-color: #102A73 !important;
      color: #FFFFFF !important;
    }
    .jm-client-layout .jm-client-content h2,
    .jm-client-layout .jm-client-content h3 { color: #171717; }
    .jm-client-layout .jm-client-content a { color: #102A73; }
    .jm-client-layout .jm-client-content input:focus,
    .jm-client-layout .jm-client-content select:focus,
    .jm-client-layout .jm-client-content textarea:focus {
      outline-color: rgba(29,101,216,.35);
      border-color: #102A73;
    }

    @media (max-width: 900px) {
      .jm-client-sidebar {
        width: 235px !important;
        min-width: 235px !important;
      }
      .jm-client-layout main,
      .jm-admin-layout main {
        width: 100%;
      }
      .publicFeatureGrid { grid-template-columns: repeat(2,minmax(0,1fr)); }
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
      .jm-client-layout, .jm-admin-layout { display: block !important; }
      .jm-client-sidebar { position: relative !important; width: 100% !important; min-width: 0 !important; height: auto !important; max-height: none !important; }
      .jm-client-layout main, .jm-admin-layout main { width: 100%; }
      .jm-client-layout .jm-client-topbar, .jm-admin-layout .jm-admin-topbar { padding: 14px 16px; }
      header { flex-wrap: wrap; }
      .publicNav { position: static !important; }
    }

    /* ===== IDENTITE VISUELLE JM GESTION ===== */
    .jm-client-layout {
      --jm-primary: #102A73;
      --jm-primary-hover: #1D65D8;
      --jm-primary-dark: #09164A;
      --jm-primary-light: #E8EDFA;
      background: #F2F4F8 !important;
      color: #171717 !important;
    }

    .jm-client-layout .jm-client-sidebar {
      background: #09164A !important;
      color: #FFFFFF !important;
      border-right: 1px solid #102A73 !important;
      box-shadow: 8px 0 28px rgba(0,0,0,.12) !important;
    }

    .jm-client-layout .jm-client-topbar {
      background: linear-gradient(115deg, #09164A 0%, #102A73 72%, #453064 100%) !important;
      color: #FFFFFF !important;
      border: 0 !important;
    }

    .jm-client-layout .jm-client-topbar,
    .jm-client-layout .jm-client-topbar * {
      color: #FFFFFF !important;
    }

    .jm-client-layout .jm-client-content {
      color: #171717 !important;
    }

    .jm-client-layout .jm-client-content h1,
    .jm-client-layout .jm-client-content h2,
    .jm-client-layout .jm-client-content h3 {
      color: #171717 !important;
    }

    .jm-client-layout .jm-client-content a {
      color: #102A73;
    }

    .jm-client-layout .jm-client-content table th {
      background: #E8EDFA !important;
      color: #171717 !important;
    }

    .jm-client-layout .jm-client-content button[class*="primary"],
    .jm-client-layout .jm-client-content .btn-primary {
      background: #102A73 !important;
      border-color: #102A73 !important;
      color: #FFFFFF !important;
    }

    .jm-client-layout .jm-client-content input:focus,
    .jm-client-layout .jm-client-content select:focus,
    .jm-client-layout .jm-client-content textarea:focus {
      border-color: #102A73 !important;
      outline-color: #102A73 !important;
    }

    /* ===== MENU MOBILE JM GESTION ===== */
    .jm-mobile-menu-toggle {
      display: none !important;
    }
      .jm-client-layout .jm-phone-menu-toggle {
  position: fixed !important;
  top: 10px !important;
  left: 10px !important;
  z-index: 1300 !important;
  display: inline-flex !important;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 42px;
  padding: 9px 13px;
  color: #FFFFFF !important;
  background: #102A73 !important;
  border: 1px solid rgba(255,255,255,.2) !important;
  border-radius: 12px !important;
  cursor: pointer;
}

    .jm-mobile-sidebar-backdrop {
      display: none;
    }

    @media (max-width: 650px) {
      .jm-client-layout {
        display: block !important;
      }

      .jm-client-layout .jm-client-sidebar {
        position: fixed !important;
        inset: 0 auto 0 0 !important;
        z-index: 1200 !important;
        width: min(310px, 86vw) !important;
        min-width: 0 !important;
        height: 100dvh !important;
        max-height: 100dvh !important;
        overflow-y: auto !important;
        transform: translateX(-105%);
        transition: transform .25s ease, visibility .25s ease;
        visibility: hidden;
      }

      .jm-client-layout .jm-client-sidebar.is-open {
        transform: translateX(0);
        visibility: visible;
      }

      .jm-client-layout .jm-mobile-sidebar-backdrop {
        display: block !important;
        position: fixed !important;
        inset: 0 !important;
        z-index: 1190 !important;
        width: 100% !important;
        height: 100% !important;
        background: rgba(0,0,0,.58) !important;
        border: 0 !important;
        padding: 0 !important;
      }

      .jm-client-layout .jm-mobile-menu-toggle {
              position: fixed !important;
        top: 10px !important;
        left: 10px !important;
        z-index: 1300 !important;
        display: inline-flex !important;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 42px;
        padding: 9px 13px;
        color: #FFFFFF !important;
        background: #102A73 !important;
        border: 1px solid rgba(255,255,255,.2) !important;
        border-radius: 12px !important;
        cursor: pointer;
      }

          .jm-client-layout .jm-client-topbar {
        display: none !important;
      }
    }
  `

  if (!style.isConnected) document.head.appendChild(style)
}
