import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

type Devise = "CDF" | "USD";

type Reservation = {
  id: string;
  date_reservation: string;
  heure_debut: string | null;
  heure_fin: string | null;
  type_evenement: string;
  montant_total: number;
  devise: Devise;
  statut: string;
  client_id: string | null;
};

type Client = {
  id: string;
  nom: string;
  postnom?: string | null;
  prenom?: string | null;
};

type Depense = {
  id: string;
  etablissement_id: string;
  utilisateur_id: string | null;
  reservation_id: string | null;
  libelle: string;
  categorie: string | null;
  montant: number;
  devise: Devise;
  mode_paiement: string;
  description: string | null;
  date_depense: string;
  created_at: string;
  updated_at: string;
};

const CATEGORIES = [
  "Décoration",
  "Personnel",
  "Nettoyage",
  "Matériel",
  "Électricité",
  "Eau",
  "Location de matériel",
  "Sécurité",
  "Transport",
  "Restauration",
  "Réparation",
  "Communication",
  "Taxes et impôts",
  "Autre",
];

const MODES_PAIEMENT = [
  "Espèces",
  "Mobile Money",
  "Virement bancaire",
  "Carte bancaire",
  "Chèque",
  "Autre",
];

const ROUGE = "#dc2626";

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100%",
    padding: "24px",
    background: "#f5f5f5",
    color: "#171717",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "16px",
    flexWrap: "wrap",
    marginBottom: "24px",
  },
  title: { fontSize: "26px", fontWeight: 800, margin: 0 },
  subtitle: { color: "#737373", marginTop: "7px", fontSize: "14px" },
  button: {
    border: "none",
    borderRadius: "8px",
    padding: "11px 15px",
    fontWeight: 700,
    cursor: "pointer",
    background: ROUGE,
    color: "#fff",
  },
  secondaryButton: {
    border: "1px solid #d4d4d4",
    borderRadius: "8px",
    padding: "10px 14px",
    background: "#fff",
    color: "#171717",
    fontWeight: 600,
    cursor: "pointer",
  },
  card: {
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: "12px",
    padding: "18px",
    marginBottom: "20px",
  },
  label: {
    display: "block",
    fontWeight: 700,
    fontSize: "13px",
    marginBottom: "7px",
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px",
    border: "1px solid #d4d4d4",
    borderRadius: "8px",
    background: "#fff",
    color: "#171717",
    fontSize: "14px",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "15px",
  },
  statLabel: { color: "#737373", fontSize: "13px", marginBottom: "8px" },
  statValue: { fontSize: "23px", fontWeight: 800, overflowWrap: "anywhere" },
  tableWrap: { overflowX: "auto" },
  table: { width: "100%", borderCollapse: "collapse", minWidth: "850px" },
  th: {
    background: "#171717",
    color: "#fff",
    padding: "12px",
    textAlign: "left",
    fontSize: "12px",
    whiteSpace: "nowrap",
  },
  td: {
    borderBottom: "1px solid #e5e5e5",
    padding: "12px",
    fontSize: "13px",
    verticalAlign: "top",
  },
  error: {
    background: "#fef2f2",
    color: "#991b1b",
    border: "1px solid #fecaca",
    borderRadius: "8px",
    padding: "12px",
    marginBottom: "16px",
  },
  success: {
    background: "#f0fdf4",
    color: "#166534",
    border: "1px solid #bbf7d0",
    borderRadius: "8px",
    padding: "12px",
    marginBottom: "16px",
  },
};

function montantFormate(value: number, devise: Devise) {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(value) + " " + devise;
}

function nomClient(client?: Client | null) {
  if (!client) return "Client non renseigné";
  return [client.prenom, client.nom, client.postnom]
    .filter(Boolean)
    .join(" ");
}

function dateLocale(value: string) {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("fr-FR");
}

