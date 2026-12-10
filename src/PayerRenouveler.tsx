import { useCallback, useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

interface PayerRenouvelerProps {
  establishmentId: string;
  onBack: () => void;
}

interface Abonnement {
  id: string;
  formule: string;
  montant: number;
  devise: string;
  duree_mois: number;
  date_expiration: string | null;
  statut: string;
}

interface Paiement {
  id: string;
  establishment_id: string;
  abonnement_id: string | null;
  reference_paiement: string | null;
  formule: string;
  montant: number;
  devise: string;
  moyen_paiement: string;
  numero_paiement: string | null;
  statut: string;
  date_demande: string;
  date_confirmation: string | null;
  commentaire: string | null;
}

type Formule = "mensuel" | "annuel";

const FORMULES: {
  id: Formule;
  nom: string;
  prix: number;
  duree: number;
  description: string;
  avantage: string;
}[] = [
  {
    id: "mensuel",
    nom: "Abonnement mensuel",
    prix: 15,
    duree: 1,
    description: "Accès à JM GESTION pendant un mois.",
    avantage: "Paiement mensuel",
  },
  {
    id: "annuel",
    nom: "Abonnement annuel",
    prix: 150,
    duree: 12,
    description: "Accès à JM GESTION pendant douze mois.",
    avantage: "Économisez 30 USD par an",
  },
];

const MOYENS_PAIEMENT = [
  "M-Pesa",
  "Airtel Money",
  "Orange Money",
  "Virement bancaire",
  "Espèces",
  "Autre",
];

function genererReference(): string {
  const date = new Date();
  const datePart = date
    .toISOString()
    .replace(/[-:TZ.]/g, "")
    .slice(0, 14);

  const aleatoire = Math.random().toString(36).slice(2, 8).toUpperCase();

  return `JMAB-${datePart}-${aleatoire}`;
}

function normaliserStatut(statut: string | null | undefined): string {
  return (statut ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function formaterMontant(montant: number, devise = "USD"): string {
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(montant) || 0) + ` ${devise}`;
}

function formaterDate(date: string | null | undefined): string {
  if (!date) return "—";

  const valeur = new Date(date);

  if (Number.isNaN(valeur.getTime())) return "—";

  return valeur.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function obtenirStatut(statut: string): {
  texte: string;
  couleur: string;
  fond: string;
} {
  const valeur = normaliserStatut(statut);

  if (
    ["valide", "confirme", "confirme", "paye", "paid", "approved"].includes(
      valeur,
    )
  ) {
    return {
      texte: "Validé",
      couleur: "#166534",
      fond: "#dcfce7",
    };
  }

  if (["refuse", "refusee", "rejete", "rejetee", "rejected"].includes(valeur)) {
    return {
      texte: "Refusé",
      couleur: "#991b1b",
      fond: "#fee2e2",
    };
  }

  if (["annule", "annulee", "cancelled", "canceled"].includes(valeur)) {
    return {
      texte: "Annulé",
      couleur: "#475569",
      fond: "#e2e8f0",
    };
  }

  return {
    texte: "En attente",
    couleur: "#92400e",
    fond: "#fef3c7",
  };
}

export default function PayerRenouveler({
  establishmentId,
  onBack,
}: PayerRenouvelerProps) {
  const [abonnement, setAbonnement] = useState<Abonnement | null>(null);
  const [historique, setHistorique] = useState<Paiement[]>([]);
  const [formuleSelectionnee, setFormuleSelectionnee] =
    useState<Formule>("mensuel");
  const [moyenPaiement, setMoyenPaiement] = useState("Airtel Money");
  const [numeroPaiement, setNumeroPaiement] = useState("");
  const [commentaire, setCommentaire] = useState("");
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");

  const formule = useMemo(
    () => FORMULES.find((item) => item.id === formuleSelectionnee)!,
    [formuleSelectionnee],
  );

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("L'identifiant de l'établissement est manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const resultatAbonnement = await supabase
        .from("abonnements")
        .select(
          "id, formule, montant, devise, duree_mois, date_expiration, statut",
        )
        .eq("establishment_id", establishmentId)
        .order("created_at", { ascending: false })
        .limit(1);

      if (resultatAbonnement.error) {
        throw resultatAbonnement.error;
      }

      setAbonnement(
        resultatAbonnement.data?.length
          ? (resultatAbonnement.data[0] as Abonnement)
          : null,
      );

      const resultatDemandes = await supabase
        .from("demandes_paiement_abonnement")
        .select("*")
        .eq("establishment_id", establishmentId)
        .order("date_demande", { ascending: false });

      if (resultatDemandes.error) {
        throw resultatDemandes.error;
      }

      const demandes: Paiement[] = (resultatDemandes.data ?? []).map(
        (ligne: Record<string, unknown>) => ({
          id: String(ligne.id ?? ""),
          establishment_id: String(ligne.establishment_id ?? ""),
          abonnement_id: ligne.abonnement_id
            ? String(ligne.abonnement_id)
            : null,
          reference_paiement: ligne.reference_paiement
            ? String(ligne.reference_paiement)
            : null,
          formule: String(ligne.formule ?? ""),
          montant: Number(ligne.montant ?? 0),
          devise: String(ligne.devise ?? "USD"),
          moyen_paiement: String(ligne.moyen_paiement ?? ""),
          numero_paiement: ligne.numero_paiement
            ? String(ligne.numero_paiement)
            : null,
          statut: String(ligne.statut ?? "en_attente"),
          date_demande: String(
            ligne.date_demande ?? ligne.created_at ?? "",
          ),
          date_confirmation: ligne.date_confirmation
            ? String(ligne.date_confirmation)
            : null,
          commentaire: ligne.commentaire
            ? String(ligne.commentaire)
            : null,
        }),
      );

      setHistorique(demandes);
    } catch (error) {
      console.error("Erreur de chargement des abonnements :", error);

      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de charger les informations de l'abonnement.",
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const demandeEnAttente = historique.some((paiement) =>
    ["en_attente", "pending", "processing"].includes(
      normaliserStatut(paiement.statut),
    ),
  );

  const abonnementActif =
    abonnement !== null &&
    ["actif", "active", "valide", "confirme", "paye"].includes(
      normaliserStatut(abonnement.statut),
    ) &&
    (!abonnement.date_expiration ||
      new Date(abonnement.date_expiration).getTime() >= Date.now());

  async function soumettreDemande(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErreur("");
    setSucces("");

    if (!establishmentId) {
      setErreur("L'identifiant de votre établissement est introuvable.");
      return;
    }

    if (!moyenPaiement) {
      setErreur("Veuillez sélectionner un moyen de paiement.");
      return;
    }

    if (
      ["M-Pesa", "Airtel Money", "Orange Money"].includes(moyenPaiement) &&
      !numeroPaiement.trim()
    ) {
      setErreur("Veuillez saisir le numéro utilisé pour le paiement.");
      return;
    }

    if (demandeEnAttente) {
      setErreur(
        "Une demande est déjà en attente de validation. Veuillez patienter avant d'en envoyer une autre.",
      );
      return;
    }

    setEnvoi(true);

    try {
      const reference = genererReference();

      const nouvelleDemande = {
        establishment_id: establishmentId,
        abonnement_id: abonnement?.id ?? null,
        formule: formule.id,
        moyen_paiement: moyenPaiement,
        montant: formule.prix,
        devise: "USD",
        statut: "en_attente",
        reference_paiement: reference,
        numero_paiement: numeroPaiement.trim() || null,
        commentaire: commentaire.trim() || null,
        date_demande: new Date().toISOString(),
      };

      const resultat = await supabase
        .from("demandes_paiement_abonnement")
        .insert(nouvelleDemande)
        .select("*")
        .single();

      if (resultat.error) {
        throw resultat.error;
      }

      setSucces(
        `Votre demande de renouvellement a été enregistrée. Référence : ${reference}. Le montant demandé est de ${formaterMontant(formule.prix)}. Votre abonnement sera activé après validation par le super-administrateur.`,
      );

      setNumeroPaiement("");
      setCommentaire("");

      await chargerDonnees();
    } catch (error) {
      console.error("Erreur lors de la demande de renouvellement :", error);

      setErreur(
        error instanceof Error
          ? `La demande n'a pas pu être enregistrée : ${error.message}`
          : "Une erreur est survenue lors de l'enregistrement. Veuillez réessayer.",
      );
    } finally {
      setEnvoi(false);
    }
  }

  const styles: Record<string, CSSProperties> = {
    page: {
      width: "100%",
      maxWidth: 1100,
      margin: "0 auto",
      padding: "24px",
      boxSizing: "border-box",
      color: "#1f2937",
      fontFamily: "Arial, sans-serif",
    },
    top: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 12,
      flexWrap: "wrap",
      marginBottom: 24,
    },
    back: {
      background: "#fff",
      color: "#374151",
      border: "1px solid #d1d5db",
      borderRadius: 8,
      padding: "10px 16px",
      cursor: "pointer",
      fontWeight: 600,
    },
    title: {
      fontSize: 26,
      fontWeight: 800,
      margin: "0 0 8px",
      color: "#111827",
    },
    subtitle: {
      margin: 0,
      color: "#6b7280",
      lineHeight: 1.6,
    },
    panel: {
      background: "#fff",
      border: "1px solid #e5e7eb",
      borderRadius: 14,
      padding: 22,
      marginBottom: 22,
      boxShadow: "0 3px 12px rgba(0,0,0,0.04)",
    },
    sectionTitle: {
      fontSize: 19,
      fontWeight: 750,
      margin: "0 0 16px",
      color: "#111827",
    },
    grid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
      gap: 16,
    },
    plan: {
      border: "1px solid #d1d5db",
      borderRadius: 12,
      padding: 20,
      textAlign: "left",
      cursor: "pointer",
      background: "#fff",
      color: "#1f2937",
      width: "100%",
      boxSizing: "border-box",
    },
    selectedPlan: {
      border: "2px solid #dc2626",
      background: "#fff7f7",
      borderRadius: 12,
      padding: 19,
      textAlign: "left",
      cursor: "pointer",
      color: "#1f2937",
      width: "100%",
      boxSizing: "border-box",
    },
    planName: {
      fontSize: 17,
      fontWeight: 750,
      marginBottom: 10,
    },
    price: {
      fontSize: 29,
      fontWeight: 850,
      color: "#dc2626",
      marginBottom: 10,
    },
    description: {
      color: "#6b7280",
      fontSize: 13,
      lineHeight: 1.6,
      marginBottom: 10,
    },
    advantage: {
      display: "inline-block",
      background: "#dcfce7",
      color: "#166534",
      borderRadius: 20,
      padding: "5px 10px",
      fontSize: 12,
      fontWeight: 700,
    },
    label: {
      display: "block",
      fontWeight: 650,
      fontSize: 14,
      marginBottom: 7,
      color: "#374151",
    },
    input: {
      display: "block",
      width: "100%",
      boxSizing: "border-box",
      padding: "12px 13px",
      border: "1px solid #d1d5db",
      borderRadius: 8,
      fontSize: 14,
      background: "#fff",
      color: "#111827",
      marginBottom: 16,
    },
    summary: {
      background: "#f9fafb",
      border: "1px solid #e5e7eb",
      borderRadius: 10,
      padding: 18,
      marginTop: 18,
      marginBottom: 18,
    },
    summaryLine: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 12,
      margin: "9px 0",
      flexWrap: "wrap",
    },
    submit: {
      width: "100%",
      background: "#dc2626",
      color: "#fff",
      border: "none",
      borderRadius: 9,
      padding: "14px 18px",
      fontSize: 15,
      fontWeight: 750,
      cursor: "pointer",
    },
    disabled: {
      opacity: 0.55,
      cursor: "not-allowed",
    },
    alertError: {
      background: "#fef2f2",
      border: "1px solid #fecaca",
      color: "#991b1b",
      borderRadius: 9,
      padding: 14,
      marginBottom: 16,
      lineHeight: 1.6,
      overflowWrap: "anywhere",
    },
    alertSuccess: {
      background: "#f0fdf4",
      border: "1px solid #bbf7d0",
      color: "#166534",
      borderRadius: 9,
      padding: 14,
      marginBottom: 16,
      lineHeight: 1.7,
      overflowWrap: "anywhere",
    },
    info: {
      background: "#eff6ff",
      border: "1px solid #bfdbfe",
      color: "#1e40af",
      borderRadius: 9,
      padding: 14,
      marginBottom: 16,
      lineHeight: 1.6,
    },
    tableWrap: {
      width: "100%",
      overflowX: "auto",
    },
    table: {
      width: "100%",
      borderCollapse: "collapse",
      fontSize: 13,
      minWidth: 720,
    },
    th: {
      textAlign: "left",
      padding: "12px 10px",
      background: "#f9fafb",
      color: "#4b5563",
      borderBottom: "1px solid #e5e7eb",
      whiteSpace: "nowrap",
    },
    td: {
      padding: "13px 10px",
      borderBottom: "1px solid #f3f4f6",
      verticalAlign: "top",
    },
    empty: {
      textAlign: "center",
      padding: 30,
      color: "#6b7280",
      lineHeight: 1.7,
    },
    badge: {
      display: "inline-block",
      padding: "5px 9px",
      borderRadius: 20,
      fontSize: 12,
      fontWeight: 700,
      whiteSpace: "nowrap",
    },
    refresh: {
      background: "#111827",
      color: "#fff",
      border: "none",
      borderRadius: 8,
      padding: "10px 14px",
      fontWeight: 650,
      cursor: "pointer",
    },
  };

  if (chargement) {
    return (
      <div style={styles.page}>
        <div style={styles.panel}>
          <p>Chargement des informations de votre abonnement...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.top}>
        <div>
          <h1 style={styles.title}>Abonnement JM GESTION</h1>
          <p style={styles.subtitle}>
            Gérez votre abonnement et soumettez une demande de renouvellement.
          </p>
        </div>

        <button type="button" style={styles.back} onClick={onBack}>
          ← Retour
        </button>
      </div>

      {erreur && (
        <div role="alert" style={styles.alertError}>
          <strong>Erreur :</strong> {erreur}
        </div>
      )}

      {succes && (
        <div role="status" style={styles.alertSuccess}>
          <strong>Demande enregistrée</strong>
          <br />
          {succes}
        </div>
      )}

      <section style={styles.panel}>
        <h2 style={styles.sectionTitle}>Mon abonnement actuel</h2>

        {abonnement ? (
          <div style={styles.grid}>
            <div>
              <div style={styles.label}>Formule enregistrée</div>
              <div>
                {abonnement.formule || "Non précisée"}
              </div>
            </div>

            <div>
              <div style={styles.label}>Montant enregistré</div>
              <div>
                {formaterMontant(
                  abonnement.montant,
                  abonnement.devise || "USD",
                )}
              </div>
            </div>

            <div>
              <div style={styles.label}>Durée</div>
              <div>
                {abonnement.duree_mois || 0} mois
              </div>
            </div>

            <div>
              <div style={styles.label}>Expiration</div>
              <div>{formaterDate(abonnement.date_expiration)}</div>
            </div>

            <div>
              <div style={styles.label}>Statut</div>
              <span
                style={{
                  ...styles.badge,
                  background: abonnementActif ? "#dcfce7" : "#fef3c7",
                  color: abonnementActif ? "#166534" : "#92400e",
                }}
              >
                {abonnementActif ? "Actif" : abonnement.statut || "À vérifier"}
              </span>
            </div>
          </div>
        ) : (
          <div style={styles.info}>
            Aucun abonnement n'a encore été trouvé pour cet établissement.
            Vous pouvez sélectionner une formule et envoyer votre première
            demande de paiement.
          </div>
        )}
      </section>

      <section style={styles.panel}>
        <h2 style={styles.sectionTitle}>Choisir une formule</h2>

        <div style={styles.grid}>
          {FORMULES.map((item) => {
            const selectionnee = formuleSelectionnee === item.id;

            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={selectionnee}
                onClick={() => {
                  setFormuleSelectionnee(item.id);
                  setErreur("");
                  setSucces("");
                }}
                style={selectionnee ? styles.selectedPlan : styles.plan}
              >
                <div style={styles.planName}>{item.nom}</div>
                <div style={styles.price}>
                  {formaterMontant(item.prix)}
                </div>
                <div style={styles.description}>{item.description}</div>
                <span style={styles.advantage}>{item.avantage}</span>
                <div style={{ marginTop: 14, fontWeight: 700, fontSize: 13 }}>
                  {selectionnee ? "✓ Formule sélectionnée" : "Sélectionner"}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section style={styles.panel}>
        <h2 style={styles.sectionTitle}>Envoyer une demande de paiement</h2>

        {demandeEnAttente && (
          <div style={styles.info}>
            Vous avez déjà une demande en attente de validation. Pour éviter
            les doublons, veuillez attendre que le super-administrateur traite
            cette demande avant d'en envoyer une nouvelle.
          </div>
        )}

        <form onSubmit={soumettreDemande}>
          <label htmlFor="moyen-paiement" style={styles.label}>
            Moyen de paiement *
          </label>

          <select
            id="moyen-paiement"
            value={moyenPaiement}
            onChange={(event) => setMoyenPaiement(event.target.value)}
            required
            style={styles.input}
          >
            {MOYENS_PAIEMENT.map((moyen) => (
              <option key={moyen} value={moyen}>
                {moyen}
              </option>
            ))}
          </select>

          <label htmlFor="numero-paiement" style={styles.label}>
            Numéro utilisé pour le paiement
            {["M-Pesa", "Airtel Money", "Orange Money"].includes(
              moyenPaiement,
            )
              ? " *"
              : ""}
          </label>

          <input
            id="numero-paiement"
            type="tel"
            value={numeroPaiement}
            onChange={(event) => setNumeroPaiement(event.target.value)}
            placeholder="+243..."
            required={["M-Pesa", "Airtel Money", "Orange Money"].includes(
              moyenPaiement,
            )}
            style={styles.input}
          />

          <label htmlFor="commentaire-paiement" style={styles.label}>
            Commentaire ou référence de transaction (facultatif)
          </label>

          <textarea
            id="commentaire-paiement"
            value={commentaire}
            onChange={(event) => setCommentaire(event.target.value)}
            placeholder="Ex. : paiement effectué, référence de transaction..."
            rows={3}
            style={{ ...styles.input, resize: "vertical" }}
          />

          <div style={styles.summary}>
            <h3 style={{ margin: "0 0 15px", fontSize: 16 }}>
              Récapitulatif
            </h3>

            <div style={styles.summaryLine}>
              <span>Formule</span>
              <strong>{formule.nom}</strong>
            </div>

            <div style={styles.summaryLine}>
              <span>Durée</span>
              <strong>{formule.duree} mois</strong>
            </div>

            <div style={styles.summaryLine}>
              <span>Moyen de paiement</span>
              <strong>{moyenPaiement}</strong>
            </div>

            <div
              style={{
                ...styles.summaryLine,
                borderTop: "1px solid #e5e7eb",
                paddingTop: 14,
                marginTop: 14,
              }}
            >
              <span style={{ fontSize: 16, fontWeight: 750 }}>
                Montant à payer
              </span>
              <strong style={{ color: "#dc2626", fontSize: 23 }}>
                {formaterMontant(formule.prix)}
              </strong>
            </div>

            <p
              style={{
                fontSize: 12,
                color: "#6b7280",
                lineHeight: 1.6,
                marginBottom: 0,
              }}
            >
              L'envoi de cette demande ne confirme pas automatiquement le
              paiement. Votre abonnement sera activé ou renouvelé après la
              validation par le super-administrateur.
            </p>
          </div>

          <button
            type="submit"
            disabled={envoi || demandeEnAttente}
            style={{
              ...styles.submit,
              ...(envoi || demandeEnAttente ? styles.disabled : {}),
            }}
          >
            {envoi
              ? "Enregistrement en cours..."
              : demandeEnAttente
                ? "Demande déjà en attente"
                : "Envoyer ma demande de paiement"}
          </button>
        </form>
      </section>

      <section style={styles.panel}>
        <div style={styles.top}>
          <h2 style={{ ...styles.sectionTitle, margin: 0 }}>
            Historique des demandes
          </h2>

          <button
            type="button"
            style={styles.refresh}
            onClick={() => void chargerDonnees()}
          >
            Actualiser
          </button>
        </div>

        {historique.length === 0 ? (
          <div style={styles.empty}>
            Aucune demande de paiement n'a été enregistrée pour cet
            établissement.
          </div>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Date</th>
                  <th style={styles.th}>Référence</th>
                  <th style={styles.th}>Formule</th>
                  <th style={styles.th}>Montant</th>
                  <th style={styles.th}>Paiement</th>
                  <th style={styles.th}>Statut</th>
                  <th style={styles.th}>Confirmation</th>
                </tr>
              </thead>

              <tbody>
                {historique.map((paiement) => {
                  const statut = obtenirStatut(paiement.statut);

                  return (
                    <tr key={paiement.id}>
                      <td style={styles.td}>
                        {formaterDate(paiement.date_demande)}
                      </td>

                      <td style={styles.td}>
                        {paiement.reference_paiement || "—"}
                      </td>

                      <td style={styles.td}>
                        {paiement.formule === "annuel"
                          ? "Annuel"
                          : paiement.formule === "mensuel"
                            ? "Mensuel"
                            : paiement.formule || "—"}
                      </td>

                      <td style={styles.td}>
                        <strong>
                          {formaterMontant(
                            paiement.montant,
                            paiement.devise || "USD",
                          )}
                        </strong>
                      </td>

                      <td style={styles.td}>
                        <div>{paiement.moyen_paiement || "—"}</div>
                        {paiement.numero_paiement && (
                          <div
                            style={{
                              color: "#6b7280",
                              fontSize: 12,
                              marginTop: 4,
                            }}
                          >
                            {paiement.numero_paiement}
                          </div>
                        )}
                      </td>

                      <td style={styles.td}>
                        <span
                          style={{
                            ...styles.badge,
                            background: statut.fond,
                            color: statut.couleur,
                          }}
                        >
                          {statut.texte}
                        </span>
                      </td>

                      <td style={styles.td}>
                        {formaterDate(paiement.date_confirmation)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}