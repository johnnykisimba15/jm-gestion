
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { supabase } from "./lib/supabaseClient";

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
  statut: "en_attente" | "confirmee" | "annulee" | "terminee";
  description: string | null;
};

type Client = {
  id: string;
  nom: string;
  postnom: string | null;
  prenom: string | null;
  telephone: string | null;
};

type Paiement = {
  id: string;
  reservation_id: string;
  montant: number;
  devise: string;
  date_paiement: string;
};

type Depense = {
  id: string;
  reservation_id: string | null;
  libelle: string;
  montant: number;
  devise: string;
  date_depense: string;
};

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

const rouge = "#c62828";
const noir = "#171717";
const gris = "#6b7280";

const styles: Record<string, CSSProperties> = {
  page: {
    background: "#f5f5f5",
    minHeight: "100%",
    padding: 20,
    color: noir,
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 22,
  },
  titre: { margin: 0, fontSize: 25, fontWeight: 800 },
  sousTitre: { color: gris, marginTop: 7, fontSize: 13 },
  bouton: {
    border: "none",
    borderRadius: 8,
    padding: "10px 15px",
    background: rouge,
    color: "#fff",
    fontWeight: 700,
    cursor: "pointer",
  },
  grille: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(205px, 1fr))",
    gap: 14,
    marginBottom: 22,
  },
  carte: {
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: 12,
    padding: 17,
    boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
  },
  etiquette: {
    color: gris,
    fontSize: 12,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  valeur: { fontSize: 24, fontWeight: 800, marginTop: 10 },
  detail: { fontSize: 12, color: gris, marginTop: 7 },
  section: {
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: 12,
    padding: 17,
    marginBottom: 18,
    overflowX: "auto",
  },
  sectionTitre: { fontSize: 17, fontWeight: 800, margin: "0 0 15px" },
  tableau: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 650,
    fontSize: 13,
  },
  th: {
    background: "#f7f7f7",
    textAlign: "left",
    padding: 11,
    borderBottom: "1px solid #e5e5e5",
    whiteSpace: "nowrap",
  },
  td: {
    padding: 11,
    borderBottom: "1px solid #eeeeee",
    verticalAlign: "top",
  },
  badge: {
    display: "inline-block",
    padding: "5px 8px",
    borderRadius: 20,
    background: "#f3f4f6",
    fontSize: 11,
    fontWeight: 700,
  },
  message: {
    padding: 13,
    borderRadius: 8,
    background: "#fff",
    border: "1px solid #e5e5e5",
    color: gris,
    marginBottom: 15,
  },
};

function montant(valeur: number, devise: string) {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(valeur || 0) + " " + devise;
}

function dateLisible(date: string) {
  if (!date) return "—";
  const valeur = new Date(`${date.slice(0, 10)}T12:00:00`);
  return valeur.toLocaleDateString("fr-FR");
}

function heureLisible(heure: string | null) {
  return heure ? heure.slice(0, 5) : "—";
}

function nomClient(client?: Client) {
  if (!client) return "Client non renseigné";
  return [client.nom, client.postnom, client.prenom]
    .filter(Boolean)
    .join(" ");
}

function statutLisible(statut: Reservation["statut"]) {
  const valeurs: Record<Reservation["statut"], string> = {
    en_attente: "En attente",
    confirmee: "Confirmée",
    annulee: "Annulée",
    terminee: "Terminée",
  };
  return valeurs[statut] || statut;
}

