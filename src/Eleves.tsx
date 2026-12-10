import React, { useEffect, useMemo, useState } from "react"
import { supabase } from "./lib/supabaseClient"

type ElevesProps = {
  establishmentId: string
  onBack: () => void
}

type Eleve = {
  id: string
  establishment_id: string
  nom: string
  postnom: string | null
  prenom: string | null
  sexe: string | null
  date_naissance: string | null
  lieu_naissance: string | null
  adresse: string | null
  telephone: string | null
  classe_id: string | null
  parent_id: string | null
  matricule: string | null
  actif: boolean
  created_at: string
}

type Classe = {
  id: string
  establishment_id: string
  nom: string
  niveau: string | null
  section: string | null
  annee_scolaire: string | null
  capacite: number | null
  actif: boolean
}

type Parent = {
  id: string
  establishment_id: string
  nom: string
  postnom: string | null
  prenom: string | null
  telephone: string | null
  email: string | null
}

type FormData = {
  nom: string
  postnom: string
  prenom: string
  sexe: string
  date_naissance: string
  lieu_naissance: string
  adresse: string
  telephone: string
  classe_id: string
  parent_id: string
  matricule: string
  actif: boolean
}

const formInitial: FormData = {
  nom: "",
  postnom: "",
  prenom: "",
  sexe: "",
  date_naissance: "",
  lieu_naissance: "",
  adresse: "",
  telephone: "",
  classe_id: "",
  parent_id: "",
  matricule: "",
  actif: true,
}