function aujourdHui() {
  const d = new Date();
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export default function DepensesReservations({
  establishmentId,
  onBack,
}: Props) {
  const [depenses, setDepenses] = useState<Depense[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [editionId, setEditionId] = useState<string | null>(null);

  const [libelle, setLibelle] = useState("");
  const [categorie, setCategorie] = useState("Décoration");
  const [montant, setMontant] = useState("");
  const [devise, setDevise] = useState<Devise>("CDF");
  const [modePaiement, setModePaiement] = useState("Espèces");
  const [reservationId, setReservationId] = useState("");
  const [dateDepense, setDateDepense] = useState(aujourdHui());
  const [description, setDescription] = useState("");

  const [recherche, setRecherche] = useState("");
  const [filtreCategorie, setFiltreCategorie] = useState("");
  const [filtreDevise, setFiltreDevise] = useState("");
  const [filtreReservation, setFiltreReservation] = useState("");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Identifiant de l'établissement manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [depensesResult, reservationsResult, clientsResult] =
        await Promise.all([
          supabase
            .from("depenses")
            .select("*")
            .eq("etablissement_id", establishmentId)
            .order("date_depense", { ascending: false }),
          supabase
            .from("reservations")
            .select(
              "id,date_reservation,heure_debut,heure_fin,type_evenement,montant_total,devise,statut,client_id"
            )
            .eq("etablissement_id", establishmentId)
            .order("date_reservation", { ascending: false }),
          supabase
            .from("clients")
            .select("id,nom,postnom,prenom")
            .eq("etablissement_id", establishmentId),
        ]);

      if (depensesResult.error) throw depensesResult.error;
      if (reservationsResult.error) throw reservationsResult.error;
      if (clientsResult.error) throw clientsResult.error;

      setDepenses((depensesResult.data ?? []) as Depense[]);
      setReservations((reservationsResult.data ?? []) as Reservation[]);
      setClients((clientsResult.data ?? []) as Client[]);
    } catch (e) {
      console.error("Chargement des dépenses événementielles :", e);
      setErreur(
        "Impossible de charger les dépenses. Vérifiez les droits Supabase et la connexion."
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

  const reservationsFiltrees = useMemo(
    () =>
      reservations.filter(
        (reservation) =>
          reservation.statut !== "annulee" ||
          reservation.id === reservationId
      ),
    [reservations, reservationId]
  );

  const depensesFiltrees = useMemo(() => {
    const q = recherche.trim().toLowerCase();

    return depenses.filter((depense) => {
      const reservation = depense.reservation_id
        ? reservationsParId.get(depense.reservation_id)
        : undefined;
      const client = reservation?.client_id
        ? clientsParId.get(reservation.client_id)
        : undefined;

      const texte = [
        depense.libelle,
        depense.categorie,
        depense.description,
        depense.mode_paiement,
        reservation?.type_evenement,
        nomClient(client),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const date = depense.date_depense.slice(0, 10);

      return (
        (!q || texte.includes(q)) &&
        (!filtreCategorie || depense.categorie === filtreCategorie) &&
        (!filtreDevise || depense.devise === filtreDevise) &&
        (!filtreReservation ||
          (depense.reservation_id ?? "") === filtreReservation) &&
        (!dateDebut || date >= dateDebut) &&
        (!dateFin || date <= dateFin)
      );
    });
  }, [
    depenses,
    recherche,
    filtreCategorie,
    filtreDevise,
    filtreReservation,
    dateDebut,
    dateFin,
    reservationsParId,
    clientsParId,
  ]);

  const totaux = useMemo(() => {
    const result = {
      CDF: { total: 0, nombre: 0 },
      USD: { total: 0, nombre: 0 },
    };

    for (const depense of depensesFiltrees) {
      result[depense.devise].total += Number(depense.montant || 0);
      result[depense.devise].nombre += 1;
    }

    return result;
  }, [depensesFiltrees]);

  function reinitialiserFormulaire() {
    setEditionId(null);
    setLibelle("");
    setCategorie("Décoration");
    setMontant("");
    setDevise("CDF");
    setModePaiement("Espèces");
    setReservationId("");
    setDateDepense(aujourdHui());
    setDescription("");
  }

  function modifierDepense(depense: Depense) {
    setEditionId(depense.id);
    setLibelle(depense.libelle);
    setCategorie(depense.categorie || "Autre");
    setMontant(String(depense.montant));
    setDevise(depense.devise);
    setModePaiement(depense.mode_paiement);
    setReservationId(depense.reservation_id || "");
    setDateDepense(depense.date_depense.slice(0, 10));
    setDescription(depense.description || "");
    setErreur("");
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function enregistrerDepense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErreur("");
    setMessage("");

    const montantNombre = Number(montant);

    if (!libelle.trim()) {
      setErreur("Veuillez saisir le libellé de la dépense.");
      return;
    }

    if (!Number.isFinite(montantNombre) || montantNombre <= 0) {
      setErreur("Le montant doit être un nombre supérieur à zéro.");
      return;
    }

    if (!dateDepense) {
      setErreur("Veuillez choisir la date de la dépense.");
      return;
    }

    const reservation = reservationId
      ? reservationsParId.get(reservationId)
      : undefined;

    if (reservationId && !reservation) {
      setErreur("La réservation sélectionnée est introuvable.");
      return;
    }

    if (reservation && reservation.devise !== devise) {
      setErreur(
        `La réservation est en ${reservation.devise}. Choisissez cette devise pour cette dépense.`
      );
      return;
    }

    setEnregistrement(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;
      if (!user) {
        throw new Error("Vous devez être connecté pour enregistrer une dépense.");
      }

      const donnees = {
        etablissement_id: establishmentId,
        utilisateur_id: user.id,
        reservation_id: reservationId || null,
        libelle: libelle.trim(),
        categorie,
        montant: montantNombre,
        devise,
        mode_paiement: modePaiement,
        description: description.trim() || null,
        date_depense: new Date(`${dateDepense}T12:00:00`).toISOString(),
        updated_at: new Date().toISOString(),
      };

      if (editionId) {
        const { error: updateError } = await supabase
          .from("depenses")
          .update(donnees)
          .eq("id", editionId)
          .eq("etablissement_id", establishmentId);

        if (updateError) throw updateError;
        setMessage("Dépense modifiée avec succès.");
      } else {
        const { error: insertError } = await supabase
          .from("depenses")
          .insert({
            ...donnees,
            created_at: new Date().toISOString(),
          });

        if (insertError) throw insertError;
        setMessage("Dépense enregistrée avec succès.");
      }

      reinitialiserFormulaire();
      await chargerDonnees();
    } catch (e) {
      console.error("Enregistrement de la dépense :", e);
      setErreur(
        e instanceof Error
          ? `Enregistrement impossible : ${e.message}`
          : "Enregistrement impossible. Vérifiez les autorisations Supabase."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  async function supprimerDepense(depense: Depense) {
    const confirme = window.confirm(
      `Supprimer la dépense « ${depense.libelle} » de ${montantFormate(
        Number(depense.montant),
        depense.devise
      )} ?`
    );

    if (!confirme) return;

    setErreur("");
    setMessage("");

    const { error: deleteError } = await supabase
      .from("depenses")
      .delete()
      .eq("id", depense.id)
      .eq("etablissement_id", establishmentId);

    if (deleteError) {
      console.error("Suppression de la dépense :", deleteError);
      setErreur("Suppression impossible. Vérifiez vos droits Supabase.");
      return;
    }

    if (editionId === depense.id) reinitialiserFormulaire();

    setMessage("Dépense supprimée.");
    await chargerDonnees();
  }

  function imprimerRapport() {
    const lignes = depensesFiltrees
      .map((depense) => {
        const reservation = depense.reservation_id
          ? reservationsParId.get(depense.reservation_id)
          : undefined;
        const client = reservation?.client_id
          ? clientsParId.get(reservation.client_id)
          : undefined;

        return `<tr>
          <td>${dateLocale(depense.date_depense)}</td>
          <td>${echapper(depense.libelle)}</td>
          <td>${echapper(depense.categorie || "Autre")}</td>
          <td>${echapper(
            reservation
              ? `${reservation.type_evenement} — ${nomClient(client)}`
              : "Dépense générale"
          )}</td>
          <td>${echapper(depense.mode_paiement)}</td>
          <td>${echapper(montantFormate(Number(depense.montant), depense.devise))}</td>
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
        <title>Rapport des dépenses — Salle de fête</title>
        <style>
          body{font-family:Arial,sans-serif;padding:24px;color:#171717}
          h1{color:#dc2626}p{color:#525252}
          table{width:100%;border-collapse:collapse;margin-top:20px}
          th{background:#171717;color:white;text-align:left}
          th,td{padding:10px;border:1px solid #ddd;font-size:12px}
          .totaux{margin-top:20px;font-weight:bold}
          @media print{button{display:none}}
        </style>
      </head>
      <body>
        <h1>JM GESTION — Dépenses de la salle de fête</h1>
        <p>Rapport imprimé le ${new Date().toLocaleString("fr-FR")}</p>
        <p>Nombre de dépenses : ${depensesFiltrees.length}</p>
        <table>
          <thead><tr>
            <th>Date</th><th>Libellé</th><th>Catégorie</th>
            <th>Événement / client</th><th>Mode de paiement</th><th>Montant</th>
          </tr></thead>
          <tbody>${lignes}</tbody>
        </table>
        <div class="totaux">
          Total CDF : ${montantFormate(totaux.CDF.total, "CDF")}<br>
          Total USD : ${montantFormate(totaux.USD.total, "USD")}
        </div>
        <script>window.onload=()=>window.print();</script>
      </body>
      </html>
    `);
    fenetre.document.close();
  }

  function echapper(texte: string) {
    return texte.replace(/[&<>"']/g, (caractere) => {
      const correspondances: Record<string, string> = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };
      return correspondances[caractere];
    });
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Dépenses événementielles</h1>
          <div style={styles.subtitle}>
            Salle de fête · Dépenses par événement et dépenses générales
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            style={styles.secondaryButton}
            onClick={() => void chargerDonnees()}
          >
            Actualiser
          </button>
          <button
            type="button"
            style={styles.secondaryButton}
            onClick={imprimerRapport}
          >
            Imprimer le rapport
          </button>
          {onBack && (
            <button
              type="button"
              style={styles.button}
              onClick={onBack}
            >
              Retour
            </button>
          )}
        </div>
      </div>

      {erreur && <div style={styles.error}>{erreur}</div>}
      {message && <div style={styles.success}>{message}</div>}

      <div style={{ ...styles.grid, marginBottom: 20 }}>
        <div style={styles.card}>
          <div style={styles.statLabel}>Total des dépenses en CDF</div>
          <div style={styles.statValue}>
            {montantFormate(totaux.CDF.total, "CDF")}
          </div>
          <div style={styles.subtitle}>{totaux.CDF.nombre} dépense(s)</div>
        </div>
        <div style={styles.card}>
          <div style={styles.statLabel}>Total des dépenses en USD</div>
          <div style={styles.statValue}>
            {montantFormate(totaux.USD.total, "USD")}
          </div>
          <div style={styles.subtitle}>{totaux.USD.nombre} dépense(s)</div>
        </div>
      </div>

      <section style={styles.card}>
        <h2 style={{ marginTop: 0, fontSize: 19 }}>
          {editionId ? "Modifier une dépense" : "Enregistrer une dépense"}
        </h2>

        <form onSubmit={enregistrerDepense}>
          <div style={styles.grid}>
            <div>
              <label style={styles.label}>Libellé *</label>
              <input
                style={styles.input}
                value={libelle}
                onChange={(e) => setLibelle(e.target.value)}
                placeholder="Ex. Décoration de la salle"
                required
              />
            </div>

            <div>
              <label style={styles.label}>Catégorie *</label>
              <select
                style={styles.input}
                value={categorie}
                onChange={(e) => setCategorie(e.target.value)}
                required
              >
                {CATEGORIES.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={styles.label}>Montant *</label>
              <input
                style={styles.input}
                type="number"
                min="0.01"
                step="0.01"
                value={montant}
                onChange={(e) => setMontant(e.target.value)}
                placeholder="0"
                required
              />
            </div>

            <div>
              <label style={styles.label}>Devise *</label>
              <select
                style={styles.input}
                value={devise}
                onChange={(e) => setDevise(e.target.value as Devise)}
                required
              >
                <option value="CDF">CDF — Franc congolais</option>
                <option value="USD">USD — Dollar américain</option>
              </select>
            </div>

            <div>
              <label style={styles.label}>Mode de paiement *</label>
              <select
                style={styles.input}
                value={modePaiement}
                onChange={(e) => setModePaiement(e.target.value)}
                required
              >
                {MODES_PAIEMENT.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={styles.label}>Date de la dépense *</label>
              <input
                style={styles.input}
                type="date"
                value={dateDepense}
                onChange={(e) => setDateDepense(e.target.value)}
                required
              />
            </div>

            <div>
              <label style={styles.label}>Réservation / événement</label>
              <select
                style={styles.input}
                value={reservationId}
                onChange={(e) => {
                  const id = e.target.value;
                  setReservationId(id);
                  const reservation = reservationsParId.get(id);
                  if (reservation) setDevise(reservation.devise);
                }}
              >
                <option value="">Dépense générale (sans réservation)</option>
                {reservationsFiltrees.map((reservation) => {
                  const client = reservation.client_id
                    ? clientsParId.get(reservation.client_id)
                    : undefined;

                  return (
                    <option key={reservation.id} value={reservation.id}>
                      {dateLocale(reservation.date_reservation)} —{" "}
                      {reservation.type_evenement} — {nomClient(client)} —{" "}
                      {reservation.devise}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label style={styles.label}>Description / remarque</label>
              <input
                style={styles.input}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Détails supplémentaires"
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap" }}>
            <button
              type="submit"
              style={{ ...styles.button, opacity: enregistrement ? 0.7 : 1 }}
              disabled={enregistrement}
            >
              {enregistrement
                ? "Enregistrement..."
                : editionId
                  ? "Enregistrer les modifications"
                  : "Ajouter la dépense"}
            </button>

            {editionId && (
              <button
                type="button"
                style={styles.secondaryButton}
                onClick={reinitialiserFormulaire}
              >
                Annuler la modification
              </button>
            )}
          </div>
        </form>
      </section>

      <section style={styles.card}>
        <h2 style={{ marginTop: 0, fontSize: 19 }}>Historique des dépenses</h2>

        <div style={{ ...styles.grid, marginBottom: 18 }}>
          <div>
            <label style={styles.label}>Recherche</label>
            <input
              style={styles.input}
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Libellé, événement, client..."
            />
          </div>

          <div>
            <label style={styles.label}>Catégorie</label>
            <select
              style={styles.input}
              value={filtreCategorie}
              onChange={(e) => setFiltreCategorie(e.target.value)}
            >
              <option value="">Toutes les catégories</option>
              {CATEGORIES.map((item) => (
                <option key={item} value={item}>{item}</option>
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
              <option value="">Toutes les devises</option>
              <option value="CDF">CDF</option>
              <option value="USD">USD</option>
            </select>
          </div>

          <div>
            <label style={styles.label}>Réservation</label>
            <select
              style={styles.input}
              value={filtreReservation}
              onChange={(e) => setFiltreReservation(e.target.value)}
            >
              <option value="">Toutes les dépenses</option>
              <option value="general">Dépenses générales</option>
              {reservations.map((reservation) => (
                <option key={reservation.id} value={reservation.id}>
                  {dateLocale(reservation.date_reservation)} — {reservation.type_evenement}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={styles.label}>Du</label>
            <input
              style={styles.input}
              type="date"
              value={dateDebut}
              onChange={(e) => setDateDebut(e.target.value)}
            />
          </div>

          <div>
            <label style={styles.label}>Au</label>
            <input
              style={styles.input}
              type="date"
              value={dateFin}
              onChange={(e) => setDateFin(e.target.value)}
            />
          </div>
        </div>

        <div style={{ color: "#737373", fontSize: 13, marginBottom: 12 }}>
          {depensesFiltrees.length} dépense(s) affichée(s)
        </div>

        {chargement ? (
          <p>Chargement des dépenses...</p>
        ) : depensesFiltrees.length === 0 ? (
          <p style={{ color: "#737373" }}>
            Aucune dépense ne correspond aux filtres sélectionnés.
          </p>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Date</th>
                  <th style={styles.th}>Libellé</th>
                  <th style={styles.th}>Catégorie</th>
                  <th style={styles.th}>Événement / client</th>
                  <th style={styles.th}>Paiement</th>
                  <th style={styles.th}>Montant</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {depensesFiltrees.map((depense) => {
                  const reservation = depense.reservation_id
                    ? reservationsParId.get(depense.reservation_id)
                    : undefined;
                  const client = reservation?.client_id
                    ? clientsParId.get(reservation.client_id)
                    : undefined;

                  return (
                    <tr key={depense.id}>
                      <td style={styles.td}>{dateLocale(depense.date_depense)}</td>
                      <td style={styles.td}>
                        <strong>{depense.libelle}</strong>
                        {depense.description && (
                          <div style={{ color: "#737373", marginTop: 4 }}>
                            {depense.description}
                          </div>
                        )}
                      </td>
                      <td style={styles.td}>{depense.categorie || "Autre"}</td>
                      <td style={styles.td}>
                        {reservation ? (
                          <>
                            <strong>{reservation.type_evenement}</strong>
                            <div>{nomClient(client)}</div>
                            <div style={{ color: "#737373" }}>
                              {dateLocale(reservation.date_reservation)}
                            </div>
                          </>
                        ) : (
                          <span style={{ color: "#737373" }}>Dépense générale</span>
                        )}
                      </td>
                      <td style={styles.td}>{depense.mode_paiement}</td>
                      <td style={{ ...styles.td, fontWeight: 800, whiteSpace: "nowrap" }}>
                        {montantFormate(Number(depense.montant), depense.devise)}
                      </td>
                      <td style={styles.td}>
                        <div style={{ display: "flex", gap: 8 }}>
                          <button
                            type="button"
                            style={styles.secondaryButton}
                            onClick={() => modifierDepense(depense)}
                          >
                            Modifier
                          </button>
                          <button
                            type="button"
                            style={{
                              ...styles.secondaryButton,
                              color: "#b91c1c",
                              borderColor: "#fecaca",
                            }}
                            onClick={() => void supprimerDepense(depense)}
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
