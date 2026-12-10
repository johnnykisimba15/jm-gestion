import { useCallback, useEffect, useMemo, useState } from "react"
import ExcelJS from "exceljs"
import { supabase } from "./lib/supabaseClient"

type PresencesProps = {
  establishmentId: string
  onBack: () => void
}

type Classe = {
  id: string
  nom: string
  niveau: string | null
  section: string | null
}

type Eleve = {
  id: string
  nom: string
  postnom: string | null
  prenom: string | null
  matricule: string | null
  classe_id: string | null
}

type Presence = {
  id: string
  establishment_id: string
  eleve_id: string
  classe_id: string
  date_presence: string
  statut: "present" | "absent" | "retard"
  observation: string | null
  created_at: string
}

type LignePresence = {
  eleve_id: string
  statut: "present" | "absent" | "retard"
  observation: string
}

const statutLabels = {
  present: "Présent",
  absent: "Absent",
  retard: "Retard",
}

const statutIcons = {
  present: "✅",
  absent: "❌",
  retard: "⏰",
}

export default function Presences({
  establishmentId,
  onBack,
}: PresencesProps) {
  const [classes, setClasses] = useState<Classe[]>([])
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [presences, setPresences] = useState<Presence[]>([])

  const [classeId, setClasseId] = useState("")
  const [datePresence, setDatePresence] = useState(
    new Date().toISOString().split("T")[0]
  )

  const [lignes, setLignes] = useState<Record<string, LignePresence>>({})
  const [recherche, setRecherche] = useState("")
  const [filtreStatut, setFiltreStatut] = useState("tous")
  const [filtreClasse, setFiltreClasse] = useState("toutes")
  const [filtreDate, setFiltreDate] = useState("")

  const [chargement, setChargement] = useState(true)
  const [enregistrement, setEnregistrement] = useState(false)
  const [message, setMessage] = useState("")
  const [erreur, setErreur] = useState("")
  const [presenceModif, setPresenceModif] = useState<Presence | null>(null)

  // CHARGEMENT DES DONNÉES
  const chargerDonnees = useCallback(async () => {
    setChargement(true)
    setErreur("")

    try {
      const [
        { data: classesData, error: classesError },
        { data: elevesData, error: elevesError },
        { data: presencesData, error: presencesError },
      ] = await Promise.all([
        supabase
          .from("classes")
          .select("id, nom, niveau, section")
          .eq("establishment_id", establishmentId)
          .eq("actif", true)
          .order("nom"),
        supabase
          .from("eleves")
          .select("id, nom, postnom, prenom, matricule, classe_id")
          .eq("establishment_id", establishmentId)
          .eq("actif", true)
          .order("nom"),
        supabase
          .from("presences")
          .select(
            "id, establishment_id, eleve_id, classe_id, date_presence, statut, observation, created_at"
          )
          .eq("establishment_id", establishmentId)
          .order("date_presence", { ascending: false }),
      ])

      if (classesError) throw classesError
      if (elevesError) throw elevesError
      if (presencesError) throw presencesError

      setClasses(classesData || [])
      setEleves(elevesData || [])
      setPresences((presencesData || []) as Presence[])
    } catch (error: unknown) {
      console.error(error)
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de charger les données."
      )
    } finally {
      setChargement(false)
    }
  }, [establishmentId])

  useEffect(() => {
    void chargerDonnees()
  }, [chargerDonnees])

  // ÉLÈVES DE LA CLASSE SÉLECTIONNÉE
  const elevesClasse = useMemo(() => {
    if (!classeId) return []

    return eleves
      .filter((eleve) => eleve.classe_id === classeId)
      .sort((a, b) => {
        const nomA = `${a.nom} ${a.postnom || ""} ${a.prenom || ""}`
          .trim()
          .toLowerCase()
        const nomB = `${b.nom} ${b.postnom || ""} ${b.prenom || ""}`
          .trim()
          .toLowerCase()
        return nomA.localeCompare(nomB)
      })
  }, [eleves, classeId])

  // INITIALISER UNE CLASSE
  function preparerClasse(nouvelleClasseId: string) {
    setClasseId(nouvelleClasseId)
    setMessage("")
    setErreur("")

    if (!nouvelleClasseId) {
      setLignes({})
      return
    }

    const nouvellesLignes: Record<string, LignePresence> = {}
    const elevesDeLaClasse = eleves.filter(
      (eleve) => eleve.classe_id === nouvelleClasseId
    )

    elevesDeLaClasse.forEach((eleve) => {
      nouvellesLignes[eleve.id] = {
        eleve_id: eleve.id,
        statut: "present",
        observation: "",
      }
    })

    setLignes(nouvellesLignes)
  }

  // CHANGER LE STATUT ET L'OBSERVATION
  function changerStatut(
    eleveId: string,
    statut: "present" | "absent" | "retard"
  ) {
    setLignes((ancien) => ({
      ...ancien,
      [eleveId]: {
        ...(ancien[eleveId] || {
          eleve_id: eleveId,
          observation: "",
        }),
        statut,
      },
    }))
  }

  function changerObservation(eleveId: string, observation: string) {
    setLignes((ancien) => ({
      ...ancien,
      [eleveId]: {
        ...(ancien[eleveId] || {
          eleve_id: eleveId,
          statut: "present",
        }),
        observation,
      },
    }))
  }

  // MARQUER TOUTE LA CLASSE
  function marquerTouteLaClasse(
    statut: "present" | "absent" | "retard"
  ) {
    const nouvellesLignes: Record<string, LignePresence> = {}

    elevesClasse.forEach((eleve) => {
      nouvellesLignes[eleve.id] = {
        eleve_id: eleve.id,
        statut,
        observation: lignes[eleve.id]?.observation || "",
      }
    })

    setLignes(nouvellesLignes)
  }

  // ENREGISTRER LES PRÉSENCES
  async function enregistrerPresences() {
    if (!classeId) {
      setErreur("Veuillez sélectionner une classe.")
      return
    }

    if (!datePresence) {
      setErreur("Veuillez sélectionner une date.")
      return
    }

    if (elevesClasse.length === 0) {
      setErreur("Aucun élève actif n'est associé à cette classe.")
      return
    }

    setEnregistrement(true)
    setErreur("")
    setMessage("")

    try {
      const donnees = elevesClasse.map((eleve) => {
        const ligne = lignes[eleve.id]
        return {
          establishment_id: establishmentId,
          eleve_id: eleve.id,
          classe_id: classeId,
          date_presence: datePresence,
          statut: ligne?.statut || "present",
          observation: ligne?.observation?.trim() || null,
        }
      })

      const { data, error } = await supabase
        .from("presences")
        .upsert(donnees, {
          onConflict: "eleve_id,date_presence",
        })
        .select()

      if (error) throw error

      setMessage(
        `${data?.length || donnees.length} présence(s) enregistrée(s) avec succès.`
      )
      await chargerDonnees()
    } catch (error: unknown) {
      console.error(error)
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible d'enregistrer les présences."
      )
    } finally {
      setEnregistrement(false)
    }
  }

  // MODIFIER UNE PRÉSENCE
  async function modifierPresence() {
    if (!presenceModif) return

    if (!presenceModif.date_presence) {
      setErreur("La date est obligatoire.")
      return
    }

    setEnregistrement(true)
    setErreur("")
    setMessage("")

    try {
      const { error } = await supabase
        .from("presences")
        .update({
          statut: presenceModif.statut,
          observation: presenceModif.observation?.trim() || null,
        })
        .eq("id", presenceModif.id)
        .eq("establishment_id", establishmentId)

      if (error) throw error

      setMessage("Présence modifiée avec succès.")
      setPresenceModif(null)
      await chargerDonnees()
    } catch (error: unknown) {
      console.error(error)
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de modifier la présence."
      )
    } finally {
      setEnregistrement(false)
    }
  }

  // SUPPRIMER UNE PRÉSENCE
  async function supprimerPresence(id: string) {
    const confirmation = window.confirm(
      "Voulez-vous vraiment supprimer cette présence ?"
    )
    if (!confirmation) return

    setErreur("")
    setMessage("")

    try {
      const { error } = await supabase
        .from("presences")
        .delete()
        .eq("id", id)
        .eq("establishment_id", establishmentId)

      if (error) throw error

      setMessage("Présence supprimée avec succès.")
      await chargerDonnees()
    } catch (error: unknown) {
      console.error(error)
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de supprimer la présence."
      )
    }
  }

  // FILTRAGE
  const presencesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLowerCase()

    return presences.filter((presence) => {
      const eleve = eleves.find((item) => item.id === presence.eleve_id)
      const classe = classes.find((item) => item.id === presence.classe_id)

      const nomEleveRecherche = eleve
        ? `${eleve.nom} ${eleve.postnom || ""} ${eleve.prenom || ""}`
            .trim()
            .toLowerCase()
        : ""

      const matricule = eleve?.matricule?.toLowerCase() || ""
      const nomClasseRecherche = classe?.nom?.toLowerCase() || ""

      const rechercheOK =
        !terme ||
        nomEleveRecherche.includes(terme) ||
        matricule.includes(terme) ||
        nomClasseRecherche.includes(terme)

      const statutOK =
        filtreStatut === "tous" || presence.statut === filtreStatut

      const classeOK =
        filtreClasse === "toutes" || presence.classe_id === filtreClasse

      const dateOK =
        !filtreDate || presence.date_presence === filtreDate

      return rechercheOK && statutOK && classeOK && dateOK
    })
  }, [
    presences,
    eleves,
    classes,
    recherche,
    filtreStatut,
    filtreClasse,
    filtreDate,
  ])

  // STATISTIQUES
  const statistiques = useMemo(() => {
    const total = presencesFiltrees.length
    const presents = presencesFiltrees.filter(
      (p) => p.statut === "present"
    ).length
    const absents = presencesFiltrees.filter(
      (p) => p.statut === "absent"
    ).length
    const retards = presencesFiltrees.filter(
      (p) => p.statut === "retard"
    ).length
    const taux = total > 0 ? Math.round((presents / total) * 100) : 0

    return { total, presents, absents, retards, taux }
  }, [presencesFiltrees])

  // NOMS ET DATES
  function nomEleve(eleveId: string) {
    const eleve = eleves.find((item) => item.id === eleveId)
    if (!eleve) return "Élève inconnu"

    return `${eleve.nom} ${eleve.postnom || ""} ${eleve.prenom || ""}`
      .replace(/\s+/g, " ")
      .trim()
  }

  function nomClasse(classeIdValue: string) {
    const classe = classes.find((item) => item.id === classeIdValue)
    return classe?.nom || "Classe inconnue"
  }

  function formaterDate(date: string) {
    if (!date) return ""
    const [annee, mois, jour] = date.split("-")
    return `${jour}/${mois}/${annee}`
  }

  // IMPRESSION
  function imprimer() {
    window.print()
  }

  // EXPORT EXCEL PROFESSIONNEL
  async function telechargerListePresences() {
    if (presencesFiltrees.length === 0) {
      setErreur("Aucune présence à télécharger.")
      setMessage("")
      return
    }

    setErreur("")
    setMessage("Préparation du fichier Excel...")

    try {
      const workbook = new ExcelJS.Workbook()
      workbook.creator = "JM DIGITAL"
      workbook.lastModifiedBy = "JM SCHOOL"
      workbook.created = new Date()
      workbook.modified = new Date()

      const worksheet = workbook.addWorksheet("Liste des présences", {
        pageSetup: {
          paperSize: 9,
          orientation: "landscape",
          fitToPage: true,
          fitToWidth: 1,
          fitToHeight: 0,
          margins: {
            left: 0.3,
            right: 0.3,
            top: 0.5,
            bottom: 0.5,
            header: 0.2,
            footer: 0.2,
          },
        },
        views: [{ state: "frozen", ySplit: 12 }],
      })

      worksheet.columns = [
        { key: "numero", width: 8 },
        { key: "date", width: 16 },
        { key: "matricule", width: 19 },
        { key: "eleve", width: 34 },
        { key: "classe", width: 20 },
        { key: "statut", width: 17 },
        { key: "observation", width: 35 },
      ]

      const rouge = "FF8F1D1D"
      const rougeFonce = "FF5F0F0F"
      const rougeClair = "FFF4E2E2"
      const grisClair = "FFF3F4F6"
      const noir = "FF172033"
      const blanc = "FFFFFFFF"

      // EN-TÊTE DE L'ÉTABLISSEMENT
      worksheet.mergeCells("A1:G1")
      worksheet.getCell("A1").value = "JM SCHOOL"
      worksheet.getCell("A1").font = {
        name: "Arial",
        size: 17,
        bold: true,
        color: { argb: rouge },
      }
      worksheet.getCell("A1").alignment = {
        horizontal: "center",
        vertical: "middle",
      }
      worksheet.getRow(1).height = 30

      worksheet.mergeCells("A2:G2")
      worksheet.getCell("A2").value = "COMPLEXE SCOLAIRE BON BERGER"
      worksheet.getCell("A2").font = {
        name: "Arial",
        size: 15,
        bold: true,
        color: { argb: noir },
      }
      worksheet.getCell("A2").alignment = {
        horizontal: "center",
        vertical: "middle",
      }
      worksheet.getRow(2).height = 25

      worksheet.mergeCells("A3:G3")
      worksheet.getCell("A3").value =
        "Kaniama — République démocratique du Congo"
      worksheet.getCell("A3").font = {
        name: "Arial",
        size: 10,
        italic: true,
        color: { argb: "FF666666" },
      }
      worksheet.getCell("A3").alignment = {
        horizontal: "center",
        vertical: "middle",
      }

      worksheet.mergeCells("A4:G4")
      worksheet.getCell("A4").fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: rouge },
      }
      worksheet.getRow(4).height = 5

      // TITRE
      worksheet.mergeCells("A5:G5")
      worksheet.getCell("A5").value =
        "FICHE DE PRÉSENCES DES ÉLÈVES"
      worksheet.getCell("A5").font = {
        name: "Arial",
        size: 15,
        bold: true,
        color: { argb: blanc },
      }
      worksheet.getCell("A5").fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: rougeFonce },
      }
      worksheet.getCell("A5").alignment = {
        horizontal: "center",
        vertical: "middle",
      }
      worksheet.getRow(5).height = 32

      // INFORMATIONS DU RAPPORT
      worksheet.mergeCells("A7:B7")
      worksheet.getCell("A7").value = "CLASSE :"
      worksheet.getCell("A7").font = {
        bold: true,
        color: { argb: rouge },
      }
      worksheet.mergeCells("C7:D7")
      worksheet.getCell("C7").value =
        filtreClasse === "toutes"
          ? "Toutes les classes"
          : nomClasse(filtreClasse)

      worksheet.mergeCells("E7:F7")
      worksheet.getCell("E7").value = "DATE :"
      worksheet.getCell("E7").font = {
        bold: true,
        color: { argb: rouge },
      }
      worksheet.getCell("G7").value = filtreDate
        ? formaterDate(filtreDate)
        : "Toutes les dates"

      worksheet.mergeCells("A8:B8")
      worksheet.getCell("A8").value = "DATE D'ÉDITION :"
      worksheet.getCell("A8").font = {
        bold: true,
        color: { argb: rouge },
      }
      worksheet.mergeCells("C8:D8")
      worksheet.getCell("C8").value = new Date().toLocaleDateString("fr-FR")

      worksheet.mergeCells("E8:F8")
      worksheet.getCell("E8").value = "EFFECTIF ENREGISTRÉ :"
      worksheet.getCell("E8").font = {
        bold: true,
        color: { argb: rouge },
      }
      worksheet.getCell("G8").value = presencesFiltrees.length

      // STATISTIQUES
      const total = presencesFiltrees.length
      const presents = presencesFiltrees.filter(
        (p) => p.statut === "present"
      ).length
      const absents = presencesFiltrees.filter(
        (p) => p.statut === "absent"
      ).length
      const retards = presencesFiltrees.filter(
        (p) => p.statut === "retard"
      ).length

      worksheet.mergeCells("A10:B10")
      worksheet.getCell("A10").value = `PRÉSENTS : ${presents}`
      worksheet.mergeCells("C10:D10")
      worksheet.getCell("C10").value = `ABSENTS : ${absents}`
      worksheet.mergeCells("E10:F10")
      worksheet.getCell("E10").value = `RETARDS : ${retards}`
      worksheet.getCell("G10").value = `TOTAL : ${total}`

      for (let col = 1; col <= 7; col++) {
        const cell = worksheet.getRow(10).getCell(col)
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: rougeClair },
        }
        cell.font = {
          bold: true,
          color: { argb: rougeFonce },
        }
        cell.alignment = {
          horizontal: "center",
          vertical: "middle",
        }
      }
      worksheet.getRow(10).height = 25

      // EN-TÊTES DU TABLEAU
      const ligneEntetes = 12
      const entetes = [
        "N°",
        "Date",
        "Matricule",
        "Nom complet de l'élève",
        "Classe",
        "Statut",
        "Observation",
      ]

      const ligneEntete = worksheet.getRow(ligneEntetes)
      ligneEntete.values = entetes
      ligneEntete.height = 28

      ligneEntete.eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: rouge },
        }
        cell.font = {
          name: "Arial",
          bold: true,
          color: { argb: blanc },
          size: 10,
        }
        cell.alignment = {
          horizontal: "center",
          vertical: "middle",
          wrapText: true,
        }
        cell.border = {
          top: { style: "thin", color: { argb: blanc } },
          bottom: { style: "thin", color: { argb: blanc } },
          left: { style: "thin", color: { argb: blanc } },
          right: { style: "thin", color: { argb: blanc } },
        }
      })

      // LIGNES DES PRÉSENCES
      presencesFiltrees.forEach((presence, index) => {
        const eleve = eleves.find(
          (item) => item.id === presence.eleve_id
        )

        const ligne = worksheet.addRow([
          index + 1,
          formaterDate(presence.date_presence),
          eleve?.matricule || "—",
          nomEleve(presence.eleve_id),
          nomClasse(presence.classe_id),
          statutLabels[presence.statut],
          presence.observation || "—",
        ])

        ligne.height = 23

        ligne.eachCell((cell) => {
          cell.font = {
            name: "Arial",
            size: 10,
            color: { argb: noir },
          }
          cell.alignment = {
            vertical: "middle",
            wrapText: true,
          }
          cell.border = {
            top: { style: "thin", color: { argb: "FFD1D5DB" } },
            bottom: { style: "thin", color: { argb: "FFD1D5DB" } },
            left: { style: "thin", color: { argb: "FFD1D5DB" } },
            right: { style: "thin", color: { argb: "FFD1D5DB" } },
          }
        })

        if (index % 2 === 1) {
          ligne.eachCell((cell) => {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: grisClair },
            }
          })
        }

        const celluleStatut = ligne.getCell(6)
        celluleStatut.font = {
          name: "Arial",
          bold: true,
          color: {
            argb:
              presence.statut === "present"
                ? "FF166534"
                : presence.statut === "absent"
                  ? "FF991B1B"
                  : "FF92400E",
          },
        }
        celluleStatut.alignment = {
          horizontal: "center",
          vertical: "middle",
        }

        ligne.getCell(1).alignment = {
          horizontal: "center",
          vertical: "middle",
        }
      })

      const derniereLigne = worksheet.rowCount

      worksheet.autoFilter = {
        from: `A${ligneEntetes}`,
        to: `G${derniereLigne}`,
      }

      // SIGNATURES
      const ligneSignature = derniereLigne + 3

      worksheet.mergeCells(`A${ligneSignature}:C${ligneSignature}`)
      worksheet.getCell(`A${ligneSignature}`).value = "L'ENSEIGNANT(E)"
      worksheet.getCell(`A${ligneSignature}`).font = {
        bold: true,
        color: { argb: noir },
      }
      worksheet.getCell(`A${ligneSignature}`).alignment = {
        horizontal: "center",
      }

      worksheet.mergeCells(`E${ligneSignature}:G${ligneSignature}`)
      worksheet.getCell(`E${ligneSignature}`).value = "LA DIRECTION"
      worksheet.getCell(`E${ligneSignature}`).font = {
        bold: true,
        color: { argb: noir },
      }
      worksheet.getCell(`E${ligneSignature}`).alignment = {
        horizontal: "center",
      }

      worksheet.mergeCells(
        `A${ligneSignature + 3}:C${ligneSignature + 3}`
      )
      worksheet.getCell(`A${ligneSignature + 3}`).value =
        "Signature : __________________________"

      worksheet.mergeCells(
        `E${ligneSignature + 3}:G${ligneSignature + 3}`
      )
      worksheet.getCell(`E${ligneSignature + 3}`).value =
        "Signature et cachet : __________________"

      worksheet.getCell(`A${ligneSignature + 3}`).alignment = {
        horizontal: "center",
      }
      worksheet.getCell(`E${ligneSignature + 3}`).alignment = {
        horizontal: "center",
      }

      worksheet.pageSetup.printArea = `A1:G${ligneSignature + 3}`

      // CRÉER ET TÉLÉCHARGER LE FICHIER
      const buffer = await workbook.xlsx.writeBuffer()
      const fichier = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      })

      const url = URL.createObjectURL(fichier)
      const lien = document.createElement("a")
      const dateFichier = new Date().toISOString().slice(0, 10)

      lien.href = url
      lien.download = `JM_SCHOOL_Presences_${dateFichier}.xlsx`

      document.body.appendChild(lien)
      lien.click()
      document.body.removeChild(lien)

      window.setTimeout(() => URL.revokeObjectURL(url), 1000)

      setMessage(
        `${presencesFiltrees.length} présence(s) exportée(s) dans le fichier Excel professionnel.`
      )
    } catch (error: unknown) {
      console.error("Erreur export Excel :", error)
      setErreur(
        error instanceof Error
          ? `Erreur lors de la création du fichier Excel : ${error.message}`
          : "Impossible de créer le fichier Excel."
      )
      setMessage("")
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f5f5f5",
        padding: "20px",
        fontFamily:
          "Inter, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        color: "#172033",
      }}
    >
      <style>
        {`
          * { box-sizing: border-box; }
          button, input, select, textarea { font: inherit; }
          button { cursor: pointer; }

          .presence-container {
            max-width: 1450px;
            margin: 0 auto;
          }

          .presence-header, .presence-card, .presence-section {
            background: white;
            border: 1px solid #e5e7eb;
            border-radius: 16px;
            box-shadow: 0 5px 20px rgba(0,0,0,0.04);
          }

          .presence-header {
            padding: 22px;
            margin-bottom: 18px;
          }

          .presence-header-top {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 15px;
            flex-wrap: wrap;
          }

          .presence-title {
            margin: 0;
            font-size: 28px;
            font-weight: 800;
            color: #8F1D1D;
          }

          .presence-subtitle {
            margin: 7px 0 0;
            color: #6b7280;
          }

          .presence-grid {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 15px;
            margin-bottom: 18px;
          }

          .presence-card { padding: 18px; }
          .presence-stat-number {
            font-size: 28px;
            font-weight: 800;
            margin-top: 8px;
            color: #8F1D1D;
          }
          .presence-stat-label { color: #6b7280; font-size: 14px; }

          .presence-main-grid {
            display: grid;
            grid-template-columns: 1fr 1.5fr;
            gap: 18px;
            margin-bottom: 18px;
          }

          .presence-section {
            padding: 20px;
            margin-bottom: 18px;
          }

          .presence-section-title {
            margin: 0 0 16px;
            font-size: 19px;
            font-weight: 800;
            color: #172033;
          }

          .presence-form-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 14px;
          }

          .presence-field { display: flex; flex-direction: column; gap: 7px; }
          .presence-field.full { grid-column: 1 / -1; }
          .presence-label { font-size: 13px; font-weight: 700; color: #4b5563; }

          .presence-input, .presence-select, .presence-textarea {
            width: 100%;
            border: 1px solid #d1d5db;
            border-radius: 9px;
            padding: 11px 12px;
            background: white;
            outline: none;
            color: #172033;
          }

          .presence-input:focus, .presence-select:focus, .presence-textarea:focus {
            border-color: #8F1D1D;
            box-shadow: 0 0 0 3px rgba(143,29,29,0.10);
          }

          .presence-textarea { resize: vertical; min-height: 70px; }
          .presence-actions { display: flex; gap: 9px; flex-wrap: wrap; margin-top: 15px; }

          .presence-button {
            border: 0;
            border-radius: 9px;
            padding: 10px 14px;
            font-weight: 700;
            transition: background 0.2s ease;
          }
          .presence-button:disabled { opacity: 0.6; cursor: not-allowed; }
          .presence-button.primary { background: #8F1D1D; color: white; }
          .presence-button.primary:hover { background: #5F0F0F; }
          .presence-button.secondary { background: #F4E2E2; color: #8F1D1D; }
          .presence-button.dark { background: #172033; color: white; }
          .presence-button.danger { background: #fee2e2; color: #b91c1c; }
          .presence-button.light { background: #f3f4f6; color: #374151; }

          .presence-student-list {
            max-height: 470px;
            overflow-y: auto;
            border: 1px solid #e5e7eb;
            border-radius: 10px;
          }

          .presence-student-row {
            display: grid;
            grid-template-columns: minmax(160px, 1fr) auto minmax(150px, 220px);
            gap: 12px;
            align-items: center;
            padding: 12px;
            border-bottom: 1px solid #eef0f4;
          }
          .presence-student-row:last-child { border-bottom: 0; }
          .presence-student-name { font-weight: 700; }
          .presence-student-matricule { font-size: 12px; color: #6b7280; margin-top: 3px; }
          .presence-status-buttons { display: flex; gap: 5px; flex-wrap: wrap; }

          .presence-status {
            border: 1px solid #d9deea;
            background: white;
            border-radius: 8px;
            padding: 7px 9px;
            font-size: 12px;
            font-weight: 700;
          }
          .presence-status.active {
            background: #F4E2E2;
            border-color: #8F1D1D;
            color: #8F1D1D;
          }

          .presence-empty { padding: 30px; text-align: center; color: #6b7280; }
          .presence-alert { padding: 12px 14px; border-radius: 10px; margin-bottom: 15px; font-weight: 600; }
          .presence-alert.success { background: #dcfce7; color: #166534; }
          .presence-alert.error { background: #fee2e2; color: #991b1b; }

          .presence-table-wrapper { overflow-x: auto; }
          .presence-table { width: 100%; border-collapse: collapse; min-width: 850px; }
          .presence-table th, .presence-table td {
            text-align: left;
            padding: 12px;
            border-bottom: 1px solid #eef0f4;
          }
          .presence-table th {
            font-size: 12px;
            text-transform: uppercase;
            color: #6b7280;
            background: #f8fafc;
          }

          .presence-badge {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            padding: 6px 9px;
            border-radius: 999px;
            font-size: 12px;
            font-weight: 800;
          }
          .presence-badge.present { background: #dcfce7; color: #166534; }
          .presence-badge.absent { background: #fee2e2; color: #991b1b; }
          .presence-badge.retard { background: #fef3c7; color: #92400e; }

          .presence-filters {
            display: grid;
            grid-template-columns: 1.5fr 1fr 1fr 1fr;
            gap: 10px;
            margin-bottom: 15px;
          }

          .presence-modal-backdrop {
            position: fixed;
            inset: 0;
            background: rgba(15, 23, 42, 0.55);
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            z-index: 1000;
          }
          .presence-modal {
            width: min(550px, 100%);
            background: white;
            border-radius: 18px;
            padding: 22px;
            box-shadow: 0 20px 70px rgba(0,0,0,0.25);
          }

          @media (max-width: 1100px) {
            .presence-main-grid { grid-template-columns: 1fr; }
            .presence-grid { grid-template-columns: repeat(2, 1fr); }
            .presence-filters { grid-template-columns: repeat(2, 1fr); }
          }

          @media (max-width: 700px) {
            .presence-container { width: 100%; }
            .presence-grid { grid-template-columns: 1fr 1fr; }
            .presence-form-grid { grid-template-columns: 1fr; }
            .presence-field.full { grid-column: auto; }
            .presence-student-row { grid-template-columns: 1fr; }
            .presence-filters { grid-template-columns: 1fr; }
            .presence-title { font-size: 23px; }
            .presence-header { padding: 15px; }
            .presence-section { padding: 14px; }
            .presence-header-top > .presence-actions { width: 100%; }
            .presence-header-top > .presence-actions button { flex: 1; }
          }

          @page { size: A4 landscape; margin: 12mm; }

          @media print {
            html, body {
              background: white !important;
              margin: 0 !important;
              padding: 0 !important;
              width: 100% !important;
            }

            body * { visibility: hidden !important; }

            .presence-container, .presence-container * {
              visibility: visible !important;
            }

            .presence-container {
              position: absolute !important;
              left: 0 !important;
              top: 0 !important;
              width: 100% !important;
              max-width: none !important;
              margin: 0 !important;
              padding: 0 !important;
            }

            .no-print { display: none !important; }

            .presence-header, .presence-section, .presence-card {
              box-shadow: none !important;
              border: 1px solid #d1d5db !important;
              border-radius: 5px !important;
              background: white !important;
              break-inside: avoid;
            }

            .presence-header {
              text-align: center;
              margin-bottom: 12px !important;
              padding: 12px !important;
            }

            .presence-title { font-size: 22px !important; color: #8F1D1D !important; }
            .presence-subtitle { font-size: 12px !important; color: #374151 !important; }
            .presence-grid {
              display: grid !important;
              grid-template-columns: repeat(4, 1fr) !important;
              gap: 8px !important;
              margin-bottom: 12px !important;
            }
            .presence-card { padding: 10px !important; }
            .presence-stat-number { font-size: 20px !important; }
            .presence-stat-label { font-size: 11px !important; }
            .presence-section { padding: 12px !important; margin-bottom: 10px !important; }
            .presence-section-title { font-size: 15px !important; margin-bottom: 10px !important; }
            .presence-table-wrapper { overflow: visible !important; width: 100% !important; }
            .presence-table {
              width: 100% !important;
              min-width: 0 !important;
              border-collapse: collapse !important;
              font-size: 10px !important;
            }
            .presence-table th, .presence-table td {
              padding: 7px 5px !important;
              border: 1px solid #d1d5db !important;
              color: #111827 !important;
              vertical-align: middle !important;
            }
            .presence-table th {
              background: #eeeeee !important;
              font-weight: 800 !important;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .presence-badge {
              border: 1px solid #999 !important;
              background: white !important;
              color: #111827 !important;
              padding: 3px 5px !important;
            }
            tr { break-inside: avoid; }
            thead { display: table-header-group; }
            .presence-section-title, .presence-header { break-after: avoid; }
          }
        `}
      </style>

      <div className="presence-container">
        {/* EN-TÊTE */}
        <div className="presence-header">
          <div className="presence-header-top">
            <div>
              <button
                className="presence-button light no-print"
                onClick={onBack}
                style={{ marginBottom: 12 }}
              >
                ← Retour au tableau de bord
              </button>
              <h1 className="presence-title">📅 Présences</h1>
              <p className="presence-subtitle">
                Gestion des présences, absences et retards des élèves
              </p>
            </div>

            <div className="presence-actions no-print">
              <button
                className="presence-button primary"
                onClick={() => void telechargerListePresences()}
                disabled={chargement || presencesFiltrees.length === 0}
              >
                📥 Télécharger Excel
              </button>
              <button className="presence-button dark" onClick={imprimer}>
                🖨️ Imprimer
              </button>
            </div>
          </div>
        </div>

        {/* ALERTES */}
        {message && (
          <div className="presence-alert success no-print">✅ {message}</div>
        )}
        {erreur && (
          <div className="presence-alert error no-print">❌ {erreur}</div>
        )}

        {/* STATISTIQUES */}
        <div className="presence-grid">
          <div className="presence-card">
            <div className="presence-stat-label">📋 Total enregistré</div>
            <div className="presence-stat-number">{statistiques.total}</div>
          </div>
          <div className="presence-card">
            <div className="presence-stat-label">✅ Présents</div>
            <div className="presence-stat-number">{statistiques.presents}</div>
          </div>
          <div className="presence-card">
            <div className="presence-stat-label">❌ Absents</div>
            <div className="presence-stat-number">{statistiques.absents}</div>
          </div>
          <div className="presence-card">
            <div className="presence-stat-label">📊 Taux de présence</div>
            <div className="presence-stat-number">{statistiques.taux}%</div>
          </div>
        </div>

        {/* SAISIE DES PRÉSENCES */}
        <div className="presence-main-grid no-print">
          <div className="presence-section">
            <h2 className="presence-section-title">📝 Nouvelle présence</h2>

            <div className="presence-form-grid">
              <div className="presence-field full">
                <label className="presence-label">Classe</label>
                <select
                  className="presence-select"
                  value={classeId}
                  onChange={(e) => preparerClasse(e.target.value)}
                >
                  <option value="">-- Sélectionner une classe --</option>
                  {classes.map((classe) => (
                    <option key={classe.id} value={classe.id}>
                      {classe.nom}
                      {classe.niveau ? ` — ${classe.niveau}` : ""}
                      {classe.section ? ` — ${classe.section}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="presence-field">
                <label className="presence-label">Date</label>
                <input
                  type="date"
                  className="presence-input"
                  value={datePresence}
                  onChange={(e) => setDatePresence(e.target.value)}
                />
              </div>
            </div>

            {classeId && (
              <>
                <div
                  style={{
                    marginTop: 18,
                    padding: 12,
                    background: "#f8fafc",
                    borderRadius: 10,
                  }}
                >
                  <strong>{elevesClasse.length}</strong> élève(s) dans cette
                  classe.
                </div>

                <div className="presence-actions">
                  <button
                    className="presence-button primary"
                    onClick={() => marquerTouteLaClasse("present")}
                  >
                    ✅ Tous présents
                  </button>
                  <button
                    className="presence-button danger"
                    onClick={() => marquerTouteLaClasse("absent")}
                  >
                    ❌ Tous absents
                  </button>
                  <button
                    className="presence-button secondary"
                    onClick={() => marquerTouteLaClasse("retard")}
                  >
                    ⏰ Tous en retard
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="presence-section">
            <h2 className="presence-section-title">👨‍🎓 Élèves</h2>

            {!classeId ? (
              <div className="presence-empty">
                Sélectionnez une classe pour afficher les élèves.
              </div>
            ) : elevesClasse.length === 0 ? (
              <div className="presence-empty">
                Aucun élève actif dans cette classe.
              </div>
            ) : (
              <>
                <div className="presence-student-list">
                  {elevesClasse.map((eleve) => {
                    const ligne = lignes[eleve.id] || {
                      eleve_id: eleve.id,
                      statut: "present" as const,
                      observation: "",
                    }

                    return (
                      <div className="presence-student-row" key={eleve.id}>
                        <div>
                          <div className="presence-student-name">
                            {eleve.nom} {eleve.postnom || ""}{" "}
                            {eleve.prenom || ""}
                          </div>
                          {eleve.matricule && (
                            <div className="presence-student-matricule">
                              Matricule : {eleve.matricule}
                            </div>
                          )}
                        </div>

                        <div className="presence-status-buttons">
                          {(["present", "absent", "retard"] as const).map(
                            (statut) => (
                              <button
                                key={statut}
                                type="button"
                                className={`presence-status ${
                                  ligne.statut === statut ? "active" : ""
                                }`}
                                onClick={() =>
                                  changerStatut(eleve.id, statut)
                                }
                              >
                                {statutIcons[statut]} {statutLabels[statut]}
                              </button>
                            )
                          )}
                        </div>

                        <input
                          className="presence-input"
                          placeholder="Observation..."
                          value={ligne.observation}
                          onChange={(e) =>
                            changerObservation(eleve.id, e.target.value)
                          }
                        />
                      </div>
                    )
                  })}
                </div>

                <div className="presence-actions">
                  <button
                    className="presence-button primary"
                    disabled={enregistrement}
                    onClick={() => void enregistrerPresences()}
                  >
                    {enregistrement
                      ? "⏳ Enregistrement..."
                      : "💾 Enregistrer les présences"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* HISTORIQUE */}
        <div className="presence-section">
          <h2 className="presence-section-title">
            📋 Historique des présences
          </h2>

          <div className="presence-filters no-print">
            <input
              className="presence-input"
              placeholder="🔎 Rechercher un élève, matricule ou classe..."
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
            />

            <select
              className="presence-select"
              value={filtreClasse}
              onChange={(e) => setFiltreClasse(e.target.value)}
            >
              <option value="toutes">Toutes les classes</option>
              {classes.map((classe) => (
                <option key={classe.id} value={classe.id}>
                  {classe.nom}
                </option>
              ))}
            </select>

            <select
              className="presence-select"
              value={filtreStatut}
              onChange={(e) => setFiltreStatut(e.target.value)}
            >
              <option value="tous">Tous les statuts</option>
              <option value="present">Présents</option>
              <option value="absent">Absents</option>
              <option value="retard">Retards</option>
            </select>

            <input
              type="date"
              className="presence-input"
              value={filtreDate}
              onChange={(e) => setFiltreDate(e.target.value)}
            />
          </div>

          {chargement ? (
            <div className="presence-empty">⏳ Chargement des présences...</div>
          ) : presencesFiltrees.length === 0 ? (
            <div className="presence-empty">📭 Aucune présence trouvée.</div>
          ) : (
            <div className="presence-table-wrapper">
              <table className="presence-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Élève</th>
                    <th>Matricule</th>
                    <th>Classe</th>
                    <th>Statut</th>
                    <th>Observation</th>
                    <th className="no-print">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {presencesFiltrees.map((presence) => {
                    const eleve = eleves.find(
                      (item) => item.id === presence.eleve_id
                    )

                    return (
                      <tr key={presence.id}>
                        <td>{formaterDate(presence.date_presence)}</td>
                        <td>
                          <strong>{nomEleve(presence.eleve_id)}</strong>
                        </td>
                        <td>{eleve?.matricule || "—"}</td>
                        <td>{nomClasse(presence.classe_id)}</td>
                        <td>
                          <span
                            className={`presence-badge ${presence.statut}`}
                          >
                            {statutIcons[presence.statut]}{" "}
                            {statutLabels[presence.statut]}
                          </span>
                        </td>
                        <td>{presence.observation || "—"}</td>
                        <td className="no-print">
                          <div
                            style={{
                              display: "flex",
                              gap: 6,
                              flexWrap: "wrap",
                            }}
                          >
                            <button
                              className="presence-button secondary"
                              onClick={() =>
                                setPresenceModif({ ...presence })
                              }
                            >
                              ✏️ Modifier
                            </button>
                            <button
                              className="presence-button danger"
                              onClick={() =>
                                void supprimerPresence(presence.id)
                              }
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* MODALE DE MODIFICATION */}
      {presenceModif && (
        <div className="presence-modal-backdrop no-print">
          <div className="presence-modal">
            <h2 style={{ marginTop: 0 }}>✏️ Modifier la présence</h2>

            <div
              style={{
                background: "#f8fafc",
                padding: 12,
                borderRadius: 10,
                marginBottom: 15,
              }}
            >
              <strong>{nomEleve(presenceModif.eleve_id)}</strong>
              <div
                style={{
                  color: "#6b7280",
                  fontSize: 13,
                  marginTop: 4,
                }}
              >
                {nomClasse(presenceModif.classe_id)} —{" "}
                {formaterDate(presenceModif.date_presence)}
              </div>
            </div>

            <div className="presence-field">
              <label className="presence-label">Statut</label>
              <select
                className="presence-select"
                value={presenceModif.statut}
                onChange={(e) =>
                  setPresenceModif({
                    ...presenceModif,
                    statut: e.target.value as
                      | "present"
                      | "absent"
                      | "retard",
                  })
                }
              >
                <option value="present">✅ Présent</option>
                <option value="absent">❌ Absent</option>
                <option value="retard">⏰ Retard</option>
              </select>
            </div>

            <div className="presence-field" style={{ marginTop: 15 }}>
              <label className="presence-label">Observation</label>
              <textarea
                className="presence-textarea"
                value={presenceModif.observation || ""}
                onChange={(e) =>
                  setPresenceModif({
                    ...presenceModif,
                    observation: e.target.value,
                  })
                }
                placeholder="Ajouter une observation..."
              />
            </div>

            <div className="presence-actions">
              <button
                className="presence-button light"
                onClick={() => setPresenceModif(null)}
              >
                Annuler
              </button>
              <button
                className="presence-button primary"
                disabled={enregistrement}
                onClick={() => void modifierPresence()}
              >
                {enregistrement ? "⏳ Enregistrement..." : "💾 Enregistrer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
