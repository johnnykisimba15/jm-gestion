
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

type ReservationStatut =
  | "en_attente"
  | "confirmee"
  | "annulee"
  | "terminee";

type Devise = "CDF" | "USD";

interface Client {
  id: string;
  nom: string;
  postnom: string | null;
  prenom: string | null;
  telephone: string | null;
  email: string | null;
  actif: boolean;
}

interface Reservation {
  id: string;
  etablissement_id: string;
  client_id: string | null;
  date_reservation: string;
  heure_debut: string | null;
  heure_fin: string | null;
  type_evenement: string;
  nombre_personnes: number | null;
  montant_total: number;
  acompte: number;
  reste_a_payer: number;
  devise: Devise;
  statut: ReservationStatut;
  description: string | null;
  created_at: string;
  client?: Client | null;
}

interface Props {
  establishmentId: string;
  onBack?: () => void;
}

interface Formulaire {
  client_id: string;
  date_reservation: string;
  heure_debut: string;
  heure_fin: string;
  type_evenement: string;
  nombre_personnes: string;
  montant_total: string;
  acompte: string;
  devise: Devise;
  statut: ReservationStatut;
  description: string;
}

const FORMULAIRE_INITIAL: Formulaire = {
  client_id: "",
  date_reservation: new Date().toLocaleDateString("en-CA"),
  heure_debut: "08:00",
  heure_fin: "18:00",
  type_evenement: "Mariage",
  nombre_personnes: "",
  montant_total: "",
  acompte: "0",
  devise: "USD",
  statut: "en_attente",
  description: "",
};

const STATUTS: { value: ReservationStatut; label: string }[] = [
  { value: "en_attente", label: "En attente" },
  { value: "confirmee", label: "Confirmée" },
  { value: "annulee", label: "Annulée" },
  { value: "terminee", label: "Terminée" },
];

const TYPES_EVENEMENT = [
  "Mariage",
  "Anniversaire",
  "Réunion",
  "Conférence",
  "Fête familiale",
  "Cérémonie",
  "Autre",
];

const couleurs: Record<string, string> = {
  en_attente: "#b45309",
  confirmee: "#15803d",
  annulee: "#b91c1c",
  terminee: "#525252",
};

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100%",
    padding: "24px",
    background: "#f5f5f5",
    color: "#171717",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "16px",
    marginBottom: "24px",
  },
  title: { margin: 0, fontSize: "26px", fontWeight: 800 },
  subtitle: { margin: "8px 0 0", color: "#737373", fontSize: "14px" },
  button: {
    border: 0,
    borderRadius: "8px",
    padding: "11px 16px",
    background: "#b91c1c",
    color: "#fff",
    fontWeight: 700,
    cursor: "pointer",
  },
  secondaryButton: {
    border: "1px solid #d4d4d4",
    borderRadius: "8px",
    padding: "10px 14px",
    background: "#fff",
    color: "#262626",
    fontWeight: 600,
    cursor: "pointer",
  },
  cards: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
    gap: "14px",
    marginBottom: "20px",
  },
  card: {
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: "12px",
    padding: "18px",
  },
  cardLabel: { color: "#737373", fontSize: "13px", marginBottom: "8px" },
  cardValue: { fontSize: "25px", fontWeight: 800 },
  panel: {
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: "12px",
    padding: "18px",
    marginBottom: "18px",
  },
  filters: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "12px",
    marginBottom: "16px",
  },
  label: {
    display: "block",
    fontSize: "13px",
    fontWeight: 700,
    marginBottom: "6px",
  },
  input: {
    width: "100%",
    minWidth: 0,
    boxSizing: "border-box",
    border: "1px solid #d4d4d4",
    borderRadius: "8px",
    padding: "11px",
    background: "#fff",
    color: "#171717",
    fontSize: "14px",
  },
  tableWrap: { overflowX: "auto", width: "100%" },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "900px",
    fontSize: "13px",
  },
  th: {
    padding: "12px",
    background: "#f5f5f5",
    borderBottom: "1px solid #e5e5e5",
    textAlign: "left",
    whiteSpace: "nowrap",
  },
  td: {
    padding: "12px",
    borderBottom: "1px solid #eeeeee",
    verticalAlign: "top",
  },
  badge: {
    display: "inline-block",
    borderRadius: "20px",
    padding: "5px 9px",
    fontSize: "11px",
    fontWeight: 800,
    whiteSpace: "nowrap",
  },
  error: {
    background: "#fef2f2",
    color: "#991b1b",
    padding: "12px",
    borderRadius: "8px",
    marginBottom: "16px",
  },
  success: {
    background: "#f0fdf4",
    color: "#166534",
    padding: "12px",
    borderRadius: "8px",
    marginBottom: "16px",
  },
  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 1000,
    background: "rgba(0,0,0,0.55)",
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "center",
    overflowY: "auto",
    padding: "24px 12px",
  },
  modal: {
    width: "100%",
    maxWidth: "760px",
    background: "#fff",
    borderRadius: "14px",
    padding: "22px",
    boxSizing: "border-box",
    margin: "auto",
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "14px",
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: "8px",
    alignItems: "center",
  },
};

