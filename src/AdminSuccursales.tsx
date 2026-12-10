
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react"
import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type Nouveaute = {
  id: string
  establishment_id: string | null
  titre: string
  description: string | null
  contenu: string | null
  categorie: string
  version: string | null
  date_publication: string
  image_url: string | null
  lien: string | null
  important: boolean
  actif: boolean
  created_at: string
  updated_at: string
}

type Etablissement = {
  id: string
  nom: string
}

type Filtre = "tous" | "actifs" | "inactifs" | "importants"

type FormulaireNouveaute = {
  establishment_id: string
  titre: string
  description: string
  contenu: string
  categorie: string
  version: string
  date_publication: string
  image_url: string
  lien: string
  important: boolean
  actif: boolean
}

const formulaireVide: FormulaireNouveaute = {
  establishment_id: "",
  titre: "",
  description: "",
  contenu: "",
  categorie: "Information",
  version: "",
  date_publication: new Date().toISOString().slice(0, 16),
  image_url: "",
  lien: "",
  important: false,
  actif: true,
}

// ============================================================
// HELPERS
// ============================================================

function formatDate(value: string | null | undefined): string {
  if (!value) return "—"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return "—"

  return new Intl.DateTimeFormat("fr-CD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date)
}

function toLocalDateTime(value: string): string {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString().slice(0, 16)
  }

  const offset = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

function getErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message)
  }

  return "Une erreur inattendue est survenue."
}

// ============================================================
// COMPONENT
// ============================================================

