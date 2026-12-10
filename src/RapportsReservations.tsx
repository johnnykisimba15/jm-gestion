import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { supabase } from "./lib/supabaseClient";

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

type Devise = "CDF" | "USD";

type Reservation = {
  id: string;
  client_id: string | null;
  date_reservation: string;
  type_evenement: string;
  montant_total: number;
  acompte: number;
  reste_a_payer: number;
  devise: Devise;
  statut: string;
};

type Client = {
  id: string;
  nom: string;
  postnom?: string | null;
  prenom?: string | null;
};

type Paiement = {
  id: string;
  reservation_id: string;
  montant: number;
  devise: Devise;
  date_paiement: string;
};

type Depense = {
  id: string;
  reservation_id: string | null;
  libelle: string;
  categorie: string | null;
  montant: number;
  devise: Devise;
  date_depense: string;
};

const ROUGE = "#dc2626";

const styles: Record<string, CSSProperties> = {
  page: {
    padding: 24,
    minHeight: "100%",
    background: "#f5f5f5",
    color: "#171717",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 14,
    marginBottom: 24,
  },
  title: { margin: 0, fontSize: 26, fontWeight: 800 },
  muted: { color: "#737373", fontSize: 13 },
  card: {
    padding: 18,
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: 12,
    marginBottom: 20,
    minWidth: 0,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(210px,1fr))",
    gap: 15,
  },
  label: {
    display: "block",
    fontWeight: 700,
    fontSize: 13,
    marginBottom: 7,
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: 11,
    border: "1px solid #d4d4d4",
    borderRadius: 8,
    background: "#fff",
    color: "#171717",
  },
  button: {
    padding: "11px 15px",
    border: "none",
    borderRadius: 8,
    background: ROUGE,
    color: "#fff",
    fontWeight: 700,
    cursor: "pointer",
  },
  secondary: {
    padding: "10px 14px",
    border: "1px solid #d4d4d4",
    borderRadius: 8,
    background: "#fff",
    color: "#171717",
    fontWeight: 600,
    cursor: "pointer",
  },
  statLabel: { fontSize: 13, color: "#737373", marginBottom: 9 },
  statValue: {
    fontSize: 23,
    fontWeight: 800,
    overflowWrap: "anywhere",
  },
  tableWrap: { overflowX: "auto" },
  table: { width: "100%", minWidth: 720, borderCollapse: "collapse" },
  th: {
    padding: 12,
    background: "#171717",
    color: "#fff",
    textAlign: "left",
    fontSize: 12,
    whiteSpace: "nowrap",
  },
  td: {
    padding: 12,
    borderBottom: "1px solid #e5e5e5",
    fontSize: 13,
    verticalAlign: "top",
  },
  error: {
    padding: 12,
    background: "#fef2f2",
    border: "1px solid #fecaca",
    borderRadius: 8,
    color: "#991b1b",
    marginBottom: 16,
  },
  success: {
    padding: 12,
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    borderRadius: 8,
    color: "#166534",
    marginBottom: 16,
  },
};

