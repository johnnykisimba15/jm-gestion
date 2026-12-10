
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

type Reservation = {
  id: string;
  etablissement_id: string;
  client_id: string | null;
  date_reservation: string;
  heure_debut: string | null;
  heure_fin: string | null;
  type_evenement: string;
  montant_total: number;
  acompte: number;
  reste_a_payer: number;
  devise: "CDF" | "USD";
  statut: string;
  description: string | null;
};

type Paiement = {
  id: string;
  etablissement_id: string;
  reservation_id: string;
  montant: number;
  devise: "CDF" | "USD";
  mode_paiement: string;
  reference: string | null;
  utilisateur_id: string | null;
  date_paiement: string;
  created_at: string;
};

type Client = {
  id: string;
  nom: string;
  postnom: string | null;
  prenom: string | null;
  telephone: string | null;
};

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

const modesPaiement = [
  "Espèces",
  "M-Pesa",
  "Airtel Money",
  "Orange Money",
  "Virement bancaire",
  "Carte bancaire",
  "Autre",
];

const styles: Record<string, CSSProperties> = {
  page: {
    padding: 20,
    color: "#202020",
    background: "#f6f6f6",
    minHeight: "100%",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 20,
  },
  title: {
    fontSize: 25,
    fontWeight: 800,
    margin: 0,
    color: "#181818",
  },
  subtitle: { color: "#666", marginTop: 7, fontSize: 13 },
  button: {
    border: "none",
    borderRadius: 8,
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
  },
  primary: { background: "#c62828", color: "#fff" },
  secondary: {
    background: "#222",
    color: "#fff",
  },
  card: {
    background: "#fff",
    borderRadius: 12,
    padding: 18,
    border: "1px solid #e8e8e8",
    boxShadow: "0 2px 7px rgba(0,0,0,.04)",
  },
  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
    gap: 14,
    marginBottom: 18,
  },
  statLabel: { fontSize: 12, color: "#666", marginBottom: 8 },
  statValue: { fontSize: 21, fontWeight: 800 },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    marginBottom: 13,
  },
  label: { fontSize: 13, fontWeight: 700 },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 11px",
    border: "1px solid #d8d8d8",
    borderRadius: 7,
    background: "#fff",
    color: "#222",
    fontSize: 14,
  },
  tableWrap: { overflowX: "auto" },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: 13,
    minWidth: 760,
  },
  th: {
    textAlign: "left",
    background: "#f3f3f3",
    padding: 12,
    borderBottom: "1px solid #ddd",
    whiteSpace: "nowrap",
  },
  td: {
    padding: 12,
    borderBottom: "1px solid #eee",
    verticalAlign: "top",
  },
  badge: {
    display: "inline-block",
    borderRadius: 20,
    padding: "4px 9px",
    background: "#fbe9e7",
    color: "#b71c1c",
    fontSize: 11,
    fontWeight: 700,
  },
  message: {
    padding: 12,
    borderRadius: 8,
    background: "#fff",
    border: "1px solid #ddd",
    marginBottom: 14,
    fontSize: 13,
  },
};

function montantNombre(value: number | string | null | undefined): number {
  const result = Number(value ?? 0);
  return Number.isFinite(result) ? result : 0;
}

function formatMontant(value: number, devise: string): string {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(value) + " " + devise;
}