export default function Eleves({ establishmentId, onBack }: ElevesProps) {
  const [eleves, setEleves] = useState<Eleve[]>([])
  const [classes, setClasses] = useState<Classe[]>([])
  const [parents, setParents] = useState<Parent[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [actionId, setActionId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [classeFilter, setClasseFilter] = useState("")
  const [parentFilter, setParentFilter] = useState("")
  const [statutFilter, setStatutFilter] = useState("actifs")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [form, setForm] = useState<FormData>(formInitial)

  useEffect(() => {
    if (!establishmentId) return
    void chargerDonnees()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [establishmentId])

  async function enregistrerActivite(
    action: string,
    description: string,
    referenceId?: string,
    module = "ELEVES"
  ) {
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError) throw userError
      if (!user) {
        console.error("Journal : aucun utilisateur connecté, activité non enregistrée.")
        return
      }

      const donneesActivite: {
        etablissement_id: string
        establishment_id: string
        utilisateur_id: string
        module: string
        action: string
        description: string
        reference_id?: string
      } = {
        etablissement_id: establishmentId,
        establishment_id: establishmentId,
        utilisateur_id: user.id,
        module,
        action,
        description,
      }

      if (referenceId) donneesActivite.reference_id = referenceId

      const { error } = await supabase
        .from("journal_activites")
        .insert(donneesActivite)

      if (error) throw error
    } catch (err) {
      console.error("Impossible d'enregistrer l'activité dans le journal :", err)
    }
  }

  async function chargerDonnees(afficherChargement = true) {
    if (!establishmentId) return
    if (afficherChargement) setLoading(true)
    setError("")

    try {
      const [elevesResult, classesResult, parentsResult] = await Promise.all([
        supabase
          .from("eleves")
          .select(`
            id, establishment_id, nom, postnom, prenom, sexe,
            date_naissance, lieu_naissance, adresse, telephone,
            classe_id, parent_id, matricule, actif, created_at
          `)
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true })
          .order("prenom", { ascending: true }),
        supabase
          .from("classes")
          .select(`
            id, establishment_id, nom, niveau, section,
            annee_scolaire, capacite, actif
          `)
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),
        supabase
          .from("parents")
          .select(`
            id, establishment_id, nom, postnom, prenom, telephone, email
          `)
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true })
          .order("prenom", { ascending: true }),
      ])

      if (elevesResult.error) {
        throw new Error("Erreur lors du chargement des élèves : " + elevesResult.error.message)
      }
      if (classesResult.error) {
        throw new Error("Erreur lors du chargement des classes : " + classesResult.error.message)
      }
      if (parentsResult.error) {
        throw new Error("Erreur lors du chargement des parents : " + parentsResult.error.message)
      }

      setEleves((elevesResult.data || []) as Eleve[])
      setClasses((classesResult.data || []) as Classe[])
      setParents((parentsResult.data || []) as Parent[])
    } catch (err: unknown) {
      console.error(err)
      setError(
        err instanceof Error
          ? err.message
          : "Une erreur est survenue lors du chargement des données."
      )
    } finally {
      if (afficherChargement) setLoading(false)
    }
  }

  function getClasse(classeId: string | null) {
    if (!classeId) return null
    return classes.find((classe) => classe.id === classeId) || null
  }

  function getParent(parentId: string | null) {
    if (!parentId) return null
    return parents.find((parent) => parent.id === parentId) || null
  }

  function nomCompletParent(parent: Parent) {
    return [parent.nom, parent.postnom, parent.prenom].filter(Boolean).join(" ")
  }

  function nomCompletEleve(eleve: Eleve) {
    return [eleve.nom, eleve.postnom, eleve.prenom].filter(Boolean).join(" ")
  }

  function nettoyerTexte(texte: string) {
    return texte.trim().replace(/\s+/g, " ")
  }

  function ouvrirAjout() {
    setEditingId(null)
    setForm(formInitial)
    setError("")
    setSuccess("")
    setShowForm(true)
  }

  function ouvrirModification(eleve: Eleve) {
    setEditingId(eleve.id)
    setForm({
      nom: eleve.nom || "",
      postnom: eleve.postnom || "",
      prenom: eleve.prenom || "",
      sexe: eleve.sexe || "",
      date_naissance: eleve.date_naissance || "",
      lieu_naissance: eleve.lieu_naissance || "",
      adresse: eleve.adresse || "",
      telephone: eleve.telephone || "",
      classe_id: eleve.classe_id || "",
      parent_id: eleve.parent_id || "",
      matricule: eleve.matricule || "",
      actif: eleve.actif,
    })
    setError("")
    setSuccess("")
    setShowForm(true)
  }

  function fermerFormulaire() {
    if (saving) return
    setShowForm(false)
    setEditingId(null)
    setForm(formInitial)
    setError("")
  }

  function modifierChamp(champ: keyof FormData, valeur: string | boolean) {
    setForm((ancienne) => ({ ...ancienne, [champ]: valeur }))
  }

  function genererMatricule() {
    const annee = new Date().getFullYear()
    const numeros = eleves
      .map((eleve) => {
        const match = (eleve.matricule || "").match(new RegExp(`^${annee}-(\\d+)$`))
        return match ? Number(match[1]) : 0
      })
      .filter((numero) => numero > 0)

    const prochainNumero = numeros.length > 0 ? Math.max(...numeros) + 1 : 1
    return `${annee}-${String(prochainNumero).padStart(3, "0")}`
  }

  async function matriculeExiste(matricule: string, eleveId?: string | null) {
    if (!matricule.trim()) return false
    let requete = supabase
      .from("eleves")
      .select("id")
      .eq("establishment_id", establishmentId)
      .eq("matricule", matricule.trim())

    if (eleveId) requete = requete.neq("id", eleveId)

    const { data, error } = await requete.maybeSingle()
    if (error) {
      console.error(error)
      return false
    }
    return !!data
  }

  async function doublonEleveExiste(
    nom: string,
    postnom: string,
    prenom: string,
    eleveId?: string | null
  ) {
    let requete = supabase
      .from("eleves")
      .select("id")
      .eq("establishment_id", establishmentId)
      .ilike("nom", nom.trim())
      .ilike("prenom", prenom.trim())

    if (postnom.trim()) requete = requete.ilike("postnom", postnom.trim())
    if (eleveId) requete = requete.neq("id", eleveId)

    const { data, error } = await requete.limit(1)
    if (error) {
      console.error(error)
      return false
    }
    return !!data && data.length > 0
  }

  async function enregistrerEleve(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    setSuccess("")

    const nom = nettoyerTexte(form.nom)
    const postnom = nettoyerTexte(form.postnom)
    const prenom = nettoyerTexte(form.prenom)
    const telephone = nettoyerTexte(form.telephone)
    const adresse = nettoyerTexte(form.adresse)
    const lieuNaissance = nettoyerTexte(form.lieu_naissance)

    if (!nom) {
      setError("Le nom de l'élève est obligatoire.")
      return
    }
    if (!prenom) {
      setError("Le prénom de l'élève est obligatoire.")
      return
    }
    if (!form.classe_id) {
      setError("Veuillez sélectionner une classe.")
      return
    }

    const classeSelectionnee = getClasse(form.classe_id)
    if (!classeSelectionnee) {
      setError("La classe sélectionnée n'est plus disponible.")
      return
    }

    setSaving(true)
    try {
      const doublon = await doublonEleveExiste(nom, postnom, prenom, editingId)
      if (doublon) {
        throw new Error("Un élève portant déjà ce nom et ce prénom existe dans cet établissement.")
      }

      let matricule = nettoyerTexte(form.matricule)
      if (!matricule) matricule = genererMatricule()

      const matriculeDuplique = await matriculeExiste(matricule, editingId)
      if (matriculeDuplique) {
        throw new Error(`Le matricule "${matricule}" existe déjà. Veuillez en choisir un autre.`)
      }

      const donnees = {
        establishment_id: establishmentId,
        nom,
        postnom: postnom || null,
        prenom,
        sexe: form.sexe || null,
        date_naissance: form.date_naissance || null,
        lieu_naissance: lieuNaissance || null,
        adresse: adresse || null,
        telephone: telephone || null,
        classe_id: form.classe_id || null,
        parent_id: form.parent_id || null,
        matricule: matricule || null,
        actif: form.actif,
      }

      if (editingId) {
        const { error } = await supabase
          .from("eleves")
          .update(donnees)
          .eq("id", editingId)
          .eq("establishment_id", establishmentId)

        if (error) throw new Error("Erreur lors de la modification : " + error.message)

        await enregistrerActivite(
          "MODIFICATION",
          `Élève ${nom} ${prenom} modifié.`,
          editingId
        )
        setSuccess(`Élève "${nom} ${prenom}" modifié avec succès.`)
      } else {
        const { error } = await supabase.from("eleves").insert(donnees)
        if (error) throw new Error("Erreur lors de l'ajout : " + error.message)

        await enregistrerActivite(
          "CREATION",
          `Élève ${nom} ${prenom} ajouté. Matricule : ${matricule}`
        )
        setSuccess(`Élève "${nom} ${prenom}" ajouté avec succès. Matricule : ${matricule}`)
      }

      await chargerDonnees(false)
      setForm(formInitial)
      setEditingId(null)
      setShowForm(false)
    } catch (err: unknown) {
      console.error(err)
      setError(err instanceof Error ? err.message : "Impossible d'enregistrer cet élève.")
    } finally {
      setSaving(false)
    }
  }

  async function changerStatut(eleve: Eleve) {
    const nouveauStatut = !eleve.actif
    const action = nouveauStatut ? "réactiver" : "désactiver"
    const confirmation = window.confirm(
      `Voulez-vous vraiment ${action} l'élève "${nomCompletEleve(eleve)}" ?`
    )
    if (!confirmation) return

    setError("")
    setSuccess("")
    setActionId(eleve.id)

    try {
      const { error } = await supabase
        .from("eleves")
        .update({ actif: nouveauStatut })
        .eq("id", eleve.id)
        .eq("establishment_id", establishmentId)

      if (error) throw new Error("Erreur lors du changement de statut : " + error.message)

      await enregistrerActivite(
        nouveauStatut ? "REACTIVATION" : "DESACTIVATION",
        `Élève ${nomCompletEleve(eleve)} ${nouveauStatut ? "réactivé" : "désactivé"}.`,
        eleve.id
      )

      setSuccess(nouveauStatut ? "Élève réactivé avec succès." : "Élève désactivé avec succès.")
      await chargerDonnees()
    } catch (err: unknown) {
      console.error(err)
      setError(
        err instanceof Error ? err.message : "Impossible de modifier le statut de l'élève."
      )
    } finally {
      setActionId(null)
    }
  }

  async function supprimerEleve(eleve: Eleve) {
    const confirmation = window.confirm(
      `ATTENTION : voulez-vous vraiment supprimer définitivement l'élève "${nomCompletEleve(
        eleve
      )}" ?\n\nCette action est différente de la désactivation.`
    )
    if (!confirmation) return

    setError("")
    setSuccess("")
    setActionId(eleve.id)

    try {
      const { error } = await supabase
        .from("eleves")
        .delete()
        .eq("id", eleve.id)
        .eq("establishment_id", establishmentId)

      if (error) throw new Error("Erreur lors de la suppression : " + error.message)

      await enregistrerActivite(
        "SUPPRESSION",
        `Élève ${nomCompletEleve(eleve)} supprimé définitivement.`,
        eleve.id
      )

      setSuccess("Élève supprimé définitivement.")
      await chargerDonnees()
    } catch (err: unknown) {
      console.error(err)
      setError(err instanceof Error ? err.message : "Impossible de supprimer cet élève.")
    } finally {
      setActionId(null)
    }
  }

  const elevesFiltres = useMemo(() => {
    const texte = search.trim().toLowerCase()

    return eleves.filter((eleve) => {
      const parent = getParent(eleve.parent_id)
      const classe = getClasse(eleve.classe_id)

      const texteEleve = [
        eleve.nom,
        eleve.postnom,
        eleve.prenom,
        eleve.matricule,
        eleve.telephone,
        eleve.adresse,
        eleve.lieu_naissance,
        parent ? nomCompletParent(parent) : "",
        parent?.telephone || "",
        classe?.nom || "",
        classe?.niveau || "",
        classe?.section || "",
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()

      const correspondRecherche = !texte || texteEleve.includes(texte)
      const correspondClasse = !classeFilter || eleve.classe_id === classeFilter
      const correspondParent =
        !parentFilter ||
        (parentFilter === "avec"
          ? !!eleve.parent_id
          : parentFilter === "sans"
            ? !eleve.parent_id
            : eleve.parent_id === parentFilter)

      const correspondStatut =
        statutFilter === "tous" ||
        (statutFilter === "actifs" && eleve.actif) ||
        (statutFilter === "inactifs" && !eleve.actif)

      return (
        correspondRecherche &&
        correspondClasse &&
        correspondParent &&
        correspondStatut
      )
    })
  }, [eleves, classes, parents, search, classeFilter, parentFilter, statutFilter])

  const statistiques = useMemo(() => {
    const total = eleves.length
    const actifs = eleves.filter((eleve) => eleve.actif).length
    const inactifs = total - actifs
    const avecParent = eleves.filter((eleve) => !!eleve.parent_id).length
    const sansParent = total - avecParent
    const avecClasse = eleves.filter((eleve) => !!eleve.classe_id).length

    return { total, actifs, inactifs, avecParent, sansParent, avecClasse }
  }, [eleves])

  function formatDate(date: string | null) {
    if (!date) return "—"
    const d = new Date(date)
    if (Number.isNaN(d.getTime())) return date
    return d.toLocaleDateString("fr-FR")
  }

  function telechargerEleves() {
    if (elevesFiltres.length === 0) {
      setError("Aucun élève à télécharger. Vérifiez vos filtres.")
      return
    }

    const echapperCSV = (valeur: unknown) => {
      let texte = String(valeur ?? "")
      if (/^[=+\-@\t\r]/.test(texte)) texte = "'" + texte
      return `"${texte.replace(/"/g, '""')}"`
    }

    const lignes = [
      [
        "Nom complet",
        "Matricule",
        "Sexe",
        "Date de naissance",
        "Classe",
        "Section",
        "Parent / Responsable",
        "Téléphone du parent",
        "Téléphone de l'élève",
        "Adresse",
        "Statut",
        "Date d'inscription",
      ],
      ...elevesFiltres.map((eleve) => {
        const classe = getClasse(eleve.classe_id)
        const parent = getParent(eleve.parent_id)

        return [
          nomCompletEleve(eleve),
          eleve.matricule || "",
          eleve.sexe === "M" ? "Masculin" : eleve.sexe === "F" ? "Féminin" : "",
          formatDate(eleve.date_naissance),
          classe?.nom || "",
          classe?.section || "",
          parent ? nomCompletParent(parent) : "Aucun parent",
          parent?.telephone || "",
          eleve.telephone || "",
          eleve.adresse || "",
          eleve.actif ? "Actif" : "Inactif",
          formatDate(eleve.created_at),
        ]
      }),
    ]

    const contenu =
      "\uFEFF" +
      lignes.map((ligne) => ligne.map(echapperCSV).join(";")).join("\r\n")

    const fichier = new Blob([contenu], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(fichier)
    const lien = document.createElement("a")
    lien.href = url
    lien.download = `JM_SCHOOL_Eleves_${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(lien)
    lien.click()
    document.body.removeChild(lien)
    URL.revokeObjectURL(url)

    setSuccess(`${elevesFiltres.length} élève(s) exporté(s) avec succès.`)
    setError("")
  }

  function imprimerEleves() {
    if (elevesFiltres.length === 0) {
      setError("Aucun élève à imprimer. Vérifiez vos filtres.")
      return
    }

    const echapperHTML = (valeur: unknown) =>
      String(valeur ?? "").replace(/[&<>"']/g, (caractere) => {
        const caracteres: Record<string, string> = {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        }
        return caracteres[caractere]
      })

    const lignes = elevesFiltres
      .map((eleve) => {
        const classe = getClasse(eleve.classe_id)
        const parent = getParent(eleve.parent_id)

        return `
          <tr>
            <td>${echapperHTML(nomCompletEleve(eleve))}</td>
            <td>${echapperHTML(eleve.matricule || "—")}</td>
            <td>${echapperHTML(
              eleve.sexe === "M"
                ? "Masculin"
                : eleve.sexe === "F"
                  ? "Féminin"
                  : "—"
            )}</td>
            <td>${echapperHTML(formatDate(eleve.date_naissance))}</td>
            <td>${echapperHTML(classe?.nom || "—")}</td>
            <td>${echapperHTML(parent ? nomCompletParent(parent) : "Aucun parent")}</td>
            <td>${echapperHTML(parent?.telephone || eleve.telephone || "—")}</td>
            <td><span class="${eleve.actif ? "actif" : "inactif"}">${
              eleve.actif ? "Actif" : "Inactif"
            }</span></td>
          </tr>
        `
      })
      .join("")

    const fenetre = window.open("", "_blank")
    if (!fenetre) {
      setError(
        "La fenêtre d'impression a été bloquée. Autorisez les fenêtres pop-up puis réessayez."
      )
      return
    }

    fenetre.document.open()
    fenetre.document.write(`
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8">
        <title>JM SCHOOL - Liste des élèves</title>
        <style>
          @page { size: A4 landscape; margin: 12mm; }
          * { box-sizing: border-box; }
          body {
            font-family: Arial, Helvetica, sans-serif;
            color: #222;
            margin: 0;
            font-size: 10px;
          }
          header {
            border-bottom: 3px solid #8F1D1D;
            padding: 0 0 12px;
            margin-bottom: 18px;
            width: 100%;
            text-align: center;
          }
          header h1 {
            color: #8F1D1D;
            margin: 0 0 7px;
            font-size: 23px;
            text-align: center;
            font-weight: 800;
            letter-spacing: 1px;
          }
          header h2 {
            margin: 0 0 7px;
            font-size: 17px;
            text-align: center;
            font-weight: 700;
          }
          .sous-titre {
            color: #555;
            font-size: 11px;
            text-align: center;
          }
          .infos {
            display: flex;
            justify-content: space-between;
            gap: 12px;
            margin: 15px 0;
            font-size: 10px;
          }
          table { width: 100%; border-collapse: collapse; }
          th {
            background: #8F1D1D;
            color: white;
            padding: 9px 6px;
            text-align: left;
            font-size: 9px;
          }
          td {
            border: 1px solid #ddd;
            padding: 7px 6px;
            vertical-align: middle;
          }
          tbody tr:nth-child(even) { background: #f8eeee; }
          .actif { color: #166534; font-weight: bold; }
          .inactif { color: #777; font-weight: bold; }
          footer {
            margin-top: 20px;
            border-top: 1px solid #ddd;
            padding-top: 8px;
            display: flex;
            justify-content: space-between;
            color: #666;
            font-size: 9px;
          }
          @media screen { body { padding: 20px; } }
        </style>
      </head>
      <body>
        <header>
          <h1>JM SCHOOL</h1>
          <h2>LISTE DES ÉLÈVES</h2>
          <div class="sous-titre">Gestion scolaire - Registre des élèves</div>
        </header>
        <div class="infos">
          <span><strong>Effectif affiché :</strong> ${elevesFiltres.length} élève(s)</span>
          <span><strong>Établissement :</strong> ${echapperHTML(establishmentId)}</span>
          <span><strong>Date d'impression :</strong> ${echapperHTML(
            new Date().toLocaleDateString("fr-FR")
          )}</span>
        </div>
        <table>
          <thead>
            <tr>
              <th>Élève</th>
              <th>Matricule</th>
              <th>Sexe</th>
              <th>Date naissance</th>
              <th>Classe</th>
              <th>Parent / Responsable</th>
              <th>Téléphone</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>${lignes}</tbody>
        </table>
        <footer>
          <span>JM SCHOOL - Gestion des élèves</span>
          <span>Document généré le ${echapperHTML(
            new Date().toLocaleString("fr-FR")
          )}</span>
        </footer>
        <script>
          window.onload = function () {
            window.focus();
            window.print();
          };
        </script>
      </body>
      </html>
    `)
    fenetre.document.close()
    setError("")
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#f5f7fb",
        padding: "24px",
        fontFamily: "Arial, Helvetica, sans-serif",
      }}
    >
      <div style={{ maxWidth: "1500px", margin: "0 auto" }}>
        {/* EN-TÊTE */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            gap: "16px",
            marginBottom: "28px",
            textAlign: "center",
            width: "100%",
          }}
        >
          <div style={{ width: "100%", textAlign: "center" }}>
            <button
              onClick={onBack}
              style={{
                border: "none",
                background: "transparent",
                cursor: "pointer",
                fontSize: "14px",
                fontWeight: 700,
                marginBottom: "10px",
                padding: "7px 12px",
                borderRadius: "8px",
                color: "#8F1D1D",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              ← Retour
            </button>
            <h1 style={{ margin: 0, fontSize: "30px", lineHeight: 1.2, color: "#8F1D1D", textAlign: "center" }}>
              🎓 Élèves
            </h1>
            <p style={{ margin: "8px 0 0", color: "#6b7280", textAlign: "center" }}>
              Gestion des élèves, classes et parents
            </p>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              gap: "12px",
              flexWrap: "wrap",
              width: "100%",
            }}
          >
            <button
              onClick={telechargerEleves}
              disabled={loading || elevesFiltres.length === 0}
              style={{
                border: "1.5px solid #8F1D1D",
                background: "#FFFFFF",
                color: "#8F1D1D",
                minHeight: "46px",
                minWidth: "180px",
                padding: "11px 18px",
                borderRadius: "12px",
                cursor: loading || elevesFiltres.length === 0 ? "not-allowed" : "pointer",
                fontWeight: 700,
                fontSize: "14px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                boxShadow: "0 2px 6px rgba(143, 29, 29, 0.08)",
                opacity: loading || elevesFiltres.length === 0 ? 0.5 : 1,
              }}
            >
              📥 Télécharger Excel
            </button>
            <button
              onClick={imprimerEleves}
              disabled={loading || elevesFiltres.length === 0}
              style={{
                border: "1.5px solid #333333",
                background: "#333333",
                color: "#FFFFFF",
                minHeight: "46px",
                minWidth: "150px",
                padding: "11px 18px",
                borderRadius: "12px",
                cursor: loading || elevesFiltres.length === 0 ? "not-allowed" : "pointer",
                fontWeight: 700,
                fontSize: "14px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                boxShadow: "0 2px 6px rgba(0, 0, 0, 0.10)",
                opacity: loading || elevesFiltres.length === 0 ? 0.5 : 1,
              }}
            >
              🖨️ Imprimer
            </button>
            <button
              onClick={ouvrirAjout}
              style={{
                border: "1.5px solid #8F1D1D",
                background: "#8F1D1D",
                color: "#FFFFFF",
                minHeight: "46px",
                minWidth: "190px",
                padding: "11px 20px",
                borderRadius: "12px",
                cursor: "pointer",
                fontWeight: 700,
                fontSize: "14px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                boxShadow: "0 3px 8px rgba(143, 29, 29, 0.18)",
              }}
            >
              + Ajouter un élève
            </button>
          </div>
        </div>

        {/* MESSAGES */}
        {error && (
          <div
            style={{
              background: "#fee2e2",
              color: "#991b1b",
              border: "1px solid #fecaca",
              padding: "12px 15px",
              borderRadius: "10px",
              marginBottom: "15px",
            }}
          >
            ⚠️ {error}
          </div>
        )}
        {success && (
          <div
            style={{
              background: "#dcfce7",
              color: "#166534",
              border: "1px solid #bbf7d0",
              padding: "12px 15px",
              borderRadius: "10px",
              marginBottom: "15px",
            }}
          >
            ✅ {success}
          </div>
        )}

        {/* STATISTIQUES */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: "15px",
            marginBottom: "20px",
          }}
        >
          <StatCard icon="🎓" value={statistiques.total} label="Élèves totaux" />
          <StatCard icon="✅" value={statistiques.actifs} label="Élèves actifs" />
          <StatCard icon="⏸️" value={statistiques.inactifs} label="Élèves inactifs" />
          <StatCard icon="👨‍👩‍👧" value={statistiques.avecParent} label="Avec parent" />
          <StatCard icon="🏫" value={statistiques.avecClasse} label="Avec classe" />
        </div>

        {/* RECHERCHE / FILTRES */}
        <div
          style={{
            background: "white",
            borderRadius: "14px",
            padding: "18px",
            marginBottom: "20px",
            boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
              gap: "12px",
            }}
          >
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="🔎 Rechercher nom, matricule, parent..."
              style={inputStyle}
            />
            <select
              value={classeFilter}
              onChange={(e) => setClasseFilter(e.target.value)}
              style={inputStyle}
            >
              <option value="">Toutes les classes</option>
              {classes.map((classe) => (
                <option key={classe.id} value={classe.id}>
                  {classe.nom}
                </option>
              ))}
            </select>
            <select
              value={parentFilter}
              onChange={(e) => setParentFilter(e.target.value)}
              style={inputStyle}
            >
              <option value="">Tous les parents</option>
              <option value="avec">Avec parent</option>
              <option value="sans">Sans parent</option>
              {parents.map((parent) => (
                <option key={parent.id} value={parent.id}>
                  {nomCompletParent(parent)}
                </option>
              ))}
            </select>
            <select
              value={statutFilter}
              onChange={(e) => setStatutFilter(e.target.value)}
              style={inputStyle}
            >
              <option value="actifs">Actifs</option>
              <option value="inactifs">Inactifs</option>
              <option value="tous">Tous</option>
            </select>
          </div>
        </div>

        {/* FORMULAIRE */}
        {showForm && (
          <div
            style={{
              background: "white",
              borderRadius: "14px",
              padding: "22px",
              marginBottom: "20px",
              boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "20px",
                gap: "10px",
              }}
            >
              <div>
                <h2 style={{ margin: 0, color: "#111827" }}>
                  {editingId ? "✏️ Modifier l'élève" : "➕ Ajouter un élève"}
                </h2>
                <p style={{ margin: "5px 0 0", color: "#6b7280", fontSize: "13px" }}>
                  Les champs avec * sont obligatoires.
                </p>
              </div>
              <button
                onClick={fermerFormulaire}
                disabled={saving}
                style={{
                  border: "none",
                  background: "#f3f4f6",
                  padding: "8px 12px",
                  borderRadius: "8px",
                  cursor: "pointer",
                }}
              >
                ✕ Fermer
              </button>
            </div>

            <form onSubmit={enregistrerEleve}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "15px",
                }}
              >
                <Field
                  label="Nom *"
                  value={form.nom}
                  onChange={(value) => modifierChamp("nom", value)}
                  placeholder="Ex. MWEMA"
                />
                <Field
                  label="Postnom"
                  value={form.postnom}
                  onChange={(value) => modifierChamp("postnom", value)}
                  placeholder="Ex. MWAMBA"
                />
                <Field
                  label="Prénom *"
                  value={form.prenom}
                  onChange={(value) => modifierChamp("prenom", value)}
                  placeholder="Ex. JOHN"
                />
                <div>
                  <label style={labelStyle}>Sexe</label>
                  <select
                    value={form.sexe}
                    onChange={(e) => modifierChamp("sexe", e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">Sélectionner</option>
                    <option value="M">Masculin</option>
                    <option value="F">Féminin</option>
                  </select>
                </div>
                <Field
                  label="Date de naissance"
                  type="date"
                  value={form.date_naissance}
                  onChange={(value) => modifierChamp("date_naissance", value)}
                />
                <Field
                  label="Lieu de naissance"
                  value={form.lieu_naissance}
                  onChange={(value) => modifierChamp("lieu_naissance", value)}
                  placeholder="Ex. Likasi"
                />
                <Field
                  label="Téléphone"
                  value={form.telephone}
                  onChange={(value) => modifierChamp("telephone", value)}
                  placeholder="+243..."
                />

                <div>
                  <label style={labelStyle}>Matricule</label>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input
                      type="text"
                      value={form.matricule}
                      onChange={(e) => modifierChamp("matricule", e.target.value)}
                      placeholder="Auto : 2026-001"
                      style={{ ...inputStyle, flex: 1 }}
                    />
                    <button
                      type="button"
                      onClick={() => modifierChamp("matricule", genererMatricule())}
                      style={{
                        border: "1px solid #e5bfc0",
                        background: "#F4E2E2",
                        color: "#8F1D1D",
                        padding: "0 12px",
                        borderRadius: "9px",
                        cursor: "pointer",
                        fontWeight: 600,
                      }}
                    >
                      Auto
                    </button>
                  </div>
                </div>

                <div>
                  <label style={labelStyle}>Classe *</label>
                  <select
                    value={form.classe_id}
                    onChange={(e) => modifierChamp("classe_id", e.target.value)}
                    style={inputStyle}
                    required
                  >
                    <option value="">Sélectionner une classe</option>
                    {classes
                      .filter((classe) => classe.actif)
                      .map((classe) => (
                        <option key={classe.id} value={classe.id}>
                          {classe.nom}{classe.section ? ` — ${classe.section}` : ""}
                        </option>
                      ))}
                  </select>
                  {classes.filter((classe) => classe.actif).length === 0 && (
                    <small style={{ display: "block", marginTop: "5px", color: "#b45309" }}>
                      ⚠️ Aucune classe active disponible.
                    </small>
                  )}
                </div>

                <div>
                  <label style={labelStyle}>👨‍👩‍👧 Parent / Responsable</label>
                  <select
                    value={form.parent_id}
                    onChange={(e) => modifierChamp("parent_id", e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">Aucun parent</option>
                    {parents.map((parent) => (
                      <option key={parent.id} value={parent.id}>
                        {nomCompletParent(parent)}
                        {parent.telephone ? ` — ${parent.telephone}` : ""}
                      </option>
                    ))}
                  </select>
                  {parents.length === 0 && (
                    <small style={{ display: "block", marginTop: "5px", color: "#b45309" }}>
                      ⚠️ Aucun parent enregistré. Ajoute d'abord un parent dans le module Parents.
                    </small>
                  )}
                  {form.parent_id && (
                    <div
                      style={{
                        marginTop: "8px",
                        padding: "9px 11px",
                        borderRadius: "8px",
                        background: "#F4E2E2",
                        color: "#8F1D1D",
                        fontSize: "13px",
                      }}
                    >
                      👨‍👩‍👧 Parent sélectionné :{" "}
                      <strong>
                        {(() => {
                          const parent = getParent(form.parent_id)
                          return parent ? nomCompletParent(parent) : "—"
                        })()}
                      </strong>
                    </div>
                  )}
                </div>

                <Field
                  label="Adresse"
                  value={form.adresse}
                  onChange={(value) => modifierChamp("adresse", value)}
                  placeholder="Ex. Likasi"
                />

                <div>
                  <label style={labelStyle}>Statut</label>
                  <select
                    value={form.actif ? "actif" : "inactif"}
                    onChange={(e) => modifierChamp("actif", e.target.value === "actif")}
                    style={inputStyle}
                  >
                    <option value="actif">Actif</option>
                    <option value="inactif">Inactif</option>
                  </select>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "10px",
                  marginTop: "22px",
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  onClick={fermerFormulaire}
                  disabled={saving}
                  style={{
                    border: "1px solid #d1d5db",
                    background: "white",
                    padding: "11px 17px",
                    borderRadius: "9px",
                    cursor: "pointer",
                  }}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{
                    border: "none",
                    background: "#8F1D1D",
                    color: "white",
                    padding: "11px 18px",
                    borderRadius: "9px",
                    cursor: saving ? "not-allowed" : "pointer",
                    fontWeight: 700,
                    opacity: saving ? 0.7 : 1,
                  }}
                >
                  {saving
                    ? "Enregistrement..."
                    : editingId
                      ? "Enregistrer les modifications"
                      : "Ajouter l'élève"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TABLEAU */}
        <div
          style={{
            background: "white",
            borderRadius: "14px",
            overflow: "hidden",
            boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
          }}
        >
          <div
            style={{
              padding: "18px",
              borderBottom: "1px solid #e5e7eb",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
              flexWrap: "wrap",
            }}
          >
            <div>
              <strong>
                {elevesFiltres.length} élève{elevesFiltres.length !== 1 ? "s" : ""}
              </strong>
              <span style={{ color: "#6b7280", fontSize: "14px", marginLeft: "12px" }}>
                sur {eleves.length}
              </span>
            </div>
            <span style={{ color: "#6b7280", fontSize: "14px" }}>
              Avec parent : <strong>{statistiques.avecParent}</strong>
            </span>
          </div>

          {loading ? (
            <div style={{ padding: "40px", textAlign: "center", color: "#6b7280" }}>
              Chargement des élèves...
            </div>
          ) : elevesFiltres.length === 0 ? (
            <div style={{ padding: "50px 20px", textAlign: "center", color: "#6b7280" }}>
              <div style={{ fontSize: "45px", marginBottom: "10px" }}>🎓</div>
              <strong>Aucun élève trouvé</strong>
              <p>Ajoute un élève ou modifie les filtres de recherche.</p>
              {(search || classeFilter || parentFilter || statutFilter !== "actifs") && (
                <button
                  onClick={() => {
                    setSearch("")
                    setClasseFilter("")
                    setParentFilter("")
                    setStatutFilter("actifs")
                  }}
                  style={{
                    border: "none",
                    background: "#8F1D1D",
                    color: "white",
                    padding: "9px 14px",
                    borderRadius: "8px",
                    cursor: "pointer",
                  }}
                >
                  Réinitialiser les filtres
                </button>
              )}
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  minWidth: "1200px",
                }}
              >
                <thead>
                  <tr style={{ background: "#f9fafb" }}>
                    <Th>Élève</Th>
                    <Th>Matricule</Th>
                    <Th>Sexe</Th>
                    <Th>Date naissance</Th>
                    <Th>Classe</Th>
                    <Th>Parent</Th>
                    <Th>Téléphone</Th>
                    <Th>Statut</Th>
                    <Th>Ajouté le</Th>
                    <Th>Actions</Th>
                  </tr>
                </thead>
                <tbody>
                  {elevesFiltres.map((eleve) => {
                    const classe = getClasse(eleve.classe_id)
                    const parent = getParent(eleve.parent_id)
                    const isAction = actionId === eleve.id

                    return (
                      <tr
                        key={eleve.id}
                        style={{
                          borderTop: "1px solid #e5e7eb",
                          opacity: eleve.actif ? 1 : 0.65,
                        }}
                      >
                        <td style={tdStyle}>
                          <strong>{nomCompletEleve(eleve)}</strong>
                        </td>
                        <td style={tdStyle}>
                          <span style={{ fontFamily: "monospace" }}>
                            {eleve.matricule || "—"}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          {eleve.sexe === "M"
                            ? "Masculin"
                            : eleve.sexe === "F"
                              ? "Féminin"
                              : "—"}
                        </td>
                        <td style={tdStyle}>{formatDate(eleve.date_naissance)}</td>
                        <td style={tdStyle}>
                          {classe ? (
                            <div>
                              <span
                                style={{
                                  background: "#F4E2E2",
                                  color: "#8F1D1D",
                                  padding: "5px 9px",
                                  borderRadius: "20px",
                                  fontSize: "13px",
                                  fontWeight: 600,
                                }}
                              >
                                {classe.nom}
                              </span>
                              {classe.section && (
                                <div
                                  style={{
                                    fontSize: "11px",
                                    color: "#6b7280",
                                    marginTop: "4px",
                                  }}
                                >
                                  {classe.section}
                                </div>
                              )}
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td style={tdStyle}>
                          {parent ? (
                            <div>
                              <strong>{nomCompletParent(parent)}</strong>
                              {parent.telephone && (
                                <div
                                  style={{
                                    fontSize: "12px",
                                    color: "#6b7280",
                                    marginTop: "3px",
                                  }}
                                >
                                  📞 {parent.telephone}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: "#9ca3af" }}>Aucun parent</span>
                          )}
                        </td>
                        <td style={tdStyle}>{eleve.telephone || "—"}</td>
                        <td style={tdStyle}>
                          <span
                            style={{
                              display: "inline-block",
                              background: eleve.actif ? "#dcfce7" : "#f3f4f6",
                              color: eleve.actif ? "#166534" : "#6b7280",
                              padding: "5px 9px",
                              borderRadius: "20px",
                              fontSize: "12px",
                              fontWeight: 700,
                            }}
                          >
                            {eleve.actif ? "Actif" : "Inactif"}
                          </span>
                        </td>
                        <td style={tdStyle}>{formatDate(eleve.created_at)}</td>
                        <td style={tdStyle}>
                          <div style={{ display: "flex", gap: "7px", flexWrap: "wrap" }}>
                            <button
                              onClick={() => ouvrirModification(eleve)}
                              disabled={isAction}
                              style={{
                                border: "1px solid #e5bfc0",
                                background: "#F4E2E2",
                                color: "#8F1D1D",
                                padding: "7px 10px",
                                borderRadius: "7px",
                                cursor: "pointer",
                              }}
                            >
                              ✏️ Modifier
                            </button>
                            <button
                              onClick={() => void changerStatut(eleve)}
                              disabled={isAction}
                              style={{
                                border: eleve.actif
                                  ? "1px solid #fed7aa"
                                  : "1px solid #bbf7d0",
                                background: eleve.actif ? "#fff7ed" : "#f0fdf4",
                                color: eleve.actif ? "#c2410c" : "#15803d",
                                padding: "7px 10px",
                                borderRadius: "7px",
                                cursor: "pointer",
                              }}
                            >
                              {eleve.actif ? "⏸️ Désactiver" : "▶️ Réactiver"}
                            </button>
                            <button
                              onClick={() => void supprimerEleve(eleve)}
                              disabled={isAction}
                              title="Supprimer définitivement"
                              style={{
                                border: "1px solid #fecaca",
                                background: "#fef2f2",
                                color: "#b91c1c",
                                padding: "7px 10px",
                                borderRadius: "7px",
                                cursor: "pointer",
                              }}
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
    </div>
  )
}

/* STAT CARD */
function StatCard({
  icon,
  value,
  label,
}: {
  icon: string
  value: number
  label: string
}) {
  return (
    <div
      style={{
        background: "white",
        borderRadius: "14px",
        padding: "18px",
        boxShadow: "0 2px 10px rgba(0,0,0,0.05)",
      }}
    >
      <div style={{ fontSize: "25px", marginBottom: "8px" }}>{icon}</div>
      <div style={{ fontSize: "27px", fontWeight: 800, color: "#111827" }}>
        {value}
      </div>
      <div style={{ color: "#6b7280", marginTop: "3px" }}>{label}</div>
    </div>
  )
}

/* FIELD */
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
        style={inputStyle}
      />
    </div>
  )
}

/* TABLE HEADER */
function Th({ children }: { children: React.ReactNode }) {
  return (
    <th
      style={{
        padding: "13px 15px",
        textAlign: "left",
        fontSize: "13px",
        color: "#4b5563",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </th>
  )
}

/* STYLES */
const labelStyle: React.CSSProperties = {
  display: "block",
  marginBottom: "6px",
  fontSize: "14px",
  fontWeight: 600,
  color: "#374151",
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "11px 12px",
  border: "1px solid #d1d5db",
  borderRadius: "9px",
  outline: "none",
  fontSize: "14px",
  background: "white",
}

const tdStyle: React.CSSProperties = {
  padding: "13px 15px",
  fontSize: "14px",
  color: "#374151",
  verticalAlign: "middle",
}
