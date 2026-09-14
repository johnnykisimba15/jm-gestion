import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
} from "react"

import * as XLSX from "xlsx"

import { supabase } from "./lib/supabaseClient"

// ============================================================
// TYPES
// ============================================================

type ImporterElevesProps = {
  establishmentId: string
  onBack: () => void
}

type RowData = Record<string, string>

type ColumnMapping = {
  nom: string
  postnom: string
  prenom: string
  sexe: string
  dateNaissance: string
  lieuNaissance: string
  matricule: string
  telephone: string
  email: string
  adresse: string
  classe: string
  statut: string
  nationalite: string
  responsable: string
  telephoneResponsable: string
}

type PreparedStudent = {
  rowNumber: number
  data: RowData
  valid: boolean
  duplicate: boolean
  errors: string[]
}

type ImportStatus =
  | "idle"
  | "reading"
  | "checking"
  | "importing"
  | "success"
  | "error"

// ============================================================
// CONSTANTES
// ============================================================

const FIELD_LABELS: Record<
  keyof ColumnMapping,
  string
> = {
  nom: "Nom",
  postnom: "Postnom",
  prenom: "Prénom",
  sexe: "Sexe",
  dateNaissance: "Date de naissance",
  lieuNaissance: "Lieu de naissance",
  matricule: "Matricule",
  telephone: "Téléphone",
  email: "E-mail",
  adresse: "Adresse",
  classe: "Classe",
  statut: "Statut",
  nationalite: "Nationalité",
  responsable: "Responsable",
  telephoneResponsable:
    "Téléphone responsable",
}

const REQUIRED_FIELDS: Array<
  keyof ColumnMapping
> = ["nom", "prenom"]

// ============================================================
// HELPERS
// ============================================================

function cleanText(value: unknown): string {
  if (
    value === null ||
    value === undefined
  ) {
    return ""
  }

  return String(value).trim()
}

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

function normalizeHeader(value: string): string {
  return normalizeText(value)
    .replace(/[_\-./]/g, " ")
    .replace(/\s+/g, " ")
}

function normalizePhone(value: string): string {
  return value
    .replace(/\s+/g, "")
    .replace(/[-().]/g, "")
}

function normalizeMatricule(
  value: string,
): string {
  return normalizeText(value).replace(
    /\s+/g,
    "",
  )
}

function guessColumn(
  headers: string[],
  aliases: string[],
): string {
  const normalizedAliases =
    aliases.map(normalizeHeader)

  for (const header of headers) {
    const normalizedHeader =
      normalizeHeader(header)

    if (
      normalizedAliases.includes(
        normalizedHeader,
      )
    ) {
      return header
    }
  }

  for (const header of headers) {
    const normalizedHeader =
      normalizeHeader(header)

    for (const alias of normalizedAliases) {
      if (
        normalizedHeader.includes(alias) ||
        alias.includes(normalizedHeader)
      ) {
        return header
      }
    }
  }

  return ""
}

function buildAutomaticMapping(
  headers: string[],
): ColumnMapping {
  return {
    nom: guessColumn(headers, [
      "nom",
      "nom famille",
      "nom de famille",
      "last name",
      "lastname",
    ]),

    postnom: guessColumn(headers, [
      "postnom",
      "middle name",
      "middle",
    ]),

    prenom: guessColumn(headers, [
      "prenom",
      "prénom",
      "first name",
      "firstname",
    ]),

    sexe: guessColumn(headers, [
      "sexe",
      "genre",
      "gender",
    ]),

    dateNaissance: guessColumn(headers, [
      "date naissance",
      "date de naissance",
      "date naissance eleve",
      "date of birth",
      "birth date",
    ]),

    lieuNaissance: guessColumn(headers, [
      "lieu naissance",
      "lieu de naissance",
      "birth place",
      "place of birth",
    ]),

    matricule: guessColumn(headers, [
      "matricule",
      "numero matricule",
      "numéro matricule",
      "numero",
      "student number",
      "student id",
    ]),

    telephone: guessColumn(headers, [
      "telephone",
      "téléphone",
      "phone",
      "tel",
      "telephone eleve",
    ]),

    email: guessColumn(headers, [
      "email",
      "e mail",
      "e-mail",
      "mail",
    ]),

    adresse: guessColumn(headers, [
      "adresse",
      "address",
      "adresse domicile",
    ]),

    classe: guessColumn(headers, [
      "classe",
      "class",
      "classe eleve",
      "nom classe",
      "niveau",
    ]),

    statut: guessColumn(headers, [
      "statut",
      "status",
      "etat",
      "état",
    ]),

    nationalite: guessColumn(headers, [
      "nationalite",
      "nationalité",
      "nationality",
    ]),

    responsable: guessColumn(headers, [
      "responsable",
      "parent",
      "nom responsable",
      "parent nom",
      "tuteur",
      "nom tuteur",
    ]),

    telephoneResponsable:
      guessColumn(headers, [
        "telephone responsable",
        "telephone parent",
        "parent telephone",
        "telephone tuteur",
      ]),
  }
}

function formatExcelDate(
  value: string,
): string {
  if (!value) {
    return ""
  }

  // Date Excel sous forme de numéro
  const numericValue = Number(value)

  if (
    !Number.isNaN(numericValue) &&
    numericValue > 20000 &&
    numericValue < 70000
  ) {
    const date =
      XLSX.SSF.parse_date_code(
        numericValue,
      )

    if (date) {
      const month = String(
        date.m,
      ).padStart(2, "0")

      const day = String(
        date.d,
      ).padStart(2, "0")

      return `${date.y}-${month}-${day}`
    }
  }

  // Date JS
  const date = new Date(value)

  if (!Number.isNaN(date.getTime())) {
    return date
      .toISOString()
      .slice(0, 10)
  }

  return value
}

