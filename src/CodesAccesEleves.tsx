import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type CodesAccesElevesProps = {
  establishmentId: string
  onBack: () => void
}

type Eleve = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
  classe_id: string | null
}

type Classe = {
  id: string
  nom: string
  niveau: string | null
  section: string | null
  actif: boolean | null
}

type CodeAcces = {
  id: string
  establishment_id: string
  eleve_id: string
  code_acces: string
  actif: boolean
  dernier_acces: string | null
  created_at: string
  updated_at: string | null
}

type EleveAvecCode = Eleve & {
  code: CodeAcces | null
}

// ============================================================
// UTILITAIRES
// ============================================================

function nomComplet(eleve: Eleve): string {
  return [
    eleve.nom,
    eleve.postnom,
    eleve.prenom,
  ]
    .filter(Boolean)
    .join(" ")
}

function nomClasse(classe: Classe): string {
  return [
    classe.nom,
    classe.niveau,
    classe.section,
  ]
    .filter(Boolean)
    .join(" • ")
}

function formatDate(value: string | null): string {
  if (!value) return "Jamais"

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return "—"
  }

  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

// ============================================================
// GÉNÉRATION DU CODE
// ============================================================

function genererCode(): string {
  const caracteres =
    "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

  let code = ""

  for (let i = 0; i < 8; i += 1) {
    const index = Math.floor(
      Math.random() * caracteres.length,
    )

    code += caracteres[index]
  }

  return code
}

// ============================================================
// COMPOSANT
// ============================================================

