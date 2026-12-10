
import { useCallback, useEffect, useState } from "react"
import { supabase } from "./lib/supabaseClient"

type RestaurantProps = {
  establishmentId: string
  onBack: () => void
}

type CommandeDuJour = {
  id: string
  total: number
  montant_paye: number
  devise: "CDF" | "USD"
  statut: string
  date_commande: string
}

type StatistiquesRestaurant = {
  plats: number
  tables: number
  tablesOccupees: number
  commandes: number
  commandesEnAttente: number
  commandesEnPreparation: number
  encaisseCDF: number
  encaisseUSD: number
  chiffreAffairesCDF: number
  chiffreAffairesUSD: number
}

const ROUGE = "#b91c1c"
const NOIR = "#111827"
const GRIS = "#6b7280"
const BORDURE = "#e5e7eb"

const STATISTIQUES_VIDES: StatistiquesRestaurant = {
  plats: 0,
  tables: 0,
  tablesOccupees: 0,
  commandes: 0,
  commandesEnAttente: 0,
  commandesEnPreparation: 0,
  encaisseCDF: 0,
  encaisseUSD: 0,
  chiffreAffairesCDF: 0,
  chiffreAffairesUSD: 0,
}

function debutJourneeLocale(): {
  debut: string
  fin: string
} {
  const maintenant = new Date()
  const debut = new Date(maintenant)
  debut.setHours(0, 0, 0, 0)

  const fin = new Date(debut)
  fin.setDate(fin.getDate() + 1)

  return {
    debut: debut.toISOString(),
    fin: fin.toISOString(),
  }
}

function montant(valeur: number, devise: "CDF" | "USD") {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(valeur) + " " + devise
}

function CarteStatistique({
  titre,
  valeur,
  detail,
}: {
  titre: string
  valeur: string
  detail: string
}) {
  return (
    <div
      style={{
        background: "#ffffff",
        border: `1px solid ${BORDURE}`,
        borderRadius: 14,
        padding: 20,
        minWidth: 0,
        boxShadow: "0 2px 8px rgba(0,0,0,0.035)",
      }}
    >
      <div style={{ color: GRIS, fontSize: 13, marginBottom: 10 }}>
        {titre}
      </div>
      <div
        style={{
          color: NOIR,
          fontSize: 25,
          fontWeight: 800,
          overflowWrap: "anywhere",
        }}
      >
        {valeur}
      </div>
      <div style={{ color: GRIS, fontSize: 12, marginTop: 8 }}>
        {detail}
      </div>
    </div>
  )
}