function normalizeSexe(
  value: string,
): string {
  const normalized =
    normalizeText(value)

  if (
    normalized === "m" ||
    normalized === "masculin" ||
    normalized === "homme" ||
    normalized === "garcon"
  ) {
    return "M"
  }

  if (
    normalized === "f" ||
    normalized === "feminin" ||
    normalized === "femme" ||
    normalized === "fille"
  ) {
    return "F"
  }

  return value.trim()
}

function normalizeStatut(
  value: string,
): string {
  if (!value) {
    return "Actif"
  }

  const normalized =
    normalizeText(value)

  if (
    normalized === "actif" ||
    normalized === "active" ||
    normalized === "inscrit" ||
    normalized === "inscrite"
  ) {
    return "Actif"
  }

  if (
    normalized === "inactif" ||
    normalized === "inactive" ||
    normalized === "radie" ||
    normalized === "sorti"
  ) {
    return "Inactif"
  }

  return value.trim()
}

function getMappedValue(
  row: RowData,
  column: string,
): string {
  if (!column) {
    return ""
  }

  return cleanText(row[column])
}

function emptyMapping(): ColumnMapping {
  return {
    nom: "",
    postnom: "",
    prenom: "",
    sexe: "",
    dateNaissance: "",
    lieuNaissance: "",
    matricule: "",
    telephone: "",
    email: "",
    adresse: "",
    classe: "",
    statut: "",
    nationalite: "",
    responsable: "",
    telephoneResponsable: "",
  }
}

// ============================================================
// COMPOSANT PRINCIPAL
// ============================================================