function dateLisible(value: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function nomClient(client?: Client): string {
  if (!client) return "Client non renseigné";
  return [
    client.nom,
    client.postnom,
    client.prenom,
  ].filter(Boolean).join(" ");
}

export default function PaiementsReservations({
  establishmentId,
  onBack,
}: Props) {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtreDevise, setFiltreDevise] = useState("Toutes");
  const [filtreStatut, setFiltreStatut] = useState("Toutes");
  const [reservationChoisie, setReservationChoisie] = useState("");
  const [afficherFormulaire, setAfficherFormulaire] = useState(false);

  const [montant, setMontant] = useState("");
  const [devise, setDevise] = useState<"CDF" | "USD">("CDF");
  const [modePaiement, setModePaiement] = useState("Espèces");
  const [reference, setReference] = useState("");
  const [datePaiement, setDatePaiement] = useState(
    new Date().toISOString().slice(0, 16)
  );

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Identifiant de l'établissement manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [reservationsResult, paiementsResult, clientsResult] =
        await Promise.all([
          supabase
            .from("reservations")
            .select("*")
            .eq("etablissement_id", establishmentId)
            .order("date_reservation", { ascending: false }),

          supabase
            .from("reservation_paiements")
            .select("*")
            .eq("etablissement_id", establishmentId)
            .order("date_paiement", { ascending: false }),

          supabase
            .from("clients")
            .select("id,nom,postnom,prenom,telephone")
            .eq("etablissement_id", establishmentId),
        ]);

      if (reservationsResult.error) throw reservationsResult.error;
      if (paiementsResult.error) throw paiementsResult.error;
      if (clientsResult.error) throw clientsResult.error;

      setReservations((reservationsResult.data ?? []) as Reservation[]);
      setPaiements((paiementsResult.data ?? []) as Paiement[]);
      setClients((clientsResult.data ?? []) as Client[]);
    } catch (e) {
      console.error("Erreur de chargement des paiements :", e);
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les paiements."
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const clientsParId = useMemo(
    () => new Map(clients.map((client) => [client.id, client])),
    [clients]
  );

  const paiementsParReservation = useMemo(() => {
    const resultat = new Map<string, Paiement[]>();

    for (const paiement of paiements) {
      const liste = resultat.get(paiement.reservation_id) ?? [];
      liste.push(paiement);
      resultat.set(paiement.reservation_id, liste);
    }

    return resultat;
  }, [paiements]);

  const totalPaye = useCallback(
    (reservation: Reservation) => {
      const liste =
        paiementsParReservation.get(reservation.id) ?? [];

      return liste
        .filter((p) => p.devise === reservation.devise)
        .reduce((total, p) => total + montantNombre(p.montant), 0);
    },
    [paiementsParReservation]
  );

  const soldeRestant = useCallback(
    (reservation: Reservation) =>
      Math.max(
        0,
        montantNombre(reservation.montant_total) -
          totalPaye(reservation)
      ),
    [totalPaye]
  );

  const reservationsFiltrees = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");

    return reservations.filter((reservation) => {
      const client = clientsParId.get(reservation.client_id ?? "");
      const texte = [
        reservation.type_evenement,
        reservation.description ?? "",
        nomClient(client),
        reservation.date_reservation,
      ].join(" ").toLocaleLowerCase("fr");

      const deviseOK =
        filtreDevise === "Toutes" ||
        reservation.devise === filtreDevise;

      const statutPaiement = soldeRestant(reservation) <= 0
        ? "Paye"
        : totalPaye(reservation) > 0
          ? "Partiel"
          : "Impayé";

      const statutOK =
        filtreStatut === "Toutes" ||
        statutPaiement === filtreStatut;

      return texte.includes(terme) && deviseOK && statutOK;
    });
  }, [
    reservations,
    clientsParId,
    recherche,
    filtreDevise,
    filtreStatut,
    totalPaye,
    soldeRestant,
  ]);

  const reservationsCDF = reservations.filter(
    (r) => r.devise === "CDF"
  );
  const reservationsUSD = reservations.filter(
    (r) => r.devise === "USD"
  );

  const totalCDFPaye = reservationsCDF.reduce(
    (total, r) => total + totalPaye(r),
    0
  );
  const totalUSDPaye = reservationsUSD.reduce(
    (total, r) => total + totalPaye(r),
    0
  );

  const reservationActive = reservations.find(
    (r) => r.id === reservationChoisie
  );

  const paiementsActifs = reservationChoisie
    ? paiementsParReservation.get(reservationChoisie) ?? []
    : [];

  function ouvrirFormulaire(reservationId = "") {
    setReservationChoisie(reservationId);
    const reservation = reservations.find((r) => r.id === reservationId);

    if (reservation) {
      setDevise(reservation.devise);
    } else {
      setDevise("CDF");
    }

    setMontant("");
    setModePaiement("Espèces");
    setReference("");
    setDatePaiement(new Date().toISOString().slice(0, 16));
    setErreur("");
    setMessage("");
    setAfficherFormulaire(true);
  }

  async function enregistrerPaiement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErreur("");
    setMessage("");

    const reservation = reservations.find(
      (r) => r.id === reservationChoisie
    );

    if (!reservation) {
      setErreur("Sélectionne une réservation valide.");
      return;
    }

    const montantNumerique = Number(montant);

    if (!Number.isFinite(montantNumerique) || montantNumerique <= 0) {
      setErreur("Le montant doit être supérieur à zéro.");
      return;
    }

    if (devise !== reservation.devise) {
      setErreur(
        `Cette réservation est en ${reservation.devise}. Le paiement doit utiliser la même devise.`
      );
      return;
    }

    const solde = soldeRestant(reservation);

    if (montantNumerique > solde + 0.000001) {
      setErreur(
        `Le montant dépasse le solde restant de ${formatMontant(solde, reservation.devise)}.`
      );
      return;
    }

    const date = new Date(datePaiement);

    if (Number.isNaN(date.getTime())) {
      setErreur("La date du paiement est invalide.");
      return;
    }

    setEnregistrement(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      const { error: insertionError } = await supabase
        .from("reservation_paiements")
        .insert({
          etablissement_id: establishmentId,
          reservation_id: reservation.id,
          montant: montantNumerique,
          devise,
          mode_paiement: modePaiement,
          reference: reference.trim() || null,
          utilisateur_id: user?.id ?? null,
          date_paiement: date.toISOString(),
        });

      if (insertionError) throw insertionError;

      setAfficherFormulaire(false);
      setMessage("Paiement enregistré avec succès.");
      await chargerDonnees();
    } catch (e) {
      console.error("Erreur d'enregistrement du paiement :", e);
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible d'enregistrer le paiement."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  function imprimerRecu(paiement: Paiement) {
    const reservation = reservations.find(
      (r) => r.id === paiement.reservation_id
    );

    if (!reservation) {
      setErreur("Réservation introuvable pour ce paiement.");
      return;
    }

    const client = clientsParId.get(reservation.client_id ?? "");
    const payeApres = (paiementsParReservation.get(reservation.id) ?? [])
      .filter(
        (p) =>
          p.devise === paiement.devise &&
          new Date(p.date_paiement) <= new Date(paiement.date_paiement)
      )
      .reduce((sum, p) => sum + montantNombre(p.montant), 0);

    const soldeApres = Math.max(
      0,
      montantNombre(reservation.montant_total) - payeApres
    );

    const fenetre = window.open("", "_blank", "width=760,height=800");

    if (!fenetre) {
      setErreur("Autorise les fenêtres pop-up pour imprimer le reçu.");
      return;
    }

    const echapper = (value: string) =>
      value.replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char] ?? char);

    fenetre.document.write(`
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8" />
        <title>Reçu de paiement</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 30px; color: #222; }
          .entete { border-bottom: 3px solid #c62828; padding-bottom: 16px; }
          h1 { margin: 0; font-size: 23px; }
          .rouge { color: #c62828; }
          .bloc { margin-top: 24px; }
          .ligne { display:flex; justify-content:space-between; gap:20px;
                   border-bottom:1px solid #ddd; padding:10px 0; }
          .total { font-size:21px; font-weight:bold; }
          .pied { margin-top:35px; color:#666; font-size:12px; }
          @media print { button { display:none; } }
        </style>
      </head>
      <body>
        <div class="entete">
          <h1>JM GESTION</h1>
          <p class="rouge">REÇU DE PAIEMENT — SALLE DE FÊTE</p>
          <p>Reçu N° : ${echapper(paiement.id.slice(0, 8).toUpperCase())}</p>
        </div>
        <div class="bloc">
          <div class="ligne"><span>Client</span><strong>${echapper(nomClient(client))}</strong></div>
          <div class="ligne"><span>Événement</span><strong>${echapper(reservation.type_evenement)}</strong></div>
          <div class="ligne"><span>Date de réservation</span><strong>${echapper(reservation.date_reservation)}</strong></div>
          <div class="ligne"><span>Date de paiement</span><strong>${echapper(dateLisible(paiement.date_paiement))}</strong></div>
          <div class="ligne"><span>Mode de paiement</span><strong>${echapper(paiement.mode_paiement)}</strong></div>
          <div class="ligne"><span>Référence</span><strong>${echapper(paiement.reference || "—")}</strong></div>
          <div class="ligne total"><span>Montant reçu</span><strong>${echapper(formatMontant(paiement.montant, paiement.devise))}</strong></div>
          <div class="ligne"><span>Montant total de la réservation</span><strong>${echapper(formatMontant(reservation.montant_total, reservation.devise))}</strong></div>
          <div class="ligne"><span>Total payé enregistré</span><strong>${echapper(formatMontant(payeApres, reservation.devise))}</strong></div>
          <div class="ligne"><span>Solde restant</span><strong>${echapper(formatMontant(soldeApres, reservation.devise))}</strong></div>
        </div>
        <div class="pied">
          <p>Merci pour votre confiance.</p>
          <p>Ce reçu confirme l'enregistrement du paiement dans JM GESTION.</p>
        </div>
        <button onclick="window.print()">Imprimer le reçu</button>
      </body>
      </html>
    `);

    fenetre.document.close();
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Paiements des réservations</h1>
          <div style={styles.subtitle}>
            Suivi des acomptes, paiements et soldes de la salle de fête
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {onBack && (
            <button
              type="button"
              style={{ ...styles.button, ...styles.secondary }}
              onClick={onBack}
            >
              Retour
            </button>
          )}
          <button
            type="button"
            style={{ ...styles.button, ...styles.primary }}
            onClick={() => ouvrirFormulaire()}
          >
            + Nouveau paiement
          </button>
        </div>
      </div>

      {erreur && (
        <div style={{ ...styles.message, color: "#b71c1c" }}>
          <strong>Erreur :</strong> {erreur}
        </div>
      )}

      {message && (
        <div style={{ ...styles.message, color: "#246b35" }}>
          {message}
        </div>
      )}

      <div style={styles.stats}>
        <div style={styles.card}>
          <div style={styles.statLabel}>Paiements enregistrés en CDF</div>
          <div style={styles.statValue}>{formatMontant(totalCDFPaye, "CDF")}</div>
        </div>
        <div style={styles.card}>
          <div style={styles.statLabel}>Paiements enregistrés en USD</div>
          <div style={styles.statValue}>{formatMontant(totalUSDPaye, "USD")}</div>
        </div>
        <div style={styles.card}>
          <div style={styles.statLabel}>Réservations</div>
          <div style={styles.statValue}>{reservations.length}</div>
        </div>
        <div style={styles.card}>
          <div style={styles.statLabel}>Historique des paiements</div>
          <div style={styles.statValue}>{paiements.length}</div>
        </div>
      </div>

      {afficherFormulaire && (
        <div style={{ ...styles.card, marginBottom: 18 }}>
          <h2 style={{ marginTop: 0, fontSize: 19 }}>
            Enregistrer un paiement
          </h2>

          <form onSubmit={enregistrerPaiement}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
                gap: 12,
              }}
            >
              <div style={styles.field}>
                <label style={styles.label}>Réservation *</label>
                <select
                  required
                  style={styles.input}
                  value={reservationChoisie}
                  onChange={(e) => {
                    const id = e.target.value;
                    setReservationChoisie(id);
                    const r = reservations.find((item) => item.id === id);
                    if (r) setDevise(r.devise);
                  }}
                >
                  <option value="">Sélectionner une réservation</option>
                  {reservations
                    .filter((r) => r.statut !== "annulee" && soldeRestant(r) > 0)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.type_evenement} — {r.date_reservation} —{" "}
                        {formatMontant(soldeRestant(r), r.devise)}
                      </option>
                    ))}
                </select>
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Montant *</label>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  style={styles.input}
                  value={montant}
                  onChange={(e) => setMontant(e.target.value)}
                  placeholder="Montant reçu"
                />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Devise</label>
                <select
                  style={styles.input}
                  value={devise}
                  disabled={Boolean(reservationActive)}
                  onChange={(e) => setDevise(e.target.value as "CDF" | "USD")}
                >
                  <option value="CDF">CDF</option>
                  <option value="USD">USD</option>
                </select>
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Mode de paiement *</label>
                <select
                  required
                  style={styles.input}
                  value={modePaiement}
                  onChange={(e) => setModePaiement(e.target.value)}
                >
                  {modesPaiement.map((mode) => (
                    <option key={mode} value={mode}>{mode}</option>
                  ))}
                </select>
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Référence de paiement</label>
                <input
                  style={styles.input}
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Référence facultative"
                />
              </div>

              <div style={styles.field}>
                <label style={styles.label}>Date et heure *</label>
                <input
                  required
                  type="datetime-local"
                  style={styles.input}
                  value={datePaiement}
                  onChange={(e) => setDatePaiement(e.target.value)}
                />
              </div>
            </div>

            {reservationActive && (
              <div style={{ ...styles.message, background: "#fafafa" }}>
                <div>
                  <strong>Client :</strong>{" "}
                  {nomClient(clientsParId.get(reservationActive.client_id ?? ""))}
                </div>
                <div>
                  <strong>Montant total :</strong>{" "}
                  {formatMontant(reservationActive.montant_total, reservationActive.devise)}
                </div>
                <div>
                  <strong>Déjà payé :</strong>{" "}
                  {formatMontant(totalPaye(reservationActive), reservationActive.devise)}
                </div>
                <div>
                  <strong>Solde restant :</strong>{" "}
                  {formatMontant(soldeRestant(reservationActive), reservationActive.devise)}
                </div>
              </div>
            )}

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="submit"
                disabled={enregistrement}
                style={{
                  ...styles.button,
                  ...styles.primary,
                  opacity: enregistrement ? 0.6 : 1,
                }}
              >
                {enregistrement ? "Enregistrement..." : "Enregistrer le paiement"}
              </button>
              <button
                type="button"
                style={{ ...styles.button, ...styles.secondary }}
                onClick={() => setAfficherFormulaire(false)}
              >
                Annuler
              </button>
            </div>
          </form>
        </div>
      )}

      <div style={{ ...styles.card, marginBottom: 18 }}>
        <h2 style={{ marginTop: 0, fontSize: 17 }}>Filtres</h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
            gap: 12,
          }}
        >
          <input
            style={styles.input}
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un client ou événement..."
          />

          <select
            style={styles.input}
            value={filtreDevise}
            onChange={(e) => setFiltreDevise(e.target.value)}
          >
            <option value="Toutes">Toutes les devises</option>
            <option value="CDF">CDF</option>
            <option value="USD">USD</option>
          </select>

          <select
            style={styles.input}
            value={filtreStatut}
            onChange={(e) => setFiltreStatut(e.target.value)}
          >
            <option value="Toutes">Tous les états de paiement</option>
            <option value="Paye">Payé intégralement</option>
            <option value="Partiel">Paiement partiel</option>
            <option value="Impayé">Non payé</option>
          </select>

          <button
            type="button"
            style={{ ...styles.button, ...styles.secondary }}
            onClick={() => void chargerDonnees()}
            disabled={chargement}
          >
            {chargement ? "Chargement..." : "Actualiser"}
          </button>
        </div>
      </div>

      <div style={styles.card}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>
          Réservations et soldes
        </h2>

        {chargement ? (
          <p>Chargement des données...</p>
        ) : reservationsFiltrees.length === 0 ? (
          <p>Aucune réservation ne correspond aux filtres.</p>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Client / Événement</th>
                  <th style={styles.th}>Date</th>
                  <th style={styles.th}>Montant total</th>
                  <th style={styles.th}>Total payé</th>
                  <th style={styles.th}>Solde restant</th>
                  <th style={styles.th}>État</th>
                  <th style={styles.th}>Action</th>
                </tr>
              </thead>
              <tbody>
                {reservationsFiltrees.map((r) => {
                  const paye = totalPaye(r);
                  const solde = soldeRestant(r);
                  const statut = solde <= 0
                    ? "Payé"
                    : paye > 0
                      ? "Partiel"
                      : "Impayé";

                  return (
                    <tr key={r.id}>
                      <td style={styles.td}>
                        <strong>{nomClient(clientsParId.get(r.client_id ?? ""))}</strong>
                        <div style={{ color: "#666", marginTop: 4 }}>
                          {r.type_evenement}
                        </div>
                      </td>
                      <td style={styles.td}>{r.date_reservation}</td>
                      <td style={styles.td}>
                        {formatMontant(r.montant_total, r.devise)}
                      </td>
                      <td style={styles.td}>
                        {formatMontant(paye, r.devise)}
                      </td>
                      <td style={styles.td}>
                        <strong>{formatMontant(solde, r.devise)}</strong>
                      </td>
                      <td style={styles.td}>
                        <span style={styles.badge}>{statut}</span>
                      </td>
                      <td style={styles.td}>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {solde > 0 && r.statut !== "annulee" && (
                            <button
                              type="button"
                              style={{ ...styles.button, ...styles.primary }}
                              onClick={() => ouvrirFormulaire(r.id)}
                            >
                              Payer
                            </button>
                          )}
                          <button
                            type="button"
                            style={{ ...styles.button, ...styles.secondary }}
                            onClick={() => {
                              setReservationChoisie(r.id);
                              setErreur("");
                              setMessage("");
                              setAfficherFormulaire(false);
                            }}
                          >
                            Historique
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
      </div>

      {reservationChoisie && !afficherFormulaire && (
        <div style={{ ...styles.card, marginTop: 18 }}>
          <div style={styles.header}>
            <h2 style={{ margin: 0, fontSize: 18 }}>Historique des paiements</h2>
            <button
              type="button"
              style={{ ...styles.button, ...styles.secondary }}
              onClick={() => setReservationChoisie("")}
            >
              Fermer
            </button>
          </div>

          <p>
            <strong>Réservation :</strong>{" "}
            {reservations.find((r) => r.id === reservationChoisie)?.type_evenement ?? "—"}
          </p>

          {paiementsActifs.length === 0 ? (
            <p>Aucun paiement enregistré pour cette réservation.</p>
          ) : (
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Date</th>
                    <th style={styles.th}>Montant</th>
                    <th style={styles.th}>Mode</th>
                    <th style={styles.th}>Référence</th>
                    <th style={styles.th}>Reçu</th>
                  </tr>
                </thead>
                <tbody>
                  {paiementsActifs.map((p) => (
                    <tr key={p.id}>
                      <td style={styles.td}>{dateLisible(p.date_paiement)}</td>
                      <td style={styles.td}>
                        {formatMontant(p.montant, p.devise)}
                      </td>
                      <td style={styles.td}>{p.mode_paiement}</td>
                      <td style={styles.td}>{p.reference || "—"}</td>
                      <td style={styles.td}>
                        <button
                          type="button"
                          style={{ ...styles.button, ...styles.primary }}
                          onClick={() => imprimerRecu(p)}
                        >
                          Imprimer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
