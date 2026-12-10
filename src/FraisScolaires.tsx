
import React, { useEffect, useMemo, useState } from "react"
import { supabase } from "./lib/supabaseClient"
import { getActivityTheme } from "./activityTheme"

type Props = {
  establishmentId: string
  onBack: () => void
}

type Frequence =
  | "Mensuelle"
  | "Par période"
  | "Par semestre"
  | "Annuelle"
  | "Ponctuelle"

type Frais = {
  id: string
  establishment_id: string
  nom: string
  description: string | null
  categorie: string
  periode: string
  frequence: string | null
  montant: number | string
  devise: string
  niveau: string | null
  obligatoire: boolean | null
  actif: boolean | null
  created_at?: string | null
}

const categories = [
  "Scolarité",
  "Frais mensuels",
  "Inscription",
  "Réinscription",
  "Examen",
  "Bulletin",
  "Frais de l'État",
  "Tenue scolaire",
  "Matériel scolaire",
  "Transport",
  "Cantine",
  "Construction",
  "Activité scolaire",
  "Autre",
]

const frequences: Frequence[] = [
  "Mensuelle",
  "Par période",
  "Par semestre",
  "Annuelle",
  "Ponctuelle",
]

const periodes = [
  "Toute l'année",
  "Septembre",
  "Octobre",
  "Novembre",
  "Décembre",
  "Janvier",
  "Février",
  "Mars",
  "Avril",
  "Mai",
  "Juin",
  "Juillet",
  "Août",
  "Ponctuel",
]

const niveaux = [
  "Tous les niveaux",
  "Maternelle",
  "Primaire",
  "Secondaire",
  "Humanités",
  "Autre",
]

const emptyForm = {
  nom: "",
  description: "",
  categorie: "Frais mensuels",
  frequence: "Mensuelle" as Frequence,
  periode: "Toute l'année",
  montant: "",
  devise: "CDF",
  niveau: "Tous les niveaux",
  obligatoire: true,
  actif: true,
}

const couleursFrequence: Record<
  string,
  { background: string; color: string }
> = {
  Mensuelle: { background: "#fee2e2", color: "#991b1b" },
  "Par période": { background: "#ffedd5", color: "#9a3412" },
  "Par semestre": { background: "#ede9fe", color: "#5b21b6" },
  Annuelle: { background: "#e0e7ff", color: "#3730a3" },
  Ponctuelle: { background: "#f1f5f9", color: "#475569" },
}

/**
 * Propose une fréquence adaptée à la nature du frais.
 * Cette fonction ne modifie jamais automatiquement la base de données.
 */
function frequenceSuggeree(
  categorie: string,
  nom: string,
): Frequence {
  const texte = `${categorie} ${nom}`.toLowerCase()

  if (
    categorie === "Bulletin" ||
    texte.includes("bulletin")
  ) {
    return "Par période"
  }

  if (
    categorie === "Transport" ||
    texte.includes("transport") ||
    texte.includes("minerval")
  ) {
    return "Mensuelle"
  }

  if (
    categorie === "Inscription" ||
    categorie === "Réinscription" ||
    texte.includes("inscription")
  ) {
    return "Ponctuelle"
  }

  return "Ponctuelle"
}

/**
 * Compatibilité avec les anciennes fréquences.
 */
function normaliserFrequence(value: string | null): Frequence | null {
  if (!value) return null

  const valeur = value.trim().toLowerCase()

  if (valeur === "mensuelle") return "Mensuelle"
  if (valeur === "par période" || valeur === "par periode") {
    return "Par période"
  }
  if (valeur === "par semestre") return "Par semestre"
  if (valeur === "annuelle") return "Annuelle"
  if (valeur === "ponctuelle") return "Ponctuelle"

  // Ancienne configuration : trimestrielle = 3 périodes scolaires.
  if (valeur === "trimestrielle") return "Par période"

  return null
}

