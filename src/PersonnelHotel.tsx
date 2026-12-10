
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Personnel = {
  id: string;
  establishment_id: string;
  nom: string;
  postnom: string | null;
  prenom: string | null;
  sexe: string | null;
  telephone: string | null;
  email: string | null;
  adresse: string | null;
  poste: string;
  date_embauche: string | null;
  salaire_base: number;
  devise: string;
  statut: string;
  observation: string | null;
  created_at: string;
  updated_at: string;
};

type FormulairePersonnel = {
  nom: string;
  postnom: string;
  prenom: string;
  sexe: string;
  telephone: string;
  email: string;
  adresse: string;
  poste: string;
  date_embauche: string;
  salaire_base: string;
  devise: string;
  statut: string;
  observation: string;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

const formulaireVide: FormulairePersonnel = {
  nom: "",
  postnom: "",
  prenom: "",
  sexe: "",
  telephone: "",
  email: "",
  adresse: "",
  poste: "",
  date_embauche: "",
  salaire_base: "0",
  devise: "CDF",
  statut: "actif",
  observation: "",
};

const postes = [
  "Réceptionniste",
  "Gérant",
  "Femme de chambre",
  "Agent d'entretien",
  "Cuisinier",
  "Serveur",
  "Gardien",
  "Technicien",
  "Comptable",
  "Autre",
];

const styles = {
  page: {
    minHeight: "100%",
    background: "#f5f5f5",
    color: "#171717",
    padding: "22px",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    flexWrap: "wrap" as const,
    marginBottom: "22px",
  },
  title: {
    margin: 0,
    fontSize: "26px",
    fontWeight: 800,
  },
  subtitle: {
    color: "#666",
    marginTop: "7px",
    fontSize: "14px",
  },
  button: {
    border: "none",
    borderRadius: "8px",
    padding: "11px 15px",
    cursor: "pointer",
    fontWeight: 700,
  },
  primary: {
    background: "#c62828",
    color: "#fff",
  },
  secondary: {
    background: "#222",
    color: "#fff",
  },
  card: {
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: "12px",
    padding: "18px",
    marginBottom: "18px",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: "14px",
  },
  label: {
    display: "block",
    fontSize: "13px",
    fontWeight: 700,
    marginBottom: "6px",
  },
  input: {
    width: "100%",
    boxSizing: "border-box" as const,
    padding: "11px",
    border: "1px solid #d4d4d4",
    borderRadius: "7px",
    background: "#fff",
    color: "#171717",
    fontSize: "14px",
  },
  tableWrap: {
    overflowX: "auto" as const,
    width: "100%",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse" as const,
    minWidth: "850px",
    fontSize: "13px",
  },
  th: {
    background: "#222",
    color: "#fff",
    padding: "12px",
    textAlign: "left" as const,
    whiteSpace: "nowrap" as const,
  },
  td: {
    borderBottom: "1px solid #eee",
    padding: "12px",
    verticalAlign: "middle" as const,
  },
  error: {
    background: "#fff0f0",
    color: "#a31515",
    border: "1px solid #f0caca",
    borderRadius: "8px",
    padding: "12px",
    marginBottom: "14px",
  },
  success: {
    background: "#edf8ef",
    color: "#216b32",
    border: "1px solid #c9e8ce",
    borderRadius: "8px",
    padding: "12px",
    marginBottom: "14px",
  },
};

function formatMontant(value: number, devise: string) {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(Number(value) || 0) + " " + devise;
}

export default function PersonnelHotel({ establishmentId, onBack }: Props) {
  const [personnel, setPersonnel] = useState<Personnel[]>([]);
  const [form, setForm] = useState<FormulairePersonnel>(formulaireVide);
  const [personnelModifie, setPersonnelModifie] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [filtreStatut, setFiltreStatut] = useState("tous");
  const [afficherFormulaire, setAfficherFormulaire] = useState(false);
  const [inclureArchives, setInclureArchives] = useState(false);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const chargerPersonnel = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Identifiant de l'établissement absent.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    let requete = supabase
      .from("personnel")
      .select("*")
      .eq("establishment_id", establishmentId)
      .order("nom", { ascending: true });

    if (!inclureArchives) {
      requete = requete.eq("statut", "actif");
    }

    const { data, error: erreurChargement } = await requete;

    if (erreurChargement) {
      setErreur(
        "Impossible de charger le personnel : " + erreurChargement.message
      );
      setPersonnel([]);
    } else {
      setPersonnel((data ?? []) as Personnel[]);
    }

    setChargement(false);
  }, [establishmentId, inclureArchives]);

  useEffect(() => {
    void chargerPersonnel();
  }, [chargerPersonnel]);

  const personnelFiltres = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");

    return personnel.filter((p) => {
      const nomComplet = [p.nom, p.postnom, p.prenom]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("fr");

      const correspondRecherche =
        !terme ||
        nomComplet.includes(terme) ||
        (p.telephone ?? "").toLowerCase().includes(terme) ||
        (p.email ?? "").toLowerCase().includes(terme) ||
        p.poste.toLowerCase().includes(terme);

      const correspondStatut =
        filtreStatut === "tous" || p.statut === filtreStatut;

      return correspondRecherche && correspondStatut;
    });
  }, [personnel, recherche, filtreStatut]);

  const totalCDF = useMemo(
    () =>
      personnelFiltres
        .filter((p) => p.statut === "actif" && p.devise === "CDF")
        .reduce((total, p) => total + Number(p.salaire_base || 0), 0),
    [personnelFiltres]
  );

  const totalUSD = useMemo(
    () =>
      personnelFiltres
        .filter((p) => p.statut === "actif" && p.devise === "USD")
        .reduce((total, p) => total + Number(p.salaire_base || 0), 0),
    [personnelFiltres]
  );

  function ouvrirNouveau() {
    setForm({ ...formulaireVide });
    setPersonnelModifie(null);
    setErreur("");
    setMessage("");
    setAfficherFormulaire(true);
  }

  function ouvrirModification(p: Personnel) {
    setForm({
      nom: p.nom,
      postnom: p.postnom ?? "",
      prenom: p.prenom ?? "",
      sexe: p.sexe ?? "",
      telephone: p.telephone ?? "",
      email: p.email ?? "",
      adresse: p.adresse ?? "",
      poste: p.poste,
      date_embauche: p.date_embauche ?? "",
      salaire_base: String(p.salaire_base ?? 0),
      devise: p.devise || "CDF",
      statut: p.statut || "actif",
      observation: p.observation ?? "",
    });

    setPersonnelModifie(p.id);
    setErreur("");
    setMessage("");
    setAfficherFormulaire(true);
  }

  function modifierChamp(
    champ: keyof FormulairePersonnel,
    valeur: string
  ) {
    setForm((ancien) => ({ ...ancien, [champ]: valeur }));
  }

  async function enregistrerPersonnel(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setMessage("");

    if (!establishmentId) {
      setErreur("Identifiant de l'établissement absent.");
      return;
    }

    if (!form.nom.trim() || !form.poste.trim()) {
      setErreur("Le nom et le poste sont obligatoires.");
      return;
    }

    const salaire = Number(form.salaire_base);

    if (!Number.isFinite(salaire) || salaire < 0) {
      setErreur("Le salaire doit être un nombre positif ou égal à zéro.");
      return;
    }

    if (
      form.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
    ) {
      setErreur("L'adresse e-mail n'est pas valide.");
      return;
    }

    const donnees = {
      establishment_id: establishmentId,
      nom: form.nom.trim(),
      postnom: form.postnom.trim() || null,
      prenom: form.prenom.trim() || null,
      sexe: form.sexe || null,
      telephone: form.telephone.trim() || null,
      email: form.email.trim() || null,
      adresse: form.adresse.trim() || null,
      poste: form.poste.trim(),
      date_embauche: form.date_embauche || null,
      salaire_base: salaire,
      devise: form.devise,
      statut: form.statut,
      observation: form.observation.trim() || null,
      updated_at: new Date().toISOString(),
    };

    setEnregistrement(true);

    try {
      if (personnelModifie) {
        const { error: erreurModification } = await supabase
          .from("personnel")
          .update(donnees)
          .eq("id", personnelModifie)
          .eq("establishment_id", establishmentId);

        if (erreurModification) throw erreurModification;

        setMessage("Les informations de l'employé ont été modifiées.");
      } else {
        const { error: erreurInsertion } = await supabase
          .from("personnel")
          .insert(donnees);

        if (erreurInsertion) throw erreurInsertion;

        setMessage("L'employé a été ajouté avec succès.");
      }

      setAfficherFormulaire(false);
      setPersonnelModifie(null);
      setForm({ ...formulaireVide });
      await chargerPersonnel();
    } catch (e) {
      const detail =
        e instanceof Error ? e.message : "Erreur inconnue lors de l'enregistrement.";

      setErreur("Enregistrement impossible : " + detail);
    } finally {
      setEnregistrement(false);
    }
  }

  async function archiverPersonnel(p: Personnel) {
    const confirme = window.confirm(
      `Archiver ${p.nom} ${p.postnom ?? ""} ? L'employé ne sera plus affiché parmi les actifs.`
    );

    if (!confirme) return;

    setErreur("");
    setMessage("");

    const { error: erreurArchivage } = await supabase
      .from("personnel")
      .update({
        statut: "archive",
        updated_at: new Date().toISOString(),
      })
      .eq("id", p.id)
      .eq("establishment_id", establishmentId);

    if (erreurArchivage) {
      setErreur("Archivage impossible : " + erreurArchivage.message);
      return;
    }

    setMessage("L'employé a été archivé.");
    await chargerPersonnel();
  }

  async function reactiverPersonnel(p: Personnel) {
    const confirme = window.confirm(
      `Réactiver ${p.nom} ${p.postnom ?? ""} ?`
    );

    if (!confirme) return;

    const { error: erreurReactivation } = await supabase
      .from("personnel")
      .update({
        statut: "actif",
        updated_at: new Date().toISOString(),
      })
      .eq("id", p.id)
      .eq("establishment_id", establishmentId);

    if (erreurReactivation) {
      setErreur("Réactivation impossible : " + erreurReactivation.message);
      return;
    }

    setMessage("L'employé a été réactivé.");
    await chargerPersonnel();
  }

  function imprimer() {
    window.print();
  }

  return (
    <div style={styles.page}>
      <style>{`
        .personnel-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }
        .personnel-button {
          border: none;
          border-radius: 7px;
          padding: 8px 10px;
          cursor: pointer;
          font-weight: 700;
          font-size: 12px;
        }
        .personnel-edit {
          background: #222;
          color: white;
        }
        .personnel-archive {
          background: #c62828;
          color: white;
        }
        .personnel-reactivate {
          background: #e8f5e9;
          color: #216b32;
        }
        .personnel-badge {
          display: inline-block;
          padding: 5px 9px;
          border-radius: 20px;
          background: #e8f5e9;
          color: #216b32;
          font-weight: 700;
          font-size: 11px;
        }
        .personnel-badge.archive {
          background: #f2f2f2;
          color: #666;
        }
        .personnel-stat {
          background: white;
          border: 1px solid #e5e5e5;
          border-left: 4px solid #c62828;
          padding: 16px;
          border-radius: 10px;
        }
        .personnel-stat-label {
          color: #666;
          font-size: 13px;
          margin-bottom: 8px;
        }
        .personnel-stat-value {
          font-size: 21px;
          font-weight: 800;
          overflow-wrap: anywhere;
        }
        @media print {
          .no-print { display: none !important; }
          body { background: white !important; }
          .personnel-print { padding: 0 !important; background: white !important; }
          .personnel-table { min-width: 0 !important; font-size: 10px !important; }
          .personnel-table th, .personnel-table td { padding: 6px !important; }
        }
      `}</style>

      <div className="no-print" style={styles.header}>
        <div>
          <h1 style={styles.title}>Gestion du personnel</h1>
          <div style={styles.subtitle}>
            Gérez les employés, les postes et les salaires de base de votre établissement.
          </div>
        </div>

        <div className="personnel-actions">
          <button
            type="button"
            style={{ ...styles.button, ...styles.secondary }}
            onClick={onBack}
          >
            ← Retour
          </button>
          <button
            type="button"
            style={{ ...styles.button, ...styles.secondary }}
            onClick={imprimer}
          >
            Imprimer
          </button>
          <button
            type="button"
            style={{ ...styles.button, ...styles.primary }}
            onClick={ouvrirNouveau}
          >
            + Ajouter un employé
          </button>
        </div>
      </div>

      {erreur && <div role="alert" style={styles.error}>{erreur}</div>}
      {message && <div role="status" style={styles.success}>{message}</div>}

      <div
        style={{
          ...styles.grid,
          marginBottom: "18px",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
        }}
      >
        <div className="personnel-stat">
          <div className="personnel-stat-label">Employés affichés</div>
          <div className="personnel-stat-value">{personnelFiltres.length}</div>
        </div>
        <div className="personnel-stat">
          <div className="personnel-stat-label">Masse salariale de base active — CDF</div>
          <div className="personnel-stat-value">{formatMontant(totalCDF, "CDF")}</div>
        </div>
        <div className="personnel-stat">
          <div className="personnel-stat-label">Masse salariale de base active — USD</div>
          <div className="personnel-stat-value">{formatMontant(totalUSD, "USD")}</div>
        </div>
      </div>

      {afficherFormulaire && (
        <section style={styles.card} className="no-print">
          <h2 style={{ marginTop: 0, fontSize: "20px" }}>
            {personnelModifie ? "Modifier un employé" : "Ajouter un employé"}
          </h2>

          <form onSubmit={enregistrerPersonnel}>
            <div style={styles.grid}>
              <label>
                <span style={styles.label}>Nom *</span>
                <input
                  style={styles.input}
                  value={form.nom}
                  onChange={(e) => modifierChamp("nom", e.target.value)}
                  required
                  maxLength={100}
                />
              </label>

              <label>
                <span style={styles.label}>Postnom</span>
                <input
                  style={styles.input}
                  value={form.postnom}
                  onChange={(e) => modifierChamp("postnom", e.target.value)}
                  maxLength={100}
                />
              </label>

              <label>
                <span style={styles.label}>Prénom</span>
                <input
                  style={styles.input}
                  value={form.prenom}
                  onChange={(e) => modifierChamp("prenom", e.target.value)}
                  maxLength={100}
                />
              </label>

              <label>
                <span style={styles.label}>Sexe</span>
                <select
                  style={styles.input}
                  value={form.sexe}
                  onChange={(e) => modifierChamp("sexe", e.target.value)}
                >
                  <option value="">Non précisé</option>
                  <option value="M">Masculin</option>
                  <option value="F">Féminin</option>
                  <option value="autre">Autre</option>
                </select>
              </label>

              <label>
                <span style={styles.label}>Téléphone</span>
                <input
                  style={styles.input}
                  value={form.telephone}
                  onChange={(e) => modifierChamp("telephone", e.target.value)}
                  maxLength={30}
                />
              </label>

              <label>
                <span style={styles.label}>E-mail</span>
                <input
                  style={styles.input}
                  type="email"
                  value={form.email}
                  onChange={(e) => modifierChamp("email", e.target.value)}
                  maxLength={150}
                />
              </label>

              <label>
                <span style={styles.label}>Poste *</span>
                <input
                  style={styles.input}
                  list="liste-postes-hotel"
                  value={form.poste}
                  onChange={(e) => modifierChamp("poste", e.target.value)}
                  required
                  maxLength={100}
                  placeholder="Ex. Réceptionniste"
                />
                <datalist id="liste-postes-hotel">
                  {postes.map((poste) => <option key={poste} value={poste} />)}
                </datalist>
              </label>

              <label>
                <span style={styles.label}>Date d'embauche</span>
                <input
                  style={styles.input}
                  type="date"
                  value={form.date_embauche}
                  onChange={(e) => modifierChamp("date_embauche", e.target.value)}
                />
              </label>

              <label>
                <span style={styles.label}>Salaire de base</span>
                <input
                  style={styles.input}
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.salaire_base}
                  onChange={(e) => modifierChamp("salaire_base", e.target.value)}
                  required
                />
              </label>

              <label>
                <span style={styles.label}>Devise</span>
                <select
                  style={styles.input}
                  value={form.devise}
                  onChange={(e) => modifierChamp("devise", e.target.value)}
                >
                  <option value="CDF">CDF — Franc congolais</option>
                  <option value="USD">USD — Dollar américain</option>
                </select>
              </label>

              <label>
                <span style={styles.label}>Statut</span>
                <select
                  style={styles.input}
                  value={form.statut}
                  onChange={(e) => modifierChamp("statut", e.target.value)}
                >
                  <option value="actif">Actif</option>
                  <option value="conge">En congé</option>
                  <option value="suspendu">Suspendu</option>
                </select>
              </label>

              <label style={{ gridColumn: "1 / -1" }}>
                <span style={styles.label}>Adresse</span>
                <input
                  style={styles.input}
                  value={form.adresse}
                  onChange={(e) => modifierChamp("adresse", e.target.value)}
                  maxLength={250}
                />
              </label>

              <label style={{ gridColumn: "1 / -1" }}>
                <span style={styles.label}>Observation</span>
                <textarea
                  style={{ ...styles.input, minHeight: "85px", resize: "vertical" }}
                  value={form.observation}
                  onChange={(e) => modifierChamp("observation", e.target.value)}
                  maxLength={2000}
                />
              </label>
            </div>

            <div className="personnel-actions" style={{ marginTop: "18px" }}>
              <button
                type="submit"
                disabled={enregistrement}
                style={{
                  ...styles.button,
                  ...styles.primary,
                  opacity: enregistrement ? 0.65 : 1,
                }}
              >
                {enregistrement
                  ? "Enregistrement..."
                  : personnelModifie
                    ? "Enregistrer les modifications"
                    : "Enregistrer l'employé"}
              </button>

              <button
                type="button"
                style={{ ...styles.button, ...styles.secondary }}
                onClick={() => {
                  setAfficherFormulaire(false);
                  setPersonnelModifie(null);
                  setForm({ ...formulaireVide });
                }}
                disabled={enregistrement}
              >
                Annuler
              </button>
            </div>
          </form>
        </section>
      )}

      <section style={styles.card}>
        <div
          className="no-print"
          style={{
            ...styles.grid,
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            marginBottom: "18px",
          }}
        >
          <label>
            <span style={styles.label}>Rechercher un employé</span>
            <input
              style={styles.input}
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Nom, téléphone, poste..."
            />
          </label>

          <label>
            <span style={styles.label}>Filtrer par statut</span>
            <select
              style={styles.input}
              value={filtreStatut}
              onChange={(e) => setFiltreStatut(e.target.value)}
            >
              <option value="tous">Tous les statuts</option>
              <option value="actif">Actifs</option>
              <option value="conge">En congé</option>
              <option value="suspendu">Suspendus</option>
              <option value="archive">Archivés</option>
            </select>
          </label>

          <label style={{ display: "flex", alignItems: "center", gap: "9px" }}>
            <input
              type="checkbox"
              checked={inclureArchives}
              onChange={(e) => setInclureArchives(e.target.checked)}
            />
            Afficher aussi les employés archivés
          </label>

          <div style={{ display: "flex", alignItems: "end" }}>
            <button
              type="button"
              style={{ ...styles.button, ...styles.secondary, width: "100%" }}
              onClick={() => void chargerPersonnel()}
            >
              Actualiser
            </button>
          </div>
        </div>

        <div style={styles.tableWrap}>
          <table style={styles.table} className="personnel-table">
            <thead>
              <tr>
                <th style={styles.th}>Employé</th>
                <th style={styles.th}>Poste</th>
                <th style={styles.th}>Téléphone</th>
                <th style={styles.th}>Date d'embauche</th>
                <th style={styles.th}>Salaire de base</th>
                <th style={styles.th}>Statut</th>
                <th style={styles.th} className="no-print">Actions</th>
              </tr>
            </thead>

            <tbody>
              {chargement ? (
                <tr>
                  <td style={styles.td} colSpan={7}>Chargement du personnel...</td>
                </tr>
              ) : personnelFiltres.length === 0 ? (
                <tr>
                  <td style={styles.td} colSpan={7}>
                    Aucun employé trouvé. Utilisez « Ajouter un employé » pour commencer.
                  </td>
                </tr>
              ) : (
                personnelFiltres.map((p) => (
                  <tr key={p.id}>
                    <td style={styles.td}>
                      <strong>
                        {[p.nom, p.postnom, p.prenom].filter(Boolean).join(" ")}
                      </strong>
                      {p.email && (
                        <div style={{ color: "#777", marginTop: "4px" }}>{p.email}</div>
                      )}
                    </td>
                    <td style={styles.td}>{p.poste}</td>
                    <td style={styles.td}>{p.telephone || "—"}</td>
                    <td style={styles.td}>
                      {p.date_embauche
                        ? new Date(p.date_embauche + "T00:00:00").toLocaleDateString("fr-FR")
                        : "—"}
                    </td>
                    <td style={styles.td}>
                      {formatMontant(Number(p.salaire_base), p.devise)}
                    </td>
                    <td style={styles.td}>
                      <span
                        className={
                          p.statut === "archive"
                            ? "personnel-badge archive"
                            : "personnel-badge"
                        }
                      >
                        {p.statut === "actif"
                          ? "Actif"
                          : p.statut === "conge"
                            ? "En congé"
                            : p.statut === "suspendu"
                              ? "Suspendu"
                              : p.statut === "archive"
                                ? "Archivé"
                                : p.statut}
                      </span>
                    </td>
                    <td style={styles.td} className="no-print">
                      <div className="personnel-actions">
                        <button
                          type="button"
                          className="personnel-button personnel-edit"
                          onClick={() => ouvrirModification(p)}
                        >
                          Modifier
                        </button>

                        {p.statut === "archive" ? (
                          <button
                            type="button"
                            className="personnel-button personnel-reactivate"
                            onClick={() => void reactiverPersonnel(p)}
                          >
                            Réactiver
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="personnel-button personnel-archive"
                            onClick={() => void archiverPersonnel(p)}
                          >
                            Archiver
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div
          className="no-print"
          style={{ marginTop: "15px", color: "#777", fontSize: "12px" }}
        >
          Les montants sont affichés séparément par devise, sans conversion automatique.
          L'archivage conserve les informations de l'employé et ses éventuels historiques.
        </div>
      </section>
    </div>
  );
}