function montant(valeur: number, devise: Devise): string {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(Number(valeur) || 0) + ` ${devise}`;
}

function nomClient(client?: Client | null): string {
  if (!client) return "Client non renseigné";
  return [client.nom, client.postnom, client.prenom]
    .filter(Boolean)
    .join(" ");
}

function dateLocale(date: string): string {
  if (!date) return "—";
  const [annee, mois, jour] = date.slice(0, 10).split("-");
  return `${jour}/${mois}/${annee}`;
}

function erreurSupabase(erreur: unknown): string {
  if (
    typeof erreur === "object" &&
    erreur !== null &&
    "message" in erreur
  ) {
    return String((erreur as { message: unknown }).message);
  }
  return "Une erreur inattendue est survenue.";
}

export default function Reservations({
  establishmentId,
  onBack,
}: Props) {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtreStatut, setFiltreStatut] = useState("tous");
  const [filtreDevise, setFiltreDevise] = useState("toutes");
  const [filtreDate, setFiltreDate] = useState("");
  const [modalOuvert, setModalOuvert] = useState(false);
  const [reservationModifiee, setReservationModifiee] =
    useState<Reservation | null>(null);
  const [form, setForm] = useState<Formulaire>(FORMULAIRE_INITIAL);

  const charger = useCallback(async () => {
    if (!establishmentId) {
      setErreur("L'identifiant de l'établissement est manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [resultatClients, resultatReservations] = await Promise.all([
        supabase
          .from("clients")
          .select(
            "id, nom, postnom, prenom, telephone, email, actif"
          )
          .eq("etablissement_id", establishmentId)
          .eq("actif", true)
          .order("nom", { ascending: true }),

        supabase
          .from("reservations")
          .select("*")
          .eq("etablissement_id", establishmentId)
          .order("date_reservation", { ascending: false })
          .order("created_at", { ascending: false }),
      ]);

      if (resultatClients.error) throw resultatClients.error;
      if (resultatReservations.error) throw resultatReservations.error;

      const listeClients = (resultatClients.data ?? []) as Client[];
      const listeReservations = (resultatReservations.data ?? []) as Reservation[];

      const clientsParId = new Map(
        listeClients.map((client) => [client.id, client])
      );

      setClients(listeClients);
      setReservations(
        listeReservations.map((reservation) => ({
          ...reservation,
          montant_total: Number(reservation.montant_total) || 0,
          acompte: Number(reservation.acompte) || 0,
          reste_a_payer: Number(reservation.reste_a_payer) || 0,
          client: reservation.client_id
            ? clientsParId.get(reservation.client_id) ?? null
            : null,
        }))
      );
    } catch (e) {
      setErreur(
        "Impossible de charger les données. Vérifie la connexion, l'identifiant de l'établissement et les droits Supabase. Détail : " +
          erreurSupabase(e)
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const reservationsFiltrees = useMemo(() => {
    const terme = recherche.trim().toLowerCase();

    return reservations.filter((reservation) => {
      const client = reservation.client;
      const texteClient = client ? nomClient(client) : "";
      const telephone = client?.telephone ?? "";

      const correspondRecherche =
        !terme ||
        [
          texteClient,
          telephone,
          reservation.type_evenement,
          reservation.description ?? "",
          reservation.statut,
        ].some((valeur) => valeur.toLowerCase().includes(terme));

      const correspondStatut =
        filtreStatut === "tous" || reservation.statut === filtreStatut;

      const correspondDevise =
        filtreDevise === "toutes" || reservation.devise === filtreDevise;

      const correspondDate =
        !filtreDate || reservation.date_reservation === filtreDate;

      return (
        correspondRecherche &&
        correspondStatut &&
        correspondDevise &&
        correspondDate
      );
    });
  }, [
    reservations,
    recherche,
    filtreStatut,
    filtreDevise,
    filtreDate,
  ]);

  const statistiques = useMemo(() => {
    const actives = reservations.filter(
      (r) => r.statut !== "annulee"
    );

    const total = reservations.length;
    const enAttente = reservations.filter(
      (r) => r.statut === "en_attente"
    ).length;
    const confirmees = reservations.filter(
      (r) => r.statut === "confirmee"
    ).length;

    const totalCDF = actives
      .filter((r) => r.devise === "CDF")
      .reduce((somme, r) => somme + r.montant_total, 0);

    const totalUSD = actives
      .filter((r) => r.devise === "USD")
      .reduce((somme, r) => somme + r.montant_total, 0);

    const acompteCDF = actives
      .filter((r) => r.devise === "CDF")
      .reduce((somme, r) => somme + r.acompte, 0);

    const acompteUSD = actives
      .filter((r) => r.devise === "USD")
      .reduce((somme, r) => somme + r.acompte, 0);

    return {
      total,
      enAttente,
      confirmees,
      totalCDF,
      totalUSD,
      acompteCDF,
      acompteUSD,
    };
  }, [reservations]);

  const changerChamp = <K extends keyof Formulaire>(
    champ: K,
    valeur: Formulaire[K]
  ) => {
    setForm((precedent) => ({ ...precedent, [champ]: valeur }));
  };

  const ouvrirNouvelle = () => {
    setReservationModifiee(null);
    setForm({
      ...FORMULAIRE_INITIAL,
      date_reservation: new Date().toLocaleDateString("en-CA"),
    });
    setErreur("");
    setMessage("");
    setModalOuvert(true);
  };

  const ouvrirModification = (reservation: Reservation) => {
    setReservationModifiee(reservation);
    setForm({
      client_id: reservation.client_id ?? "",
      date_reservation: reservation.date_reservation,
      heure_debut: reservation.heure_debut?.slice(0, 5) ?? "",
      heure_fin: reservation.heure_fin?.slice(0, 5) ?? "",
      type_evenement: reservation.type_evenement,
      nombre_personnes: reservation.nombre_personnes?.toString() ?? "",
      montant_total: String(reservation.montant_total),
      acompte: String(reservation.acompte),
      devise: reservation.devise,
      statut: reservation.statut,
      description: reservation.description ?? "",
    });
    setErreur("");
    setMessage("");
    setModalOuvert(true);
  };

  const enregistrer = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErreur("");
    setMessage("");

    const total = Number(form.montant_total);
    const acompte = Number(form.acompte);
    const personnes =
      form.nombre_personnes.trim() === ""
        ? null
        : Number(form.nombre_personnes);

    if (!establishmentId) {
      setErreur("L'identifiant de l'établissement est manquant.");
      return;
    }

    if (!form.date_reservation || !form.type_evenement.trim()) {
      setErreur("La date et le type d'événement sont obligatoires.");
      return;
    }

    if (!Number.isFinite(total) || total < 0) {
      setErreur("Le montant total doit être positif ou égal à zéro.");
      return;
    }

    if (!Number.isFinite(acompte) || acompte < 0 || acompte > total) {
      setErreur(
        "L'acompte doit être positif ou égal à zéro et ne peut pas dépasser le montant total."
      );
      return;
    }

    if (
      personnes !== null &&
      (!Number.isInteger(personnes) || personnes <= 0)
    ) {
      setErreur("Le nombre de personnes doit être un entier supérieur à zéro.");
      return;
    }

    if (
      form.heure_debut &&
      form.heure_fin &&
      form.heure_fin <= form.heure_debut
    ) {
      setErreur("L'heure de fin doit être postérieure à l'heure de début.");
      return;
    }

    const reste = Math.max(0, total - acompte);

    const donnees = {
      etablissement_id: establishmentId,
      client_id: form.client_id || null,
      date_reservation: form.date_reservation,
      heure_debut: form.heure_debut || null,
      heure_fin: form.heure_fin || null,
      type_evenement: form.type_evenement.trim(),
      nombre_personnes: personnes,
      montant_total: total,
      acompte,
      reste_a_payer: reste,
      devise: form.devise,
      statut: form.statut,
      description: form.description.trim() || null,
      updated_at: new Date().toISOString(),
    };

    setEnregistrement(true);

    try {
      if (reservationModifiee) {
        const { error: erreurUpdate } = await supabase
          .from("reservations")
          .update(donnees)
          .eq("id", reservationModifiee.id)
          .eq("etablissement_id", establishmentId);

        if (erreurUpdate) throw erreurUpdate;
        setMessage("Réservation modifiée avec succès.");
      } else {
        const { error: erreurInsert } = await supabase
          .from("reservations")
          .insert(donnees);

        if (erreurInsert) throw erreurInsert;
        setMessage("Réservation créée avec succès.");
      }

      setModalOuvert(false);
      setReservationModifiee(null);
      await charger();
    } catch (e) {
      setErreur(
        "Enregistrement impossible. Vérifie les droits Supabase et les données saisies. Détail : " +
          erreurSupabase(e)
      );
    } finally {
      setEnregistrement(false);
    }
  };

  const changerStatut = async (
    reservation: Reservation,
    statut: ReservationStatut
  ) => {
    const libelle =
      STATUTS.find((s) => s.value === statut)?.label ?? statut;

    if (
      !window.confirm(
        `Confirmer le changement de statut vers « ${libelle} » ?`
      )
    ) {
      return;
    }

    setErreur("");
    setMessage("");

    try {
      const { error: updateError } = await supabase
        .from("reservations")
        .update({
          statut,
          updated_at: new Date().toISOString(),
        })
        .eq("id", reservation.id)
        .eq("etablissement_id", establishmentId);

      if (updateError) throw updateError;

      setMessage(`Statut mis à jour : ${libelle}.`);
      await charger();
    } catch (e) {
      setErreur("Impossible de modifier le statut : " + erreurSupabase(e));
    }
  };

  const imprimer = (reservation: Reservation) => {
    const client = reservation.client;
    const statut =
      STATUTS.find((s) => s.value === reservation.statut)?.label ??
      reservation.statut;

    const fenetre = window.open("", "_blank", "width=850,height=700");

    if (!fenetre) {
      setErreur(
        "La fenêtre d'impression a été bloquée. Autorise les fenêtres contextuelles puis réessaie."
      );
      return;
    }

    const echapper = (texte: string) =>
      texte.replace(/[&<>"']/g, (caractere) => {
        const entites: Record<string, string> = {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        };
        return entites[caractere];
      });

    fenetre.document.write(`
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8" />
        <title>Réservation - ${echapper(reservation.type_evenement)}</title>
        <style>
          body { font-family: Arial, sans-serif; color: #171717; margin: 35px; }
          h1 { color: #b91c1c; }
          .ligne { padding: 12px 0; border-bottom: 1px solid #ddd; }
          .label { color: #666; display: inline-block; width: 210px; }
          .total { font-size: 18px; font-weight: bold; margin-top: 25px; }
          .signature { display: flex; justify-content: space-between; margin-top: 70px; }
          @media print { button { display: none; } }
        </style>
      </head>
      <body>
        <h1>CONFIRMATION DE RÉSERVATION</h1>
        <p>Document généré le ${echapper(new Date().toLocaleDateString("fr-FR"))}</p>
        <div class="ligne"><span class="label">Client :</span><strong>${echapper(nomClient(client))}</strong></div>
        <div class="ligne"><span class="label">Téléphone :</span>${echapper(client?.telephone ?? "—")}</div>
        <div class="ligne"><span class="label">Événement :</span>${echapper(reservation.type_evenement)}</div>
        <div class="ligne"><span class="label">Date :</span>${echapper(dateLocale(reservation.date_reservation))}</div>
        <div class="ligne"><span class="label">Heure :</span>${echapper(reservation.heure_debut ?? "—")} - ${echapper(reservation.heure_fin ?? "—")}</div>
        <div class="ligne"><span class="label">Nombre de personnes :</span>${reservation.nombre_personnes ?? "Non précisé"}</div>
        <div class="ligne"><span class="label">Statut :</span>${echapper(statut)}</div>
        <div class="ligne"><span class="label">Description :</span>${echapper(reservation.description ?? "—")}</div>
        <div class="ligne total"><span class="label">Montant total :</span>${echapper(montant(reservation.montant_total, reservation.devise))}</div>
        <div class="ligne"><span class="label">Acompte enregistré :</span>${echapper(montant(reservation.acompte, reservation.devise))}</div>
        <div class="ligne"><span class="label">Reste à payer :</span>${echapper(montant(reservation.reste_a_payer, reservation.devise))}</div>
        <div class="signature"><div>Signature du client :<br><br>____________________</div><div>Signature de la direction :<br><br>____________________</div></div>
        <p><button onclick="window.print()">Imprimer</button></p>
      </body>
      </html>
    `);
    fenetre.document.close();
    fenetre.focus();
  };

  const statutBadge = (statut: ReservationStatut) => {
    const libelle =
      STATUTS.find((s) => s.value === statut)?.label ?? statut;

    return (
      <span
        style={{
          ...styles.badge,
          color: couleurs[statut] ?? "#404040",
          background: `${couleurs[statut] ?? "#404040"}18`,
        }}
      >
        {libelle}
      </span>
    );
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Gestion des réservations</h1>
          <p style={styles.subtitle}>
            Salle de fête · Clients · Événements · Acomptes
          </p>
        </div>
        <div style={styles.actions}>
          {onBack && (
            <button style={styles.secondaryButton} onClick={onBack}>
              ← Retour
            </button>
          )}
          <button style={styles.secondaryButton} onClick={() => void charger()}>
            Actualiser
          </button>
          <button style={styles.button} onClick={ouvrirNouvelle}>
            + Nouvelle réservation
          </button>
        </div>
      </div>

      {erreur && <div style={styles.error}>{erreur}</div>}
      {message && <div style={styles.success}>{message}</div>}

      <div style={styles.cards}>
        <div style={styles.card}>
          <div style={styles.cardLabel}>Total des réservations</div>
          <div style={styles.cardValue}>{statistiques.total}</div>
        </div>
        <div style={styles.card}>
          <div style={styles.cardLabel}>En attente</div>
          <div style={styles.cardValue}>{statistiques.enAttente}</div>
        </div>
        <div style={styles.card}>
          <div style={styles.cardLabel}>Confirmées</div>
          <div style={styles.cardValue}>{statistiques.confirmees}</div>
        </div>
        <div style={styles.card}>
          <div style={styles.cardLabel}>Montant total réservé en CDF</div>
          <div style={styles.cardValue} title={montant(statistiques.totalCDF, "CDF")}>
            {new Intl.NumberFormat("fr-FR", {
              notation: "compact",
              maximumFractionDigits: 2,
            }).format(statistiques.totalCDF)}
          </div>
          <small>{montant(statistiques.totalCDF, "CDF")}</small>
        </div>
        <div style={styles.card}>
          <div style={styles.cardLabel}>Montant total réservé en USD</div>
          <div style={styles.cardValue} title={montant(statistiques.totalUSD, "USD")}>
            {new Intl.NumberFormat("fr-FR", {
              notation: "compact",
              maximumFractionDigits: 2,
            }).format(statistiques.totalUSD)}
          </div>
          <small>{montant(statistiques.totalUSD, "USD")}</small>
        </div>
      </div>

      <div style={styles.panel}>
        <h3 style={{ marginTop: 0 }}>Recherche et filtres</h3>
        <div style={styles.filters}>
          <div>
            <label style={styles.label}>Rechercher</label>
            <input
              style={styles.input}
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Client, téléphone, événement..."
            />
          </div>
          <div>
            <label style={styles.label}>Statut</label>
            <select
              style={styles.input}
              value={filtreStatut}
              onChange={(e) => setFiltreStatut(e.target.value)}
            >
              <option value="tous">Tous les statuts</option>
              {STATUTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label style={styles.label}>Devise</label>
            <select
              style={styles.input}
              value={filtreDevise}
              onChange={(e) => setFiltreDevise(e.target.value)}
            >
              <option value="toutes">Toutes les devises</option>
              <option value="CDF">CDF</option>
              <option value="USD">USD</option>
            </select>
          </div>
          <div>
            <label style={styles.label}>Date de réservation</label>
            <input
              type="date"
              style={styles.input}
              value={filtreDate}
              onChange={(e) => setFiltreDate(e.target.value)}
            />
          </div>
        </div>
        <button
          style={styles.secondaryButton}
          onClick={() => {
            setRecherche("");
            setFiltreStatut("tous");
            setFiltreDevise("toutes");
            setFiltreDate("");
          }}
        >
          Réinitialiser les filtres
        </button>
      </div>

      <div style={styles.panel}>
        <h3 style={{ marginTop: 0 }}>
          Liste des réservations ({reservationsFiltrees.length})
        </h3>

        {chargement ? (
          <p>Chargement des réservations...</p>
        ) : reservationsFiltrees.length === 0 ? (
          <p style={{ color: "#737373", padding: "20px 0" }}>
            Aucune réservation trouvée. Clique sur « Nouvelle réservation »
            pour commencer.
          </p>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Date</th>
                  <th style={styles.th}>Client</th>
                  <th style={styles.th}>Événement</th>
                  <th style={styles.th}>Horaire</th>
                  <th style={styles.th}>Total</th>
                  <th style={styles.th}>Acompte</th>
                  <th style={styles.th}>Solde</th>
                  <th style={styles.th}>Statut</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reservationsFiltrees.map((reservation) => (
                  <tr key={reservation.id}>
                    <td style={styles.td}>
                      {dateLocale(reservation.date_reservation)}
                    </td>
                    <td style={styles.td}>
                      <strong>{nomClient(reservation.client)}</strong>
                      <br />
                      <small>{reservation.client?.telephone ?? ""}</small>
                    </td>
                    <td style={styles.td}>
                      {reservation.type_evenement}
                      <br />
                      <small>
                        {reservation.nombre_personnes
                          ? `${reservation.nombre_personnes} personnes`
                          : "Nombre non précisé"}
                      </small>
                    </td>
                    <td style={styles.td}>
                      {reservation.heure_debut?.slice(0, 5) ?? "—"}
                      {" - "}
                      {reservation.heure_fin?.slice(0, 5) ?? "—"}
                    </td>
                    <td style={styles.td}>
                      {montant(reservation.montant_total, reservation.devise)}
                    </td>
                    <td style={styles.td}>
                      {montant(reservation.acompte, reservation.devise)}
                    </td>
                    <td style={styles.td}>
                      <strong>
                        {montant(reservation.reste_a_payer, reservation.devise)}
                      </strong>
                    </td>
                    <td style={styles.td}>{statutBadge(reservation.statut)}</td>
                    <td style={styles.td}>
                      <div style={styles.actions}>
                        <button
                          type="button"
                          style={styles.secondaryButton}
                          onClick={() => ouvrirModification(reservation)}
                        >
                          Modifier
                        </button>
                        <button
                          type="button"
                          style={styles.secondaryButton}
                          onClick={() => imprimer(reservation)}
                        >
                          Imprimer
                        </button>
                        {reservation.statut === "en_attente" && (
                          <button
                            type="button"
                            style={styles.secondaryButton}
                            onClick={() =>
                              void changerStatut(reservation, "confirmee")
                            }
                          >
                            Confirmer
                          </button>
                        )}
                        {reservation.statut !== "annulee" &&
                          reservation.statut !== "terminee" && (
                            <button
                              type="button"
                              style={{
                                ...styles.secondaryButton,
                                color: "#b91c1c",
                              }}
                              onClick={() =>
                                void changerStatut(reservation, "annulee")
                              }
                            >
                              Annuler
                            </button>
                          )}
                        {reservation.statut === "confirmee" && (
                          <button
                            type="button"
                            style={styles.secondaryButton}
                            onClick={() =>
                              void changerStatut(reservation, "terminee")
                            }
                          >
                            Terminer
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div style={styles.panel}>
        <h3 style={{ marginTop: 0 }}>Acomptes enregistrés</h3>
        <p>
          CDF : <strong>{montant(statistiques.acompteCDF, "CDF")}</strong>
        </p>
        <p>
          USD : <strong>{montant(statistiques.acompteUSD, "USD")}</strong>
        </p>
        <small style={{ color: "#737373" }}>
          Ces chiffres reprennent les acomptes présents dans les réservations
          non annulées. Ils ne constituent pas encore un historique détaillé
          des paiements.
        </small>
      </div>

      {modalOuvert && (
        <div
          style={styles.overlay}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !enregistrement) {
              setModalOuvert(false);
            }
          }}
        >
          <div
            style={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="reservation-titre"
          >
            <div style={styles.header}>
              <div>
                <h2 id="reservation-titre" style={{ margin: 0 }}>
                  {reservationModifiee
                    ? "Modifier la réservation"
                    : "Nouvelle réservation"}
                </h2>
                <p style={styles.subtitle}>
                  Complète les informations de l'événement.
                </p>
              </div>
              <button
                type="button"
                style={styles.secondaryButton}
                disabled={enregistrement}
                onClick={() => setModalOuvert(false)}
              >
                Fermer
              </button>
            </div>

            <form onSubmit={enregistrer}>
              <div style={styles.formGrid}>
                <div>
                  <label style={styles.label}>Client</label>
                  <select
                    style={styles.input}
                    value={form.client_id}
                    onChange={(e) =>
                      changerChamp("client_id", e.target.value)
                    }
                  >
                    <option value="">Sans client associé</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {nomClient(client)}
                        {client.telephone ? ` — ${client.telephone}` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={styles.label}>Type d'événement *</label>
                  <select
                    required
                    style={styles.input}
                    value={form.type_evenement}
                    onChange={(e) =>
                      changerChamp("type_evenement", e.target.value)
                    }
                  >
                    {TYPES_EVENEMENT.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={styles.label}>Date *</label>
                  <input
                    required
                    type="date"
                    style={styles.input}
                    value={form.date_reservation}
                    onChange={(e) =>
                      changerChamp("date_reservation", e.target.value)
                    }
                  />
                </div>

                <div>
                  <label style={styles.label}>Heure de début</label>
                  <input
                    type="time"
                    style={styles.input}
                    value={form.heure_debut}
                    onChange={(e) =>
                      changerChamp("heure_debut", e.target.value)
                    }
                  />
                </div>

                <div>
                  <label style={styles.label}>Heure de fin</label>
                  <input
                    type="time"
                    style={styles.input}
                    value={form.heure_fin}
                    onChange={(e) =>
                      changerChamp("heure_fin", e.target.value)
                    }
                  />
                </div>

                <div>
                  <label style={styles.label}>Nombre de personnes</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    style={styles.input}
                    value={form.nombre_personnes}
                    onChange={(e) =>
                      changerChamp("nombre_personnes", e.target.value)
                    }
                    placeholder="Ex. : 150"
                  />
                </div>

                <div>
                  <label style={styles.label}>Montant total *</label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    style={styles.input}
                    value={form.montant_total}
                    onChange={(e) =>
                      changerChamp("montant_total", e.target.value)
                    }
                    placeholder="0"
                  />
                </div>

                <div>
                  <label style={styles.label}>Acompte *</label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    max={form.montant_total || undefined}
                    style={styles.input}
                    value={form.acompte}
                    onChange={(e) => changerChamp("acompte", e.target.value)}
                  />
                </div>

                <div>
                  <label style={styles.label}>Devise *</label>
                  <select
                    style={styles.input}
                    value={form.devise}
                    onChange={(e) =>
                      changerChamp("devise", e.target.value as Devise)
                    }
                  >
                    <option value="USD">USD - Dollar américain</option>
                    <option value="CDF">CDF - Franc congolais</option>
                  </select>
                </div>

                <div>
                  <label style={styles.label}>Statut *</label>
                  <select
                    style={styles.input}
                    value={form.statut}
                    onChange={(e) =>
                      changerChamp(
                        "statut",
                        e.target.value as ReservationStatut
                      )
                    }
                  >
                    {STATUTS.map((statut) => (
                      <option key={statut.value} value={statut.value}>
                        {statut.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={styles.label}>Description / remarques</label>
                  <textarea
                    rows={3}
                    style={{ ...styles.input, resize: "vertical" }}
                    value={form.description}
                    onChange={(e) =>
                      changerChamp("description", e.target.value)
                    }
                    placeholder="Informations supplémentaires sur l'événement..."
                  />
                </div>
              </div>

              <div
                style={{
                  marginTop: "18px",
                  padding: "16px",
                  borderRadius: "10px",
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                }}
              >
                <p style={{ margin: "0 0 8px" }}>
                  Montant total :{" "}
                  <strong>
                    {montant(Number(form.montant_total) || 0, form.devise)}
                  </strong>
                </p>
                <p style={{ margin: "0 0 8px" }}>
                  Acompte :{" "}
                  <strong>
                    {montant(Number(form.acompte) || 0, form.devise)}
                  </strong>
                </p>
                <p style={{ margin: 0 }}>
                  Reste à payer :{" "}
                  <strong>
                    {montant(
                      Math.max(
                        0,
                        (Number(form.montant_total) || 0) -
                          (Number(form.acompte) || 0)
                      ),
                      form.devise
                    )}
                  </strong>
                </p>
              </div>

              {erreur && (
                <div style={{ ...styles.error, marginTop: "16px" }}>
                  {erreur}
                </div>
              )}

              <div
                style={{
                  ...styles.actions,
                  justifyContent: "flex-end",
                  marginTop: "20px",
                }}
              >
                <button
                  type="button"
                  style={styles.secondaryButton}
                  disabled={enregistrement}
                  onClick={() => setModalOuvert(false)}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  style={styles.button}
                  disabled={enregistrement}
                >
                  {enregistrement
                    ? "Enregistrement..."
                    : reservationModifiee
                      ? "Enregistrer les modifications"
                      : "Créer la réservation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
