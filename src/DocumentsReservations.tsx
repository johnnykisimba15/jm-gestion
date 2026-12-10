import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

type Reservation = {
  id: string;
  client_id: string | null;
  date_reservation: string;
  heure_debut: string | null;
  heure_fin: string | null;
  type_evenement: string;
  nombre_personnes: number | null;
  montant_total: number;
  acompte: number;
  reste_a_payer: number;
  devise: "CDF" | "USD";
  statut: string;
  description: string | null;
};

type Client = {
  id: string;
  nom: string;
  postnom?: string | null;
  prenom?: string | null;
  telephone?: string | null;
  adresse?: string | null;
};

type Paiement = {
  reservation_id: string;
  montant: number;
  devise: "CDF" | "USD";
  date_paiement: string;
};

type DocumentReservation = {
  id: string;
  etablissement_id: string;
  reservation_id: string;
  numero_document: string;
  type_document: "facture" | "contrat" | "fiche_evenement";
  date_emission: string;
  contenu: string | null;
  created_at: string;
};

type Etablissement = {
  id: string;
  nom: string;
  ville?: string | null;
  telephone?: string | null;
  email?: string | null;
  adresse?: string | null;
};

const ROUGE = "#dc2626";

const styles: Record<string, React.CSSProperties> = {
  page: {
    padding: 24,
    minHeight: "100%",
    background: "#f5f5f5",
    color: "#171717",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 14,
    marginBottom: 22,
  },
  title: { fontSize: 26, fontWeight: 800, margin: 0 },
  muted: { color: "#737373", fontSize: 13 },
  card: {
    padding: 20,
    borderRadius: 12,
    border: "1px solid #e5e5e5",
    background: "#fff",
    marginBottom: 20,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
    gap: 15,
  },
  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 700,
    marginBottom: 7,
  },
  input: {
    boxSizing: "border-box",
    width: "100%",
    border: "1px solid #d4d4d4",
    borderRadius: 8,
    padding: 11,
    background: "#fff",
    color: "#171717",
    fontSize: 14,
  },
  button: {
    padding: "11px 15px",
    border: "none",
    borderRadius: 8,
    background: ROUGE,
    color: "#fff",
    cursor: "pointer",
    fontWeight: 700,
  },
  secondary: {
    padding: "10px 14px",
    border: "1px solid #d4d4d4",
    borderRadius: 8,
    background: "#fff",
    color: "#171717",
    cursor: "pointer",
    fontWeight: 600,
  },
  tableWrap: { overflowX: "auto" },
  table: { borderCollapse: "collapse", width: "100%", minWidth: 720 },
  th: {
    padding: 12,
    textAlign: "left",
    background: "#171717",
    color: "#fff",
    fontSize: 12,
  },
  td: {
    padding: 12,
    borderBottom: "1px solid #e5e5e5",
    fontSize: 13,
    verticalAlign: "top",
  },
  error: {
    padding: 12,
    border: "1px solid #fecaca",
    background: "#fef2f2",
    color: "#991b1b",
    borderRadius: 8,
    marginBottom: 15,
  },
  success: {
    padding: 12,
    border: "1px solid #bbf7d0",
    background: "#f0fdf4",
    color: "#166534",
    borderRadius: 8,
    marginBottom: 15,
  },
};

const TYPES = [
  { value: "facture", label: "Facture" },
  { value: "contrat", label: "Contrat de location" },
  { value: "fiche_evenement", label: "Fiche d'événement" },
] as const;