function formatMontant(montant: number, devise: Devise) {
  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(montant)} ${devise}`;
}

function formatDate(value: string) {
  if (!value) return "—";
  const date = new Date(
    value.length === 10 ? `${value}T12:00:00` : value
  );
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("fr-FR");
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

function dansPeriode(date: string, debut: string, fin: string) {
  const jour = date.slice(0, 10);
  return (!debut || jour >= debut) && (!fin || jour <= fin);
}

export default function RapportsReservations({
  establishmentId,
  onBack,
}: Props) {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [depenses, setDepenses] = useState<Depense[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");
  const [recherche, setRecherche] = useState("");
  const [deviseFiltre, setDeviseFiltre] = useState("");

  const chargerDonnees = useCallback(async () => {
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
        depensesRes,
      ] = await Promise.all([
        supabase
          .from("reservations")
          .select(
            "id,client_id,date_reservation,type_evenement,montant_total,acompte,reste_a_payer,devise,statut"
          )
          .eq("etablissement_id", establishmentId)
          .order("date_reservation", { ascending: false }),
        supabase
          .from("clients")
          .select("id,nom,postnom,prenom")
          .eq("etablissement_id", establishmentId),
        supabase
          .from("reservation_paiements")
          .select("id,reservation_id,montant,devise,date_paiement")
          .eq("etablissement_id", establishmentId),
        supabase
          .from("depenses")
          .select("id,reservation_id,libelle,categorie,montant,devise,date_depense")
          .eq("etablissement_id", establishmentId),
      ]);

      if (reservationsRes.error) throw reservationsRes.error;
      if (clientsRes.error) throw clientsRes.error;
      if (paiementsRes.error) throw paiementsRes.error;
      if (depensesRes.error) throw depensesRes.error;

      setReservations((reservationsRes.data ?? []) as Reservation[]);
      setClients((clientsRes.data ?? []) as Client[]);
      setPaiements((paiementsRes.data ?? []) as Paiement[]);
      setDepenses((depensesRes.data ?? []) as Depense[]);
    } catch (e) {
      console.error("Chargement des rapports de la salle de fête :", e);
      setErreur(
        "Impossible de charger les rapports. Vérifiez la connexion Supabase et les autorisations."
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

  const reservationsParId = useMemo(
    () => new Map(reservations.map((reservation) => [reservation.id, reservation])),
    [reservations]
  );

  const reservationsPeriode = useMemo(
    () =>
      reservations.filter((reservation) =>
        dansPeriode(reservation.date_reservation, dateDebut, dateFin)
      ),
    [reservations, dateDebut, dateFin]
  );

  const reservationsAffichees = useMemo(() => {
    const q = recherche.trim().toLowerCase();

    return reservationsPeriode.filter((reservation) => {
      const client = reservation.client_id
        ? clientsParId.get(reservation.client_id)
        : undefined;

      const texte = [
        reservation.type_evenement,
        nomClient(client),
        reservation.statut,
      ]
        .join(" ")
        .toLowerCase();

      return (
        (!q || texte.includes(q)) &&
        (!deviseFiltre || reservation.devise === deviseFiltre)
      );
    });
  }, [
    reservationsPeriode,
    recherche,
    deviseFiltre,
    clientsParId,
  ]);

  const paiementsPeriode = useMemo(
    () =>
      paiements.filter((paiement) =>
        dansPeriode(paiement.date_paiement, dateDebut, dateFin)
      ),
    [paiements, dateDebut, dateFin]
  );

  const depensesPeriode = useMemo(
    () =>
      depenses.filter((depense) =>
        dansPeriode(depense.date_depense, dateDebut, dateFin)
      ),
    [depenses, dateDebut, dateFin]
  );

  const stats = useMemo(() => {
    const resultat = {
      CDF: {
        chiffreAffaires: 0,
        acompteInitial: 0,
        paiements: 0,
        encaissements: 0,
        reste: 0,
        depenses: 0,
        beneficeEstime: 0,
        reservations: 0,
      },
      USD: {
        chiffreAffaires: 0,
        acompteInitial: 0,
        paiements: 0,
        encaissements: 0,
        reste: 0,
        depenses: 0,
        beneficeEstime: 0,
        reservations: 0,
      },
    };

    for (const reservation of reservationsPeriode) {
      if (reservation.statut === "annulee") continue;

      const devise = reservation.devise;
      const total = Number(reservation.montant_total || 0);
      const acompte = Number(reservation.acompte || 0);

      const paiementsSupplementaires = paiements
        .filter(
          (p) =>
            p.reservation_id === reservation.id &&
            p.devise === devise &&
            dansPeriode(p.date_paiement, dateDebut, dateFin)
        )
        .reduce((sum, p) => sum + Number(p.montant || 0), 0);

      resultat[devise].chiffreAffaires += total;
      resultat[devise].acompteInitial += acompte;
      resultat[devise].paiements += paiementsSupplementaires;
      resultat[devise].encaissements += acompte + paiementsSupplementaires;
      resultat[devise].reste += Math.max(
        0,
        total - acompte -
          paiements
            .filter(
              (p) =>
                p.reservation_id === reservation.id &&
                p.devise === devise
            )
            .reduce((sum, p) => sum + Number(p.montant || 0), 0)
      );
      resultat[devise].reservations += 1;
    }

    for (const paiement of paiementsPeriode) {
      const reservation = reservationsParId.get(paiement.reservation_id);
      if (!reservation || reservation.statut === "annulee") continue;

      // Un paiement ne doit pas être compté pour un événement
      // qui n'appartient pas à l'établissement sélectionné.
      if (reservation.devise !== paiement.devise) continue;
    }

    for (const depense of depensesPeriode) {
      resultat[depense.devise].depenses += Number(depense.montant || 0);
    }

    for (const devise of ["CDF", "USD"] as const) {
      resultat[devise].beneficeEstime =
        resultat[devise].chiffreAffaires - resultat[devise].depenses;
    }

    return resultat;
  }, [
    reservationsPeriode,
    paiements,
    paiementsPeriode,
    depensesPeriode,
    reservationsParId,
    dateDebut,
    dateFin,
  ]);

  const depensesAffichees = useMemo(() => {
    return depensesPeriode.filter(
      (depense) => !deviseFiltre || depense.devise === deviseFiltre
    );
  }, [depensesPeriode, deviseFiltre]);

  const paiementsAffiches = useMemo(() => {
    return paiementsPeriode.filter(
      (paiement) => !deviseFiltre || paiement.devise === deviseFiltre
    );
  }, [paiementsPeriode, deviseFiltre]);

  function imprimerRapport() {
    const lignesReservations = reservationsAffichees
      .map((reservation) => {
        const client = reservation.client_id
          ? clientsParId.get(reservation.client_id)
          : undefined;

        const montant = Number(reservation.montant_total || 0);
        const acompte = Number(reservation.acompte || 0);

        const paiementsEnregistres = paiements
          .filter(
            (p) =>
              p.reservation_id === reservation.id &&
              p.devise === reservation.devise
          )
          .reduce((sum, p) => sum + Number(p.montant || 0), 0);

        const reste = Math.max(0, montant - acompte - paiementsEnregistres);

        return `<tr>
          <td>${echapper(formatDate(reservation.date_reservation))}</td>
          <td>${echapper(reservation.type_evenement)}</td>
          <td>${echapper(nomClient(client))}</td>
          <td>${echapper(reservation.statut)}</td>
          <td>${echapper(formatMontant(montant, reservation.devise))}</td>
          <td>${echapper(formatMontant(acompte + paiementsEnregistres, reservation.devise))}</td>
          <td>${echapper(formatMontant(reste, reservation.devise))}</td>
        </tr>`;
      })
      .join("");

    const lignesDepenses = depensesAffichees
      .map(
        (depense) => `<tr>
          <td>${echapper(formatDate(depense.date_depense))}</td>
          <td>${echapper(depense.libelle)}</td>
          <td>${echapper(depense.categorie || "Autre")}</td>
          <td>${echapper(formatMontant(Number(depense.montant), depense.devise))}</td>
        </tr>`
      )
      .join("");

    const lignesPaiements = paiementsAffiches
      .map((paiement) => {
        const reservation = reservationsParId.get(paiement.reservation_id);
        const client = reservation?.client_id
          ? clientsParId.get(reservation.client_id)
          : undefined;

        return `<tr>
          <td>${echapper(formatDate(paiement.date_paiement))}</td>
          <td>${echapper(reservation?.type_evenement || "Réservation")}</td>
          <td>${echapper(nomClient(client))}</td>
          <td>${echapper(formatMontant(Number(paiement.montant), paiement.devise))}</td>
        </tr>`;
      })
      .join("");

    const fenetre = window.open("", "_blank", "width=1100,height=800");

    if (!fenetre) {
      setErreur("Autorisez les fenêtres pop-up pour imprimer le rapport.");
      return;
    }

    fenetre.document.write(`
      <!doctype html>
      <html lang="fr">
      <head>
        <meta charset="utf-8">
        <title>Rapport financier — Salle de fête</title>
        <style>
          body{font-family:Arial,sans-serif;color:#171717;padding:24px}
          h1{color:#dc2626}
          h2{margin-top:30px}
          table{width:100%;border-collapse:collapse;margin-top:12px}
          th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:11px}
          th{background:#171717;color:white}
          .stats{margin:20px 0;padding:12px;border:1px solid #ddd}
          @media print{button{display:none}}
        </style>
      </head>
      <body>
        <h1>JM GESTION — Rapport financier de la salle de fête</h1>
        <p>Période : ${echapper(dateDebut || "Début non précisé")} au ${echapper(dateFin || "Fin non précisée")}</p>
        <p>Imprimé le ${echapper(new Date().toLocaleString("fr-FR"))}</p>

        <div class="stats">
          <h2>Résumé financier</h2>
          <p>Chiffre d'affaires CDF : ${echapper(formatMontant(stats.CDF.chiffreAffaires, "CDF"))}</p>
          <p>Encaissements CDF estimés : ${echapper(formatMontant(stats.CDF.encaissements, "CDF"))}</p>
          <p>Reste à recevoir CDF : ${echapper(formatMontant(stats.CDF.reste, "CDF"))}</p>
          <p>Dépenses CDF : ${echapper(formatMontant(stats.CDF.depenses, "CDF"))}</p>
          <p>Bénéfice estimé CDF : ${echapper(formatMontant(stats.CDF.beneficeEstime, "CDF"))}</p>
          <hr>
          <p>Chiffre d'affaires USD : ${echapper(formatMontant(stats.USD.chiffreAffaires, "USD"))}</p>
          <p>Encaissements USD estimés : ${echapper(formatMontant(stats.USD.encaissements, "USD"))}</p>
          <p>Reste à recevoir USD : ${echapper(formatMontant(stats.USD.reste, "USD"))}</p>
          <p>Dépenses USD : ${echapper(formatMontant(stats.USD.depenses, "USD"))}</p>
          <p>Bénéfice estimé USD : ${echapper(formatMontant(stats.USD.beneficeEstime, "USD"))}</p>
        </div>

        <h2>Réservations de la période</h2>
        <table>
          <thead><tr>
            <th>Date</th><th>Événement</th><th>Client</th><th>Statut</th>
            <th>Montant</th><th>Encaissé estimé</th><th>Reste</th>
          </tr></thead>
          <tbody>${lignesReservations || "<tr><td colspan='7'>Aucune réservation</td></tr>"}</tbody>
        </table>

        <h2>Paiements enregistrés pendant la période</h2>
        <table>
          <thead><tr><th>Date</th><th>Événement</th><th>Client</th><th>Montant</th></tr></thead>
          <tbody>${lignesPaiements || "<tr><td colspan='4'>Aucun paiement</td></tr>"}</tbody>
        </table>

        <h2>Dépenses enregistrées pendant la période</h2>
        <table>
          <thead><tr><th>Date</th><th>Libellé</th><th>Catégorie</th><th>Montant</th></tr></thead>
          <tbody>${lignesDepenses || "<tr><td colspan='4'>Aucune dépense</td></tr>"}</tbody>
        </table>

        <script>window.onload=()=>window.print();</script>
      </body>
      </html>
    `);

    fenetre.document.close();
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Rapports financiers</h1>
          <p style={styles.muted}>
            Salle de fête · Réservations, encaissements, dépenses et soldes
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            style={styles.secondary}
            onClick={() => void chargerDonnees()}
          >
            Actualiser
          </button>
          <button
            type="button"
            style={styles.button}
            onClick={imprimerRapport}
          >
            Imprimer le rapport
          </button>
          {onBack && (
            <button
              type="button"
              style={styles.secondary}
              onClick={onBack}
            >
              Retour
            </button>
          )}
        </div>
      </div>

      {erreur && <div style={styles.error}>{erreur}</div>}
      {message && <div style={styles.success}>{message}</div>}

      <section style={styles.card}>
        <h2 style={{ marginTop: 0 }}>Filtres du rapport</h2>

        <div style={styles.grid}>
          <div>
            <label style={styles.label}>Date de début</label>
            <input
              style={styles.input}
              type="date"
              value={dateDebut}
              onChange={(e) => setDateDebut(e.target.value)}
            />
          </div>
          <div>
            <label style={styles.label}>Date de fin</label>
            <input
              style={styles.input}
              type="date"
              value={dateFin}
              onChange={(e) => setDateFin(e.target.value)}
            />
          </div>
          <div>
            <label style={styles.label}>Devise</label>
            <select
              style={styles.input}
              value={deviseFiltre}
              onChange={(e) => setDeviseFiltre(e.target.value)}
            >
              <option value="">CDF et USD</option>
              <option value="CDF">CDF seulement</option>
              <option value="USD">USD seulement</option>
            </select>
          </div>
          <div>
            <label style={styles.label}>Recherche événement / client</label>
            <input
              style={styles.input}
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Nom du client, type d'événement..."
            />
          </div>
        </div>

        <button
          type="button"
          style={{ ...styles.secondary, marginTop: 15 }}
          onClick={() => {
            setDateDebut("");
            setDateFin("");
            setRecherche("");
            setDeviseFiltre("");
            setMessage("");
          }}
        >
          Réinitialiser les filtres
        </button>
      </section>

      {chargement ? (
        <section style={styles.card}>Chargement des données financières...</section>
      ) : (
        <>
          <div style={styles.grid}>
            <section style={styles.card}>
              <div style={styles.statLabel}>Chiffre d'affaires réservé · CDF</div>
              <div style={styles.statValue}>
                {formatMontant(stats.CDF.chiffreAffaires, "CDF")}
              </div>
            </section>

            <section style={styles.card}>
              <div style={styles.statLabel}>Chiffre d'affaires réservé · USD</div>
              <div style={styles.statValue}>
                {formatMontant(stats.USD.chiffreAffaires, "USD")}
              </div>
            </section>

            <section style={styles.card}>
              <div style={styles.statLabel}>Encaissements estimés · CDF</div>
              <div style={styles.statValue}>
                {formatMontant(stats.CDF.encaissements, "CDF")}
              </div>
            </section>

            <section style={styles.card}>
              <div style={styles.statLabel}>Encaissements estimés · USD</div>
              <div style={styles.statValue}>
                {formatMontant(stats.USD.encaissements, "USD")}
              </div>
            </section>

            <section style={styles.card}>
              <div style={styles.statLabel}>Solde à recevoir · CDF</div>
              <div style={styles.statValue}>
                {formatMontant(stats.CDF.reste, "CDF")}
              </div>
            </section>

            <section style={styles.card}>
              <div style={styles.statLabel}>Solde à recevoir · USD</div>
              <div style={styles.statValue}>
                {formatMontant(stats.USD.reste, "USD")}
              </div>
            </section>

            <section style={styles.card}>
              <div style={styles.statLabel}>Dépenses · CDF</div>
              <div style={styles.statValue}>
                {formatMontant(stats.CDF.depenses, "CDF")}
              </div>
            </section>

            <section style={styles.card}>
              <div style={styles.statLabel}>Dépenses · USD</div>
              <div style={styles.statValue}>
                {formatMontant(stats.USD.depenses, "USD")}
              </div>
            </section>

            <section style={styles.card}>
              <div style={styles.statLabel}>Bénéfice estimé · CDF</div>
              <div style={styles.statValue}>
                {formatMontant(stats.CDF.beneficeEstime, "CDF")}
              </div>
            </section>

            <section style={styles.card}>
              <div style={styles.statLabel}>Bénéfice estimé · USD</div>
              <div style={styles.statValue}>
                {formatMontant(stats.USD.beneficeEstime, "USD")}
              </div>
            </section>
          </div>

          <section style={styles.card}>
            <h2 style={{ marginTop: 0 }}>Réservations et soldes</h2>
            <p style={styles.muted}>
              {reservationsAffichees.length} réservation(s) correspondant aux filtres.
            </p>

            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Date</th>
                    <th style={styles.th}>Événement</th>
                    <th style={styles.th}>Client</th>
                    <th style={styles.th}>Statut</th>
                    <th style={styles.th}>Montant total</th>
                    <th style={styles.th}>Encaissé estimé</th>
                    <th style={styles.th}>Reste à recevoir</th>
                  </tr>
                </thead>
                <tbody>
                  {reservationsAffichees.length === 0 ? (
                    <tr>
                      <td style={styles.td} colSpan={7}>
                        Aucune réservation pour ces filtres.
                      </td>
                    </tr>
                  ) : (
                    reservationsAffichees.map((reservation) => {
                      const client = reservation.client_id
                        ? clientsParId.get(reservation.client_id)
                        : undefined;

                      const total = Number(reservation.montant_total || 0);
                      const acompte = Number(reservation.acompte || 0);
                      const totalPaiements = paiements
                        .filter(
                          (p) =>
                            p.reservation_id === reservation.id &&
                            p.devise === reservation.devise
                        )
                        .reduce(
                          (sum, p) => sum + Number(p.montant || 0),
                          0
                        );

                      const encaisse = acompte + totalPaiements;
                      const reste = Math.max(0, total - encaisse);

                      return (
                        <tr key={reservation.id}>
                          <td style={styles.td}>
                            {formatDate(reservation.date_reservation)}
                          </td>
                          <td style={styles.td}>
                            <strong>{reservation.type_evenement}</strong>
                          </td>
                          <td style={styles.td}>{nomClient(client)}</td>
                          <td style={styles.td}>{reservation.statut}</td>
                          <td style={styles.td}>
                            {formatMontant(total, reservation.devise)}
                          </td>
                          <td style={styles.td}>
                            {formatMontant(encaisse, reservation.devise)}
                          </td>
                          <td style={{ ...styles.td, fontWeight: 700 }}>
                            {formatMontant(reste, reservation.devise)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section style={styles.card}>
            <h2 style={{ marginTop: 0 }}>Dépenses de la période</h2>
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Date</th>
                    <th style={styles.th}>Libellé</th>
                    <th style={styles.th}>Catégorie</th>
                    <th style={styles.th}>Événement</th>
                    <th style={styles.th}>Montant</th>
                  </tr>
                </thead>
                <tbody>
                  {depensesAffichees.length === 0 ? (
                    <tr>
                      <td style={styles.td} colSpan={5}>
                        Aucune dépense pour cette période.
                      </td>
                    </tr>
                  ) : (
                    depensesAffichees.map((depense) => {
                      const reservation = depense.reservation_id
                        ? reservationsParId.get(depense.reservation_id)
                        : undefined;

                      return (
                        <tr key={depense.id}>
                          <td style={styles.td}>
                            {formatDate(depense.date_depense)}
                          </td>
                          <td style={styles.td}>{depense.libelle}</td>
                          <td style={styles.td}>{depense.categorie || "Autre"}</td>
                          <td style={styles.td}>
                            {reservation?.type_evenement || "Dépense générale"}
                          </td>
                          <td style={{ ...styles.td, fontWeight: 700 }}>
                            {formatMontant(Number(depense.montant), depense.devise)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section style={styles.card}>
            <h2 style={{ marginTop: 0 }}>Paiements reçus pendant la période</h2>
            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Date de paiement</th>
                    <th style={styles.th}>Événement</th>
                    <th style={styles.th}>Client</th>
                    <th style={styles.th}>Montant reçu</th>
                  </tr>
                </thead>
                <tbody>
                  {paiementsAffiches.length === 0 ? (
                    <tr>
                      <td style={styles.td} colSpan={4}>
                        Aucun paiement enregistré pendant cette période.
                      </td>
                    </tr>
                  ) : (
                    paiementsAffiches.map((paiement) => {
                      const reservation = reservationsParId.get(
                        paiement.reservation_id
                      );
                      const client = reservation?.client_id
                        ? clientsParId.get(reservation.client_id)
                        : undefined;

                      return (
                        <tr key={paiement.id}>
                          <td style={styles.td}>
                            {formatDate(paiement.date_paiement)}
                          </td>
                          <td style={styles.td}>
                            {reservation?.type_evenement || "Réservation"}
                          </td>
                          <td style={styles.td}>{nomClient(client)}</td>
                          <td style={{ ...styles.td, fontWeight: 700 }}>
                            {formatMontant(Number(paiement.montant), paiement.devise)}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}