export default function ImporterEleves({
  establishmentId,
  onBack,
}: ImporterElevesProps) {
  const fileInputRef =
    useRef<HTMLInputElement | null>(
      null,
    )

  const [fileName, setFileName] =
    useState("")

  const [headers, setHeaders] =
    useState<string[]>([])

  const [rows, setRows] =
    useState<RowData[]>([])

  const [mapping, setMapping] =
    useState<ColumnMapping>(
      emptyMapping(),
    )

  const [preparedStudents, setPreparedStudents] =
    useState<PreparedStudent[]>([])

  const [status, setStatus] =
    useState<ImportStatus>("idle")

  const [error, setError] =
    useState("")

  const [successMessage, setSuccessMessage] =
    useState("")

  const [selectedPreviewRows, setSelectedPreviewRows] =
    useState(10)

  const [importProgress, setImportProgress] =
    useState(0)

  const [importedCount, setImportedCount] =
    useState(0)

  const [skippedCount, setSkippedCount] =
    useState(0)

  // ==========================================================
  // LECTURE DU FICHIER
  // ==========================================================

  async function handleFileChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file =
      event.target.files?.[0]

    if (!file) {
      return
    }

    setStatus("reading")
    setError("")
    setSuccessMessage("")
    setPreparedStudents([])
    setImportedCount(0)
    setSkippedCount(0)
    setImportProgress(0)
    setFileName(file.name)

    try {
      const buffer =
        await file.arrayBuffer()

      const workbook =
        XLSX.read(buffer, {
          type: "array",
          cellDates: true,
        })

      if (
        workbook.SheetNames.length === 0
      ) {
        throw new Error(
          "Le fichier ne contient aucune feuille.",
        )
      }

      const firstSheet =
        workbook.Sheets[
          workbook.SheetNames[0]
        ]

      const json =
        XLSX.utils.sheet_to_json(
          firstSheet,
          {
            defval: "",
            raw: false,
          },
        ) as Record<
          string,
          unknown
        >[]

      if (json.length === 0) {
        throw new Error(
          "La feuille sélectionnée est vide.",
        )
      }

      const detectedHeaders =
        Object.keys(json[0])

      if (detectedHeaders.length === 0) {
        throw new Error(
          "Impossible de détecter les colonnes du fichier.",
        )
      }

      const convertedRows: RowData[] =
        json.map((item) => {
          const result: RowData = {}

          for (const header of detectedHeaders) {
            result[header] =
              cleanText(item[header])
          }

          return result
        })

      setHeaders(detectedHeaders)
      setRows(convertedRows)

      setMapping(
        buildAutomaticMapping(
          detectedHeaders,
        ),
      )

      setStatus("idle")
    } catch (err) {
      console.error(
        "Erreur lecture fichier :",
        err,
      )

      setStatus("error")

      setError(
        err instanceof Error
          ? err.message
          : "Impossible de lire le fichier.",
      )
    }
  }

  // ==========================================================
  // PRÉPARATION / VALIDATION
  // ==========================================================

  function prepareImport() {
    if (rows.length === 0) {
      setError(
        "Veuillez d'abord sélectionner un fichier.",
      )
      return
    }

    setError("")
    setSuccessMessage("")
    setStatus("checking")

    const prepared: PreparedStudent[] =
      rows.map((row, index) => {
        const errors: string[] = []

        const nom = getMappedValue(
          row,
          mapping.nom,
        )

        const prenom = getMappedValue(
          row,
          mapping.prenom,
        )

        const matricule =
          getMappedValue(
            row,
            mapping.matricule,
          )

        const telephone =
          getMappedValue(
            row,
            mapping.telephone,
          )

        const email = getMappedValue(
          row,
          mapping.email,
        )

        if (!nom) {
          errors.push(
            "Nom manquant",
          )
        }

        if (!prenom) {
          errors.push(
            "Prénom manquant",
          )
        }

        if (
          email &&
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
            email,
          )
        ) {
          errors.push(
            "E-mail invalide",
          )
        }

        if (
          mapping.sexe &&
          getMappedValue(
            row,
            mapping.sexe,
          )
        ) {
          const sexe =
            normalizeSexe(
              getMappedValue(
                row,
                mapping.sexe,
              ),
            )

          if (
            sexe !== "M" &&
            sexe !== "F"
          ) {
            errors.push(
              "Sexe invalide",
            )
          }
        }

        if (telephone) {
          const phone =
            normalizePhone(
              telephone,
            )

          if (
            phone.length < 7
          ) {
            errors.push(
              "Téléphone invalide",
            )
          }
        }

        const identityKey =
          normalizeText(
            [
              nom,
              getMappedValue(
                row,
                mapping.postnom,
              ),
              prenom,
            ].join("|"),
          )

        const matriculeKey =
          normalizeMatricule(
            matricule,
          )

        const duplicateInFile =
          rows.some(
            (otherRow, otherIndex) => {
              if (
                otherIndex === index
              ) {
                return false
              }

              const otherNom =
                getMappedValue(
                  otherRow,
                  mapping.nom,
                )

              const otherPrenom =
                getMappedValue(
                  otherRow,
                  mapping.prenom,
                )

              const otherPostnom =
                getMappedValue(
                  otherRow,
                  mapping.postnom,
                )

              const otherMatricule =
                normalizeMatricule(
                  getMappedValue(
                    otherRow,
                    mapping.matricule,
                  ),
                )

              const otherIdentity =
                normalizeText(
                  [
                    otherNom,
                    otherPostnom,
                    otherPrenom,
                  ].join("|"),
                )

              if (
                identityKey &&
                identityKey ===
                  otherIdentity
              ) {
                return true
              }

              if (
                matriculeKey &&
                matriculeKey ===
                  otherMatricule
              ) {
                return true
              }

              return false
            },
          )

        return {
          rowNumber: index + 2,
          data: row,
          valid: errors.length === 0,
          duplicate:
            duplicateInFile,
          errors,
        }
      })

    setPreparedStudents(prepared)
    setStatus("idle")
  }

  // ==========================================================
  // STATISTIQUES
  // ==========================================================

  const stats = useMemo(() => {
    const valid =
      preparedStudents.filter(
        (student) =>
          student.valid &&
          !student.duplicate,
      ).length

    const invalid =
      preparedStudents.filter(
        (student) =>
          !student.valid,
      ).length

    const duplicates =
      preparedStudents.filter(
        (student) =>
          student.duplicate,
      ).length

    return {
      total: rows.length,
      valid,
      invalid,
      duplicates,
    }
  }, [
    preparedStudents,
    rows.length,
  ])

  // ==========================================================
  // IMPORTATION SUPABASE
  // ==========================================================

  async function handleImport() {
    if (
      !establishmentId ||
      !establishmentId.trim()
    ) {
      setError(
        "Aucun établissement n'est sélectionné.",
      )
      return
    }

    if (
      preparedStudents.length === 0
    ) {
      setError(
        "Veuillez d'abord vérifier les données.",
      )
      return
    }

    const validStudents =
      preparedStudents.filter(
        (student) =>
          student.valid &&
          !student.duplicate,
      )

    if (validStudents.length === 0) {
      setError(
        "Aucun élève valide à importer.",
      )
      return
    }

    setError("")
    setSuccessMessage("")
    setStatus("importing")
    setImportProgress(0)
    setImportedCount(0)
    setSkippedCount(
      preparedStudents.length -
        validStudents.length,
    )

    try {
      // ------------------------------------------------------
      // Vérification des élèves existants
      // ------------------------------------------------------

      const { data: existingRows, error: existingError } =
        await supabase
          .from("eleves")
          .select("*")
          .eq(
            "establishment_id",
            establishmentId,
          )

      if (existingError) {
        throw existingError
      }

      const existing =
        (existingRows || []) as Record<
          string,
          unknown
        >[]

      const existingMatricules =
        new Set<string>()

      const existingIdentities =
        new Set<string>()

      for (const student of existing) {
        const existingNom =
          cleanText(student.nom)

        const existingPostnom =
          cleanText(
            student.postnom,
          )

        const existingPrenom =
          cleanText(
            student.prenom,
          )

        const identity =
          normalizeText(
            [
              existingNom,
              existingPostnom,
              existingPrenom,
            ].join("|"),
          )

        if (identity) {
          existingIdentities.add(
            identity,
          )
        }

        const matricule =
          normalizeMatricule(
            cleanText(
              student.matricule,
            ),
          )

        if (matricule) {
          existingMatricules.add(
            matricule,
          )
        }
      }

      // ------------------------------------------------------
      // Construction des données
      // ------------------------------------------------------

      const records: Record<
        string,
        unknown
      >[] = []

      let skippedExisting = 0

      for (
        const student of validStudents
      ) {
        const row = student.data

        const nom =
          getMappedValue(
            row,
            mapping.nom,
          )

        const postnom =
          getMappedValue(
            row,
            mapping.postnom,
          )

        const prenom =
          getMappedValue(
            row,
            mapping.prenom,
          )

        const matricule =
          getMappedValue(
            row,
            mapping.matricule,
          )

        const identity =
          normalizeText(
            [
              nom,
              postnom,
              prenom,
            ].join("|"),
          )

        const normalizedMatricule =
          normalizeMatricule(
            matricule,
          )

        if (
          existingIdentities.has(
            identity,
          ) ||
          (
            normalizedMatricule &&
            existingMatricules.has(
              normalizedMatricule,
            )
          )
        ) {
          skippedExisting++
          continue
        }

        const record: Record<
          string,
          unknown
        > = {
          establishment_id:
            establishmentId,

          nom,

          postnom,

          prenom,

          sexe: mapping.sexe
            ? normalizeSexe(
                getMappedValue(
                  row,
                  mapping.sexe,
                ),
              )
            : null,

          date_naissance:
            mapping.dateNaissance
              ? formatExcelDate(
                  getMappedValue(
                    row,
                    mapping.dateNaissance,
                  ),
                )
              : null,

          lieu_naissance:
            mapping.lieuNaissance
              ? getMappedValue(
                  row,
                  mapping.lieuNaissance,
                )
              : null,

          matricule:
            matricule || null,

          telephone:
            mapping.telephone
              ? getMappedValue(
                  row,
                  mapping.telephone,
                )
              : null,

          email:
            mapping.email
              ? getMappedValue(
                  row,
                  mapping.email,
                )
              : null,

          adresse:
            mapping.adresse
              ? getMappedValue(
                  row,
                  mapping.adresse,
                )
              : null,

          statut:
            mapping.statut
              ? normalizeStatut(
                  getMappedValue(
                    row,
                    mapping.statut,
                  ),
                )
              : "Actif",

          nationalite:
            mapping.nationalite
              ? getMappedValue(
                  row,
                  mapping.nationalite,
                )
              : null,

          responsable:
            mapping.responsable
              ? getMappedValue(
                  row,
                  mapping.responsable,
                )
              : null,

          telephone_responsable:
            mapping.telephoneResponsable
              ? getMappedValue(
                  row,
                  mapping.telephoneResponsable,
                )
              : null,
        }

        // ----------------------------------------------------
        // Classe
        //
        // On ne met PAS automatiquement une
        // classe_id car la table peut utiliser
        // une structure différente.
        // ----------------------------------------------------

        const classe =
          mapping.classe
            ? getMappedValue(
                row,
                mapping.classe,
              )
            : ""

        if (classe) {
          record.classe =
            classe
        }

        records.push(record)

        existingIdentities.add(
          identity,
        )

        if (normalizedMatricule) {
          existingMatricules.add(
            normalizedMatricule,
          )
        }
      }

      // ------------------------------------------------------
      // INSERTION PAR LOTS
      // ------------------------------------------------------

      const batchSize = 100

      let imported = 0

      for (
        let i = 0;
        i < records.length;
        i += batchSize
      ) {
        const batch =
          records.slice(
            i,
            i + batchSize,
          )

        const { error: insertError } =
          await supabase
            .from("eleves")
            .insert(batch)

        if (insertError) {
          throw insertError
        }

        imported += batch.length

        const progress = Math.round(
          (imported /
            records.length) *
            100,
        )

        setImportedCount(
          imported,
        )

        setImportProgress(
          progress,
        )
      }

      setSkippedCount(
        preparedStudents.length -
          imported,
      )

      setStatus("success")

      setSuccessMessage(
        `${imported} élève(s) importé(s) avec succès.${
          skippedExisting > 0
            ? ` ${skippedExisting} élève(s) déjà existant(s) ont été ignoré(s).`
            : ""
        }`,
      )
    } catch (err) {
      console.error(
        "Erreur importation élèves :",
        err,
      )

      setStatus("error")

      setError(
        err instanceof Error
          ? err.message
          : "Une erreur est survenue pendant l'importation.",
      )
    }
  }

  // ==========================================================
  // NOUVEL IMPORT
  // ==========================================================

  function resetImport() {
    setFileName("")
    setHeaders([])
    setRows([])
    setMapping(
      emptyMapping(),
    )
    setPreparedStudents([])
    setStatus("idle")
    setError("")
    setSuccessMessage("")
    setImportProgress(0)
    setImportedCount(0)
    setSkippedCount(0)

    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  // ==========================================================
  // CHANGEMENT MAPPING
  // ==========================================================

  function updateMapping(
    field: keyof ColumnMapping,
    value: string,
  ) {
    setMapping((previous) => ({
      ...previous,
      [field]: value,
    }))

    setPreparedStudents([])
    setSuccessMessage("")
  }

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <div style={styles.page}>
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
            <div style={styles.eyebrow}>
              GESTION SCOLAIRE
            </div>

            <h1 style={styles.title}>
              📥 Importer les élèves
            </h1>

            <p style={styles.subtitle}>
              Importez rapidement une liste
              d'élèves depuis Excel ou CSV.
            </p>
          </div>
        </div>

        {rows.length > 0 && (
          <button
            type="button"
            onClick={resetImport}
            style={styles.secondaryButton}
          >
            ↻ Nouvel import
          </button>
        )}
      </header>

      {/* =====================================================
          MESSAGE ERREUR
      ====================================================== */}

      {error && (
        <div style={styles.errorBox}>
          <span style={styles.errorIcon}>
            ⚠️
          </span>

          <div>
            <strong>
              Une erreur est survenue
            </strong>

            <div style={styles.errorText}>
              {error}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
          MESSAGE SUCCÈS
      ====================================================== */}

      {successMessage && (
        <div style={styles.successBox}>
          <span style={styles.successIcon}>
            ✅
          </span>

          <div>
            <strong>
              Importation terminée
            </strong>

            <div
              style={
                styles.successText
              }
            >
              {successMessage}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================
          ÉTAPE 1 — FICHIER
      ====================================================== */}

      <section style={styles.card}>
        <StepHeader
          number="1"
          title="Sélectionner le fichier"
          description="Choisissez un fichier Excel (.xlsx, .xls) ou CSV."
        />

        <div style={styles.uploadArea}>
          <div style={styles.uploadIcon}>
            📄
          </div>

          <h2 style={styles.uploadTitle}>
            Importer une liste d'élèves
          </h2>

          <p style={styles.uploadText}>
            Votre première ligne doit contenir
            les noms des colonnes.
          </p>

          <button
            type="button"
            onClick={() =>
              fileInputRef.current?.click()
            }
            style={styles.primaryButton}
            disabled={
              status === "reading" ||
              status === "importing"
            }
          >
            📁 Choisir un fichier
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            style={{ display: "none" }}
          />

          {fileName && (
            <div style={styles.fileInfo}>
              <span>📄</span>

              <div>
                <strong>
                  {fileName}
                </strong>

                <div
                  style={
                    styles.fileMeta
                  }
                >
                  {rows.length} ligne(s)
                  détectée(s)
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* =====================================================
          ÉTAPE 2 — MAPPING
      ====================================================== */}

      {rows.length > 0 && (
        <section style={styles.card}>
          <StepHeader
            number="2"
            title="Associer les colonnes"
            description="Vérifiez que chaque champ correspond à la bonne colonne de votre fichier."
          />

          <div style={styles.mappingGrid}>
            {(
              Object.keys(
                FIELD_LABELS,
              ) as Array<
                keyof ColumnMapping
              >
            ).map((field) => (
              <div
                key={field}
                style={styles.field}
              >
                <label style={styles.label}>
                  {FIELD_LABELS[field]}

                  {REQUIRED_FIELDS.includes(
                    field,
                  ) && (
                    <span
                      style={
                        styles.required
                      }
                    >
                      {" "}
                      *
                    </span>
                  )}
                </label>

                <select
                  value={mapping[field]}
                  onChange={(event) =>
                    updateMapping(
                      field,
                      event.target.value,
                    )
                  }
                  style={styles.select}
                >
                  <option value="">
                    — Non utilisé —
                  </option>

                  {headers.map(
                    (header) => (
                      <option
                        key={header}
                        value={header}
                      >
                        {header}
                      </option>
                    ),
                  )}
                </select>
              </div>
            ))}
          </div>

          <div style={styles.mappingHint}>
            <span>💡</span>

            <span>
              Les colonnes ont été détectées
              automatiquement. Vérifiez-les
              avant de continuer.
            </span>
          </div>

          <div style={styles.actionRow}>
            <button
              type="button"
              onClick={prepareImport}
              style={styles.primaryButton}
              disabled={
                status === "checking"
              }
            >
              {status === "checking"
                ? "⏳ Vérification..."
                : "🔎 Vérifier les données"}
            </button>
          </div>
        </section>
      )}

      {/* =====================================================
          ÉTAPE 3 — STATISTIQUES
      ====================================================== */}

      {preparedStudents.length > 0 && (
        <section style={styles.card}>
          <StepHeader
            number="3"
            title="Vérification"
            description="Contrôlez les données avant de les enregistrer."
          />

          <div style={styles.statsGrid}>
            <ImportStat
              icon="📄"
              label="Total"
              value={String(stats.total)}
            />

            <ImportStat
              icon="✅"
              label="Prêts"
              value={String(
                stats.valid -
                  stats.duplicates,
              )}
            />

            <ImportStat
              icon="⚠️"
              label="Erreurs"
              value={String(
                stats.invalid,
              )}
            />

            <ImportStat
              icon="🔁"
              label="Doublons fichier"
              value={String(
                stats.duplicates,
              )}
            />
          </div>

          {/* ---------------------------------------------
              LISTE DES ERREURS
          ---------------------------------------------- */}

          {stats.invalid > 0 && (
            <div style={styles.warningBox}>
              <strong>
                ⚠️ Certaines lignes doivent
                être corrigées
              </strong>

              <div
                style={
                  styles.warningList
                }
              >
                {preparedStudents
                  .filter(
                    (student) =>
                      !student.valid,
                  )
                  .slice(0, 10)
                  .map((student) => (
                    <div
                      key={
                        student.rowNumber
                      }
                      style={
                        styles.warningItem
                      }
                    >
                      Ligne{" "}
                      {
                        student.rowNumber
                      }
                      :{" "}
                      {
                        student.errors.join(
                          ", ",
                        )
                      }
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* ---------------------------------------------
              DOUBLONS
          ---------------------------------------------- */}

          {stats.duplicates > 0 && (
            <div
              style={
                styles.duplicateBox
              }
            >
              <strong>
                🔁 Doublons détectés dans
                le fichier
              </strong>

              <p>
                Les lignes en double ne
                seront pas importées.
              </p>
            </div>
          )}

          {/* ---------------------------------------------
              APERÇU
          ---------------------------------------------- */}

          <div style={styles.previewHeader}>
            <div>
              <h3
                style={
                  styles.previewTitle
                }
              >
                👀 Aperçu
              </h3>

              <p
                style={
                  styles.previewDescription
                }
              >
                Voici les premières lignes
                de votre fichier.
              </p>
            </div>

            <select
              value={
                selectedPreviewRows
              }
              onChange={(event) =>
                setSelectedPreviewRows(
                  Number(
                    event.target.value,
                  ),
                )
              }
              style={styles.smallSelect}
            >
              <option value={5}>
                5 lignes
              </option>

              <option value={10}>
                10 lignes
              </option>

              <option value={20}>
                20 lignes
              </option>
            </select>
          </div>

          <div
            style={
              styles.previewWrapper
            }
          >
            <table
              style={styles.previewTable}
            >
              <thead>
                <tr>
                  <th
                    style={
                      styles.previewTh
                    }
                  >
                    Ligne
                  </th>

                  <th
                    style={
                      styles.previewTh
                    }
                  >
                    Nom
                  </th>

                  <th
                    style={
                      styles.previewTh
                    }
                  >
                    Prénom
                  </th>

                  <th
                    style={
                      styles.previewTh
                    }
                  >
                    Matricule
                  </th>

                  <th
                    style={
                      styles.previewTh
                    }
                  >
                    Sexe
                  </th>

                  <th
                    style={
                      styles.previewTh
                    }
                  >
                    Classe
                  </th>

                  <th
                    style={
                      styles.previewTh
                    }
                  >
                    État
                  </th>
                </tr>
              </thead>

              <tbody>
                {preparedStudents
                  .slice(
                    0,
                    selectedPreviewRows,
                  )
                  .map((student) => {
                    const row =
                      student.data

                    return (
                      <tr
                        key={
                          student.rowNumber
                        }
                      >
                        <td
                          style={
                            styles.previewTd
                          }
                        >
                          {
                            student.rowNumber
                          }
                        </td>

                        <td
                          style={
                            styles.previewTd
                          }
                        >
                          {getMappedValue(
                            row,
                            mapping.nom,
                          ) || "—"}
                        </td>

                        <td
                          style={
                            styles.previewTd
                          }
                        >
                          {getMappedValue(
                            row,
                            mapping.prenom,
                          ) || "—"}
                        </td>

                        <td
                          style={
                            styles.previewTd
                          }
                        >
                          {getMappedValue(
                            row,
                            mapping.matricule,
                          ) || "—"}
                        </td>

                        <td
                          style={
                            styles.previewTd
                          }
                        >
                          {getMappedValue(
                            row,
                            mapping.sexe,
                          ) || "—"}
                        </td>

                        <td
                          style={
                            styles.previewTd
                          }
                        >
                          {getMappedValue(
                            row,
                            mapping.classe,
                          ) || "—"}
                        </td>

                        <td
                          style={
                            styles.previewTd
                          }
                        >
                          {student.valid &&
                          !student.duplicate ? (
                            <span
                              style={
                                styles.validBadge
                              }
                            >
                              ✓ OK
                            </span>
                          ) : student.duplicate ? (
                            <span
                              style={
                                styles.duplicateBadge
                              }
                            >
                              🔁 Doublon
                            </span>
                          ) : (
                            <span
                              style={
                                styles.invalidBadge
                              }
                            >
                              ⚠️ Erreur
                            </span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
              </tbody>
            </table>
          </div>

          {/* ---------------------------------------------
              IMPORT
          ---------------------------------------------- */}

          <div
            style={
              styles.importAction
            }
          >
            <div>
              <strong>
                Prêt à importer
              </strong>

              <p
                style={
                  styles.importDescription
                }
              >
                {
                  stats.valid -
                    stats.duplicates
                }{" "}
                élève(s) seront enregistrés
                dans cet établissement.
              </p>
            </div>

            <button
              type="button"
              onClick={handleImport}
              disabled={
                status === "importing" ||
                stats.valid -
                  stats.duplicates <=
                  0
              }
              style={{
                ...styles.importButton,
                opacity:
                  status === "importing" ||
                  stats.valid -
                    stats.duplicates <=
                    0
                    ? 0.6
                    : 1,
              }}
            >
              {status === "importing"
                ? "⏳ Importation..."
                : "💾 Importer les élèves"}
            </button>
          </div>
        </section>
      )}

      {/* =====================================================
          ÉTAPE 4 — PROGRESSION
      ====================================================== */}

      {status === "importing" && (
        <section style={styles.card}>
          <StepHeader
            number="4"
            title="Importation en cours"
            description="Les élèves sont enregistrés dans Supabase."
          />

          <div
            style={
              styles.progressContainer
            }
          >
            <div
              style={
                styles.progressHeader
              }
            >
              <strong>
                {importedCount} élève(s)
                importé(s)
              </strong>

              <strong>
                {importProgress}%
              </strong>
            </div>

            <div
              style={
                styles.progressBackground
              }
            >
              <div
                style={{
                  ...styles.progressBar,
                  width: `${importProgress}%`,
                }}
              />
            </div>

            <div
              style={
                styles.progressFooter
              }
            >
              <span>
                Traitement des données...
              </span>

              <span>
                Veuillez patienter
              </span>
            </div>
          </div>
        </section>
      )}

      {/* =====================================================
          SUCCÈS
      ====================================================== */}

      {status === "success" && (
        <section
          style={
            styles.successCard
          }
        >
          <div
            style={
              styles.successCircle
            }
          >
            ✓
          </div>

          <h2
            style={
              styles.successTitle
            }
          >
            Importation réussie
          </h2>

          <p
            style={
              styles.successDescription
            }
          >
            Les élèves valides ont été
            enregistrés dans votre
            établissement.
          </p>

          <div
            style={
              styles.successStats
            }
          >
            <div>
              <strong>
                {importedCount}
              </strong>

              <span>
                Importés
              </span>
            </div>

            <div>
              <strong>
                {skippedCount}
              </strong>

              <span>
                Ignorés
              </span>
            </div>
          </div>

          <div
            style={
              styles.successActions
            }
          >
            <button
              type="button"
              onClick={resetImport}
              style={
                styles.secondaryButton
              }
            >
              📥 Nouvel import
            </button>

            <button
              type="button"
              onClick={onBack}
              style={
                styles.primaryButton
              }
            >
              ← Retour aux élèves
            </button>
          </div>
        </section>
      )}

      {/* =====================================================
          CONSEILS
      ====================================================== */}

      <section style={styles.helpCard}>
        <div style={styles.helpIcon}>
          💡
        </div>

        <div>
          <h3 style={styles.helpTitle}>
            Format recommandé
          </h3>

          <p style={styles.helpText}>
            Pour faciliter l'importation,
            utilisez une première ligne
            contenant des colonnes comme :
          </p>

          <div
            style={
              styles.exampleColumns
            }
          >
            <span>Nom</span>
            <span>Postnom</span>
            <span>Prénom</span>
            <span>Sexe</span>
            <span>Matricule</span>
            <span>Classe</span>
            <span>Téléphone</span>
            <span>E-mail</span>
          </div>
        </div>
      </section>
    </div>
  )
}

// ============================================================
// STEP HEADER
// ============================================================

function StepHeader({
  number,
  title,
  description,
}: {
  number: string
  title: string
  description: string
}) {
  return (
    <div style={styles.stepHeader}>
      <div style={styles.stepNumber}>
        {number}
      </div>

      <div>
        <h2 style={styles.stepTitle}>
          {title}
        </h2>

        <p
          style={
            styles.stepDescription
          }
        >
          {description}
        </p>
      </div>
    </div>
  )
}

// ============================================================
// IMPORT STAT
// ============================================================

function ImportStat({
  icon,
  label,
  value,
}: {
  icon: string
  label: string
  value: string
}) {
  return (
    <div style={styles.importStat}>
      <div style={styles.importStatIcon}>
        {icon}
      </div>

      <div>
        <div
          style={
            styles.importStatLabel
          }
        >
          {label}
        </div>

        <div
          style={
            styles.importStatValue
          }
        >
          {value}
        </div>
      </div>
    </div>
  )
}

// ============================================================
// STYLES
// ============================================================

const styles: Record<
  string,
  CSSProperties
> = {
  page: {
    minHeight: "100vh",
    padding: "28px",
    boxSizing: "border-box",
    background:
      "linear-gradient(180deg, #f8fafc 0%, #eef2f7 100%)",
    color: "#172033",
    fontFamily:
      "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "20px",
    marginBottom: "24px",
  },

  headerLeft: {
    display: "flex",
    gap: "16px",
    alignItems: "flex-start",
  },

  backButton: {
    border: "1px solid #d7dee8",
    background: "#ffffff",
    color: "#263247",
    borderRadius: "12px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 750,
    whiteSpace: "nowrap",
  },

  eyebrow: {
    color: "#64748b",
    fontSize: "11px",
    fontWeight: 850,
    letterSpacing: "1.2px",
    marginBottom: "5px",
  },

  title: {
    margin: 0,
    fontSize: "30px",
    lineHeight: 1.15,
    fontWeight: 850,
    color: "#111827",
  },

  subtitle: {
    margin: "8px 0 0",
    color: "#64748b",
    fontSize: "14px",
  },

  card: {
    background: "#ffffff",
    border: "1px solid #e3e8ef",
    borderRadius: "18px",
    padding: "22px",
    marginBottom: "20px",
    boxShadow:
      "0 5px 18px rgba(15, 23, 42, 0.05)",
  },

  stepHeader: {
    display: "flex",
    alignItems: "flex-start",
    gap: "13px",
    marginBottom: "20px",
  },

  stepNumber: {
    width: "34px",
    height: "34px",
    borderRadius: "10px",
    background:
      "linear-gradient(135deg, #2563eb, #1d4ed8)",
    color: "#ffffff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: 850,
    flexShrink: 0,
  },

  stepTitle: {
    margin: 0,
    fontSize: "18px",
    fontWeight: 850,
  },

  stepDescription: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "13px",
  },

  uploadArea: {
    border: "2px dashed #cbd5e1",
    borderRadius: "17px",
    padding: "42px 20px",
    textAlign: "center",
    background: "#f8fafc",
  },

  uploadIcon: {
    fontSize: "45px",
    marginBottom: "10px",
  },

  uploadTitle: {
    margin: 0,
    fontSize: "19px",
    fontWeight: 850,
  },

  uploadText: {
    color: "#64748b",
    fontSize: "13px",
    margin: "7px 0 17px",
  },

  primaryButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #2563eb, #1d4ed8)",
    color: "#ffffff",
    borderRadius: "11px",
    padding: "11px 16px",
    cursor: "pointer",
    fontWeight: 800,
    fontSize: "13px",
    boxShadow:
      "0 8px 20px rgba(37, 99, 235, 0.18)",
  },

  secondaryButton: {
    border: "1px solid #d7dee8",
    background: "#ffffff",
    color: "#263247",
    borderRadius: "11px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 750,
    fontSize: "13px",
  },

  fileInfo: {
    display: "inline-flex",
    alignItems: "center",
    gap: "10px",
    marginTop: "20px",
    padding: "10px 14px",
    background: "#ffffff",
    border: "1px solid #dce4ed",
    borderRadius: "12px",
    textAlign: "left",
  },

  fileMeta: {
    color: "#64748b",
    fontSize: "11px",
    marginTop: "3px",
  },

  mappingGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(3, minmax(180px, 1fr))",
    gap: "14px",
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },

  label: {
    color: "#475569",
    fontSize: "12px",
    fontWeight: 800,
  },

  required: {
    color: "#dc2626",
  },

  select: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #d7dee8",
    borderRadius: "10px",
    padding: "10px 11px",
    background: "#ffffff",
    color: "#172033",
    outline: "none",
    fontSize: "13px",
  },

  mappingHint: {
    display: "flex",
    gap: "8px",
    alignItems: "center",
    marginTop: "18px",
    padding: "12px",
    borderRadius: "11px",
    background: "#eff6ff",
    color: "#1e40af",
    fontSize: "12px",
  },

  actionRow: {
    display: "flex",
    justifyContent: "flex-end",
    marginTop: "18px",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns:
      "repeat(4, minmax(0, 1fr))",
    gap: "12px",
    marginBottom: "20px",
  },

  importStat: {
    display: "flex",
    alignItems: "center",
    gap: "11px",
    padding: "14px",
    border: "1px solid #e4e9ef",
    borderRadius: "13px",
    background: "#fbfcfe",
  },

  importStatIcon: {
    fontSize: "23px",
  },

  importStatLabel: {
    color: "#64748b",
    fontSize: "11px",
    fontWeight: 700,
  },

  importStatValue: {
    color: "#111827",
    fontSize: "21px",
    fontWeight: 850,
    marginTop: "2px",
  },

  warningBox: {
    border: "1px solid #fed7aa",
    background: "#fff7ed",
    color: "#9a3412",
    borderRadius: "13px",
    padding: "14px",
    marginBottom: "14px",
  },

  warningList: {
    marginTop: "8px",
    display: "grid",
    gap: "4px",
    fontSize: "12px",
  },

  warningItem: {
    padding: "4px 0",
  },

  duplicateBox: {
    border: "1px solid #fde68a",
    background: "#fffbeb",
    color: "#92400e",
    borderRadius: "13px",
    padding: "14px",
    marginBottom: "14px",
    fontSize: "12px",
  },

  previewHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    marginTop: "20px",
    marginBottom: "12px",
  },

  previewTitle: {
    margin: 0,
    fontSize: "15px",
    fontWeight: 850,
  },

  previewDescription: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  smallSelect: {
    border: "1px solid #d7dee8",
    background: "#ffffff",
    borderRadius: "9px",
    padding: "8px 10px",
    color: "#334155",
    fontSize: "12px",
  },

  previewWrapper: {
    overflowX: "auto",
    border: "1px solid #e4e9ef",
    borderRadius: "12px",
  },

  previewTable: {
    width: "100%",
    minWidth: "760px",
    borderCollapse: "collapse",
  },

  previewTh: {
    textAlign: "left",
    background: "#f8fafc",
    color: "#64748b",
    padding: "10px",
    fontSize: "10px",
    textTransform: "uppercase",
    borderBottom:
      "1px solid #e4e9ef",
  },

  previewTd: {
    padding: "10px",
    fontSize: "12px",
    color: "#334155",
    borderBottom:
      "1px solid #eef2f6",
  },

  validBadge: {
    display: "inline-block",
    background: "#ecfdf5",
    color: "#047857",
    padding: "4px 7px",
    borderRadius: "999px",
    fontSize: "10px",
    fontWeight: 800,
  },

  invalidBadge: {
    display: "inline-block",
    background: "#fef2f2",
    color: "#b91c1c",
    padding: "4px 7px",
    borderRadius: "999px",
    fontSize: "10px",
    fontWeight: 800,
  },

  duplicateBadge: {
    display: "inline-block",
    background: "#fffbeb",
    color: "#92400e",
    padding: "4px 7px",
    borderRadius: "999px",
    fontSize: "10px",
    fontWeight: 800,
  },

  importAction: {
    marginTop: "18px",
    padding: "16px",
    borderRadius: "14px",
    background:
      "linear-gradient(135deg, #f8fafc, #eef6ff)",
    border: "1px solid #dbe7f5",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
  },

  importDescription: {
    margin: "4px 0 0",
    color: "#64748b",
    fontSize: "12px",
  },

  importButton: {
    border: "none",
    background:
      "linear-gradient(135deg, #059669, #047857)",
    color: "#ffffff",
    borderRadius: "11px",
    padding: "12px 17px",
    cursor: "pointer",
    fontWeight: 850,
    whiteSpace: "nowrap",
  },

  progressContainer: {
    padding: "15px",
    borderRadius: "14px",
    background: "#f8fafc",
    border: "1px solid #e2e8f0",
  },

  progressHeader: {
    display: "flex",
    justifyContent: "space-between",
    marginBottom: "10px",
    fontSize: "13px",
  },

  progressBackground: {
    height: "11px",
    borderRadius: "999px",
    background: "#e2e8f0",
    overflow: "hidden",
  },

  progressBar: {
    height: "100%",
    borderRadius: "999px",
    background:
      "linear-gradient(90deg, #2563eb, #3b82f6)",
    transition:
      "width 0.25s ease",
  },

  progressFooter: {
    display: "flex",
    justifyContent: "space-between",
    marginTop: "8px",
    color: "#64748b",
    fontSize: "11px",
  },

  successCard: {
    background: "#ffffff",
    border: "1px solid #bbf7d0",
    borderRadius: "20px",
    padding: "38px 25px",
    textAlign: "center",
    marginBottom: "20px",
    boxShadow:
      "0 10px 30px rgba(5, 150, 105, 0.08)",
  },

  successCircle: {
    width: "64px",
    height: "64px",
    margin: "0 auto 14px",
    borderRadius: "50%",
    background: "#dcfce7",
    color: "#15803d",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "30px",
    fontWeight: 900,
  },

  successTitle: {
    margin: 0,
    fontSize: "23px",
    color: "#166534",
  },

  successDescription: {
    color: "#64748b",
    fontSize: "13px",
    maxWidth: "500px",
    margin: "8px auto 20px",
  },

  successStats: {
    display: "flex",
    justifyContent: "center",
    gap: "45px",
    marginBottom: "22px",
  },

  successActions: {
    display: "flex",
    justifyContent: "center",
    gap: "10px",
    flexWrap: "wrap",
  },

  helpCard: {
    display: "flex",
    alignItems: "flex-start",
    gap: "13px",
    background: "#eff6ff",
    border: "1px solid #dbeafe",
    borderRadius: "16px",
    padding: "17px",
  },

  helpIcon: {
    fontSize: "22px",
  },

  helpTitle: {
    margin: 0,
    fontSize: "14px",
    color: "#1e3a8a",
  },

  helpText: {
    margin: "5px 0 10px",
    color: "#475569",
    fontSize: "12px",
  },

  exampleColumns: {
    display: "flex",
    gap: "6px",
    flexWrap: "wrap",
  },

  errorBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    background: "#fff7f7",
    border: "1px solid #fecaca",
    color: "#991b1b",
    padding: "14px",
    borderRadius: "14px",
    marginBottom: "20px",
  },

  errorIcon: {
    fontSize: "20px",
  },

  errorText: {
    marginTop: "5px",
    fontSize: "12px",
    color: "#7f1d1d",
  },

  successBox: {
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
    padding: "14px",
    borderRadius: "14px",
    marginBottom: "20px",
  },

  successIcon: {
    fontSize: "20px",
  },

  successText: {
    marginTop: "5px",
    fontSize: "12px",
    color: "#166534",
  },
}