function argent(value: number, devise: string) {
  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(value)} ${devise}`;
}

function dateFr(value: string | null | undefined) {
  if (!value) return "—";
  const d = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("fr-FR");
}

function nomClient(client?: Client | null) {
  if (!client) return "Client non renseigné";
  return [client.prenom, client.nom, client.postnom]
    .filter(Boolean)
    .join(" ");
}

function echapper(value: unknown) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => {
    const map: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return map[c];
  });
}

export default function DocumentsReservations({
  establishmentId,
  onBack,
}: Props) {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [documents, setDocuments] = useState<DocumentReservation[]>([]);
  const [etablissement, setEtablissement] = useState<Etablissement | null>(null);

  const [reservationId, setReservationId] = useState("");
  const [typeDocument, setTypeDocument] =
    useState<"facture" | "contrat" | "fiche_evenement">("facture");
  const [contenu, setContenu] = useState("");
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [recherche, setRecherche] = useState("");

  const charger = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Identifiant de l'établissement manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [
        reservationsRes,
        clientsRes,
        paiementsRes,
        documentsRes,
        etablissementRes,
      ] = await Promise.all([
        supabase
          .from("reservations")
          .select("*")
          .eq("etablissement_id", establishmentId)
          .order("date_reservation", { ascending: false }),
        supabase
          .from("clients")
          .select("id,nom,postnom,prenom,telephone,adresse")
          .eq("etablissement_id", establishmentId),
        supabase
          .from("reservation_paiements")
          .select("reservation_id,montant,devise,date_paiement")
          .eq("etablissement_id", establishmentId),
        supabase
          .from("reservation_documents")
          .select("*")
          .eq("etablissement_id", establishmentId)
          .order("created_at", { ascending: false }),
        supabase
          .from("etablissements")
          .select("id,nom,ville,telephone,email,adresse")
          .eq("id", establishmentId)
          .maybeSingle(),
      ]);

      if (reservationsRes.error) throw reservationsRes.error;
      if (clientsRes.error) throw clientsRes.error;
      if (paiementsRes.error) throw paiementsRes.error;
      if (documentsRes.error) throw documentsRes.error;
      if (etablissementRes.error) throw etablissementRes.error;

      setReservations((reservationsRes.data ?? []) as Reservation[]);
      setClients((clientsRes.data ?? []) as Client[]);
      setPaiements((paiementsRes.data ?? []) as Paiement[]);
      setDocuments((documentsRes.data ?? []) as DocumentReservation[]);
      setEtablissement(etablissementRes.data as Etablissement | null);
    } catch (e) {
      console.error("Chargement des documents de réservation :", e);
      setErreur(
        "Impossible de charger les données. Vérifiez la connexion et les droits Supabase."
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const clientsParId = useMemo(
    () => new Map(clients.map((client) => [client.id, client])),
    [clients]
  );

  const reservationsParId = useMemo(
    () => new Map(reservations.map((reservation) => [reservation.id, reservation])),
    [reservations]
  );

  const reservationActive = reservationsParId.get(reservationId) ?? null;

  const paiementsReservation = useMemo(
    () =>
      paiements.filter(
        (paiement) =>
          paiement.reservation_id === reservationId &&
          paiement.devise === reservationActive?.devise
      ),
    [paiements, reservationId, reservationActive]
  );

  const totalPaye = paiementsReservation.reduce(
    (total, paiement) => total + Number(paiement.montant || 0),
    0
  );

  const solde = Math.max(
    0,
    Number(reservationActive?.montant_total || 0) -
      Number(reservationActive?.acompte || 0) -
      totalPaye
  );

  const documentsFiltres = useMemo(() => {
    const q = recherche.trim().toLowerCase();

    return documents.filter((document) => {
      const reservation = reservationsParId.get(document.reservation_id);
      const client = reservation?.client_id
        ? clientsParId.get(reservation.client_id)
        : undefined;

      const texte = [
        document.numero_document,
        document.type_document,
        reservation?.type_evenement,
        nomClient(client),
      ]
        .join(" ")
        .toLowerCase();

      return !q || texte.includes(q);
    });
  }, [documents, recherche, reservationsParId, clientsParId]);

  function genererNumero(type: string) {
    const prefixe =
      type === "facture" ? "FAC" : type === "contrat" ? "CTR" : "EVE";

    const date = new Date();
    const horodatage = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("");

    const aleatoire = Math.random().toString(36).slice(2, 7).toUpperCase();

    return `${prefixe}-${horodatage}-${aleatoire}`;
  }

  function construireContenu(
    type: string,
    reservation: Reservation,
    numero: string
  ) {
    const client = reservation.client_id
      ? clientsParId.get(reservation.client_id)
      : undefined;

    const nomEtablissement = etablissement?.nom || "Salle de fête";
    const adresseEtablissement = [
      etablissement?.adresse,
      etablissement?.ville,
    ]
      .filter(Boolean)
      .join(", ");

    const total = Number(reservation.montant_total || 0);
    const acompteInitial = Number(reservation.acompte || 0);
    const montantPaye = acompteInitial + totalPaye;
    const reste = Math.max(0, total - montantPaye);

    if (type === "facture") {
      return `
FACTURE

Numéro : ${numero}
Date d'émission : ${dateFr(new Date().toISOString())}