export default function Restaurant({
  establishmentId,
  onBack,
}: RestaurantProps) {
  const [stats, setStats] =
    useState<StatistiquesRestaurant>(STATISTIQUES_VIDES)
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState("")
  const [actualisation, setActualisation] = useState(0)

  const chargerStatistiques = useCallback(async () => {
    if (!establishmentId) {
      setErreur("L'identifiant de l'établissement est manquant.")
      setChargement(false)
      return
    }

    setChargement(true)
    setErreur("")

    try {
      const { debut, fin } = debutJourneeLocale()

      const [
        resultatPlats,
        resultatTables,
        resultatTablesOccupees,
        resultatCommandes,
      ] = await Promise.all([
        supabase
          .from("restaurant_menu")
          .select("id", { count: "exact", head: true })
          .eq("etablissement_id", establishmentId)
          .eq("disponible", true),

        supabase
          .from("restaurant_tables")
          .select("id", { count: "exact", head: true })
          .eq("etablissement_id", establishmentId)
          .eq("actif", true),

        supabase
          .from("restaurant_tables")
          .select("id", { count: "exact", head: true })
          .eq("etablissement_id", establishmentId)
          .eq("actif", true)
          .eq("statut", "occupee"),

        supabase
          .from("restaurant_commandes")
          .select(
            "id, total, montant_paye, devise, statut, date_commande",
          )
          .eq("etablissement_id", establishmentId)
          .gte("date_commande", debut)
          .lt("date_commande", fin)
          .order("date_commande", { ascending: false }),
      ])

      const erreurs = [
        resultatPlats.error,
        resultatTables.error,
        resultatTablesOccupees.error,
        resultatCommandes.error,
      ].filter(Boolean)

      if (erreurs.length > 0) {
        throw new Error(
          erreurs.map((e) => e?.message).join(" | "),
        )
      }

      const commandes =
        (resultatCommandes.data ?? []) as CommandeDuJour[]

      const nouvellesStats: StatistiquesRestaurant = {
        ...STATISTIQUES_VIDES,
        plats: resultatPlats.count ?? 0,
        tables: resultatTables.count ?? 0,
        tablesOccupees: resultatTablesOccupees.count ?? 0,
        commandes: commandes.length,
        commandesEnAttente: commandes.filter(
          (c) => c.statut === "en_attente",
        ).length,
        commandesEnPreparation: commandes.filter(
          (c) => c.statut === "en_preparation",
        ).length,
      }

      for (const commande of commandes) {
        const devise = commande.devise
        const total = Number(commande.total) || 0
        const paye = Number(commande.montant_paye) || 0

        if (devise === "CDF") {
          nouvellesStats.chiffreAffairesCDF += total
          nouvellesStats.encaisseCDF += paye
        } else if (devise === "USD") {
          nouvellesStats.chiffreAffairesUSD += total
          nouvellesStats.encaisseUSD += paye
        }
      }

      setStats(nouvellesStats)
    } catch (e) {
      console.error("Erreur de chargement du Restaurant :", e)
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les statistiques du restaurant.",
      )
    } finally {
      setChargement(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void chargerStatistiques()
  }, [chargerStatistiques, actualisation])

  const modules = [
    {
      numero: "01",
      titre: "Menu et catégories",
      description: "Plats, boissons, desserts et tarifs.",
    },
    {
      numero: "02",
      titre: "Tables et réservations",
      description: "Organisation des tables et réservations.",
    },
    {
      numero: "03",
      titre: "Commandes",
      description: "Commandes sur place, à emporter et livraison.",
    },
    {
      numero: "04",
      titre: "Cuisine",
      description: "Préparation et suivi des commandes.",
    },
    {
      numero: "05",
      titre: "Caisse et paiements",
      description: "Encaissements, soldes et modes de paiement.",
    },
    {
      numero: "06",
      titre: "Recettes et ingrédients",
      description: "Recettes des plats et gestion du stock consommé.",
    },
    {
      numero: "07",
      titre: "Dépenses",
      description: "Suivi des dépenses du restaurant.",
    },
    {
      numero: "08",
      titre: "Rapports",
      description: "Ventes, encaissements et résultats par devise.",
    },
  ]

  return (
    <div
      style={{
        minHeight: "100%",
        background: "#f9fafb",
        padding: 24,
        color: NOIR,
        fontFamily: "inherit",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 16,
          marginBottom: 28,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: 14,
              background: "#fef2f2",
              color: ROUGE,
              display: "grid",
              placeItems: "center",
              fontSize: 28,
            }}
          >
            🍽️
          </div>

          <div>
            <div
              style={{
                fontSize: 12,
                color: ROUGE,
                fontWeight: 800,
                letterSpacing: 1,
                marginBottom: 5,
              }}
            >
              JM GESTION
            </div>
            <h1
              style={{
                margin: 0,
                fontSize: 27,
                fontWeight: 800,
              }}
            >
              Gestion du restaurant
            </h1>
            <p style={{ margin: "6px 0 0", color: GRIS, fontSize: 13 }}>
              Tableau de bord et suivi de l'activité quotidienne
            </p>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            onClick={() => setActualisation((n) => n + 1)}
            disabled={chargement}
            style={{
              padding: "11px 16px",
              background: "#ffffff",
              border: `1px solid ${BORDURE}`,
              borderRadius: 9,
              cursor: chargement ? "wait" : "pointer",
              fontWeight: 700,
            }}
          >
            {chargement ? "Chargement..." : "↻ Actualiser"}
          </button>

          <button
            onClick={onBack}
            style={{
              padding: "11px 16px",
              background: ROUGE,
              color: "#ffffff",
              border: "none",
              borderRadius: 9,
              cursor: "pointer",
              fontWeight: 700,
            }}
          >
            ← Retour
          </button>
        </div>
      </div>

      {erreur && (
        <div
          role="alert"
          style={{
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
            borderRadius: 10,
            padding: 16,
            marginBottom: 20,
            overflowWrap: "anywhere",
          }}
        >
          <strong>Erreur de chargement</strong>
          <p style={{ margin: "6px 0 0" }}>{erreur}</p>
          <p style={{ margin: "6px 0 0", fontSize: 13 }}>
            Vérifie les tables Supabase et les autorisations d'accès.
          </p>
        </div>
      )}

      <div style={{ marginBottom: 16 }}>
        <h2 style={{ fontSize: 18, margin: "0 0 5px" }}>
          Vue d'ensemble
        </h2>
        <p style={{ color: GRIS, fontSize: 13, margin: 0 }}>
          Activité du jour :{" "}
          {new Date().toLocaleDateString("fr-FR", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 16,
          marginBottom: 28,
        }}
      >
        <CarteStatistique
          titre="Plats disponibles"
          valeur={chargement ? "…" : String(stats.plats)}
          detail="Articles actifs du menu"
        />
        <CarteStatistique
          titre="Tables"
          valeur={chargement ? "…" : String(stats.tables)}
          detail={`${stats.tablesOccupees} table(s) occupée(s)`}
        />
        <CarteStatistique
          titre="Commandes du jour"
          valeur={chargement ? "…" : String(stats.commandes)}
          detail={`${stats.commandesEnAttente} en attente`}
        />
        <CarteStatistique
          titre="En préparation"
          valeur={chargement ? "…" : String(stats.commandesEnPreparation)}
          detail="Commandes à préparer"
        />
      </div>

      <h2 style={{ fontSize: 18, margin: "0 0 14px" }}>
        Chiffres du jour
      </h2>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
          gap: 16,
          marginBottom: 30,
        }}
      >
        <div
          style={{
            background: "#ffffff",
            border: `1px solid ${BORDURE}`,
            borderRadius: 14,
            padding: 20,
          }}
        >
          <div style={{ color: GRIS, fontSize: 13 }}>
            Ventes en CDF
          </div>
          <div style={{ fontSize: 23, fontWeight: 800, marginTop: 8 }}>
            {chargement ? "…" : montant(stats.chiffreAffairesCDF, "CDF")}
          </div>
          <div style={{ color: GRIS, fontSize: 12, marginTop: 12 }}>
            Encaissé :{" "}
            {chargement ? "…" : montant(stats.encaisseCDF, "CDF")}
          </div>
        </div>

        <div
          style={{
            background: "#ffffff",
            border: `1px solid ${BORDURE}`,
            borderRadius: 14,
            padding: 20,
          }}
        >
          <div style={{ color: GRIS, fontSize: 13 }}>
            Ventes en USD
          </div>
          <div style={{ fontSize: 23, fontWeight: 800, marginTop: 8 }}>
            {chargement ? "…" : montant(stats.chiffreAffairesUSD, "USD")}
          </div>
          <div style={{ color: GRIS, fontSize: 12, marginTop: 12 }}>
            Encaissé :{" "}
            {chargement ? "…" : montant(stats.encaisseUSD, "USD")}
          </div>
        </div>
      </div>

      <h2 style={{ fontSize: 18, margin: "0 0 14px" }}>
        Modules du restaurant
      </h2>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
          gap: 16,
        }}
      >
        {modules.map((module) => (
          <div
            key={module.numero}
            style={{
              background: "#ffffff",
              border: `1px solid ${BORDURE}`,
              borderRadius: 12,
              padding: 18,
              display: "flex",
              gap: 14,
              alignItems: "flex-start",
            }}
          >
            <div
              style={{
                background: "#fef2f2",
                color: ROUGE,
                borderRadius: 9,
                minWidth: 40,
                height: 40,
                display: "grid",
                placeItems: "center",
                fontWeight: 800,
                fontSize: 13,
              }}
            >
              {module.numero}
            </div>

            <div>
              <h3 style={{ margin: "2px 0 7px", fontSize: 15 }}>
                {module.titre}
              </h3>
              <p
                style={{
                  margin: 0,
                  color: GRIS,
                  fontSize: 13,
                  lineHeight: 1.6,
                }}
              >
                {module.description}
              </p>
              <div
                style={{
                  color: ROUGE,
                  fontSize: 11,
                  fontWeight: 700,
                  marginTop: 10,
                }}
              >
                MODULE À DÉVELOPPER
              </div>
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          marginTop: 28,
          padding: 16,
          background: "#ffffff",
          border: `1px solid ${BORDURE}`,
          borderRadius: 12,
          color: GRIS,
          fontSize: 12,
          lineHeight: 1.7,
        }}
      >
        Les statistiques sont filtrées par établissement. Les ventes en CDF
        et en USD restent séparées. Les modules listés ci-dessus seront
        connectés progressivement aux fonctionnalités de gestion.
      </div>
    </div>
  )
}
