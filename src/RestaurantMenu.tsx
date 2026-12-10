
import { useCallback, useEffect, useState } from "react"
import { supabase } from "./lib/supabaseClient"

type RestaurantMenuProps = {
  establishmentId: string
  onBack: () => void
}

type Categorie = {
  id: string
  nom: string
  description: string | null
  actif: boolean
}

type ArticleMenu = {
  id: string
  categorie_id: string | null
  nom: string
  description: string | null
  type_article: "plat" | "boisson" | "dessert" | "autre"
  prix: number
  devise: "CDF" | "USD"
  disponible: boolean
}

const RED = "#b91c1c"
const DARK = "#111827"
const BORDER = "#e5e7eb"

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  border: `1px solid ${BORDER}`,
  borderRadius: 8,
  boxSizing: "border-box",
  fontSize: 14,
  background: "#fff",
  color: DARK,
}

const primaryButton: React.CSSProperties = {
  background: RED,
  color: "#fff",
  border: "none",
  borderRadius: 8,
  padding: "10px 15px",
  fontWeight: 600,
  cursor: "pointer",
}

const secondaryButton: React.CSSProperties = {
  background: "#fff",
  color: DARK,
  border: `1px solid ${BORDER}`,
  borderRadius: 8,
  padding: "9px 13px",
  cursor: "pointer",
}