PRESTATAIRE
${nomEtablissement}
${adresseEtablissement}
Téléphone : ${etablissement?.telephone || "Non renseigné"}

CLIENT
${nomClient(client)}
Téléphone : ${client?.telephone || "Non renseigné"}
Adresse : ${client?.adresse || "Non renseignée"}

DÉTAIL DE LA PRESTATION
Événement : ${reservation.type_evenement}
Date : ${dateFr(reservation.date_reservation)}
Heure de début : ${reservation.heure_debut || "À convenir"}
Heure de fin : ${reservation.heure_fin || "À convenir"}
Nombre de personnes : ${reservation.nombre_personnes ?? "Non précisé"}

Montant total : ${argent(total, reservation.devise)}
Acompte initial déclaré : ${argent(acompteInitial, reservation.devise)}
Paiements enregistrés dans l'historique : ${argent(totalPaye, reservation.devise)}
Montant restant estimé : ${argent(reste, reservation.devise)}

Observations :
${contenu || "Aucune observation."}

Signature du prestataire : ______________________

Signature du client : ___________________________
      `.trim();
    }

    if (type === "contrat") {
      return `
CONTRAT DE LOCATION DE SALLE

Référence : ${numero}
Date d'établissement : ${dateFr(new Date().toISOString())}

ENTRE LES PARTIES
Le prestataire : ${nomEtablissement}
Adresse : ${adresseEtablissement}
Téléphone : ${etablissement?.telephone || "Non renseigné"}

ET LE CLIENT
Nom : ${nomClient(client)}
Téléphone : ${client?.telephone || "Non renseigné"}
Adresse : ${client?.adresse || "Non renseignée"}

ARTICLE 1 — OBJET
Le prestataire met à disposition la salle pour l'événement suivant :
${reservation.type_evenement}

ARTICLE 2 — DATE ET HORAIRES
Date de l'événement : ${dateFr(reservation.date_reservation)}
Heure de début : ${reservation.heure_debut || "À convenir"}
Heure de fin : ${reservation.heure_fin || "À convenir"}
Nombre de personnes prévu : ${reservation.nombre_personnes ?? "Non précisé"}

ARTICLE 3 — CONDITIONS FINANCIÈRES
Prix total convenu : ${argent(total, reservation.devise)}
Acompte initial déclaré : ${argent(acompteInitial, reservation.devise)}
Paiements consignés dans l'historique : ${argent(totalPaye, reservation.devise)}
Solde restant estimé : ${argent(reste, reservation.devise)}

ARTICLE 4 — ENGAGEMENTS
Le client s'engage à respecter les horaires convenus, les règles d'utilisation de la salle et les équipements mis à disposition.
Les conditions d'annulation, de remboursement, de dommages et les éventuelles pénalités doivent être convenues par écrit entre les parties avant signature.

ARTICLE 5 — OBSERVATIONS PARTICULIÈRES
${contenu || "Aucune condition particulière renseignée."}

Fait en deux exemplaires.

Le prestataire : ____________________   Date : __________

Le client : _________________________   Date : __________
      `.trim();
    }

    return `
FICHE D'ÉVÉNEMENT

Référence : ${numero}
Établissement : ${nomEtablissement}
Adresse : ${adresseEtablissement}
Téléphone : ${etablissement?.telephone || "Non renseigné"}

CLIENT
Nom : ${nomClient(client)}
Téléphone : ${client?.telephone || "Non renseigné"}

ÉVÉNEMENT
Type : ${reservation.type_evenement}
Date : ${dateFr(reservation.date_reservation)}
Début : ${reservation.heure_debut || "À convenir"}
Fin : ${reservation.heure_fin || "À convenir"}
Nombre de personnes : ${reservation.nombre_personnes ?? "Non précisé"}
Statut de réservation : ${reservation.statut}

FINANCES
Montant convenu : ${argent(total, reservation.devise)}
Acompte initial déclaré : ${argent(acompteInitial, reservation.devise)}
Paiements consignés dans l'historique : ${argent(totalPaye, reservation.devise)}
Solde restant estimé : ${argent(reste, reservation.devise)}

DESCRIPTION / INSTRUCTIONS
${reservation.description || "Aucune description renseignée."}

