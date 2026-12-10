
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

type Props = {
  etablissementId: string;
  supabase: SupabaseClient;
};

type Devise = "CDF" | "USD";
type TypeMouvement = "entree" | "sortie";

type SessionCaisse = {
  id: string;
  etablissement_id: string;
  utilisateur_id: string | null;
  devise: Devise;
  montant_ouverture: number | string;
  montant_cloture_theorique: number | string | null;
  montant_cloture_reel: number | string | null;
  ecart: number | string | null;
  statut: "ouverte" | "fermee";
  notes_ouverture: string | null;
  notes_cloture: string | null;
  ouverte_le: string;
  fermee_le: string | null;
};

type MouvementCaisse = {
  id: string;
  etablissement_id: string;
  session_id: string;
  utilisateur_id: string | null;
  type_mouvement: TypeMouvement;
  categorie: string;
  montant: number | string;
  devise: Devise;
  mode_paiement: string | null;
  reference: string | null;
  description: string | null;
  created_at: string;
};

const categoriesEntree = [
  "Vente",
  "Paiement dette client",
  "Apport de fonds",
  "Autre entrée",
];

const categoriesSortie = [
  "Achat",
  "Dépense",
  "Retrait",
  "Remboursement client",
  "Autre sortie",
];

const modesPaiement = [
  "Espèces",
  "Mobile Money",
  "Banque",
  "Autre",
];

const styles = {
  page: {
    color: "#171717",
    background: "#fff",
    padding: "20px",
    borderRadius: "12px",
    fontFamily: "Arial, sans-serif",
  } as const,
  card: {
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: "10px",
    padding: "16px",
    minWidth: 0,
  } as const,
  label: {
    display: "block",
    fontSize: "13px",
    fontWeight: 600,
    marginBottom: "6px",
  } as const,
  input: {
    boxSizing: "border-box" as const,
    width: "100%",
    minWidth: 0,
    padding: "10px",
    border: "1px solid #d4d4d4",
    borderRadius: "7px",
    background: "#fff",
    color: "#171717",
    fontSize: "14px",
  } as const,
  primary: {
    background: "#b91c1c",
    color: "#fff",
    border: "none",
    borderRadius: "7px",
    padding: "10px 15px",
    fontWeight: 600,
    cursor: "pointer",
  } as const,
  secondary: {
    background: "#171717",
    color: "#fff",
    border: "none",
    borderRadius: "7px",
    padding: "10px 15px",
    fontWeight: 600,
    cursor: "pointer",
  } as const,
  muted: {
    color: "#737373",
    fontSize: "13px",
  } as const,
};

function nombre(value: number | string | null | undefined): number {
  const resultat = Number(value ?? 0);
  return Number.isFinite(resultat) ? resultat : 0;
}

function montant(value: number, devise: Devise): string {
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value) + ` ${devise}`;
}

function dateHeure(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("fr-FR");
}