export default function TableauBordReservations({
  establishmentId,
  onBack,
}: Props) {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [depenses, setDepenses] = useState<Depense[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [
        reservationsResult,
        clientsResult,
        paiementsResult,
        depensesResult,
      ] = await Promise.all([
        supabase
          .from("reservations")
          .select(
            "id, client_id, date_reservation, heure_debut, heure_fin, type_evenement, nombre_personnes, montant_total, acompte, reste_a_payer, devise, statut, description"
          )
          .eq("etablissement_id", establishmentId)
          .order("date_reservation", { ascending: true }),

        supabase
          .from("clients")
          .select("id, nom, postnom, prenom, telephone")
          .eq("etablissement_id", establishmentId),

        supabase
          .from("reservation_paiements")
          .select("id, reservation_id, montant, devise, date_paiement")
          .eq("etablissement_id", establishmentId),

        supabase
          .from("depenses")
          .select("id, reservation_id, libelle, montant, devise, date_depense")
          .eq("etablissement_id", establishmentId),
      ]);

      const probleme =
        reservationsResult.error ||
        clientsResult.error ||
        paiementsResult.error ||
        depensesResult.error;

      if (probleme) throw probleme;

      setReservations((reservationsResult.data || []) as Reservation[]);
      setClients((clientsResult.data || []) as Client[]);
      setPaiements((paiementsResult.data || []) as Paiement[]);
      setDepenses((depensesResult.data || []) as Depense[]);
    } catch (e) {
      console.error("Erreur tableau de bord Salle de fête :", e);
      setErreur(
        "Impossible de charger toutes les données. Vérifiez les droits Supabase et les tables du module."
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const aujourdHui = new Date();
  const dateAujourdhui =
    aujourdHui.getFullYear() +
    "-" +
    String(aujourdHui.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(aujourdHui.getDate()).padStart(2, "0");

  const clientsParId = useMemo(
    () => new Map(clients.map((client) => [client.id, client])),
    [clients]
  );

  const paiementsParReservation = useMemo(() => {
    const result = new Map<string, number>();

    for (const paiement of paiements) {
      const cle = paiement.reservation_id;
      result.set(cle, (result.get(cle) || 0) + Number(paiement.montant || 0));
    }

    return result;
  }, [paiements]);

  const calculerReste = useCallback(
    (reservation: Reservation) => {
      const paiementsSupplementaires =
        paiementsParReservation.get(reservation.id) || 0;

      // L'acompte enregistré dans reservations est conservé séparément.
      // Les lignes de reservation_paiements sont considérées comme des
      // paiements supplémentaires afin d'éviter de compter l'acompte deux fois.
      return Math.max(
        0,
        Number(reservation.montant_total || 0) -
          Number(reservation.acompte || 0) -
          paiementsSupplementaires
      );
    },
    [paiementsParReservation]
  );

  const reservationsActives = useMemo(
    () => reservations.filter((r) => r.statut !== "annulee"),
    [reservations]
  );

  const aVenir = useMemo(
    () =>
      reservationsActives
        .filter(
          (r) =>
            r.date_reservation >= dateAujourdhui &&
            r.statut !== "terminee"
        )
        .sort((a, b) => {
          const dateCompare = a.date_reservation.localeCompare(
            b.date_reservation
          );
          if (dateCompare !== 0) return dateCompare;
          return (a.heure_debut || "").localeCompare(b.heure_debut || "");
        }),
    [reservationsActives, dateAujourdhui]
  );

  const evenementsTermines = useMemo(
    () => reservations.filter((r) => r.statut === "terminee"),
    [reservations]
  );

  const enAttente = useMemo(
    () => reservations.filter((r) => r.statut === "en_attente"),
    [reservations]
  );

  const statistiques = useMemo(() => {
    const devises: Array<"CDF" | "USD"> = ["CDF", "USD"];

    return devises.map((devise) => {
      const duJour = reservationsActives.filter(
        (r) => r.date_reservation === dateAujourdhui && r.devise === devise
      );

      const totalReserve = reservationsActives
        .filter((r) => r.devise === devise)
        .reduce((total, r) => total + Number(r.montant_total || 0), 0);

      const acomptes = reservationsActives
        .filter((r) => r.devise === devise)
        .reduce((total, r) => total + Number(r.acompte || 0), 0);

      const paiementsSupplementaires = paiements
        .filter((p) => p.devise === devise)
        .reduce((total, p) => total + Number(p.montant || 0), 0);

      const creances = reservationsActives
        .filter((r) => r.devise === devise)
        .reduce((total, r) => total + calculerReste(r), 0);

      const depensesTotal = depenses
        .filter((d) => d.devise === devise)
        .reduce((total, d) => total + Number(d.montant || 0), 0);

      const reservationsDuJour = duJour.length;

      return {
        devise,
        reservationsDuJour,
        totalReserve,
        acomptes,
        paiementsSupplementaires,
        encaissementsEstimes: acomptes + paiementsSupplementaires,
        creances,
        depensesTotal,
        beneficeEstime: totalReserve - depensesTotal,
      };
    });
  }, [
    reservationsActives,
    paiements,
    depenses,
    dateAujourdhui,
    calculerReste,
  ]);

  const reservationsEnRetard = useMemo(
    () =>
      reservationsActives.filter(
        (r) =>
          r.date_reservation < dateAujourdhui &&
          r.statut !== "terminee" &&
          calculerReste(r) > 0
      ),
    [reservationsActives, dateAujourdhui, calculerReste]
  );

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.titre}>Tableau de bord — Salle de fête</h1>
          <div style={styles.sousTitre}>
            Vue générale des événements, réservations et finances.
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button style={styles.bouton} onClick={() => void chargerDonnees()}>
            Actualiser
          </button>
          {onBack && (
            <button
              style={{ ...styles.bouton, background: noir }}
              onClick={onBack}
            >
              Retour
            </button>
          )}
        </div>
      </div>

      {erreur && <div style={styles.message}>{erreur}</div>}

      {chargement ? (
        <div style={styles.message}>Chargement du tableau de bord…</div>
      ) : (
        <>
          <div style={styles.grille}>
            <div style={styles.carte}>
              <div style={styles.etiquette}>Réservations à venir</div>
              <div style={styles.valeur}>{aVenir.length}</div>
              <div style={styles.detail}>
                Événements planifiés à partir d'aujourd'hui
              </div>
            </div>

            <div style={styles.carte}>
              <div style={styles.etiquette}>Événements terminés</div>
              <div style={styles.valeur}>{evenementsTermines.length}</div>
              <div style={styles.detail}>Toutes périodes confondues</div>
            </div>

            <div style={styles.carte}>
              <div style={styles.etiquette}>Demandes en attente</div>
              <div style={styles.valeur}>{enAttente.length}</div>
              <div style={styles.detail}>
                Réservations non encore confirmées
              </div>
            </div>

            <div style={styles.carte}>
              <div style={styles.etiquette}>Paiements à recevoir</div>
              <div style={styles.valeur}>
                {reservationsActives.filter((r) => calculerReste(r) > 0).length}
              </div>
              <div style={styles.detail}>
                Réservations avec un solde positif
              </div>
            </div>
          </div>

          <div style={styles.grille}>
            {statistiques.map((stat) => (
              <div
                key={stat.devise}
                style={{
                  ...styles.carte,
                  borderTop: `4px solid ${rouge}`,
                }}
              >
                <div style={styles.etiquette}>
                  Indicateurs financiers — {stat.devise}
                </div>

                <div style={{ marginTop: 16 }}>
                  <div style={styles.etiquette}>Montant total réservé</div>
                  <div style={styles.valeur}>
                    {montant(stat.totalReserve, stat.devise)}
                  </div>
                </div>

                <div style={{ marginTop: 16 }}>
                  <div style={styles.etiquette}>Acomptes initiaux</div>
                  <div style={{ fontSize: 17, fontWeight: 700, marginTop: 5 }}>
                    {montant(stat.acomptes, stat.devise)}
                  </div>
                </div>

                <div style={{ marginTop: 16 }}>
                  <div style={styles.etiquette}>
                    Paiements supplémentaires enregistrés
                  </div>
                  <div style={{ fontSize: 17, fontWeight: 700, marginTop: 5 }}>
                    {montant(stat.paiementsSupplementaires, stat.devise)}
                  </div>
                </div>

                <div style={{ marginTop: 16 }}>
                  <div style={styles.etiquette}>
                    Encaissements estimés
                  </div>
                  <div style={{ fontSize: 17, fontWeight: 700, marginTop: 5 }}>
                    {montant(stat.encaissementsEstimes, stat.devise)}
                  </div>
                </div>

                <div style={{ marginTop: 16 }}>
                  <div style={styles.etiquette}>Reste à recevoir</div>
                  <div style={{ fontSize: 17, fontWeight: 700, marginTop: 5 }}>
                    {montant(stat.creances, stat.devise)}
                  </div>
                </div>

                <div style={{ marginTop: 16 }}>
                  <div style={styles.etiquette}>Dépenses enregistrées</div>
                  <div style={{ fontSize: 17, fontWeight: 700, marginTop: 5 }}>
                    {montant(stat.depensesTotal, stat.devise)}
                  </div>
                </div>

                <div style={{ marginTop: 16 }}>
                  <div style={styles.etiquette}>
                    Résultat estimatif avant autres charges
                  </div>
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 800,
                      marginTop: 5,
                      color:
                        stat.beneficeEstime >= 0 ? "#15803d" : rouge,
                    }}
                  >
                    {montant(stat.beneficeEstime, stat.devise)}
                  </div>
                </div>

                <div style={styles.detail}>
                  Réservations prévues aujourd'hui : {stat.reservationsDuJour}
                </div>
              </div>
            ))}
          </div>

          <div style={styles.section}>
            <h2 style={styles.sectionTitre}>
              Prochains événements ({aVenir.length})
            </h2>

            {aVenir.length === 0 ? (
              <p style={{ color: gris }}>Aucun événement à venir.</p>
            ) : (
              <table style={styles.tableau}>
                <thead>
                  <tr>
                    <th style={styles.th}>Date</th>
                    <th style={styles.th}>Heure</th>
                    <th style={styles.th}>Client</th>
                    <th style={styles.th}>Événement</th>
                    <th style={styles.th}>Participants</th>
                    <th style={styles.th}>Montant total</th>
                    <th style={styles.th}>Solde restant</th>
                    <th style={styles.th}>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {aVenir.slice(0, 10).map((reservation) => (
                    <tr key={reservation.id}>
                      <td style={styles.td}>
                        {dateLisible(reservation.date_reservation)}
                      </td>
                      <td style={styles.td}>
                        {heureLisible(reservation.heure_debut)}
                        {" – "}
                        {heureLisible(reservation.heure_fin)}
                      </td>
                      <td style={styles.td}>
                        {nomClient(
                          reservation.client_id
                            ? clientsParId.get(reservation.client_id)
                            : undefined
                        )}
                      </td>
                      <td style={styles.td}>{reservation.type_evenement}</td>
                      <td style={styles.td}>
                        {reservation.nombre_personnes ?? "—"}
                      </td>
                      <td style={styles.td}>
                        {montant(
                          Number(reservation.montant_total || 0),
                          reservation.devise
                        )}
                      </td>
                      <td style={styles.td}>
                        {montant(
                          calculerReste(reservation),
                          reservation.devise
                        )}
                      </td>
                      <td style={styles.td}>
                        <span style={styles.badge}>
                          {statutLisible(reservation.statut)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div style={styles.section}>
            <h2 style={styles.sectionTitre}>
              Réservations passées avec un solde à vérifier (
              {reservationsEnRetard.length})
            </h2>

            {reservationsEnRetard.length === 0 ? (
              <p style={{ color: gris }}>
                Aucune réservation passée avec un solde restant détecté.
              </p>
            ) : (
              <table style={styles.tableau}>
                <thead>
                  <tr>
                    <th style={styles.th}>Date de l'événement</th>
                    <th style={styles.th}>Client</th>
                    <th style={styles.th}>Événement</th>
                    <th style={styles.th}>Montant total</th>
                    <th style={styles.th}>Solde restant</th>
                    <th style={styles.th}>Statut</th>
                  </tr>
                </thead>
                <tbody>
                  {reservationsEnRetard.map((reservation) => (
                    <tr key={reservation.id}>
                      <td style={styles.td}>
                        {dateLisible(reservation.date_reservation)}
                      </td>
                      <td style={styles.td}>
                        {nomClient(
                          reservation.client_id
                            ? clientsParId.get(reservation.client_id)
                            : undefined
                        )}
                      </td>
                      <td style={styles.td}>{reservation.type_evenement}</td>
                      <td style={styles.td}>
                        {montant(
                          Number(reservation.montant_total || 0),
                          reservation.devise
                        )}
                      </td>
                      <td style={styles.td}>
                        {montant(
                          calculerReste(reservation),
                          reservation.devise
                        )}
                      </td>
                      <td style={styles.td}>
                        {statutLisible(reservation.statut)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div style={{ ...styles.message, fontSize: 12 }}>
            <strong>Important :</strong> les montants sont calculés à partir
            des données enregistrées. Le résultat affiché est une estimation,
            pas un bilan comptable certifié. Les paiements de la table
            « reservation_paiements » sont traités ici comme des paiements
            supplémentaires à l'acompte initial de la réservation.
          </div>
        </>
      )}
    </div>
  );
}