NOTES INTERNES
${contenu || "Aucune note."}
    `.trim();
  }

  async function creerDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErreur("");
    setMessage("");

    if (!reservationActive) {
      setErreur("Sélectionnez une réservation.");
      return;
    }

    setEnregistrement(true);

    try {
      const numero = genererNumero(typeDocument);
      const texte = construireContenu(typeDocument, reservationActive, numero);

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      const { error: insertError } = await supabase
        .from("reservation_documents")
        .insert({
          etablissement_id: establishmentId,
          reservation_id: reservationActive.id,
          numero_document: numero,
          type_document: typeDocument,
          date_emission: new Date().toISOString().slice(0, 10),
          contenu: texte,
          created_by: user?.id ?? null,
          updated_at: new Date().toISOString(),
        });

      if (insertError) throw insertError;

      setMessage(`Document ${numero} enregistré avec succès.`);
      setContenu("");
      await charger();
    } catch (e) {
      console.error("Création du document :", e);
      setErreur(
        e instanceof Error
          ? `Création impossible : ${e.message}`
          : "Création impossible. Vérifiez les autorisations Supabase."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  function imprimerDocument(document: DocumentReservation) {
    const reservation = reservationsParId.get(document.reservation_id);
    const client = reservation?.client_id
      ? clientsParId.get(reservation.client_id)
      : undefined;

    const titre =
      document.type_document === "facture"
        ? "FACTURE"
        : document.type_document === "contrat"
          ? "CONTRAT DE LOCATION DE SALLE"
          : "FICHE D'ÉVÉNEMENT";

    const fenetre = window.open("", "_blank", "width=900,height=800");

    if (!fenetre) {
      setErreur("Autorisez les fenêtres pop-up pour imprimer le document.");
      return;
    }

    fenetre.document.write(`
      <!doctype html>
      <html lang="fr">
      <head>
        <meta charset="utf-8">
        <title>${echapper(titre)} — ${echapper(document.numero_document)}</title>
        <style>
          body{font-family:Arial,sans-serif;color:#171717;padding:35px;max-width:850px;margin:auto}
          h1{color:#dc2626;border-bottom:3px solid #171717;padding-bottom:12px}
          .meta{color:#737373;font-size:13px}
          pre{font-family:Arial,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6;font-size:14px}
          .actions{margin-top:30px}
          button{background:#dc2626;color:#fff;border:0;padding:12px 18px;border-radius:6px}
          @media print{.actions{display:none}body{padding:0}}
        </style>
      </head>
      <body>
        <h1>${echapper(titre)}</h1>
        <div class="meta">Référence : ${echapper(document.numero_document)}</div>
        <div class="meta">Client : ${echapper(nomClient(client))}</div>
        <div class="meta">Document enregistré le ${echapper(dateFr(document.date_emission))}</div>
        <hr>
        <pre>${echapper(document.contenu || "Aucun contenu")}</pre>
        <div class="actions"><button onclick="window.print()">Imprimer / Enregistrer en PDF</button></div>
      </body>
      </html>
    `);

    fenetre.document.close();
  }

  async function supprimerDocument(document: DocumentReservation) {
    if (
      !window.confirm(
        `Supprimer le document ${document.numero_document} ? Cette action est définitive.`
      )
    ) {
      return;
    }

    setErreur("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("reservation_documents")
      .delete()
      .eq("id", document.id)
      .eq("etablissement_id", establishmentId);

    if (deleteError) {
      console.error("Suppression du document :", deleteError);
      setErreur("Suppression impossible. Vérifiez vos droits Supabase.");
      return;
    }

    setMessage("Document supprimé.");
    await charger();
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Documents des événements</h1>
          <p style={styles.muted}>
            Factures, contrats de location et fiches d'événement
          </p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button style={styles.secondary} type="button" onClick={() => void charger()}>
            Actualiser
          </button>
          {onBack && (
            <button style={styles.button} type="button" onClick={onBack}>
              Retour
            </button>
          )}
        </div>
      </div>

      {erreur && <div style={styles.error}>{erreur}</div>}
      {message && <div style={styles.success}>{message}</div>}

      <section style={styles.card}>
        <h2 style={{ marginTop: 0 }}>Créer un document</h2>

        <form onSubmit={creerDocument}>
          <div style={styles.grid}>
            <div>
              <label style={styles.label}>Réservation *</label>
              <select
                style={styles.input}
                value={reservationId}
                onChange={(e) => setReservationId(e.target.value)}
                required
              >
                <option value="">Sélectionner un événement</option>
                {reservations.map((reservation) => {
                  const client = reservation.client_id
                    ? clientsParId.get(reservation.client_id)
                    : undefined;

                  return (
                    <option key={reservation.id} value={reservation.id}>
                      {dateFr(reservation.date_reservation)} —{" "}
                      {reservation.type_evenement} — {nomClient(client)}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label style={styles.label}>Type de document *</label>
              <select
                style={styles.input}
                value={typeDocument}
                onChange={(e) =>
                  setTypeDocument(
                    e.target.value as
                      | "facture"
                      | "contrat"
                      | "fiche_evenement"
                  )
                }
              >
                {TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ gridColumn: "1 / -1" }}>
              <label style={styles.label}>
                Observations ou conditions particulières
              </label>
              <textarea
                style={{ ...styles.input, minHeight: 100, resize: "vertical" }}
                value={contenu}
                onChange={(e) => setContenu(e.target.value)}
                placeholder="Ex. Conditions convenues, matériel inclus, horaires particuliers..."
              />
            </div>
          </div>

          {reservationActive && (
            <div
              style={{
                marginTop: 16,
                padding: 16,
                borderRadius: 8,
                background: "#fafafa",
                border: "1px solid #e5e5e5",
              }}
            >
              <strong>{reservationActive.type_evenement}</strong>
              <p style={{ margin: "8px 0" }}>
                Date : {dateFr(reservationActive.date_reservation)} · Client :{" "}
                {nomClient(
                  reservationActive.client_id
                    ? clientsParId.get(reservationActive.client_id)
                    : undefined
                )}
              </p>
              <p style={{ margin: "8px 0" }}>
                Prix : {argent(Number(reservationActive.montant_total), reservationActive.devise)}
              </p>
              <p style={{ margin: "8px 0" }}>
                Acompte initial déclaré : {argent(Number(reservationActive.acompte || 0), reservationActive.devise)}
              </p>
              <p style={{ margin: "8px 0" }}>
                Paiements enregistrés : {argent(totalPaye, reservationActive.devise)}
              </p>
              <p style={{ margin: "8px 0", fontWeight: 800 }}>
                Solde restant estimé : {argent(solde, reservationActive.devise)}
              </p>
              <p style={styles.muted}>
                Vérifiez les paiements et l'acompte avant d'émettre une facture définitive.
              </p>
            </div>
          )}

          <button
            type="submit"
            style={{ ...styles.button, marginTop: 18 }}
            disabled={enregistrement || !reservationActive}
          >
            {enregistrement ? "Création en cours..." : "Créer et enregistrer le document"}
          </button>
        </form>
      </section>

      <section style={styles.card}>
        <h2 style={{ marginTop: 0 }}>Historique des documents</h2>

        <div style={{ marginBottom: 16 }}>
          <label style={styles.label}>Rechercher un document</label>
          <input
            style={styles.input}
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Numéro, type, client, événement..."
          />
        </div>

        {chargement ? (
          <p>Chargement des documents...</p>
        ) : documentsFiltres.length === 0 ? (
          <p style={styles.muted}>Aucun document enregistré pour le moment.</p>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Numéro</th>
                  <th style={styles.th}>Type</th>
                  <th style={styles.th}>Événement</th>
                  <th style={styles.th}>Client</th>
                  <th style={styles.th}>Date</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {documentsFiltres.map((document) => {
                  const reservation = reservationsParId.get(document.reservation_id);
                  const client = reservation?.client_id
                    ? clientsParId.get(reservation.client_id)
                    : undefined;

                  return (
                    <tr key={document.id}>
                      <td style={styles.td}>
                        <strong>{document.numero_document}</strong>
                      </td>
                      <td style={styles.td}>
                        {TYPES.find((type) => type.value === document.type_document)?.label ??
                          document.type_document}
                      </td>
                      <td style={styles.td}>
                        {reservation?.type_evenement || "Réservation indisponible"}
                      </td>
                      <td style={styles.td}>{nomClient(client)}</td>
                      <td style={styles.td}>{dateFr(document.date_emission)}</td>
                      <td style={styles.td}>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            style={styles.secondary}
                            onClick={() => imprimerDocument(document)}
                          >
                            Imprimer
                          </button>
                          <button
                            type="button"
                            style={{ ...styles.secondary, color: "#b91c1c" }}
                            onClick={() => void supprimerDocument(document)}
                          >
                            Supprimer
                          </button>
                        </div>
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