export default function FraisScolaires({
  establishmentId,
  onBack,
}: Props) {
  const theme = getActivityTheme("ecole")

  const [frais, setFrais] = useState<Frais[]>([])
  const [form, setForm] = useState({ ...emptyForm })

  const [editingId, setEditingId] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [filterCategorie, setFilterCategorie] = useState("Toutes")
  const [filterDevise, setFilterDevise] = useState("Toutes")
  const [filterStatut, setFilterStatut] = useState("Tous")
  const [filterFrequence, setFilterFrequence] = useState("Toutes")

  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  useEffect(() => {
    if (!establishmentId) {
      setFrais([])
      setError("Identifiant de l'établissement introuvable.")
      setLoading(false)
      return
    }

    void chargerFrais()
  }, [establishmentId])

  async function chargerFrais() {
    setLoading(true)
    setError("")

    try {
      const { data, error } = await supabase
        .from("frais_scolaires")
        .select(`
          id,
          establishment_id,
          nom,
          description,
          categorie,
          periode,
          frequence,
          montant,
          devise,
          niveau,
          obligatoire,
          actif,
          created_at
        `)
        .eq("establishment_id", establishmentId)
        .order("categorie", { ascending: true })
        .order("nom", { ascending: true })

      if (error) throw error

      const donnees: Frais[] = (data || []).map((item) => ({
        id: item.id,
        establishment_id: item.establishment_id,
        nom: item.nom,
        description: item.description ?? null,
        categorie: item.categorie || "Autre",
        periode: item.periode || "Toute l'année",
        frequence: item.frequence ?? null,
        montant: Number(item.montant) || 0,
        devise: item.devise || "CDF",
        niveau: item.niveau ?? null,
        obligatoire: item.obligatoire ?? false,
        actif: item.actif ?? true,
        created_at: item.created_at ?? null,
      }))

      setFrais(donnees)
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les frais scolaires.",
      )
    } finally {
      setLoading(false)
    }
  }

  function ouvrirNouveau() {
    setEditingId(null)
    setForm({ ...emptyForm })
    setShowForm(true)
    setError("")
    setSuccess("")
  }

  function modifier(item: Frais) {
    setEditingId(item.id)

    const frequence =
      normaliserFrequence(item.frequence) ||
      frequenceSuggeree(item.categorie, item.nom)

    setForm({
      nom: item.nom,
      description: item.description || "",
      categorie: item.categorie || "Autre",
      frequence,
      periode: item.periode || "Toute l'année",
      montant: String(item.montant),
      devise: item.devise || "CDF",
      niveau: item.niveau || "Tous les niveaux",
      obligatoire: item.obligatoire ?? false,
      actif: item.actif ?? true,
    })

    setShowForm(true)
    setError("")
    setSuccess("")

    if (!item.frequence) {
      setSuccess(
        `Fréquence proposée : ${frequence}. Vérifiez-la avant d'enregistrer.`,
      )
    }
  }

  function fermerFormulaire() {
    setShowForm(false)
    setEditingId(null)
    setForm({ ...emptyForm })
    setError("")
  }

  function changerCategorie(categorie: string) {
    setForm((ancien) => ({
      ...ancien,
      categorie,
      frequence: frequenceSuggeree(categorie, ancien.nom),
    }))
  }

  async function enregistrer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError("")
    setSuccess("")

    if (!establishmentId) {
      setError("Identifiant de l'établissement introuvable.")
      return
    }

    if (!form.nom.trim()) {
      setError("Le nom du frais est obligatoire.")
      return
    }

    if (!form.montant.trim()) {
      setError("Veuillez saisir le montant du frais.")
      return
    }

    const montant = Number(form.montant)

    if (!Number.isFinite(montant) || montant <= 0) {
      setError("Le montant doit être supérieur à zéro.")
      return
    }

    if (!["CDF", "USD"].includes(form.devise)) {
      setError("Veuillez sélectionner une devise valide.")
      return
    }

    if (!frequences.includes(form.frequence)) {
      setError("Veuillez sélectionner une fréquence valide.")
      return
    }

    setSaving(true)

    try {
      const payload = {
        establishment_id: establishmentId,
        nom: form.nom.trim(),
        description: form.description.trim() || null,
        categorie: form.categorie,
        frequence: form.frequence,
        periode: form.periode,
        montant,
        devise: form.devise,
        niveau:
          form.niveau === "Tous les niveaux"
            ? null
            : form.niveau,
        obligatoire: form.obligatoire,
        actif: form.actif,
      }

      if (editingId) {
        const { error } = await supabase
          .from("frais_scolaires")
          .update(payload)
          .eq("id", editingId)
          .eq("establishment_id", establishmentId)

        if (error) throw error
      } else {
        const { error } = await supabase
          .from("frais_scolaires")
          .insert(payload)

        if (error) throw error
      }

      await chargerFrais()

      setShowForm(false)
      setEditingId(null)
      setForm({ ...emptyForm })

      setSuccess(
        editingId
          ? "Le frais scolaire a été modifié avec succès."
          : "Le frais scolaire a été ajouté avec succès.",
      )
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer ce frais.",
      )
    } finally {
      setSaving(false)
    }
  }

  /**
   * Protection de l'historique :
   * on désactive le frais au lieu de le supprimer physiquement.
   */
  async function changerStatut(item: Frais) {
    setError("")
    setSuccess("")

    try {
      const { error } = await supabase
        .from("frais_scolaires")
        .update({
          actif: !(item.actif ?? false),
        })
        .eq("id", item.id)
        .eq("establishment_id", establishmentId)

      if (error) throw error

      await chargerFrais()

      setSuccess(
        item.actif
          ? "Le frais a été désactivé. Son historique est conservé."
          : "Le frais a été réactivé.",
      )
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de modifier le statut du frais.",
      )
    }
  }

  const fraisFiltres = useMemo(() => {
    const recherche = search.trim().toLowerCase()

    return frais.filter((item) => {
      const correspondRecherche =
        !recherche ||
        item.nom.toLowerCase().includes(recherche) ||
        (item.description || "").toLowerCase().includes(recherche)

      const correspondCategorie =
        filterCategorie === "Toutes" ||
        item.categorie === filterCategorie

      const correspondDevise =
        filterDevise === "Toutes" ||
        item.devise === filterDevise

      const correspondFrequence =
        filterFrequence === "Toutes" ||
        (filterFrequence === "À définir"
          ? !item.frequence
          : normaliserFrequence(item.frequence) === filterFrequence)

      const actif = item.actif ?? true

      const correspondStatut =
        filterStatut === "Tous" ||
        (filterStatut === "Actifs" && actif) ||
        (filterStatut === "Inactifs" && !actif)

      return (
        correspondRecherche &&
        correspondCategorie &&
        correspondDevise &&
        correspondFrequence &&
        correspondStatut
      )
    })
  }, [
    frais,
    search,
    filterCategorie,
    filterDevise,
    filterStatut,
    filterFrequence,
  ])

  const statistiques = useMemo(() => {
    const actifs = frais.filter((f) => f.actif ?? true)

    const somme = (liste: Frais[], devise: string) =>
      liste
        .filter((f) => f.devise === devise)
        .reduce((total, f) => total + Number(f.montant || 0), 0)

    const fraisEtat = actifs.filter(
      (f) => f.categorie === "Frais de l'État",
    )

    const frequencesNormalisees = actifs.map((f) =>
      normaliserFrequence(f.frequence),
    )

    return {
      total: frais.length,
      actifs: actifs.length,
      totalCDF: somme(actifs, "CDF"),
      totalUSD: somme(actifs, "USD"),
      fraisEtat: fraisEtat.length,
      totalEtatCDF: somme(fraisEtat, "CDF"),
      totalEtatUSD: somme(fraisEtat, "USD"),
      mensuels: frequencesNormalisees.filter((f) => f === "Mensuelle").length,
      parPeriode: frequencesNormalisees.filter((f) => f === "Par période").length,
      parSemestre: frequencesNormalisees.filter((f) => f === "Par semestre").length,
      annuels: frequencesNormalisees.filter((f) => f === "Annuelle").length,
      ponctuels: frequencesNormalisees.filter((f) => f === "Ponctuelle").length,
      aDefinir: frais.filter((f) => !normaliserFrequence(f.frequence)).length,
    }
  }, [frais])

  function formatMontant(montant: number | string, devise: string) {
    return `${Number(montant).toLocaleString("fr-FR")} ${devise}`
  }

  function couleurCategorie(categorie: string) {
    if (categorie === "Frais de l'État") {
      return { background: "#fef3c7", color: "#92400e" }
    }

    if (categorie === "Frais mensuels") {
      return { background: "#fee2e2", color: "#991b1b" }
    }

    if (categorie === "Scolarité") {
      return { background: "#dcfce7", color: "#166534" }
    }

    if (categorie === "Bulletin") {
      return { background: "#ffedd5", color: "#9a3412" }
    }

    return { background: "#f1f5f9", color: "#475569" }
  }

  if (loading) {
    return (
      <div style={{
        minHeight: "100vh",
        background: theme.background,
        padding: 30,
        color: theme.text,
      }}>
        Chargement des frais scolaires...
      </div>
    )
  }

  return (
    <div style={{
      minHeight: "100vh",
      background: theme.background,
      padding: 24,
      color: theme.text,
    }}>
      <div style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 15,
        flexWrap: "wrap",
        marginBottom: 25,
      }}>
        <div>
          <button
            type="button"
            onClick={onBack}
            style={{
              border: "none",
              background: "transparent",
              color: theme.primary,
              cursor: "pointer",
              fontWeight: 700,
              marginBottom: 8,
            }}
          >
            ← Retour au tableau de bord
          </button>

          <h1 style={{ margin: 0, fontSize: 28 }}>
            💰 Frais scolaires
          </h1>

          <p style={{ margin: "7px 0 0", color: theme.muted }}>
            Configurez les frais, leur fréquence et les montants à payer.
          </p>
        </div>

        <button
          type="button"
          onClick={ouvrirNouveau}
          style={{
            border: "none",
            borderRadius: 10,
            padding: "12px 18px",
            background: theme.primary,
            color: "white",
            cursor: "pointer",
            fontWeight: 700,
            boxShadow: "0 5px 14px rgba(143,29,29,0.18)",
          }}
        >
          + Ajouter un frais
        </button>
      </div>

      {error && <div style={messageError}>{error}</div>}
      {success && <div style={messageSuccess}>{success}</div>}

      {statistiques.aDefinir > 0 && (
        <div style={warningBox}>
          <strong>Attention :</strong> {statistiques.aDefinir} ancien(s) frais
          n'ont pas encore de fréquence définie. Modifiez-les pour choisir
          leur fréquence avant de les utiliser dans les calculs périodiques.
          Les données existantes ne sont pas modifiées automatiquement.
        </div>
      )}

      <div style={infoBox}>
        <strong>Organisation des échéances scolaires</strong>
        <ul style={{ margin: "9px 0 0", paddingLeft: 20 }}>
          <li>Minerval : paiement mensuel.</li>
          <li>Transport scolaire : paiement mensuel.</li>
          <li>Bulletin : 3 périodes scolaires ou 2 semestres, selon la fréquence choisie.</li>
          <li>Inscription et réinscription : paiement ponctuel.</li>
        </ul>
      </div>

      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
        gap: 15,
        marginBottom: 24,
      }}>
        <StatCard title="Frais enregistrés" value={String(statistiques.total)} icon="📋" theme={theme} />
        <StatCard title="Frais actifs" value={String(statistiques.actifs)} icon="✅" theme={theme} />
        <StatCard title="Mensuels" value={String(statistiques.mensuels)} icon="📅" theme={theme} />
        <StatCard title="Par période" value={String(statistiques.parPeriode)} icon="🗓️" theme={theme} />
        <StatCard title="Par semestre" value={String(statistiques.parSemestre)} icon="📚" theme={theme} />
        <StatCard title="Annuels" value={String(statistiques.annuels)} icon="📆" theme={theme} />
        <StatCard title="Ponctuels" value={String(statistiques.ponctuels)} icon="🧾" theme={theme} />
        <StatCard title="Frais de l'État" value={String(statistiques.fraisEtat)} icon="🏛️" theme={theme} />
        <StatCard title="Total CDF actif" value={formatMontant(statistiques.totalCDF, "CDF")} icon="🇨🇩" theme={theme} />
        <StatCard title="Total USD actif" value={formatMontant(statistiques.totalUSD, "USD")} icon="💵" theme={theme} />
      </div>

      <div style={panelStyle(theme)}>
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 12,
        }}>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔎 Rechercher un frais..."
            style={inputStyle}
          />

          <select
            value={filterCategorie}
            onChange={(e) => setFilterCategorie(e.target.value)}
            style={inputStyle}
          >
            <option value="Toutes">Toutes les catégories</option>
            {categories.map((categorie) => (
              <option key={categorie} value={categorie}>{categorie}</option>
            ))}
          </select>

          <select
            value={filterFrequence}
            onChange={(e) => setFilterFrequence(e.target.value)}
            style={inputStyle}
          >
            <option value="Toutes">Toutes les fréquences</option>
            {frequences.map((frequence) => (
              <option key={frequence} value={frequence}>{frequence}</option>
            ))}
            <option value="À définir">Fréquence à définir</option>
          </select>

          <select
            value={filterDevise}
            onChange={(e) => setFilterDevise(e.target.value)}
            style={inputStyle}
          >
            <option value="Toutes">Toutes les devises</option>
            <option value="CDF">CDF</option>
            <option value="USD">USD</option>
          </select>

          <select
            value={filterStatut}
            onChange={(e) => setFilterStatut(e.target.value)}
            style={inputStyle}
          >
            <option value="Tous">Tous les statuts</option>
            <option value="Actifs">Actifs</option>
            <option value="Inactifs">Inactifs</option>
          </select>
        </div>
      </div>

      <div style={{
        ...panelStyle(theme),
        padding: 0,
        overflow: "hidden",
      }}>
        <div style={{
          padding: "15px 18px",
          borderBottom: `1px solid ${theme.border}`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
        }}>
          <strong>Liste des frais scolaires</strong>
          <span style={{ color: theme.muted, fontSize: 13 }}>
            {fraisFiltres.length} résultat(s)
          </span>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table style={{
            width: "100%",
            borderCollapse: "collapse",
            minWidth: 1100,
          }}>
            <thead>
              <tr style={{ background: theme.primary, color: "white" }}>
                <th style={thStyle}>Frais</th>
                <th style={thStyle}>Catégorie</th>
                <th style={thStyle}>Fréquence</th>
                <th style={thStyle}>Période</th>
                <th style={thStyle}>Niveau</th>
                <th style={thStyle}>Montant</th>
                <th style={thStyle}>Obligatoire</th>
                <th style={thStyle}>Statut</th>
                <th style={thStyle}>Actions</th>
              </tr>
            </thead>

            <tbody>
              {fraisFiltres.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{
                    padding: 40,
                    textAlign: "center",
                    color: theme.muted,
                  }}>
                    Aucun frais trouvé.
                  </td>
                </tr>
              ) : fraisFiltres.map((item) => {
                const categorieStyle = couleurCategorie(item.categorie)
                const frequenceNormalisee = normaliserFrequence(item.frequence)
                const frequenceStyle = couleursFrequence[
                  frequenceNormalisee || ""
                ] || { background: "#fef3c7", color: "#92400e" }

                const actif = item.actif ?? true

                return (
                  <tr key={item.id}>
                    <td style={tdStyle}>
                      <div style={{ fontWeight: 700 }}>{item.nom}</div>
                      {item.description && (
                        <div style={{
                          fontSize: 12,
                          color: theme.muted,
                          marginTop: 4,
                        }}>
                          {item.description}
                        </div>
                      )}
                    </td>

                    <td style={tdStyle}>
                      <span style={{
                        ...badgeStyle,
                        background: categorieStyle.background,
                        color: categorieStyle.color,
                      }}>
                        {item.categorie}
                      </span>
                    </td>

                    <td style={tdStyle}>
                      <span style={{
                        ...badgeStyle,
                        background: frequenceStyle.background,
                        color: frequenceStyle.color,
                      }}>
                        {frequenceNormalisee || "À définir"}
                      </span>
                    </td>

                    <td style={tdStyle}>
                      {item.periode || "Toute l'année"}
                    </td>

                    <td style={tdStyle}>
                      {item.niveau || "Tous les niveaux"}
                    </td>

                    <td style={{
                      ...tdStyle,
                      fontWeight: 800,
                      whiteSpace: "nowrap",
                    }}>
                      {formatMontant(item.montant, item.devise)}
                    </td>

                    <td style={tdStyle}>
                      {item.obligatoire ? (
                        <span style={{ color: "#166534", fontWeight: 700 }}>Oui</span>
                      ) : (
                        <span style={{ color: theme.muted }}>Non</span>
                      )}
                    </td>

                    <td style={tdStyle}>
                      <button
                        type="button"
                        onClick={() => void changerStatut(item)}
                        style={{
                          border: "none",
                          borderRadius: 20,
                          padding: "6px 11px",
                          cursor: "pointer",
                          fontWeight: 700,
                          background: actif ? "#dcfce7" : "#fee2e2",
                          color: actif ? "#166534" : "#991b1b",
                        }}
                      >
                        {actif ? "Actif" : "Inactif"}
                      </button>
                    </td>

                    <td style={tdStyle}>
                      <div style={{
                        display: "flex",
                        gap: 7,
                        flexWrap: "wrap",
                      }}>
                        <button
                          type="button"
                          onClick={() => modifier(item)}
                          style={editButton}
                        >
                          Modifier
                        </button>

                        <button
                          type="button"
                          onClick={() => void changerStatut(item)}
                          style={deleteButton}
                        >
                          {actif ? "Désactiver" : "Réactiver"}
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <div style={modalOverlay}>
          <div style={modalContent}>
            <div style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              marginBottom: 20,
            }}>
              <div>
                <h2 style={{ margin: 0, color: "#1f2937" }}>
                  {editingId ? "Modifier le frais" : "Ajouter un frais scolaire"}
                </h2>
                <p style={{
                  margin: "6px 0 0",
                  color: "#64748b",
                  fontSize: 13,
                }}>
                  Définissez le montant et la fréquence de paiement.
                </p>
              </div>

              <button
                type="button"
                onClick={fermerFormulaire}
                style={closeButton}
              >
                ✕
              </button>
            </div>

            <form onSubmit={enregistrer}>
              <div style={formGrid}>
                <Field
                  label="Nom du frais *"
                  value={form.nom}
                  onChange={(value) => setForm({ ...form, nom: value })}
                  placeholder="Ex. Minerval"
                />

                <div>
                  <label style={labelStyle}>Catégorie *</label>
                  <select
                    value={form.categorie}
                    onChange={(e) => changerCategorie(e.target.value)}
                    style={inputStyle}
                  >
                    {categories.map((categorie) => (
                      <option key={categorie} value={categorie}>
                        {categorie}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>
                    Fréquence de paiement *
                  </label>
                  <select
                    value={form.frequence}
                    onChange={(e) => setForm({
                      ...form,
                      frequence: e.target.value as Frequence,
                    })}
                    style={inputStyle}
                    required
                  >
                    {frequences.map((frequence) => (
                      <option key={frequence} value={frequence}>
                        {frequence}
                      </option>
                    ))}
                  </select>

                  <small style={helpText}>
                    Cette fréquence détermine les échéances disponibles dans le module Paiements.
                  </small>
                </div>

                <div>
                  <label style={labelStyle}>
                    Période d'application *
                  </label>
                  <select
                    value={form.periode}
                    onChange={(e) => setForm({
                      ...form,
                      periode: e.target.value,
                    })}
                    style={inputStyle}
                  >
                    {periodes.map((periode) => (
                      <option key={periode} value={periode}>
                        {periode}
                      </option>
                    ))}
                  </select>
                  <small style={helpText}>
                    La période précise sera sélectionnée lors de l'enregistrement du paiement.
                  </small>
                </div>

                <Field
                  label="Montant *"
                  value={form.montant}
                  onChange={(value) => setForm({ ...form, montant: value })}
                  type="number"
                  placeholder="0"
                />

                <div>
                  <label style={labelStyle}>Devise *</label>
                  <select
                    value={form.devise}
                    onChange={(e) => setForm({
                      ...form,
                      devise: e.target.value,
                    })}
                    style={inputStyle}
                  >
                    <option value="CDF">CDF — Franc congolais</option>
                    <option value="USD">USD — Dollar américain</option>
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Niveau concerné</label>
                  <select
                    value={form.niveau}
                    onChange={(e) => setForm({
                      ...form,
                      niveau: e.target.value,
                    })}
                    style={inputStyle}
                  >
                    {niveaux.map((niveau) => (
                      <option key={niveau} value={niveau}>
                        {niveau}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ marginTop: 15 }}>
                <label style={labelStyle}>Description</label>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({
                    ...form,
                    description: e.target.value,
                  })}
                  placeholder="Description ou précision concernant ce frais..."
                  rows={3}
                  style={{ ...inputStyle, resize: "vertical" }}
                />
              </div>

              <div style={{
                display: "flex",
                gap: 25,
                flexWrap: "wrap",
                marginTop: 18,
              }}>
                <label style={checkLabel}>
                  <input
                    type="checkbox"
                    checked={form.obligatoire}
                    onChange={(e) => setForm({
                      ...form,
                      obligatoire: e.target.checked,
                    })}
                  />
                  Frais obligatoire
                </label>

                <label style={checkLabel}>
                  <input
                    type="checkbox"
                    checked={form.actif}
                    onChange={(e) => setForm({
                      ...form,
                      actif: e.target.checked,
                    })}
                  />
                  Frais actif
                </label>
              </div>

              {form.frequence === "Mensuelle" && (
                <div style={infoBox}>
                  📅 <strong>Frais mensuel :</strong> le montant correspond à
                  chaque mois concerné. Le mois exact sera sélectionné dans
                  le module Paiements.
                </div>
              )}

              {form.frequence === "Par période" && (
                <div style={infoBox}>
                  🗓️ <strong>Frais par période :</strong> le système proposera
                  trois échéances : 1re période, 2e période et 3e période.
                </div>
              )}

              {form.frequence === "Par semestre" && (
                <div style={infoBox}>
                  📚 <strong>Frais par semestre :</strong> le système proposera
                  deux échéances : 1er semestre et 2e semestre.
                </div>
              )}

              {form.frequence === "Annuelle" && (
                <div style={infoBox}>
                  📆 <strong>Frais annuel :</strong> ce montant sera dû une
                  seule fois pour l'année scolaire concernée.
                </div>
              )}

              {form.frequence === "Ponctuelle" && (
                <div style={infoBox}>
                  🧾 <strong>Frais ponctuel :</strong> ce montant sera dû une
                  seule fois pour l'opération concernée.
                </div>
              )}

              {form.categorie === "Frais de l'État" && (
                <div style={warningBox}>
                  🏛️ <strong>Frais de l'État :</strong> utilisez cette
                  catégorie pour les frais ou obligations administratives
                  officiellement applicables à l'établissement. Le montant
                  doit être celui communiqué ou validé par l'autorité compétente.
                </div>
              )}

              <div style={{
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
                marginTop: 25,
                flexWrap: "wrap",
              }}>
                <button
                  type="button"
                  onClick={fermerFormulaire}
                  style={cancelButton}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    ...submitButton,
                    opacity: saving ? 0.7 : 1,
                    cursor: saving ? "not-allowed" : "pointer",
                  }}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                      ? "Enregistrer les modifications"
                      : "Ajouter le frais"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({
  title,
  value,
  icon,
  theme,
}: {
  title: string
  value: string
  icon: string
  theme: ReturnType<typeof getActivityTheme>
}) {
  return (
    <div style={{
      background: theme.card,
      border: `1px solid ${theme.border}`,
      borderRadius: 14,
      padding: 18,
      boxShadow: "0 3px 12px rgba(15,23,42,0.04)",
    }}>
      <div style={{ fontSize: 23, marginBottom: 8 }}>{icon}</div>
      <div style={{ color: theme.muted, fontSize: 13 }}>{title}</div>
      <div style={{
        fontSize: 20,
        fontWeight: 800,
        marginTop: 6,
        color: "#8F1D1D",
        overflowWrap: "anywhere",
      }}>
        {value}
      </div>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  type?: string
}) {
  return (
    <div>
      <label style={labelStyle}>{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        min={type === "number" ? "0.01" : undefined}
        step={type === "number" ? "any" : undefined}
        required
        style={inputStyle}
      />
    </div>
  )
}

function panelStyle(
  theme: ReturnType<typeof getActivityTheme>,
): React.CSSProperties {
  return {
    background: theme.card,
    border: `1px solid ${theme.border}`,
    borderRadius: 14,
    padding: 18,
    marginBottom: 20,
    boxShadow: "0 3px 12px rgba(15,23,42,0.035)",
  }
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "11px 12px",
  borderRadius: 9,
  border: "1px solid #cbd5e1",
  background: "white",
  color: "#1f2937",
  outline: "none",
  fontSize: 14,
}

const labelStyle: React.CSSProperties = {
  display: "block",
  marginBottom: 7,
  fontWeight: 700,
  fontSize: 13,
  color: "#374151",
}

const helpText: React.CSSProperties = {
  display: "block",
  marginTop: 5,
  color: "#64748b",
  fontSize: 11,
  lineHeight: 1.5,
}

const thStyle: React.CSSProperties = {
  padding: 13,
  textAlign: "left",
  fontSize: 12,
  whiteSpace: "nowrap",
}

const tdStyle: React.CSSProperties = {
  padding: 12,
  borderBottom: "1px solid #e2e8f0",
  verticalAlign: "middle",
  fontSize: 13,
  color: "#334155",
}

const badgeStyle: React.CSSProperties = {
  display: "inline-block",
  padding: "5px 9px",
  borderRadius: 20,
  fontSize: 11,
  fontWeight: 700,
  whiteSpace: "nowrap",
}

const editButton: React.CSSProperties = {
  border: "none",
  borderRadius: 7,
  padding: "7px 9px",
  cursor: "pointer",
  fontSize: 12,
  fontWeight: 700,
  background: "#fee2e2",
  color: "#991b1b",
}

const deleteButton: React.CSSProperties = {
  border: "none",
  borderRadius: 7,
  padding: "7px 9px",
  cursor: "pointer",
  fontSize: 12,
  fontWeight: 700,
  background: "#f1f5f9",
  color: "#475569",
}

const messageError: React.CSSProperties = {
  background: "#fee2e2",
  color: "#991b1b",
  padding: 14,
  borderRadius: 10,
  marginBottom: 15,
  border: "1px solid #fecaca",
}

const messageSuccess: React.CSSProperties = {
  background: "#dcfce7",
  color: "#166534",
  padding: 14,
  borderRadius: 10,
  marginBottom: 15,
  border: "1px solid #bbf7d0",
}

const warningBox: React.CSSProperties = {
  background: "#fffbeb",
  border: "1px solid #fde68a",
  color: "#92400e",
  padding: 14,
  borderRadius: 10,
  marginBottom: 16,
  fontSize: 13,
  lineHeight: 1.6,
}

const infoBox: React.CSSProperties = {
  background: "#fff1f2",
  border: "1px solid #fecdd3",
  color: "#881337",
  padding: 13,
  borderRadius: 9,
  marginTop: 17,
  fontSize: 13,
  lineHeight: 1.6,
}

const modalOverlay: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(15,23,42,0.65)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 16,
  zIndex: 1000,
}

const modalContent: React.CSSProperties = {
  width: "100%",
  maxWidth: 760,
  maxHeight: "94vh",
  overflowY: "auto",
  background: "white",
  borderRadius: 16,
  padding: 24,
  boxShadow: "0 25px 70px rgba(0,0,0,0.25)",
}

const formGrid: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 15,
}

const checkLabel: React.CSSProperties = {
  display: "flex",
  gap: 8,
  alignItems: "center",
  cursor: "pointer",
  color: "#374151",
  fontSize: 14,
}

const closeButton: React.CSSProperties = {
  border: "none",
  background: "#f1f5f9",
  borderRadius: 8,
  width: 38,
  height: 38,
  cursor: "pointer",
  fontSize: 18,
  color: "#334155",
}

const cancelButton: React.CSSProperties = {
  padding: "11px 18px",
  borderRadius: 9,
  border: "1px solid #cbd5e1",
  background: "white",
  cursor: "pointer",
  fontWeight: 600,
}

const submitButton: React.CSSProperties = {
  padding: "11px 20px",
  borderRadius: 9,
  border: "none",
  background: "#8F1D1D",
  color: "white",
  cursor: "pointer",
  fontWeight: 700,
}