export default function RestaurantMenu({
  establishmentId,
  onBack,
}: RestaurantMenuProps) {
  const [categories, setCategories] = useState<Categorie[]>([])
  const [articles, setArticles] = useState<ArticleMenu[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [recherche, setRecherche] = useState("")
  const [filtreType, setFiltreType] = useState("tous")

  const [categorieNom, setCategorieNom] = useState("")
  const [categorieDescription, setCategorieDescription] = useState("")
  const [editingCategorieId, setEditingCategorieId] = useState<string | null>(null)

  const [articleId, setArticleId] = useState<string | null>(null)
  const [nom, setNom] = useState("")
  const [description, setDescription] = useState("")
  const [categorieId, setCategorieId] = useState("")
  const [typeArticle, setTypeArticle] = useState<ArticleMenu["type_article"]>("plat")
  const [prix, setPrix] = useState("")
  const [devise, setDevise] = useState<"CDF" | "USD">("CDF")
  const [disponible, setDisponible] = useState(true)

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setError("Identifiant de l'établissement manquant.")
      setLoading(false)
      return
    }

    setLoading(true)
    setError("")

    try {
      const [catResult, menuResult] = await Promise.all([
        supabase
          .from("restaurant_categories")
          .select("id, nom, description, actif")
          .eq("etablissement_id", establishmentId)
          .order("nom", { ascending: true }),

        supabase
          .from("restaurant_menu")
          .select(
            "id, categorie_id, nom, description, type_article, prix, devise, disponible"
          )
          .eq("etablissement_id", establishmentId)
          .order("nom", { ascending: true }),
      ])

      if (catResult.error) throw catResult.error
      if (menuResult.error) throw menuResult.error

      setCategories((catResult.data ?? []) as Categorie[])
      setArticles((menuResult.data ?? []) as ArticleMenu[])
    } catch (e) {
      console.error("Erreur chargement du menu restaurant :", e)
      setError(
        "Impossible de charger le menu. Vérifie les droits Supabase et les colonnes des tables."
      )
    } finally {
      setLoading(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void chargerDonnees()
  }, [chargerDonnees])

  function reinitialiserArticle() {
    setArticleId(null)
    setNom("")
    setDescription("")
    setCategorieId("")
    setTypeArticle("plat")
    setPrix("")
    setDevise("CDF")
    setDisponible(true)
  }

  function modifierArticle(article: ArticleMenu) {
    setArticleId(article.id)
    setNom(article.nom)
    setDescription(article.description ?? "")
    setCategorieId(article.categorie_id ?? "")
    setTypeArticle(article.type_article)
    setPrix(String(article.prix))
    setDevise(article.devise)
    setDisponible(article.disponible)
    setSuccess("")
    setError("")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  async function enregistrerCategorie(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError("")
    setSuccess("")

    const nomNettoye = categorieNom.trim()
    if (!nomNettoye) {
      setError("Le nom de la catégorie est obligatoire.")
      return
    }

    setSaving(true)

    try {
      const donnees = {
        nom: nomNettoye,
        description: categorieDescription.trim() || null,
      }

      const requete = editingCategorieId
        ? supabase
            .from("restaurant_categories")
            .update(donnees)
            .eq("id", editingCategorieId)
            .eq("etablissement_id", establishmentId)
        : supabase.from("restaurant_categories").insert({
            ...donnees,
            etablissement_id: establishmentId,
            actif: true,
          })

      const { error: saveError } = await requete
      if (saveError) throw saveError

      setCategorieNom("")
      setCategorieDescription("")
      setEditingCategorieId(null)
      setSuccess(
        editingCategorieId
          ? "Catégorie modifiée avec succès."
          : "Catégorie ajoutée avec succès."
      )
      await chargerDonnees()
    } catch (e) {
      console.error(e)
      setError(
        "Échec de l'enregistrement de la catégorie. Vérifie les droits Supabase et les doublons."
      )
    } finally {
      setSaving(false)
    }
  }

  async function enregistrerArticle(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError("")
    setSuccess("")

    const nomNettoye = nom.trim()
    const prixNombre = Number(prix)

    if (!nomNettoye) {
      setError("Le nom de l'article est obligatoire.")
      return
    }

    if (prix.trim() === "" || !Number.isFinite(prixNombre) || prixNombre < 0) {
      setError("Saisis un prix valide supérieur ou égal à zéro.")
      return
    }

    if (categorieId && !categories.some((c) => c.id === categorieId)) {
      setError("La catégorie sélectionnée n'est pas valide.")
      return
    }

    setSaving(true)

    try {
      const donnees = {
        nom: nomNettoye,
        description: description.trim() || null,
        categorie_id: categorieId || null,
        type_article: typeArticle,
        prix: prixNombre,
        devise,
        disponible,
      }

      const requete = articleId
        ? supabase
            .from("restaurant_menu")
            .update(donnees)
            .eq("id", articleId)
            .eq("etablissement_id", establishmentId)
        : supabase.from("restaurant_menu").insert({
            ...donnees,
            etablissement_id: establishmentId,
          })

      const { error: saveError } = await requete
      if (saveError) throw saveError

      reinitialiserArticle()
      setSuccess(
        articleId
          ? "Article modifié avec succès."
          : "Article ajouté au menu avec succès."
      )
      await chargerDonnees()
    } catch (e) {
      console.error(e)
      setError(
        "Impossible d'enregistrer l'article. Vérifie les droits Supabase et la structure de la table restaurant_menu."
      )
    } finally {
      setSaving(false)
    }
  }

  async function changerDisponibilite(article: ArticleMenu) {
    setError("")
    setSuccess("")

    const { error: updateError } = await supabase
      .from("restaurant_menu")
      .update({ disponible: !article.disponible })
      .eq("id", article.id)
      .eq("etablissement_id", establishmentId)

    if (updateError) {
      console.error(updateError)
      setError("Impossible de modifier la disponibilité de cet article.")
      return
    }

    setSuccess(
      article.disponible
        ? "Article rendu indisponible."
        : "Article rendu disponible."
    )
    await chargerDonnees()
  }

  async function changerStatutCategorie(categorie: Categorie) {
    setError("")
    setSuccess("")

    const { error: updateError } = await supabase
      .from("restaurant_categories")
      .update({ actif: !categorie.actif })
      .eq("id", categorie.id)
      .eq("etablissement_id", establishmentId)

    if (updateError) {
      console.error(updateError)
      setError("Impossible de modifier le statut de la catégorie.")
      return
    }

    setSuccess(
      categorie.actif
        ? "Catégorie désactivée."
        : "Catégorie activée."
    )
    await chargerDonnees()
  }

  const articlesFiltres = articles.filter((article) => {
    const correspondRecherche =
      article.nom.toLowerCase().includes(recherche.toLowerCase()) ||
      (article.description ?? "").toLowerCase().includes(recherche.toLowerCase())

    const correspondType =
      filtreType === "tous" || article.type_article === filtreType

    return correspondRecherche && correspondType
  })

  const totalDisponibles = articles.filter((a) => a.disponible).length

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f9fafb",
        color: DARK,
        padding: 20,
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 22,
          }}
        >
          <div>
            <div style={{ color: RED, fontSize: 12, fontWeight: 700 }}>
              JM GESTION · RESTAURANT
            </div>
            <h1 style={{ margin: "6px 0", fontSize: 28 }}>
              Gestion du menu
            </h1>
            <div style={{ color: "#6b7280", fontSize: 14 }}>
              Gérez vos catégories, plats, boissons et prix.
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              style={secondaryButton}
              onClick={() => void chargerDonnees()}
              disabled={loading || saving}
            >
              Actualiser
            </button>
            <button type="button" style={secondaryButton} onClick={onBack}>
              Retour
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              padding: 12,
              borderRadius: 8,
              background: "#fef2f2",
              border: "1px solid #fecaca",
              color: "#991b1b",
              marginBottom: 14,
            }}
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            style={{
              padding: 12,
              borderRadius: 8,
              background: "#ecfdf5",
              border: "1px solid #a7f3d0",
              color: "#065f46",
              marginBottom: 14,
            }}
          >
            {success}
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 14,
            marginBottom: 22,
          }}
        >
          {[
            { label: "Articles au menu", value: articles.length },
            { label: "Articles disponibles", value: totalDisponibles },
            { label: "Catégories", value: categories.length },
            {
              label: "Articles indisponibles",
              value: articles.length - totalDisponibles,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              style={{
                padding: 18,
                background: "#fff",
                border: `1px solid ${BORDER}`,
                borderRadius: 12,
              }}
            >
              <div style={{ color: "#6b7280", fontSize: 13 }}>{stat.label}</div>
              <div style={{ fontSize: 26, fontWeight: 700, marginTop: 8 }}>
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: 18,
            alignItems: "start",
            marginBottom: 22,
          }}
        >
          <section
            style={{
              background: "#fff",
              padding: 18,
              borderRadius: 12,
              border: `1px solid ${BORDER}`,
            }}
          >
            <h2 style={{ marginTop: 0, fontSize: 18 }}>
              {editingCategorieId ? "Modifier une catégorie" : "Nouvelle catégorie"}
            </h2>

            <form onSubmit={enregistrerCategorie}>
              <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>
                Nom de la catégorie *
              </label>
              <input
                style={inputStyle}
                value={categorieNom}
                onChange={(e) => setCategorieNom(e.target.value)}
                placeholder="Ex. Plats, Boissons, Desserts"
                required
              />

              <label
                style={{ display: "block", fontSize: 13, margin: "12px 0 6px" }}
              >
                Description
              </label>
              <textarea
                style={{ ...inputStyle, minHeight: 75, resize: "vertical" }}
                value={categorieDescription}
                onChange={(e) => setCategorieDescription(e.target.value)}
                placeholder="Description facultative"
              />

              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <button type="submit" style={primaryButton} disabled={saving}>
                  {saving ? "Enregistrement..." : editingCategorieId ? "Enregistrer" : "Ajouter la catégorie"}
                </button>
                {editingCategorieId && (
                  <button
                    type="button"
                    style={secondaryButton}
                    onClick={() => {
                      setEditingCategorieId(null)
                      setCategorieNom("")
                      setCategorieDescription("")
                    }}
                  >
                    Annuler
                  </button>
                )}
              </div>
            </form>

            <h3 style={{ fontSize: 15, marginTop: 24 }}>Catégories existantes</h3>
            {categories.length === 0 ? (
              <p style={{ color: "#6b7280", fontSize: 14 }}>
                Aucune catégorie enregistrée.
              </p>
            ) : (
              <div style={{ display: "grid", gap: 8 }}>
                {categories.map((categorie) => (
                  <div
                    key={categorie.id}
                    style={{
                      padding: 11,
                      border: `1px solid ${BORDER}`,
                      borderRadius: 8,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                  >
                    <div>
                      <strong>{categorie.nom}</strong>
                      <div style={{ fontSize: 12, color: "#6b7280" }}>
                        {categorie.actif ? "Active" : "Inactive"}
                        {categorie.description ? ` · ${categorie.description}` : ""}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        style={secondaryButton}
                        onClick={() => {
                          setEditingCategorieId(categorie.id)
                          setCategorieNom(categorie.nom)
                          setCategorieDescription(categorie.description ?? "")
                        }}
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        style={secondaryButton}
                        onClick={() => void changerStatutCategorie(categorie)}
                      >
                        {categorie.actif ? "Désactiver" : "Activer"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section
            style={{
              background: "#fff",
              padding: 18,
              borderRadius: 12,
              border: `1px solid ${BORDER}`,
            }}
          >
            <h2 style={{ marginTop: 0, fontSize: 18 }}>
              {articleId ? "Modifier un article" : "Ajouter un article au menu"}
            </h2>

            <form onSubmit={enregistrerArticle}>
              <label style={{ display: "block", fontSize: 13, marginBottom: 6 }}>
                Nom de l'article *
              </label>
              <input
                style={inputStyle}
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="Ex. Poulet braisé"
                required
              />

              <label
                style={{ display: "block", fontSize: 13, margin: "12px 0 6px" }}
              >
                Type d'article
              </label>
              <select
                style={inputStyle}
                value={typeArticle}
                onChange={(e) =>
                  setTypeArticle(e.target.value as ArticleMenu["type_article"])
                }
              >
                <option value="plat">Plat</option>
                <option value="boisson">Boisson</option>
                <option value="dessert">Dessert</option>
                <option value="autre">Autre</option>
              </select>

              <label
                style={{ display: "block", fontSize: 13, margin: "12px 0 6px" }}
              >
                Catégorie
              </label>
              <select
                style={inputStyle}
                value={categorieId}
                onChange={(e) => setCategorieId(e.target.value)}
              >
                <option value="">Sans catégorie</option>
                {categories
                  .filter((categorie) => categorie.actif)
                  .map((categorie) => (
                    <option key={categorie.id} value={categorie.id}>
                      {categorie.nom}
                    </option>
                  ))}
              </select>

              <label
                style={{ display: "block", fontSize: 13, margin: "12px 0 6px" }}
              >
                Prix *
              </label>
              <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 8 }}>
                <input
                  style={inputStyle}
                  type="number"
                  min="0"
                  step="0.01"
                  value={prix}
                  onChange={(e) => setPrix(e.target.value)}
                  placeholder="Prix de vente"
                  required
                />
                <select
                  style={inputStyle}
                  value={devise}
                  onChange={(e) => setDevise(e.target.value as "CDF" | "USD")}
                >
                  <option value="CDF">CDF</option>
                  <option value="USD">USD</option>
                </select>
              </div>

              <label
                style={{ display: "block", fontSize: 13, margin: "12px 0 6px" }}
              >
                Description
              </label>
              <textarea
                style={{ ...inputStyle, minHeight: 75, resize: "vertical" }}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Composition ou informations utiles"
              />

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginTop: 12,
                  fontSize: 14,
                }}
              >
                <input
                  type="checkbox"
                  checked={disponible}
                  onChange={(e) => setDisponible(e.target.checked)}
                />
                Article disponible à la vente
              </label>

              <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
                <button type="submit" style={primaryButton} disabled={saving}>
                  {saving ? "Enregistrement..." : articleId ? "Enregistrer les modifications" : "Ajouter au menu"}
                </button>
                {articleId && (
                  <button
                    type="button"
                    style={secondaryButton}
                    onClick={reinitialiserArticle}
                  >
                    Annuler
                  </button>
                )}
              </div>
            </form>
          </section>
        </div>

        <section
          style={{
            background: "#fff",
            border: `1px solid ${BORDER}`,
            borderRadius: 12,
            padding: 18,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
              marginBottom: 14,
            }}
          >
            <h2 style={{ margin: 0, fontSize: 19 }}>Articles du menu</h2>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input
                style={{ ...inputStyle, width: 220 }}
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher un article..."
              />
              <select
                style={{ ...inputStyle, width: 160 }}
                value={filtreType}
                onChange={(e) => setFiltreType(e.target.value)}
              >
                <option value="tous">Tous les types</option>
                <option value="plat">Plats</option>
                <option value="boisson">Boissons</option>
                <option value="dessert">Desserts</option>
                <option value="autre">Autres</option>
              </select>
            </div>
          </div>

          {loading ? (
            <p>Chargement du menu...</p>
          ) : articlesFiltres.length === 0 ? (
            <p style={{ color: "#6b7280" }}>
              Aucun article ne correspond à la recherche.
            </p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: 14,
                  minWidth: 720,
                }}
              >
                <thead>
                  <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                    {["Article", "Type", "Catégorie", "Prix", "Disponibilité", "Actions"].map((titre) => (
                      <th
                        key={titre}
                        style={{
                          padding: 12,
                          borderBottom: `1px solid ${BORDER}`,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {titre}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {articlesFiltres.map((article) => {
                    const categorie = categories.find(
                      (c) => c.id === article.categorie_id
                    )

                    return (
                      <tr key={article.id}>
                        <td style={{ padding: 12, borderBottom: `1px solid ${BORDER}` }}>
                          <strong>{article.nom}</strong>
                          {article.description && (
                            <div style={{ fontSize: 12, color: "#6b7280", marginTop: 4 }}>
                              {article.description}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: 12, borderBottom: `1px solid ${BORDER}` }}>
                          {article.type_article}
                        </td>
                        <td style={{ padding: 12, borderBottom: `1px solid ${BORDER}` }}>
                          {categorie?.nom ?? "Sans catégorie"}
                        </td>
                        <td style={{ padding: 12, borderBottom: `1px solid ${BORDER}`, whiteSpace: "nowrap" }}>
                          {Number(article.prix).toLocaleString("fr-FR")} {article.devise}
                        </td>
                        <td style={{ padding: 12, borderBottom: `1px solid ${BORDER}` }}>
                          <span
                            style={{
                              padding: "4px 8px",
                              borderRadius: 20,
                              background: article.disponible ? "#dcfce7" : "#fee2e2",
                              color: article.disponible ? "#166534" : "#991b1b",
                              fontSize: 12,
                              fontWeight: 600,
                            }}
                          >
                            {article.disponible ? "Disponible" : "Indisponible"}
                          </span>
                        </td>
                        <td style={{ padding: 12, borderBottom: `1px solid ${BORDER}`, whiteSpace: "nowrap" }}>
                          <button
                            type="button"
                            style={secondaryButton}
                            onClick={() => modifierArticle(article)}
                          >
                            Modifier
                          </button>{" "}
                          <button
                            type="button"
                            style={secondaryButton}
                            onClick={() => void changerDisponibilite(article)}
                          >
                            {article.disponible ? "Désactiver" : "Activer"}
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