export default function AdminNouveautes() {
  const [nouveautes, setNouveautes] = useState<Nouveaute[]>([])
  const [etablissements, setEtablissements] = useState<Etablissement[]>([])
  const [recherche, setRecherche] = useState("")
  const [filtre, setFiltre] = useState<Filtre>("tous")

  const [chargement, setChargement] = useState(true)
  const [enregistrement, setEnregistrement] = useState(false)
  const [erreur, setErreur] = useState("")
  const [message, setMessage] = useState("")

  const [modalOuvert, setModalOuvert] = useState(false)
  const [nouveauteSelectionnee, setNouveauteSelectionnee] =
    useState<Nouveaute | null>(null)

  const [formulaire, setFormulaire] =
    useState<FormulaireNouveaute>(formulaireVide)

  // ----------------------------------------------------------
  // CHARGEMENT DES DONNÉES
  // ----------------------------------------------------------

  const chargerDonnees = useCallback(async () => {
    setChargement(true)
    setErreur("")

    try {
      const [nouveautesResult, etablissementsResult] = await Promise.all([
        supabase
          .from("nouveautes")
          .select(
            "id, establishment_id, titre, description, contenu, categorie, version, date_publication, image_url, lien, important, actif, created_at, updated_at",
          )
          .order("date_publication", { ascending: false }),

        supabase
          .from("etablissements")
          .select("id, nom")
          .order("nom", { ascending: true }),
      ])

      if (nouveautesResult.error) {
        throw nouveautesResult.error
      }

      setNouveautes((nouveautesResult.data ?? []) as Nouveaute[])

      if (etablissementsResult.error) {
        console.warn(
          "Impossible de charger les établissements :",
          etablissementsResult.error.message,
        )
        setEtablissements([])
      } else {
        setEtablissements(
          (etablissementsResult.data ?? []) as Etablissement[],
        )
      }
    } catch (error) {
      setErreur(
        `Impossible de charger les nouveautés : ${getErrorMessage(error)}`,
      )
    } finally {
      setChargement(false)
    }
  }, [])

  useEffect(() => {
    void chargerDonnees()
  }, [chargerDonnees])

  // ----------------------------------------------------------
  // STATISTIQUES
  // ----------------------------------------------------------

  const statistiques = useMemo(() => {
    return {
      total: nouveautes.length,
      actifs: nouveautes.filter((item) => item.actif).length,
      inactifs: nouveautes.filter((item) => !item.actif).length,
      importants: nouveautes.filter((item) => item.important).length,
    }
  }, [nouveautes])

  const derniereVersion = useMemo(() => {
    const avecVersion = nouveautes.find(
      (item) => item.version && item.version.trim() !== "",
    )

    return avecVersion?.version ?? "Non renseignée"
  }, [nouveautes])

  // ----------------------------------------------------------
  // RECHERCHE ET FILTRES
  // ----------------------------------------------------------

  const nouveautesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLowerCase()

    return nouveautes.filter((item) => {
      const correspondRecherche =
        !terme ||
        [
          item.titre,
          item.description,
          item.contenu,
          item.categorie,
          item.version,
        ]
          .filter(Boolean)
          .some((valeur) => valeur!.toLowerCase().includes(terme))

      const correspondFiltre =
        filtre === "tous" ||
        (filtre === "actifs" && item.actif) ||
        (filtre === "inactifs" && !item.actif) ||
        (filtre === "importants" && item.important)

      return correspondRecherche && correspondFiltre
    })
  }, [nouveautes, recherche, filtre])

  // ----------------------------------------------------------
  // FORMULAIRE
  // ----------------------------------------------------------

  function ouvrirCreation() {
    setNouveauteSelectionnee(null)
    setFormulaire({
      ...formulaireVide,
      date_publication: new Date().toISOString().slice(0, 16),
    })
    setErreur("")
    setMessage("")
    setModalOuvert(true)
  }

  function ouvrirModification(item: Nouveaute) {
    setNouveauteSelectionnee(item)

    setFormulaire({
      establishment_id: item.establishment_id ?? "",
      titre: item.titre,
      description: item.description ?? "",
      contenu: item.contenu ?? "",
      categorie: item.categorie || "Information",
      version: item.version ?? "",
      date_publication: toLocalDateTime(item.date_publication),
      image_url: item.image_url ?? "",
      lien: item.lien ?? "",
      important: item.important,
      actif: item.actif,
    })

    setErreur("")
    setMessage("")
    setModalOuvert(true)
  }

  function fermerModal() {
    if (enregistrement) return

    setModalOuvert(false)
    setNouveauteSelectionnee(null)
  }

  function modifierChamp<K extends keyof FormulaireNouveaute>(
    champ: K,
    valeur: FormulaireNouveaute[K],
  ) {
    setFormulaire((ancien) => ({
      ...ancien,
      [champ]: valeur,
    }))
  }

  async function enregistrerNouveaute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!formulaire.titre.trim()) {
      setErreur("Le titre de la nouveauté est obligatoire.")
      return
    }

    if (!formulaire.date_publication) {
      setErreur("La date de publication est obligatoire.")
      return
    }

    const datePublication = new Date(formulaire.date_publication)

    if (Number.isNaN(datePublication.getTime())) {
      setErreur("La date de publication est invalide.")
      return
    }

    const donnees = {
      establishment_id: formulaire.establishment_id || null,
      titre: formulaire.titre.trim(),
      description: formulaire.description.trim() || null,
      contenu: formulaire.contenu.trim() || null,
      categorie: formulaire.categorie.trim() || "Information",
      version: formulaire.version.trim() || null,
      date_publication: datePublication.toISOString(),
      image_url: formulaire.image_url.trim() || null,
      lien: formulaire.lien.trim() || null,
      important: formulaire.important,
      actif: formulaire.actif,
    }

    setEnregistrement(true)
    setErreur("")
    setMessage("")

    try {
      if (nouveauteSelectionnee) {
        const { data, error: updateError } = await supabase
          .from("nouveautes")
          .update(donnees)
          .eq("id", nouveauteSelectionnee.id)
          .select("id")
          .maybeSingle()

        if (updateError) throw updateError

        if (!data) {
          throw new Error(
            "Aucune nouveauté modifiée. Vérifie tes autorisations d'accès.",
          )
        }

        setMessage("La nouveauté a été modifiée avec succès.")
      } else {
        const { data, error: insertError } = await supabase
          .from("nouveautes")
          .insert(donnees)
          .select("id")
          .single()

        if (insertError) throw insertError

        if (!data) {
          throw new Error("La nouveauté n'a pas pu être créée.")
        }

        setMessage("La nouveauté a été ajoutée avec succès.")
      }

      setModalOuvert(false)
      setNouveauteSelectionnee(null)
      await chargerDonnees()
    } catch (error) {
      setErreur(`Enregistrement impossible : ${getErrorMessage(error)}`)
    } finally {
      setEnregistrement(false)
    }
  }

  // ----------------------------------------------------------
  // PUBLICATION / IMPORTANCE
  // ----------------------------------------------------------

  async function modifierStatut(item: Nouveaute) {
    const nouveauStatut = !item.actif

    const confirmation = window.confirm(
      nouveauStatut
        ? `Publier la nouveauté « ${item.titre} » ?`
        : `Dépublier la nouveauté « ${item.titre} » ?`,
    )

    if (!confirmation) return

    setErreur("")
    setMessage("")

    const { data, error } = await supabase
      .from("nouveautes")
      .update({ actif: nouveauStatut })
      .eq("id", item.id)
      .select("id")
      .maybeSingle()

    if (error) {
      setErreur(`Modification impossible : ${getErrorMessage(error)}`)
      return
    }

    if (!data) {
      setErreur("Aucune modification effectuée. Vérifie tes autorisations.")
      return
    }

    setMessage(
      nouveauStatut
        ? "La nouveauté est maintenant publiée."
        : "La nouveauté a été dépubliée.",
    )

    await chargerDonnees()
  }

  async function modifierImportance(item: Nouveaute) {
    setErreur("")
    setMessage("")

    const { data, error } = await supabase
      .from("nouveautes")
      .update({ important: !item.important })
      .eq("id", item.id)
      .select("id")
      .maybeSingle()

    if (error) {
      setErreur(`Modification impossible : ${getErrorMessage(error)}`)
      return
    }

    if (!data) {
      setErreur("Aucune modification effectuée. Vérifie tes autorisations.")
      return
    }

    setMessage(
      item.important
        ? "La nouveauté n'est plus marquée comme importante."
        : "La nouveauté est maintenant marquée comme importante.",
    )

    await chargerDonnees()
  }

  // ----------------------------------------------------------
  // SUPPRESSION
  // ----------------------------------------------------------

  async function supprimerNouveaute(item: Nouveaute) {
    const confirmation = window.confirm(
      `Voulez-vous vraiment supprimer la nouveauté « ${item.titre} » ? Cette action est définitive.`,
    )

    if (!confirmation) return

    setErreur("")
    setMessage("")

    const { data, error } = await supabase
      .from("nouveautes")
      .delete()
      .eq("id", item.id)
      .select("id")
      .maybeSingle()

    if (error) {
      setErreur(`Suppression impossible : ${getErrorMessage(error)}`)
      return
    }

    if (!data) {
      setErreur("Aucune nouveauté supprimée. Vérifie tes autorisations.")
      return
    }

    setMessage("La nouveauté a été supprimée.")
    await chargerDonnees()
  }

  function nomEtablissement(id: string | null): string {
    if (!id) return "Tous les établissements"

    return (
      etablissements.find((item) => item.id === id)?.nom ??
      "Établissement non identifié"
    )
  }

  // ==========================================================
  // AFFICHAGE
  // ==========================================================

  return (
    <div style={styles.page}>
      <style>{`
        .jn-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
        }

        .jn-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }

        .jn-table-wrap {
          width: 100%;
          overflow-x: auto;
        }

        .jn-table {
          width: 100%;
          min-width: 850px;
          border-collapse: collapse;
        }

        .jn-table th,
        .jn-table td {
          padding: 14px 13px;
          border-bottom: 1px solid #eee7e7;
          text-align: left;
          vertical-align: middle;
          font-size: 13px;
        }

        .jn-table th {
          color: #706767;
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: .045em;
          background: #faf8f8;
          white-space: nowrap;
        }

        .jn-action {
          border: 1px solid #e7dada;
          background: white;
          color: #282020;
          border-radius: 8px;
          padding: 7px 9px;
          cursor: pointer;
          font-size: 12px;
          font-weight: 700;
        }

        .jn-action:hover {
          background: #f8eeee;
          border-color: #8F1D1D;
        }

        .jn-primary {
          border: 0;
          border-radius: 9px;
          background: #8F1D1D;
          color: white;
          padding: 11px 16px;
          font-weight: 800;
          cursor: pointer;
        }

        .jn-primary:hover {
          background: #5F0F0F;
        }

        .jn-input {
          width: 100%;
          box-sizing: border-box;
          border: 1px solid #ded5d5;
          border-radius: 9px;
          padding: 11px 12px;
          color: #211b1b;
          background: white;
          outline: none;
          font: inherit;
        }

        .jn-input:focus {
          border-color: #8F1D1D;
          box-shadow: 0 0 0 3px #F4E2E2;
        }

        .jn-filter {
          border: 1px solid #e6dddd;
          background: white;
          color: #514747;
          border-radius: 20px;
          padding: 8px 13px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .jn-filter.active {
          background: #8F1D1D;
          color: white;
          border-color: #8F1D1D;
        }

        @media (max-width: 900px) {
          .jn-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 600px) {
          .jn-grid {
            grid-template-columns: 1fr 1fr;
            gap: 9px;
          }

          .jn-form-grid {
            grid-template-columns: 1fr;
          }

          .jn-modal {
            padding: 16px !important;
            max-height: 94vh !important;
          }

          .jn-header {
            align-items: flex-start !important;
            flex-direction: column;
          }

          .jn-primary {
            width: 100%;
          }
        }
      `}</style>

      {/* EN-TÊTE */}

      <header className="jn-header" style={styles.header}>
        <div>
          <div style={styles.breadcrumb}>
            ESPACE CONCEPTEUR <span style={{ color: "#8F1D1D" }}> / </span>
            <span>Nouveautés</span>
          </div>

          <h1 style={styles.title}>Nouveautés</h1>

          <p style={styles.description}>
            Gérez les informations, mises à jour et nouvelles fonctionnalités
            présentées aux clients JM GESTION.
          </p>
        </div>

        <button className="jn-primary" onClick={ouvrirCreation}>
          + Nouvelle nouveauté
        </button>
      </header>

      {/* MESSAGES */}

      {erreur && (
        <div style={styles.error}>
          <strong>Attention :</strong> {erreur}
        </div>
      )}

      {message && (
        <div style={styles.success}>
          <strong>Information :</strong> {message}
          <button
            onClick={() => setMessage("")}
            style={styles.closeMessage}
            aria-label="Fermer"
          >
            ×
          </button>
        </div>
      )}

      {/* STATISTIQUES */}

      <section className="jn-grid" style={styles.stats}>
        <StatCard
          icon="✨"
          label="Total nouveautés"
          value={statistiques.total}
          detail="Enregistrées dans la plateforme"
        />

        <StatCard
          icon="🟢"
          label="Publiées"
          value={statistiques.actifs}
          detail="Visibles selon les autorisations"
        />

        <StatCard
          icon="⏸️"
          label="Non publiées"
          value={statistiques.inactifs}
          detail="Enregistrées mais masquées"
        />

        <StatCard
          icon="⭐"
          label="Importantes"
          value={statistiques.importants}
          detail="Mises en évidence"
        />
      </section>

      {/* VERSION */}

      <section style={styles.versionCard}>
        <div style={styles.versionIcon}>🚀</div>

        <div style={{ flex: 1 }}>
          <div style={styles.versionLabel}>
            DERNIÈRE VERSION RENSEIGNÉE
          </div>

          <div style={styles.versionTitle}>
            {derniereVersion}
          </div>

          <p style={styles.versionDescription}>
            Version indiquée dans la nouveauté publiée ou enregistrée la plus
            récente qui possède un numéro de version.
          </p>
        </div>
      </section>

      {/* LISTE */}

      <section style={styles.panel}>
        <div style={styles.panelHeader}>
          <div>
            <h2 style={styles.panelTitle}>Publications</h2>
            <p style={styles.panelDescription}>
              Consultez et gérez les nouveautés de la plateforme.
            </p>
          </div>

          <button
            className="jn-action"
            onClick={() => void chargerDonnees()}
            disabled={chargement}
          >
            ↻ Actualiser
          </button>
        </div>

        <div style={styles.toolbar}>
          <input
            className="jn-input"
            style={styles.search}
            value={recherche}
            onChange={(event) => setRecherche(event.target.value)}
            placeholder="Rechercher une nouveauté, une catégorie, une version..."
          />

          <div style={styles.filters}>
            {(
              [
                ["tous", "Toutes"],
                ["actifs", "Publiées"],
                ["inactifs", "Non publiées"],
                ["importants", "Importantes"],
              ] as [Filtre, string][]
            ).map(([value, label]) => (
              <button
                key={value}
                className={`jn-filter ${filtre === value ? "active" : ""}`}
                onClick={() => setFiltre(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {chargement ? (
          <div style={styles.empty}>
            <div style={styles.loadingIcon}>⏳</div>
            Chargement des nouveautés...
          </div>
        ) : nouveautesFiltrees.length === 0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>✨</div>

            <strong>
              {nouveautes.length === 0
                ? "Aucune nouveauté enregistrée"
                : "Aucun résultat"}
            </strong>

            <p>
              {nouveautes.length === 0
                ? "Ajoutez votre première nouveauté pour informer les clients."
                : "Essayez une autre recherche ou modifiez le filtre."}
            </p>

            {nouveautes.length === 0 && (
              <button className="jn-primary" onClick={ouvrirCreation}>
                + Ajouter une nouveauté
              </button>
            )}
          </div>
        ) : (
          <div className="jn-table-wrap">
            <table className="jn-table">
              <thead>
                <tr>
                  <th>Nouveauté</th>
                  <th>Catégorie</th>
                  <th>Version</th>
                  <th>Établissement</th>
                  <th>Publication</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {nouveautesFiltrees.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div style={styles.newsTitle}>
                        {item.titre}
                        {item.important && (
                          <span style={styles.importantMark}>★</span>
                        )}
                      </div>

                      <div style={styles.newsDescription}>
                        {item.description || "Aucune description"}
                      </div>
                    </td>

                    <td>
                      <span style={styles.category}>
                        {item.categorie || "Information"}
                      </span>
                    </td>

                    <td>
                      {item.version ? (
                        <span style={styles.versionTag}>
                          {item.version}
                        </span>
                      ) : (
                        <span style={styles.muted}>—</span>
                      )}
                    </td>

                    <td style={styles.establishmentCell}>
                      {nomEtablissement(item.establishment_id)}
                    </td>

                    <td style={styles.dateCell}>
                      {formatDate(item.date_publication)}
                    </td>

                    <td>
                      <span
                        style={
                          item.actif
                            ? styles.statusActive
                            : styles.statusInactive
                        }
                      >
                        {item.actif ? "Publiée" : "Non publiée"}
                      </span>
                    </td>

                    <td>
                      <div style={styles.actions}>
                        <button
                          className="jn-action"
                          onClick={() => ouvrirModification(item)}
                          title="Modifier"
                        >
                          ✏️
                        </button>

                        <button
                          className="jn-action"
                          onClick={() => void modifierImportance(item)}
                          title={
                            item.important
                              ? "Retirer l'importance"
                              : "Marquer comme important"
                          }
                        >
                          {item.important ? "★" : "☆"}
                        </button>

                        <button
                          className="jn-action"
                          onClick={() => void modifierStatut(item)}
                          title={
                            item.actif ? "Dépublier" : "Publier"
                          }
                        >
                          {item.actif ? "⏸️" : "▶️"}
                        </button>

                        <button
                          className="jn-action"
                          onClick={() => void supprimerNouveaute(item)}
                          title="Supprimer"
                          style={{ color: "#A51D1D" }}
                        >
                          🗑️
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!chargement && nouveautesFiltrees.length > 0 && (
          <div style={styles.footerCount}>
            {nouveautesFiltrees.length} nouveauté(s) affichée(s) sur{" "}
            {nouveautes.length}
          </div>
        )}
      </section>

      {/* MODAL AJOUT / MODIFICATION */}

      {modalOuvert && (
        <div style={styles.overlay} onMouseDown={fermerModal}>
          <div
            className="jn-modal"
            style={styles.modal}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div style={styles.modalHeader}>
              <div>
                <div style={styles.modalEyebrow}>JM GESTION</div>

                <h2 style={styles.modalTitle}>
                  {nouveauteSelectionnee
                    ? "Modifier la nouveauté"
                    : "Nouvelle nouveauté"}
                </h2>

                <p style={styles.modalDescription}>
                  Renseignez les informations de publication.
                </p>
              </div>

              <button
                onClick={fermerModal}
                disabled={enregistrement}
                style={styles.modalClose}
              >
                ×
              </button>
            </div>

            <form onSubmit={enregistrerNouveaute}>
              <div style={styles.modalBody}>
                {erreur && (
                  <div style={styles.error}>
                    {erreur}
                  </div>
                )}

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Titre de la nouveauté *
                  </label>

                  <input
                    className="jn-input"
                    value={formulaire.titre}
                    onChange={(event) =>
                      modifierChamp("titre", event.target.value)
                    }
                    placeholder="Ex. Nouvelle gestion des paiements"
                    required
                  />
                </div>

                <div className="jn-form-grid">
                  <div style={styles.formGroup}>
                    <label style={styles.label}>Catégorie</label>

                    <select
                      className="jn-input"
                      value={formulaire.categorie}
                      onChange={(event) =>
                        modifierChamp("categorie", event.target.value)
                      }
                    >
                      <option value="Information">Information</option>
                      <option value="Mise à jour">Mise à jour</option>
                      <option value="Fonctionnalité">Fonctionnalité</option>
                      <option value="Maintenance">Maintenance</option>
                      <option value="Sécurité">Sécurité</option>
                      <option value="Annonce">Annonce</option>
                    </select>
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>Version</label>

                    <input
                      className="jn-input"
                      value={formulaire.version}
                      onChange={(event) =>
                        modifierChamp("version", event.target.value)
                      }
                      placeholder="Ex. 1.2.0"
                    />
                  </div>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>
                    Établissement concerné
                  </label>

                  <select
                    className="jn-input"
                    value={formulaire.establishment_id}
                    onChange={(event) =>
                      modifierChamp(
                        "establishment_id",
                        event.target.value,
                      )
                    }
                  >
                    <option value="">
                      Tous les établissements (publication globale)
                    </option>

                    {etablissements.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nom}
                      </option>
                    ))}
                  </select>

                  <small style={styles.help}>
                    Une publication globale utilise establishment_id = null.
                  </small>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Description courte</label>

                  <textarea
                    className="jn-input"
                    rows={2}
                    value={formulaire.description}
                    onChange={(event) =>
                      modifierChamp("description", event.target.value)
                    }
                    placeholder="Résumé visible dans la liste des nouveautés..."
                  />
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>Contenu détaillé</label>

                  <textarea
                    className="jn-input"
                    rows={5}
                    value={formulaire.contenu}
                    onChange={(event) =>
                      modifierChamp("contenu", event.target.value)
                    }
                    placeholder="Expliquez les changements ou les nouvelles fonctionnalités..."
                  />
                </div>

                <div className="jn-form-grid">
                  <div style={styles.formGroup}>
                    <label style={styles.label}>
                      Date de publication *
                    </label>

                    <input
                      className="jn-input"
                      type="datetime-local"
                      value={formulaire.date_publication}
                      onChange={(event) =>
                        modifierChamp(
                          "date_publication",
                          event.target.value,
                        )
                      }
                      required
                    />
                  </div>

                  <div style={styles.formGroup}>
                    <label style={styles.label}>Lien externe</label>

                    <input
                      className="jn-input"
                      type="url"
                      value={formulaire.lien}
                      onChange={(event) =>
                        modifierChamp("lien", event.target.value)
                      }
                      placeholder="https://..."
                    />
                  </div>
                </div>

                <div style={styles.formGroup}>
                  <label style={styles.label}>URL de l'image</label>

                  <input
                    className="jn-input"
                    type="url"
                    value={formulaire.image_url}
                    onChange={(event) =>
                      modifierChamp("image_url", event.target.value)
                    }
                    placeholder="https://..."
                  />
                </div>

                <div style={styles.options}>
                  <label style={styles.checkLabel}>
                    <input
                      type="checkbox"
                      checked={formulaire.important}
                      onChange={(event) =>
                        modifierChamp("important", event.target.checked)
                      }
                    />
                    <span>Marquer comme nouveauté importante</span>
                  </label>

                  <label style={styles.checkLabel}>
                    <input
                      type="checkbox"
                      checked={formulaire.actif}
                      onChange={(event) =>
                        modifierChamp("actif", event.target.checked)
                      }
                    />
                    <span>Publier immédiatement</span>
                  </label>
                </div>
              </div>

              <div style={styles.modalFooter}>
                <button
                  type="button"
                  className="jn-action"
                  onClick={fermerModal}
                  disabled={enregistrement}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  className="jn-primary"
                  disabled={enregistrement}
                >
                  {enregistrement
                    ? "Enregistrement..."
                    : nouveauteSelectionnee
                      ? "Enregistrer les modifications"
                      : "Créer la nouveauté"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

// ============================================================
// STAT CARD
// ============================================================

function StatCard({
  icon,
  label,
  value,
  detail,
}: {
  icon: string
  label: string
  value: number
  detail: string
}) {
  return (
    <article style={styles.statCard}>
      <div style={styles.statTop}>
        <span style={styles.statIcon}>{icon}</span>
        <span style={styles.statLabel}>{label}</span>
      </div>

      <div style={styles.statValue}>{value}</div>

      <div style={styles.statDetail}>{detail}</div>
    </article>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<string, CSSProperties> = {
  page: {
    width: "100%",
    minWidth: 0,
    color: "#211b1b",
    fontFamily: "Inter, system-ui, sans-serif",
  },

  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 20,
    marginBottom: 24,
  },

  breadcrumb: {
    color: "#8b7c7c",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: ".09em",
    marginBottom: 9,
  },

  title: {
    color: "#211b1b",
    fontSize: 27,
    fontWeight: 900,
    margin: "0 0 7px",
  },

  description: {
    color: "#766c6c",
    fontSize: 13,
    margin: 0,
    lineHeight: 1.6,
  },

  error: {
    position: "relative",
    padding: "12px 15px",
    marginBottom: 16,
    borderRadius: 9,
    border: "1px solid #edcaca",
    background: "#fff1f1",
    color: "#8c1c1c",
    fontSize: 13,
    lineHeight: 1.5,
  },

  success: {
    position: "relative",
    padding: "12px 40px 12px 15px",
    marginBottom: 16,
    borderRadius: 9,
    border: "1px solid #c9e6d3",
    background: "#effaf2",
    color: "#20653a",
    fontSize: 13,
  },

  closeMessage: {
    position: "absolute",
    right: 12,
    top: 7,
    border: 0,
    background: "transparent",
    color: "inherit",
    fontSize: 22,
    cursor: "pointer",
  },

  stats: {
    marginBottom: 19,
  },

  statCard: {
    minWidth: 0,
    background: "#fff",
    border: "1px solid #eee7e7",
    borderRadius: 13,
    padding: "17px 18px",
    boxShadow: "0 3px 12px rgba(40, 15, 15, .035)",
  },

  statTop: {
    display: "flex",
    alignItems: "center",
    gap: 9,
    marginBottom: 13,
  },

  statIcon: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 32,
    height: 32,
    borderRadius: 9,
    background: "#F4E2E2",
    fontSize: 16,
  },

  statLabel: {
    color: "#766c6c",
    fontSize: 12,
    fontWeight: 700,
  },

  statValue: {
    color: "#211b1b",
    fontSize: 27,
    fontWeight: 900,
    lineHeight: 1.2,
  },

  statDetail: {
    color: "#958989",
    fontSize: 11,
    marginTop: 6,
  },

  versionCard: {
    display: "flex",
    alignItems: "center",
    gap: 16,
    padding: 19,
    marginBottom: 20,
    border: "1px solid #ead6d6",
    borderRadius: 13,
    background: "linear-gradient(110deg, #fffafa, #F4E2E2)",
  },

  versionIcon: {
    width: 48,
    height: 48,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    borderRadius: 13,
    background: "#8F1D1D",
    color: "#fff",
    fontSize: 22,
  },

  versionLabel: {
    color: "#8F1D1D",
    fontSize: 10,
    fontWeight: 900,
    letterSpacing: ".08em",
  },

  versionTitle: {
    color: "#321515",
    fontSize: 20,
    fontWeight: 900,
    marginTop: 4,
  },

  versionDescription: {
    color: "#786666",
    fontSize: 11,
    margin: "5px 0 0",
    lineHeight: 1.5,
  },

  panel: {
    background: "#fff",
    border: "1px solid #eee7e7",
    borderRadius: 13,
    overflow: "hidden",
    boxShadow: "0 3px 12px rgba(40, 15, 15, .035)",
  },

  panelHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 15,
    padding: "19px 20px",
    borderBottom: "1px solid #eee7e7",
  },

  panelTitle: {
    color: "#251b1b",
    fontSize: 16,
    fontWeight: 900,
    margin: 0,
  },

  panelDescription: {
    color: "#8a7d7d",
    fontSize: 12,
    margin: "5px 0 0",
  },

  toolbar: {
    display: "flex",
    flexDirection: "column",
    gap: 13,
    padding: "16px 20px",
    borderBottom: "1px solid #eee7e7",
  },

  search: {
    maxWidth: 500,
  },

  filters: {
    display: "flex",
    flexWrap: "wrap",
    gap: 7,
  },

  empty: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 220,
    padding: 25,
    textAlign: "center",
    color: "#716565",
    fontSize: 13,
    gap: 9,
  },

  emptyIcon: {
    fontSize: 35,
    marginBottom: 5,
  },

  loadingIcon: {
    fontSize: 27,
    marginBottom: 5,
  },

  newsTitle: {
    display: "flex",
    alignItems: "center",
    gap: 7,
    color: "#292020",
    fontWeight: 800,
    fontSize: 13,
  },

  importantMark: {
    color: "#A66A13",
    fontSize: 15,
  },

  newsDescription: {
    color: "#918484",
    fontSize: 11,
    marginTop: 5,
    maxWidth: 250,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },

  category: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: 20,
    background: "#F4E2E2",
    color: "#8F1D1D",
    fontSize: 11,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  versionTag: {
    color: "#514343",
    fontSize: 12,
    fontWeight: 800,
  },

  muted: {
    color: "#aaa",
  },

  establishmentCell: {
    color: "#615555",
    fontSize: 12,
    maxWidth: 170,
  },

  dateCell: {
    color: "#716565",
    fontSize: 12,
    whiteSpace: "nowrap",
  },

  statusActive: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: 20,
    background: "#e8f6ec",
    color: "#24733e",
    fontSize: 11,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  statusInactive: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: 20,
    background: "#f0eeee",
    color: "#716767",
    fontSize: 11,
    fontWeight: 800,
    whiteSpace: "nowrap",
  },

  actions: {
    display: "flex",
    alignItems: "center",
    gap: 5,
  },

  footerCount: {
    padding: "12px 20px",
    borderTop: "1px solid #eee7e7",
    color: "#887b7b",
    fontSize: 11,
  },

  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    background: "rgba(20, 10, 10, .58)",
  },

  modal: {
    width: "100%",
    maxWidth: 700,
    maxHeight: "90vh",
    overflowY: "auto",
    background: "#fff",
    borderRadius: 15,
    boxShadow: "0 20px 65px rgba(0,0,0,.25)",
  },

  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 15,
    padding: "20px 23px",
    borderBottom: "1px solid #eee7e7",
  },

  modalEyebrow: {
    color: "#8F1D1D",
    fontSize: 10,
    fontWeight: 900,
    letterSpacing: ".1em",
  },

  modalTitle: {
    color: "#251b1b",
    fontSize: 19,
    fontWeight: 900,
    margin: "6px 0",
  },

  modalDescription: {
    color: "#8a7d7d",
    fontSize: 12,
    margin: 0,
  },

  modalClose: {
    border: 0,
    background: "#f5eeee",
    color: "#6c2222",
    borderRadius: 8,
    width: 33,
    height: 33,
    fontSize: 22,
    cursor: "pointer",
  },

  modalBody: {
    display: "flex",
    flexDirection: "column",
    gap: 15,
    padding: "20px 23px",
  },

  formGroup: {
    display: "flex",
    flexDirection: "column",
    gap: 7,
    minWidth: 0,
  },

  label: {
    color: "#423636",
    fontSize: 12,
    fontWeight: 800,
  },

  help: {
    color: "#8b7d7d",
    fontSize: 10,
  },

  options: {
    display: "flex",
    flexWrap: "wrap",
    gap: 18,
    padding: 13,
    background: "#fcf8f8",
    border: "1px solid #eee5e5",
    borderRadius: 9,
  },

  checkLabel: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    color: "#493c3c",
    fontSize: 12,
    fontWeight: 700,
    cursor: "pointer",
  },

  modalFooter: {
    display: "flex",
    justifyContent: "flex-end",
    flexWrap: "wrap",
    gap: 9,
    padding: "15px 23px",
    borderTop: "1px solid #eee7e7",
    background: "#fdfbfb",
  },
}