export default function CodesAccesEleves({
  establishmentId,
  onBack,
}: CodesAccesElevesProps) {
  // ----------------------------------------------------------
  // DONNÉES
  // ----------------------------------------------------------

  const [eleves, setEleves] = useState<Eleve[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [codes, setCodes] = useState<CodeAcces[]>([])

  // ----------------------------------------------------------
  // ÉTATS
  // ----------------------------------------------------------

  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)

  const [search, setSearch] = useState("")
  const [filterClasse, setFilterClasse] =
    useState("toutes")
  const [filterAcces, setFilterAcces] =
    useState("tous")

  const [selectedIds, setSelectedIds] = useState<
    string[]
  >([])

  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const [showCodes, setShowCodes] = useState(true)

  // ==========================================================
  // CHARGEMENT
  // ==========================================================

  async function loadData() {
    setLoading(true)
    setError("")

    try {
      const [
        elevesResult,
        classesResult,
        codesResult,
      ] = await Promise.all([
        supabase
          .from("eleves")
          .select(
            "id, nom, postnom, prenom, matricule, classe_id",
          )
          .eq("establishment_id", establishmentId)
          .order("nom"),

        supabase
          .from("classes")
          .select(
            "id, nom, niveau, section, actif",
          )
          .eq("establishment_id", establishmentId)
          .order("nom"),

        supabase
          .from("codes_acces_eleves")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("created_at", {
            ascending: false,
          }),
      ])

      if (elevesResult.error) {
        throw elevesResult.error
      }

      if (classesResult.error) {
        throw classesResult.error
      }

      if (codesResult.error) {
        throw codesResult.error
      }

      setEleves(
        (elevesResult.data ?? []) as Eleve[],
      )

      setClasses(
        (classesResult.data ?? []) as Classe[],
      )

      setCodes(
        (codesResult.data ?? []) as CodeAcces[],
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les codes d'accès.",
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [establishmentId])

  // ==========================================================
  // MAPS
  // ==========================================================

  const classesMap = useMemo(() => {
    return new Map(
      classes.map((classe) => [
        classe.id,
        nomClasse(classe),
      ]),
    )
  }, [classes])

  const codesMap = useMemo(() => {
    return new Map(
      codes.map((code) => [
        code.eleve_id,
        code,
      ]),
    )
  }, [codes])

  // ==========================================================
  // ÉLÈVES AVEC CODE
  // ==========================================================

  const elevesAvecCodes = useMemo<
    EleveAvecCode[]
  >(() => {
    return eleves.map((eleve) => ({
      ...eleve,
      code: codesMap.get(eleve.id) ?? null,
    }))
  }, [eleves, codesMap])

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    const total = elevesAvecCodes.length

    const avecCode = elevesAvecCodes.filter(
      (eleve) => eleve.code !== null,
    ).length

    const sansCode = total - avecCode

    const actifs = elevesAvecCodes.filter(
      (eleve) =>
        eleve.code?.actif === true,
    ).length

    const inactifs = elevesAvecCodes.filter(
      (eleve) =>
        eleve.code !== null &&
        eleve.code.actif === false,
    ).length

    return {
      total,
      avecCode,
      sansCode,
      actifs,
      inactifs,
    }
  }, [elevesAvecCodes])

  // ==========================================================
  // FILTRAGE
  // ==========================================================

  const filteredEleves = useMemo(() => {
    const value = search
      .trim()
      .toLowerCase()

    return elevesAvecCodes.filter((eleve) => {
      const classe = eleve.classe_id
        ? classesMap.get(eleve.classe_id) ?? ""
        : ""

      const searchable = [
        eleve.nom,
        eleve.postnom ?? "",
        eleve.prenom ?? "",
        eleve.matricule ?? "",
        classe,
        eleve.code?.code_acces ?? "",
      ]
        .join(" ")
        .toLowerCase()

      const matchesSearch =
        !value ||
        searchable.includes(value)

      const matchesClasse =
        filterClasse === "toutes" ||
        eleve.classe_id === filterClasse

      let matchesAcces = true

      if (filterAcces === "avec") {
        matchesAcces = eleve.code !== null
      }

      if (filterAcces === "sans") {
        matchesAcces = eleve.code === null
      }

      if (filterAcces === "actif") {
        matchesAcces =
          eleve.code?.actif === true
      }

      if (filterAcces === "inactif") {
        matchesAcces =
          eleve.code !== null &&
          eleve.code.actif === false
      }

      return (
        matchesSearch &&
        matchesClasse &&
        matchesAcces
      )
    })
  }, [
    elevesAvecCodes,
    search,
    filterClasse,
    filterAcces,
    classesMap,
  ])

  // ==========================================================
  // SÉLECTION
  // ==========================================================

  const allFilteredSelected =
    filteredEleves.length > 0 &&
    filteredEleves.every((eleve) =>
      selectedIds.includes(eleve.id),
    )

  function toggleSelection(
    eleveId: string,
  ) {
    setSelectedIds((current) =>
      current.includes(eleveId)
        ? current.filter(
            (id) => id !== eleveId,
          )
        : [...current, eleveId],
    )
  }

  function toggleSelectAll() {
    if (allFilteredSelected) {
      setSelectedIds((current) =>
        current.filter(
          (id) =>
            !filteredEleves.some(
              (eleve) => eleve.id === id,
            ),
        ),
      )

      return
    }

    const ids = filteredEleves.map(
      (eleve) => eleve.id,
    )

    setSelectedIds((current) =>
      Array.from(
        new Set([...current, ...ids]),
      ),
    )
  }

  // ==========================================================
  // GÉNÉRER UN CODE UNIQUE
  // ==========================================================

  async function genererCodeUnique(): Promise<string> {
    let code = genererCode()

    for (let tentative = 0; tentative < 10; tentative += 1) {
      const { data, error: checkError } =
        await supabase
          .from("codes_acces_eleves")
          .select("id")
          .eq("establishment_id", establishmentId)
          .eq("code_acces", code)
          .maybeSingle()

      if (checkError) {
        throw checkError
      }

      if (!data) {
        return code
      }

      code = genererCode()
    }

    throw new Error(
      "Impossible de générer un code unique.",
    )
  }

  // ==========================================================
  // CRÉER UN CODE POUR UN ÉLÈVE
  // ==========================================================

  async function creerCode(eleveId: string) {
    setProcessing(true)
    setError("")
    setMessage("")

    try {
      const code = await genererCodeUnique()

      const { data, error: insertError } =
        await supabase
          .from("codes_acces_eleves")
          .insert({
            establishment_id:
              establishmentId,
            eleve_id: eleveId,
            code_acces: code,
            actif: true,
          })
          .select()
          .single()

      if (insertError) {
        throw insertError
      }

      setCodes((current) => [
        data as CodeAcces,
        ...current,
      ])

      setMessage(
        "Code d'accès généré avec succès.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de générer le code.",
      )
    } finally {
      setProcessing(false)
    }
  }

  // ==========================================================
  // RÉGÉNÉRER UN CODE
  // ==========================================================

  async function regenererCode(
    eleve: EleveAvecCode,
  ) {
    if (!eleve.code) {
      await creerCode(eleve.id)
      return
    }

    const confirmed = window.confirm(
      `Voulez-vous vraiment régénérer le code de ${nomComplet(
        eleve,
      )} ? L'ancien code ne fonctionnera plus.`,
    )

    if (!confirmed) return

    setProcessing(true)
    setError("")
    setMessage("")

    try {
      const nouveauCode =
        await genererCodeUnique()

      const { data, error: updateError } =
        await supabase
          .from("codes_acces_eleves")
          .update({
            code_acces: nouveauCode,
            actif: true,
            updated_at:
              new Date().toISOString(),
          })
          .eq("id", eleve.code.id)
          .eq(
            "establishment_id",
            establishmentId,
          )
          .select()
          .single()

      if (updateError) {
        throw updateError
      }

      setCodes((current) =>
        current.map((item) =>
          item.id === eleve.code?.id
            ? (data as CodeAcces)
            : item,
        ),
      )

      setMessage(
        "Nouveau code généré avec succès.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de régénérer le code.",
      )
    } finally {
      setProcessing(false)
    }
  }

  // ==========================================================
  // ACTIVER / DÉSACTIVER
  // ==========================================================

  async function toggleCode(
    eleve: EleveAvecCode,
  ) {
    if (!eleve.code) return

    const nouveauStatut =
      !eleve.code.actif

    setError("")
    setMessage("")

    try {
      const { error: updateError } =
        await supabase
          .from("codes_acces_eleves")
          .update({
            actif: nouveauStatut,
            updated_at:
              new Date().toISOString(),
          })
          .eq("id", eleve.code.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (updateError) {
        throw updateError
      }

      setCodes((current) =>
        current.map((item) =>
          item.id === eleve.code?.id
            ? {
                ...item,
                actif: nouveauStatut,
                updated_at:
                  new Date().toISOString(),
              }
            : item,
        ),
      )

      setMessage(
        nouveauStatut
          ? "Accès activé."
          : "Accès désactivé.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de modifier l'accès.",
      )
    }
  }

  // ==========================================================
  // GÉNÉRATION EN MASSE
  // ==========================================================

  async function genererCodesSelectionnes() {
    if (selectedIds.length === 0) {
      setError(
        "Sélectionnez au moins un élève.",
      )
      return
    }

    const sansCode = elevesAvecCodes.filter(
      (eleve) =>
        selectedIds.includes(eleve.id) &&
        eleve.code === null,
    )

    if (sansCode.length === 0) {
      setError(
        "Tous les élèves sélectionnés possèdent déjà un code.",
      )
      return
    }

    setProcessing(true)
    setError("")
    setMessage("")

    try {
      const nouveauxCodes: CodeAcces[] = []

      for (const eleve of sansCode) {
        const code =
          await genererCodeUnique()

        const { data, error: insertError } =
          await supabase
            .from("codes_acces_eleves")
            .insert({
              establishment_id:
                establishmentId,
              eleve_id: eleve.id,
              code_acces: code,
              actif: true,
            })
            .select()
            .single()

        if (insertError) {
          throw insertError
        }

        nouveauxCodes.push(
          data as CodeAcces,
        )
      }

      setCodes((current) => [
        ...nouveauxCodes,
        ...current,
      ])

      setSelectedIds([])

      setMessage(
        `${nouveauxCodes.length} code${
          nouveauxCodes.length > 1
            ? "s"
            : ""
        } généré${
          nouveauxCodes.length > 1
            ? "s"
            : ""
        } avec succès.`,
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Une erreur est survenue pendant la génération.",
      )
    } finally {
      setProcessing(false)
    }
  }

  // ==========================================================
  // SUPPRIMER CODE
  // ==========================================================

  async function supprimerCode(
    eleve: EleveAvecCode,
  ) {
    if (!eleve.code) return

    const confirmed = window.confirm(
      `Supprimer le code de ${nomComplet(
        eleve,
      )} ?`,
    )

    if (!confirmed) return

    setError("")
    setMessage("")

    try {
      const { error: deleteError } =
        await supabase
          .from("codes_acces_eleves")
          .delete()
          .eq("id", eleve.code.id)
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (deleteError) {
        throw deleteError
      }

      setCodes((current) =>
        current.filter(
          (item) =>
            item.id !== eleve.code?.id,
        ),
      )

      setMessage(
        "Code supprimé avec succès.",
      )
    } catch (err) {
      console.error(err)

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer le code.",
      )
    }
  }

  // ==========================================================
  // COPIER
  // ==========================================================

  async function copierCode(
    code: string,
  ) {
    try {
      await navigator.clipboard.writeText(
        code,
      )

      setMessage(
        "Code copié dans le presse-papiers.",
      )
    } catch {
      setError(
        "Impossible de copier le code.",
      )
    }
  }

  // ==========================================================
  // IMPRESSION
  // ==========================================================

  function imprimerCodes() {
    window.print()
  }

  // ==========================================================
  // RENDU
  // ==========================================================

  return (
    <div style={styles.page}>
      {/* ================================================== */}
      {/* EN-TÊTE */}
      {/* ================================================== */}

      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <button
            type="button"
            onClick={onBack}
            style={styles.backButton}
          >
            ← Retour
          </button>

          <div>
            <h1 style={styles.title}>
              🔐 Codes d'accès élèves
            </h1>

            <p style={styles.subtitle}>
              Gérez les identifiants permettant aux
              élèves d'accéder à leur espace.
            </p>
          </div>
        </div>

        <div style={styles.headerActions}>
          <button
            type="button"
            onClick={() =>
              setShowCodes((current) => !current)
            }
            style={styles.secondaryButton}
          >
            {showCodes
              ? "🙈 Masquer les codes"
              : "👁️ Afficher les codes"}
          </button>

          <button
            type="button"
            onClick={imprimerCodes}
            style={styles.secondaryButton}
          >
            🖨️ Imprimer
          </button>

          <button
            type="button"
            onClick={() =>
              void loadData()
            }
            style={styles.secondaryButton}
          >
            ↻ Actualiser
          </button>
        </div>
      </header>

      {/* ================================================== */}
      {/* MESSAGES */}
      {/* ================================================== */}

      {message && (
        <div style={styles.successMessage}>
          ✓ {message}
        </div>
      )}

      {error && (
        <div style={styles.errorMessage}>
          ⚠️ {error}
        </div>
      )}

      {/* ================================================== */}
      {/* STATISTIQUES */}
      {/* ================================================== */}

      <section style={styles.statsGrid}>
        <div style={styles.statCard}>
          <div style={styles.statIcon}>
            👨‍🎓
          </div>

          <div>
            <div style={styles.statLabel}>
              Total élèves
            </div>

            <div style={styles.statValue}>
              {stats.total}
            </div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div
            style={{
              ...styles.statIcon,
              background: "#ecfdf5",
            }}
          >
            🔑
          </div>

          <div>
            <div style={styles.statLabel}>
              Avec un code
            </div>

            <div style={styles.statValue}>
              {stats.avecCode}
            </div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div
            style={{
              ...styles.statIcon,
              background: "#fff7ed",
            }}
          >
            ⚠️
          </div>

          <div>
            <div style={styles.statLabel}>
              Sans code
            </div>

            <div style={styles.statValue}>
              {stats.sansCode}
            </div>
          </div>
        </div>

        <div style={styles.statCard}>
          <div
            style={{
              ...styles.statIcon,
              background: "#eff6ff",
            }}
          >
            🟢
          </div>

          <div>
            <div style={styles.statLabel}>
              Accès actifs
            </div>

            <div style={styles.statValue}>
              {stats.actifs}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================== */}
      {/* FILTRES */}
      {/* ================================================== */}

      <section style={styles.filterCard}>
        <div style={styles.searchWrapper}>
          <span>🔎</span>

          <input
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Rechercher un élève, matricule ou code..."
            style={styles.searchInput}
          />
        </div>

        <select
          value={filterClasse}
          onChange={(event) =>
            setFilterClasse(
              event.target.value,
            )
          }
          style={styles.select}
        >
          <option value="toutes">
            Toutes les classes
          </option>

          {classes.map((classe) => (
            <option
              key={classe.id}
              value={classe.id}
            >
              {nomClasse(classe)}
            </option>
          ))}
        </select>

        <select
          value={filterAcces}
          onChange={(event) =>
            setFilterAcces(
              event.target.value,
            )
          }
          style={styles.select}
        >
          <option value="tous">
            Tous les accès
          </option>

          <option value="avec">
            Avec code
          </option>

          <option value="sans">
            Sans code
          </option>

          <option value="actif">
            Accès actifs
          </option>

          <option value="inactif">
            Accès désactivés
          </option>
        </select>

        <button
          type="button"
          onClick={() => {
            setSearch("")
            setFilterClasse("toutes")
            setFilterAcces("tous")
          }}
          style={styles.resetButton}
        >
          Réinitialiser
        </button>
      </section>

      {/* ================================================== */}
      {/* BARRE D'ACTIONS */}
      {/* ================================================== */}

      <section style={styles.actionBar}>
        <div>
          <strong>
            {selectedIds.length}
          </strong>{" "}
          élève
          {selectedIds.length > 1
            ? "s"
            : ""}{" "}
          sélectionné
          {selectedIds.length > 1
            ? "s"
            : ""}
        </div>

        <button
          type="button"
          disabled={
            processing ||
            selectedIds.length === 0
          }
          onClick={() =>
            void genererCodesSelectionnes()
          }
          style={{
            ...styles.primaryButton,
            opacity:
              processing ||
              selectedIds.length === 0
                ? 0.55
                : 1,
            cursor:
              processing ||
              selectedIds.length === 0
                ? "not-allowed"
                : "pointer",
          }}
        >
          🔑 Générer les codes sélectionnés
        </button>
      </section>

      {/* ================================================== */}
      {/* TABLEAU */}
      {/* ================================================== */}

      <section style={styles.tableCard}>
        <div style={styles.tableHeader}>
          <div>
            <h2 style={styles.tableTitle}>
              Accès des élèves
            </h2>

            <p style={styles.tableSubtitle}>
              {filteredEleves.length} élève
              {filteredEleves.length > 1
                ? "s"
                : ""}{" "}
              affiché
              {filteredEleves.length > 1
                ? "s"
                : ""}
            </p>
          </div>
        </div>

        {loading ? (
          <div style={styles.loading}>
            <div style={styles.spinner} />
            Chargement des élèves...
          </div>
        ) : filteredEleves.length === 0 ? (
          <div style={styles.empty}>
            <div style={styles.emptyIcon}>
              👨‍🎓
            </div>

            <h3>
              Aucun élève trouvé
            </h3>

            <p>
              Modifiez vos critères de recherche.
            </p>
          </div>
        ) : (
          <div style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>
                    <input
                      type="checkbox"
                      checked={
                        allFilteredSelected
                      }
                      onChange={
                        toggleSelectAll
                      }
                    />
                  </th>

                  <th style={styles.th}>
                    Élève
                  </th>

                  <th style={styles.th}>
                    Matricule
                  </th>

                  <th style={styles.th}>
                    Classe
                  </th>

                  <th style={styles.th}>
                    Code d'accès
                  </th>

                  <th style={styles.th}>
                    Statut
                  </th>

                  <th style={styles.th}>
                    Dernier accès
                  </th>

                  <th style={styles.th}>
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredEleves.map(
                  (eleve) => (
                    <tr key={eleve.id}>
                      <td style={styles.td}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(
                            eleve.id,
                          )}
                          onChange={() =>
                            toggleSelection(
                              eleve.id,
                            )
                          }
                        />
                      </td>

                      <td style={styles.td}>
                        <div style={styles.studentCell}>
                          <div
                            style={
                              styles.avatar
                            }
                          >
                            {(
                              eleve.nom?.[0] ??
                              "?"
                            ).toUpperCase()}
                          </div>

                          <div>
                            <div
                              style={
                                styles.studentName
                              }
                            >
                              {nomComplet(
                                eleve,
                              )}
                            </div>

                            {eleve.matricule && (
                              <div
                                style={
                                  styles.mutedText
                                }
                              >
                                {eleve.matricule}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td style={styles.td}>
                        {eleve.matricule ||
                          "—"}
                      </td>

                      <td style={styles.td}>
                        {eleve.classe_id
                          ? classesMap.get(
                              eleve.classe_id,
                            ) ?? "—"
                          : "Non affecté"}
                      </td>

                      <td style={styles.td}>
                        {eleve.code ? (
                          <div
                            style={
                              styles.codeCell
                            }
                          >
                            <span
                              style={
                                styles.code
                              }
                            >
                              {showCodes
                                ? eleve.code
                                    .code_acces
                                : "••••••••"}
                            </span>

                            {showCodes && (
                              <button
                                type="button"
                                onClick={() =>
                                  void copierCode(
                                    eleve.code!
                                      .code_acces,
                                  )
                                }
                                style={
                                  styles.copyButton
                                }
                                title="Copier"
                              >
                                📋
                              </button>
                            )}
                          </div>
                        ) : (
                          <span
                            style={
                              styles.noCode
                            }
                          >
                            Aucun code
                          </span>
                        )}
                      </td>

                      <td style={styles.td}>
                        {eleve.code ? (
                          <span
                            style={{
                              ...styles.statusBadge,
                              ...(eleve.code
                                .actif
                                ? styles.activeBadge
                                : styles.inactiveBadge),
                            }}
                          >
                            {eleve.code.actif
                              ? "Actif"
                              : "Désactivé"}
                          </span>
                        ) : (
                          <span
                            style={{
                              ...styles.statusBadge,
                              ...styles.missingBadge,
                            }}
                          >
                            Non créé
                          </span>
                        )}
                      </td>

                      <td style={styles.td}>
                        {eleve.code
                          ? formatDate(
                              eleve.code
                                .dernier_acces,
                            )
                          : "—"}
                      </td>

                      <td style={styles.td}>
                        <div
                          style={
                            styles.actionGroup
                          }
                        >
                          {!eleve.code ? (
                            <button
                              type="button"
                              disabled={
                                processing
                              }
                              onClick={() =>
                                void creerCode(
                                  eleve.id,
                                )
                              }
                              style={
                                styles.smallPrimary
                              }
                            >
                              🔑 Générer
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  void regenererCode(
                                    eleve,
                                  )
                                }
                                style={
                                  styles.smallButton
                                }
                                title="Régénérer"
                              >
                                🔄
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  void toggleCode(
                                    eleve,
                                  )
                                }
                                style={
                                  styles.smallButton
                                }
                                title={
                                  eleve.code
                                    .actif
                                    ? "Désactiver"
                                    : "Activer"
                                }
                              >
                                {eleve.code
                                  .actif
                                  ? "🔒"
                                  : "🔓"}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  void supprimerCode(
                                    eleve,
                                  )
                                }
                                style={{
                                  ...styles.smallButton,
                                  ...styles.deleteButton,
                                }}
                                title="Supprimer"
                              >
                                🗑️
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ================================================== */}
      {/* INFORMATION */}
      {/* ================================================== */}

      <section style={styles.infoCard}>
        <div style={styles.infoIcon}>
          💡
        </div>

        <div>
          <h3 style={styles.infoTitle}>
            Fonctionnement
          </h3>

          <p style={styles.infoText}>
            Chaque élève peut recevoir un code unique
            permettant son identification dans son
            espace personnel. Vous pouvez désactiver un
            accès sans supprimer définitivement le code.
          </p>
        </div>
      </section>

      {/* ================================================== */}
      {/* STYLE IMPRESSION */}
      {/* ================================================== */}

      <style>
        {`
          @media print {
            body {
              background: white !important;
            }

            button,
            input,
            select {
              display: none !important;
            }

            .no-print {
              display: none !important;
            }
          }

          @media (max-width: 900px) {
            .filters-responsive {
              grid-template-columns: 1fr !important;
            }
          }
        `}
      </style>
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#f4f7fb",
    padding: "24px",
    color: "#172033",
    fontFamily:
      "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    boxSizing: "border-box",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
    marginBottom: "24px",
    flexWrap: "wrap",
  },

  headerLeft: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
  },

  backButton: {
    border: "none",
    background: "#ffffff",
    color: "#334155",
    padding: "10px 14px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 600,
    boxShadow:
      "0 2px 8px rgba(15, 23, 42, 0.06)",
  },

  title: {
    margin: 0,
    fontSize: "28px",
    fontWeight: 800,
    letterSpacing: "-0.5px",
  },

  subtitle: {
    margin: "5px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  headerActions: {
    display: "flex",
    gap: "9px",
    flexWrap: "wrap",
  },

  primaryButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #2563eb, #1d4ed8)",
    color: "#ffffff",
    padding: "11px 16px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 700,
    boxShadow:
      "0 4px 12px rgba(37, 99, 235, 0.2)",
  },

  secondaryButton: {
    border: "1px solid #dbe3ef",
    background: "#ffffff",
    color: "#334155",
    padding: "10px 14px",
    borderRadius: "10px",
    cursor: "pointer",
    fontWeight: 600,
  },

  successMessage: {
    background: "#ecfdf5",
    border: "1px solid #a7f3d0",
    color: "#047857",
    padding: "13px 16px",
    borderRadius: "10px",
    marginBottom: "18px",
    fontWeight: 600,
  },

  errorMessage: {
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    padding: "13px 16px",
    borderRadius: "10px",
    marginBottom: "18px",
    fontWeight: 600,
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "16px",
    marginBottom: "20px",
  },

  statCard: {
    background: "#ffffff",
    border: "1px solid #e6ebf2",
    borderRadius: "14px",
    padding: "18px",
    display: "flex",
    alignItems: "center",
    gap: "14px",
    boxShadow:
      "0 3px 12px rgba(15, 23, 42, 0.04)",
  },

  statIcon: {
    width: "46px",
    height: "46px",
    borderRadius: "12px",
    background: "#eff6ff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "21px",
  },

  statLabel: {
    color: "#64748b",
    fontSize: "13px",
    marginBottom: "3px",
  },

  statValue: {
    fontSize: "24px",
    fontWeight: 800,
  },

  filterCard: {
    display: "grid",
    gridTemplateColumns:
      "minmax(250px, 1.6fr) repeat(2, minmax(180px, 1fr)) auto",
    gap: "10px",
    alignItems: "center",
    background: "#ffffff",
    border: "1px solid #e6ebf2",
    borderRadius: "14px",
    padding: "16px",
    marginBottom: "16px",
  },

  searchWrapper: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    border: "1px solid #dbe3ef",
    borderRadius: "10px",
    padding: "0 12px",
    background: "#ffffff",
  },

  searchInput: {
    width: "100%",
    border: "none",
    outline: "none",
    padding: "11px 4px",
    fontSize: "14px",
    background: "transparent",
  },

  select: {
    width: "100%",
    border: "1px solid #dbe3ef",
    borderRadius: "10px",
    padding: "11px 12px",
    background: "#ffffff",
    color: "#334155",
    outline: "none",
  },

  resetButton: {
    border: "1px solid #dbe3ef",
    background: "#f8fafc",
    color: "#475569",
    padding: "10px 13px",
    borderRadius: "10px",
    cursor: "pointer",
    whiteSpace: "nowrap",
  },

  actionBar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "15px",
    background: "#ffffff",
    border: "1px solid #e6ebf2",
    borderRadius: "14px",
    padding: "14px 16px",
    marginBottom: "16px",
    flexWrap: "wrap",
  },

  tableCard: {
    background: "#ffffff",
    border: "1px solid #e6ebf2",
    borderRadius: "14px",
    overflow: "hidden",
    boxShadow:
      "0 3px 12px rgba(15, 23, 42, 0.04)",
  },

  tableHeader: {
    padding: "18px 20px",
    borderBottom: "1px solid #edf1f6",
  },

  tableTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 800,
  },

  tableSubtitle: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  tableWrapper: {
    overflowX: "auto",
  },

  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "1100px",
  },

  th: {
    textAlign: "left",
    padding: "13px 14px",
    background: "#f8fafc",
    color: "#475569",
    fontSize: "12px",
    fontWeight: 800,
    textTransform: "uppercase",
    letterSpacing: "0.35px",
    borderBottom:
      "1px solid #e5e7eb",
  },

  td: {
    padding: "14px",
    borderBottom:
      "1px solid #edf1f6",
    fontSize: "14px",
    verticalAlign: "middle",
  },

  studentCell: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },

  avatar: {
    width: "38px",
    height: "38px",
    borderRadius: "50%",
    background: "#eff6ff",
    color: "#2563eb",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 800,
  },

  studentName: {
    fontWeight: 750,
  },

  mutedText: {
    color: "#64748b",
    fontSize: "12px",
    marginTop: "3px",
  },

  codeCell: {
    display: "flex",
    alignItems: "center",
    gap: "7px",
  },

  code: {
    fontFamily:
      "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
    fontWeight: 800,
    letterSpacing: "1.5px",
    background: "#f1f5f9",
    borderRadius: "7px",
    padding: "7px 9px",
    color: "#172033",
  },

  copyButton: {
    border: "1px solid #dbe3ef",
    background: "#ffffff",
    borderRadius: "7px",
    width: "32px",
    height: "32px",
    cursor: "pointer",
  },

  noCode: {
    color: "#94a3b8",
    fontStyle: "italic",
  },

  statusBadge: {
    display: "inline-flex",
    alignItems: "center",
    padding: "6px 9px",
    borderRadius: "999px",
    fontSize: "12px",
    fontWeight: 700,
    whiteSpace: "nowrap",
  },

  activeBadge: {
    background: "#dcfce7",
    color: "#166534",
  },

  inactiveBadge: {
    background: "#e2e8f0",
    color: "#475569",
  },

  missingBadge: {
    background: "#fff7ed",
    color: "#c2410c",
  },

  actionGroup: {
    display: "flex",
    gap: "6px",
    flexWrap: "wrap",
  },

  smallPrimary: {
    border: "none",
    background: "#eff6ff",
    color: "#1d4ed8",
    padding: "8px 10px",
    borderRadius: "8px",
    cursor: "pointer",
    fontWeight: 700,
  },

  smallButton: {
    width: "34px",
    height: "34px",
    border: "1px solid #dbe3ef",
    borderRadius: "8px",
    background: "#ffffff",
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
  },

  deleteButton: {
    color: "#dc2626",
  },

  loading: {
    minHeight: "280px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "12px",
    color: "#64748b",
  },

  spinner: {
    width: "30px",
    height: "30px",
    borderRadius: "50%",
    border: "3px solid #dbeafe",
    borderTopColor: "#2563eb",
  },

  empty: {
    minHeight: "280px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    color: "#64748b",
    textAlign: "center",
  },

  emptyIcon: {
    fontSize: "44px",
    marginBottom: "10px",
  },

  infoCard: {
    display: "flex",
    gap: "14px",
    alignItems: "flex-start",
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    borderRadius: "14px",
    padding: "17px",
    marginTop: "18px",
  },

  infoIcon: {
    fontSize: "24px",
  },

  infoTitle: {
    margin: 0,
    fontSize: "15px",
    color: "#1e3a8a",
  },

  infoText: {
    margin: "5px 0 0",
    color: "#475569",
    fontSize: "13px",
    lineHeight: 1.6,
  },
}