export default function CaisseCosmetique({
  etablissementId,
  supabase,
}: Props) {
  const [sessions, setSessions] = useState<SessionCaisse[]>([]);
  const [mouvements, setMouvements] = useState<MouvementCaisse[]>([]);
  const [sessionId, setSessionId] = useState("");
  const [deviseOuverture, setDeviseOuverture] = useState<Devise>("CDF");
  const [montantOuverture, setMontantOuverture] = useState("");
  const [notesOuverture, setNotesOuverture] = useState("");

  const [typeMouvement, setTypeMouvement] =
    useState<TypeMouvement>("entree");
  const [categorie, setCategorie] = useState("Vente");
  const [montantMouvement, setMontantMouvement] = useState("");
  const [modePaiement, setModePaiement] = useState("Espèces");
  const [reference, setReference] = useState("");
  const [description, setDescription] = useState("");

  const [montantReel, setMontantReel] = useState("");
  const [notesCloture, setNotesCloture] = useState("");

  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [filtreDevise, setFiltreDevise] = useState<"TOUTES" | Devise>(
    "TOUTES",
  );

  const chargerDonnees = useCallback(async () => {
    if (!etablissementId) {
      setErreur("Aucun établissement n'est sélectionné.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [sessionsResultat, mouvementsResultat] = await Promise.all([
        supabase
          .from("cosmetique_sessions_caisse")
          .select("*")
          .eq("etablissement_id", etablissementId)
          .order("ouverte_le", { ascending: false }),
        supabase
          .from("cosmetique_mouvements_caisse")
          .select("*")
          .eq("etablissement_id", etablissementId)
          .order("created_at", { ascending: false }),
      ]);

      if (sessionsResultat.error) throw sessionsResultat.error;
      if (mouvementsResultat.error) throw mouvementsResultat.error;

      const listeSessions = (sessionsResultat.data ?? []) as SessionCaisse[];
      const listeMouvements =
        (mouvementsResultat.data ?? []) as MouvementCaisse[];

      setSessions(listeSessions);
      setMouvements(listeMouvements);

      setSessionId((actuel) => {
        const sessionActuelle = listeSessions.find(
          (session) => session.id === actuel && session.statut === "ouverte",
        );

        if (sessionActuelle) return sessionActuelle.id;

        const sessionOuverte = listeSessions.find(
          (session) => session.statut === "ouverte",
        );

        return sessionOuverte?.id ?? "";
      });
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les données de caisse.",
      );
    } finally {
      setChargement(false);
    }
  }, [etablissementId, supabase]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const sessionSelectionnee = useMemo(
    () => sessions.find((session) => session.id === sessionId) ?? null,
    [sessions, sessionId],
  );

  const mouvementsSession = useMemo(
    () =>
      mouvements.filter((mouvement) => mouvement.session_id === sessionId),
    [mouvements, sessionId],
  );

  const mouvementsEntree = mouvementsSession
    .filter((m) => m.type_mouvement === "entree")
    .reduce((total, m) => total + nombre(m.montant), 0);

  const mouvementsSortie = mouvementsSession
    .filter((m) => m.type_mouvement === "sortie")
    .reduce((total, m) => total + nombre(m.montant), 0);

  const soldeTheorique = sessionSelectionnee
    ? nombre(sessionSelectionnee.montant_ouverture) +
      mouvementsEntree -
      mouvementsSortie
    : 0;

  const sessionsAffichees = sessions.filter(
    (session) =>
      filtreDevise === "TOUTES" || session.devise === filtreDevise,
  );

  async function ouvrirCaisse(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setMessage("");

    const ouverture = Number(montantOuverture);

    if (!Number.isFinite(ouverture) || ouverture < 0) {
      setErreur("Saisis un montant d'ouverture valide.");
      return;
    }

    if (sessions.some(
      (s) => s.statut === "ouverte" && s.devise === deviseOuverture,
    )) {
      setErreur(`Une caisse ${deviseOuverture} est déjà ouverte.`);
      return;
    }

    setEnvoi(true);

    try {
      const { error: rpcError } = await supabase.rpc(
        "cosmetique_ouvrir_caisse",
        {
          p_etablissement_id: etablissementId,
          p_devise: deviseOuverture,
          p_montant_ouverture: ouverture,
          p_notes: notesOuverture.trim() || null,
        },
      );

      if (rpcError) throw rpcError;

      setMontantOuverture("");
      setNotesOuverture("");
      setMessage(`La caisse ${deviseOuverture} a été ouverte.`);
      await chargerDonnees();
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible d'ouvrir la caisse. Vérifie tes droits SQL.",
      );
    } finally {
      setEnvoi(false);
    }
  }

  async function enregistrerMouvement(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setMessage("");

    if (!sessionSelectionnee || sessionSelectionnee.statut !== "ouverte") {
      setErreur("Sélectionne une caisse ouverte.");
      return;
    }

    const montantValide = Number(montantMouvement);

    if (!Number.isFinite(montantValide) || montantValide <= 0) {
      setErreur("Le montant doit être supérieur à zéro.");
      return;
    }

    setEnvoi(true);

    try {
      const { error: rpcError } = await supabase.rpc(
        "cosmetique_enregistrer_mouvement_caisse",
        {
          p_session_id: sessionSelectionnee.id,
          p_type_mouvement: typeMouvement,
          p_categorie: categorie,
          p_montant: montantValide,
          p_mode_paiement: modePaiement,
          p_reference: reference.trim() || null,
          p_description: description.trim() || null,
        },
      );

      if (rpcError) throw rpcError;

      setMontantMouvement("");
      setReference("");
      setDescription("");
      setMessage("Le mouvement de caisse a été enregistré.");
      await chargerDonnees();
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible d'enregistrer ce mouvement.",
      );
    } finally {
      setEnvoi(false);
    }
  }

  async function cloturerCaisse(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setMessage("");

    if (!sessionSelectionnee || sessionSelectionnee.statut !== "ouverte") {
      setErreur("Sélectionne une caisse ouverte.");
      return;
    }

    const reel = Number(montantReel);

    if (!Number.isFinite(reel) || reel < 0) {
      setErreur("Saisis un montant réel valide.");
      return;
    }

    const confirme = window.confirm(
      `Clôturer la caisse ${sessionSelectionnee.devise} ? Cette action peut être définitive.`,
    );

    if (!confirme) return;

    setEnvoi(true);

    try {
      const { error: rpcError } = await supabase.rpc(
        "cosmetique_cloturer_caisse",
        {
          p_session_id: sessionSelectionnee.id,
          p_montant_reel: reel,
          p_notes: notesCloture.trim() || null,
        },
      );

      if (rpcError) throw rpcError;

      setMontantReel("");
      setNotesCloture("");
      setMessage("La caisse a été clôturée.");
      await chargerDonnees();
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de clôturer la caisse.",
      );
    } finally {
      setEnvoi(false);
    }
  }

  function imprimer() {
    window.print();
  }

  const boutonDesactive = envoi || chargement;

  return (
    <div style={styles.page}>
      <style>{`
        .cosm-caisse-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
        }
        .cosm-caisse-stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
        }
        .cosm-caisse-table-wrap {
          width: 100%;
          overflow-x: auto;
        }
        .cosm-caisse-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
        }
        .cosm-caisse-table th, .cosm-caisse-table td {
          border-bottom: 1px solid #e5e5e5;
          padding: 10px 8px;
          text-align: left;
          white-space: nowrap;
        }
        .cosm-caisse-table th {
          background: #f5f5f5;
        }
        .cosm-caisse-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }
        @media (max-width: 700px) {
          .cosm-caisse-grid, .cosm-caisse-stats,
          .cosm-caisse-form-grid {
            grid-template-columns: 1fr;
          }
        }
        @media print {
          body * { visibility: hidden !important; }
          #cosmetique-caisse-impression,
          #cosmetique-caisse-impression * {
            visibility: visible !important;
          }
          #cosmetique-caisse-impression {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 0;
            color: #000;
          }
          .cosm-caisse-no-print { display: none !important; }
        }
      `}</style>

      <div
        className="cosm-caisse-no-print"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "20px",
        }}
      >
        <div>
          <h2 style={{ margin: "0 0 6px", fontSize: "24px" }}>
            Gestion de caisse
          </h2>
          <p style={{ ...styles.muted, margin: 0 }}>
            Ouverture, mouvements et clôture des caisses CDF et USD.
          </p>
        </div>
        <button
          type="button"
          style={styles.secondary}
          onClick={imprimer}
        >
          Imprimer
        </button>
      </div>

      {erreur && (
        <div
          role="alert"
          style={{
            padding: "12px",
            marginBottom: "14px",
            background: "#fef2f2",
            color: "#991b1b",
            border: "1px solid #fecaca",
            borderRadius: "8px",
            overflowWrap: "anywhere",
          }}
        >
          {erreur}
        </div>
      )}

      {message && (
        <div
          role="status"
          style={{
            padding: "12px",
            marginBottom: "14px",
            background: "#f0fdf4",
            color: "#166534",
            border: "1px solid #bbf7d0",
            borderRadius: "8px",
          }}
        >
          {message}
        </div>
      )}

      {chargement ? (
        <p>Chargement des données de caisse...</p>
      ) : (
        <>
          <div className="cosm-caisse-grid cosm-caisse-no-print">
            <section style={styles.card}>
              <h3 style={{ marginTop: 0 }}>Ouvrir une caisse</h3>
              <form onSubmit={ouvrirCaisse}>
                <div style={{ marginBottom: "12px" }}>
                  <label style={styles.label}>Devise</label>
                  <select
                    style={styles.input}
                    value={deviseOuverture}
                    onChange={(e) =>
                      setDeviseOuverture(e.target.value as Devise)
                    }
                  >
                    <option value="CDF">Franc congolais (CDF)</option>
                    <option value="USD">Dollar américain (USD)</option>
                  </select>
                </div>

                <div style={{ marginBottom: "12px" }}>
                  <label style={styles.label}>Fonds de départ</label>
                  <input
                    style={styles.input}
                    type="number"
                    min="0"
                    step="any"
                    required
                    value={montantOuverture}
                    onChange={(e) => setMontantOuverture(e.target.value)}
                    placeholder="Montant disponible au départ"
                  />
                </div>

                <div style={{ marginBottom: "14px" }}>
                  <label style={styles.label}>Notes (facultatif)</label>
                  <textarea
                    style={styles.input}
                    rows={2}
                    value={notesOuverture}
                    onChange={(e) => setNotesOuverture(e.target.value)}
                    placeholder="Observation sur l'ouverture"
                  />
                </div>

                <button
                  type="submit"
                  style={styles.primary}
                  disabled={boutonDesactive}
                >
                  {envoi ? "Traitement..." : "Ouvrir la caisse"}
                </button>
              </form>
            </section>

            <section style={styles.card}>
              <h3 style={{ marginTop: 0 }}>Caisse sélectionnée</h3>

              <div style={{ marginBottom: "12px" }}>
                <label style={styles.label}>Choisir une session</label>
                <select
                  style={styles.input}
                  value={sessionId}
                  onChange={(e) => {
                    setSessionId(e.target.value);
                    setMontantReel("");
                    setNotesCloture("");
                  }}
                >
                  <option value="">Choisir une caisse</option>
                  {sessions.map((session) => (
                    <option key={session.id} value={session.id}>
                      {session.devise} — {session.statut === "ouverte" ? "Ouverte" : "Clôturée"} — {dateHeure(session.ouverte_le)}
                    </option>
                  ))}
                </select>
              </div>

              {sessionSelectionnee ? (
                <>
                  <div className="cosm-caisse-stats">
                    <div>
                      <div style={styles.muted}>Ouverture</div>
                      <strong>
                        {montant(
                          nombre(sessionSelectionnee.montant_ouverture),
                          sessionSelectionnee.devise,
                        )}
                      </strong>
                    </div>
                    <div>
                      <div style={styles.muted}>Entrées</div>
                      <strong style={{ color: "#15803d" }}>
                        {montant(mouvementsEntree, sessionSelectionnee.devise)}
                      </strong>
                    </div>
                    <div>
                      <div style={styles.muted}>Sorties</div>
                      <strong style={{ color: "#b91c1c" }}>
                        {montant(mouvementsSortie, sessionSelectionnee.devise)}
                      </strong>
                    </div>
                  </div>

                  <div
                    style={{
                      marginTop: "18px",
                      padding: "15px",
                      background: "#171717",
                      color: "#fff",
                      borderRadius: "8px",
                    }}
                  >
                    <div style={{ fontSize: "13px", opacity: 0.8 }}>
                      {sessionSelectionnee.statut === "ouverte"
                        ? "Solde théorique actuel"
                        : "Solde théorique à la clôture"}
                    </div>
                    <div style={{ fontSize: "25px", fontWeight: 700, marginTop: "5px" }}>
                      {montant(
                        sessionSelectionnee.statut === "ouverte"
                          ? soldeTheorique
                          : nombre(sessionSelectionnee.montant_cloture_theorique),
                        sessionSelectionnee.devise,
                      )}
                    </div>
                  </div>

                  {sessionSelectionnee.statut === "fermee" && (
                    <p style={{ marginBottom: 0, fontSize: "13px" }}>
                      Montant réel :{" "}
                      <strong>
                        {montant(
                          nombre(sessionSelectionnee.montant_cloture_reel),
                          sessionSelectionnee.devise,
                        )}
                      </strong>
                      <br />
                      Écart :{" "}
                      <strong>
                        {montant(
                          nombre(sessionSelectionnee.ecart),
                          sessionSelectionnee.devise,
                        )}
                      </strong>
                    </p>
                  )}
                </>
              ) : (
                <p style={styles.muted}>
                  Ouvre une caisse ou sélectionne une session existante.
                </p>
              )}
            </section>
          </div>

          {sessionSelectionnee?.statut === "ouverte" && (
            <div
              className="cosm-caisse-grid cosm-caisse-no-print"
              style={{ marginTop: "16px" }}
            >
              <section style={styles.card}>
                <h3 style={{ marginTop: 0 }}>Enregistrer un mouvement</h3>
                <form onSubmit={enregistrerMouvement}>
                  <div style={{ marginBottom: "12px" }}>
                    <label style={styles.label}>Type de mouvement</label>
                    <select
                      style={styles.input}
                      value={typeMouvement}
                      onChange={(e) => {
                        const type = e.target.value as TypeMouvement;
                        setTypeMouvement(type);
                        setCategorie(
                          type === "entree" ? "Vente" : "Dépense",
                        );
                      }}
                    >
                      <option value="entree">Entrée d'argent</option>
                      <option value="sortie">Sortie d'argent</option>
                    </select>
                  </div>

                  <div style={{ marginBottom: "12px" }}>
                    <label style={styles.label}>Catégorie</label>
                    <select
                      style={styles.input}
                      value={categorie}
                      onChange={(e) => setCategorie(e.target.value)}
                    >
                      {(typeMouvement === "entree"
                        ? categoriesEntree
                        : categoriesSortie
                      ).map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={{ marginBottom: "12px" }}>
                    <label style={styles.label}>Montant ({sessionSelectionnee.devise})</label>
                    <input
                      style={styles.input}
                      type="number"
                      min="0.01"
                      step="any"
                      required
                      value={montantMouvement}
                      onChange={(e) => setMontantMouvement(e.target.value)}
                      placeholder="Montant"
                    />
                  </div>

                  <div style={{ marginBottom: "12px" }}>
                    <label style={styles.label}>Mode de paiement</label>
                    <select
                      style={styles.input}
                      value={modePaiement}
                      onChange={(e) => setModePaiement(e.target.value)}
                    >
                      {modesPaiement.map((mode) => (
                        <option key={mode} value={mode}>
                          {mode}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={styles["formGrid" as never] as never} />

                  <div style={{ marginBottom: "12px" }}>
                    <label style={styles.label}>Référence (facultatif)</label>
                    <input
                      style={styles.input}
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                      placeholder="N° de reçu ou référence"
                    />
                  </div>

                  <div style={{ marginBottom: "14px" }}>
                    <label style={styles.label}>Description (facultatif)</label>
                    <textarea
                      style={styles.input}
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Détail du mouvement"
                    />
                  </div>

                  <button
                    type="submit"
                    style={styles.primary}
                    disabled={boutonDesactive}
                  >
                    {envoi ? "Enregistrement..." : "Enregistrer le mouvement"}
                  </button>
                </form>
              </section>

              <section style={styles.card}>
                <h3 style={{ marginTop: 0 }}>Clôturer la caisse</h3>
                <p style={styles.muted}>
                  Compte l'argent réellement disponible avant de clôturer.
                </p>

                <div style={{ marginBottom: "16px" }}>
                  <div style={styles.muted}>Solde théorique</div>
                  <strong style={{ fontSize: "22px" }}>
                    {montant(soldeTheorique, sessionSelectionnee.devise)}
                  </strong>
                </div>

                <form onSubmit={cloturerCaisse}>
                  <div style={{ marginBottom: "12px" }}>
                    <label style={styles.label}>Montant réellement compté</label>
                    <input
                      style={styles.input}
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={montantReel}
                      onChange={(e) => setMontantReel(e.target.value)}
                      placeholder="Montant présent en caisse"
                    />
                  </div>

                  {montantReel !== "" &&
                    Number.isFinite(Number(montantReel)) &&
                    Number(montantReel) >= 0 && (
                      <div
                        style={{
                          padding: "12px",
                          marginBottom: "12px",
                          borderRadius: "7px",
                          background:
                            Math.abs(Number(montantReel) - soldeTheorique) < 0.005
                              ? "#f0fdf4"
                              : "#fef2f2",
                        }}
                      >
                        Écart estimé :{" "}
                        <strong>
                          {montant(
                            Number(montantReel) - soldeTheorique,
                            sessionSelectionnee.devise,
                          )}
                        </strong>
                      </div>
                    )}

                  <div style={{ marginBottom: "14px" }}>
                    <label style={styles.label}>Notes de clôture (facultatif)</label>
                    <textarea
                      style={styles.input}
                      rows={3}
                      value={notesCloture}
                      onChange={(e) => setNotesCloture(e.target.value)}
                      placeholder="Écart, observation ou justification"
                    />
                  </div>

                  <button
                    type="submit"
                    style={styles.secondary}
                    disabled={boutonDesactive}
                  >
                    {envoi ? "Traitement..." : "Clôturer la caisse"}
                  </button>
                </form>
              </section>
            </div>
          )}

          <section style={{ ...styles.card, marginTop: "16px" }}>
            <div
              className="cosm-caisse-no-print"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
                marginBottom: "12px",
              }}
            >
              <h3 style={{ margin: 0 }}>Historique des mouvements</h3>
              <button
                type="button"
                style={styles.secondary}
                onClick={() => void chargerDonnees()}
                disabled={chargement || envoi}
              >
                Actualiser
              </button>
            </div>

            <div className="cosm-caisse-table-wrap">
              <table className="cosm-caisse-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Catégorie</th>
                    <th>Montant</th>
                    <th>Mode</th>
                    <th>Référence</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {mouvementsSession.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: "center" }}>
                        {sessionSelectionnee
                          ? "Aucun mouvement pour cette caisse."
                          : "Sélectionne une session pour afficher ses mouvements."}
                      </td>
                    </tr>
                  ) : (
                    mouvementsSession.map((mouvement) => (
                      <tr key={mouvement.id}>
                        <td>{dateHeure(mouvement.created_at)}</td>
                        <td
                          style={{
                            color:
                              mouvement.type_mouvement === "entree"
                                ? "#15803d"
                                : "#b91c1c",
                            fontWeight: 600,
                          }}
                        >
                          {mouvement.type_mouvement === "entree"
                            ? "Entrée"
                            : "Sortie"}
                        </td>
                        <td>{mouvement.categorie}</td>
                        <td>
                          {montant(
                            nombre(mouvement.montant),
                            mouvement.devise,
                          )}
                        </td>
                        <td>{mouvement.mode_paiement || "—"}</td>
                        <td>{mouvement.reference || "—"}</td>
                        <td>{mouvement.description || "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section style={{ ...styles.card, marginTop: "16px" }}>
            <div
              className="cosm-caisse-no-print"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
              }}
            >
              <h3 style={{ margin: 0 }}>Historique des caisses</h3>
              <select
                style={{ ...styles.input, width: "auto" }}
                value={filtreDevise}
                onChange={(e) =>
                  setFiltreDevise(e.target.value as "TOUTES" | Devise)
                }
              >
                <option value="TOUTES">Toutes les devises</option>
                <option value="CDF">CDF uniquement</option>
                <option value="USD">USD uniquement</option>
              </select>
            </div>

            <div
              id="cosmetique-caisse-impression"
              style={{ marginTop: "14px" }}
            >
              <h2 style={{ display: "none" }}>Rapport de caisse — Maison cosmétique</h2>
              <div className="cosm-caisse-table-wrap">
                <table className="cosm-caisse-table">
                  <thead>
                    <tr>
                      <th>Devise</th>
                      <th>Ouverture</th>
                      <th>Fonds initial</th>
                      <th>Solde théorique</th>
                      <th>Solde réel</th>
                      <th>Écart</th>
                      <th>Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessionsAffichees.length === 0 ? (
                      <tr>
                        <td colSpan={7} style={{ textAlign: "center" }}>
                          Aucune session de caisse.
                        </td>
                      </tr>
                    ) : (
                      sessionsAffichees.map((session) => (
                        <tr key={session.id}>
                          <td>{session.devise}</td>
                          <td>{dateHeure(session.ouverte_le)}</td>
                          <td>
                            {montant(
                              nombre(session.montant_ouverture),
                              session.devise,
                            )}
                          </td>
                          <td>
                            {session.statut === "ouverte"
                              ? montant(
                                  nombre(session.montant_ouverture) +
                                    mouvements
                                      .filter(
                                        (m) =>
                                          m.session_id === session.id &&
                                          m.type_mouvement === "entree",
                                      )
                                      .reduce(
                                        (total, m) => total + nombre(m.montant),
                                        0,
                                      ) -
                                    mouvements
                                      .filter(
                                        (m) =>
                                          m.session_id === session.id &&
                                          m.type_mouvement === "sortie",
                                      )
                                      .reduce(
                                        (total, m) => total + nombre(m.montant),
                                        0,
                                      ),
                                  session.devise,
                                )
                              : montant(
                                  nombre(session.montant_cloture_theorique),
                                  session.devise,
                                )}
                          </td>
                          <td>
                            {session.statut === "fermee"
                              ? montant(
                                  nombre(session.montant_cloture_reel),
                                  session.devise,
                                )
                              : "—"}
                          </td>
                          <td>
                            {session.statut === "fermee"
                              ? montant(nombre(session.ecart), session.devise)
                              : "—"}
                          </td>
                          <td>
                            {session.statut === "ouverte"
                              ? "Ouverte"
                              : "Clôturée"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <p
            className="cosm-caisse-no-print"
            style={{ ...styles.muted, marginTop: "16px" }}
          >
            Important : les mouvements sont enregistrés manuellement. Ne saisis
            pas ici une vente ou une dépense déjà comptabilisée ailleurs sans
            vérifier les règles de rapprochement de caisse.
          </p>
        </>
      )}
    </div>
  );
}
