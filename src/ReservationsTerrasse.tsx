
import { useCallback, useEffect, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

type Props = {
  establishmentId: string;
  onBack: () => void;
};

type StatutReservation =
  | "en_attente"
  | "confirmee"
  | "arrivee"
  | "terminee"
  | "annulee";

type TableTerrasse = {
  id: string;
  nom: string;
  capacite: number;
  statut: string;
  actif: boolean;
};

type Reservation = {
  id: string;
  table_id: string;
  nom_client: string;
  telephone_client: string | null;
  nombre_personnes: number;
  date_reservation: string;
  heure_debut: string;
  heure_fin: string;
  statut: StatutReservation;
  commentaire: string | null;
  created_at: string;
  terrasse_tables?: { nom: string } | null;
};

const STATUTS: { value: StatutReservation | "tous"; label: string }[] = [
  { value: "tous", label: "Tous les statuts" },
  { value: "en_attente", label: "En attente" },
  { value: "confirmee", label: "Confirmée" },
  { value: "arrivee", label: "Client arrivé" },
  { value: "terminee", label: "Terminée" },
  { value: "annulee", label: "Annulée" },
];

const styles: Record<string, CSSProperties> = {
  page: {
    padding: 20,
    color: "var(--foreground, #18181b)",
    background: "var(--background, #f7f7f8)",
    minHeight: "100%",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 20,
  },
  button: {
    padding: "10px 14px",
    borderRadius: 8,
    border: "1px solid #d4d4d8",
    background: "#fff",
    color: "#18181b",
    cursor: "pointer",
    fontWeight: 600,
  },
  primary: {
    padding: "10px 14px",
    borderRadius: 8,
    border: "1px solid #b91c1c",
    background: "#b91c1c",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 600,
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: 10,
    border: "1px solid #d4d4d8",
    borderRadius: 8,
    background: "#fff",
    color: "#18181b",
  },
  label: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    fontSize: 13,
    fontWeight: 600,
  },
  card: {
    background: "#fff",
    border: "1px solid #e4e4e7",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 12,
  },
  tableWrap: {
    overflowX: "auto",
    background: "#fff",
    border: "1px solid #e4e4e7",
    borderRadius: 12,
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: 1000,
    fontSize: 13,
  },
  th: {
    textAlign: "left",
    padding: 12,
    background: "#f4f4f5",
    borderBottom: "1px solid #e4e4e7",
    whiteSpace: "nowrap",
  },
  td: {
    padding: 12,
    borderBottom: "1px solid #e4e4e7",
    verticalAlign: "top",
  },
};

function formatDate(date: string) {
  if (!date) return "—";
  return new Date(`${date}T00:00:00`).toLocaleDateString("fr-FR");
}

function formatHeure(heure: string) {
  return heure?.slice(0, 5) || "—";
}

function erreurMessage(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String(error.message)
        : "Une erreur inattendue est survenue.";

  if (
    message.includes("terrasse_reservations_sans_chevauchement") ||
    message.includes("exclusion constraint")
  ) {
    return "Cette table est déjà réservée sur tout ou partie de ce créneau. Choisissez une autre heure ou une autre table.";
  }

  return message;
}

export default function ReservationsTerrasse({
  establishmentId,
  onBack,
}: Props) {
  const aujourdHui = new Date();
  const dateInitiale = [
    aujourdHui.getFullYear(),
    String(aujourdHui.getMonth() + 1).padStart(2, "0"),
    String(aujourdHui.getDate()).padStart(2, "0"),
  ].join("-");

  const [tables, setTables] = useState<TableTerrasse[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [recherche, setRecherche] = useState("");
  const [filtreDate, setFiltreDate] = useState("");
  const [filtreStatut, setFiltreStatut] = useState<
    StatutReservation | "tous"
  >("tous");

  const [nomClient, setNomClient] = useState("");
  const [telephone, setTelephone] = useState("");
  const [tableId, setTableId] = useState("");
  const [nombrePersonnes, setNombrePersonnes] = useState("2");
  const [dateReservation, setDateReservation] = useState(dateInitiale);
  const [heureDebut, setHeureDebut] = useState("18:00");
  const [heureFin, setHeureFin] = useState("20:00");
  const [commentaire, setCommentaire] = useState("");

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setError("Aucun établissement sélectionné.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [tablesResult, reservationsResult] = await Promise.all([
        supabase
          .from("terrasse_tables")
          .select("id, nom, capacite, statut, actif")
          .eq("etablissement_id", establishmentId)
          .eq("actif", true)
          .order("nom"),

        supabase
          .from("terrasse_reservations")
          .select(
            "id, table_id, nom_client, telephone_client, nombre_personnes, date_reservation, heure_debut, heure_fin, statut, commentaire, created_at, terrasse_tables(nom)",
          )
          .eq("etablissement_id", establishmentId)
          .order("date_reservation", { ascending: false })
          .order("heure_debut", { ascending: true })
          .limit(1000),
      ]);

      if (tablesResult.error) throw tablesResult.error;
      if (reservationsResult.error) throw reservationsResult.error;

      const nouvellesTables = (tablesResult.data ?? []) as TableTerrasse[];
      setTables(nouvellesTables);
      setReservations((reservationsResult.data ?? []) as unknown as Reservation[]);

      setTableId((ancienne) => {
        if (ancienne && nouvellesTables.some((t) => t.id === ancienne)) {
          return ancienne;
        }
        return nouvellesTables[0]?.id ?? "";
      });
    } catch (e) {
      console.error("Erreur de chargement des réservations :", e);
      setError(erreurMessage(e));
    } finally {
      setLoading(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const reservationsFiltrees = reservations.filter((reservation) => {
    const texte = recherche.trim().toLowerCase();

    const correspondRecherche =
      !texte ||
      reservation.nom_client.toLowerCase().includes(texte) ||
      (reservation.telephone_client ?? "").toLowerCase().includes(texte) ||
      (reservation.terrasse_tables?.nom ?? "").toLowerCase().includes(texte);

    const correspondDate =
      !filtreDate || reservation.date_reservation === filtreDate;

    const correspondStatut =
      filtreStatut === "tous" || reservation.statut === filtreStatut;

    return correspondRecherche && correspondDate && correspondStatut;
  });

  async function creerReservation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!nomClient.trim()) {
      setError("Veuillez saisir le nom du client.");
      return;
    }

    if (!tableId) {
      setError("Aucune table active n'est disponible.");
      return;
    }

    const personnes = Number(nombrePersonnes);
    const tableChoisie = tables.find((table) => table.id === tableId);

    if (!Number.isInteger(personnes) || personnes < 1) {
      setError("Le nombre de personnes doit être un entier positif.");
      return;
    }

    if (tableChoisie && personnes > tableChoisie.capacite) {
      setError(
        `Cette table peut accueillir au maximum ${tableChoisie.capacite} personne(s).`,
      );
      return;
    }

    if (dateReservation < dateInitiale) {
      setError("La date de réservation ne peut pas être dans le passé.");
      return;
    }

    if (heureDebut >= heureFin) {
      setError("L'heure de fin doit être postérieure à l'heure de début.");
      return;
    }

    setSaving(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError) throw userError;

      const { error: insertError } = await supabase
        .from("terrasse_reservations")
        .insert({
          etablissement_id: establishmentId,
          table_id: tableId,
          utilisateur_id: user?.id ?? null,
          nom_client: nomClient.trim(),
          telephone_client: telephone.trim() || null,
          nombre_personnes: personnes,
          date_reservation: dateReservation,
          heure_debut: heureDebut,
          heure_fin: heureFin,
          statut: "en_attente",
          commentaire: commentaire.trim() || null,
        });

      if (insertError) throw insertError;

      setSuccess("Réservation enregistrée avec succès.");
      setNomClient("");
      setTelephone("");
      setNombrePersonnes("2");
      setCommentaire("");
      await chargerDonnees();
    } catch (e) {
      console.error("Erreur d'enregistrement :", e);
      setError(erreurMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function changerStatut(
    reservation: Reservation,
    nouveauStatut: StatutReservation,
  ) {
    setError("");
    setSuccess("");

    const libelles: Record<StatutReservation, string> = {
      en_attente: "En attente",
      confirmee: "Confirmée",
      arrivee: "Client arrivé",
      terminee: "Terminée",
      annulee: "Annulée",
    };

    const confirmation =
      nouveauStatut === "annulee"
        ? window.confirm(
            `Annuler la réservation de ${reservation.nom_client} ?`,
          )
        : true;

    if (!confirmation) return;

    try {
      const { error: updateError } = await supabase
        .from("terrasse_reservations")
        .update({
          statut: nouveauStatut,
          updated_at: new Date().toISOString(),
        })
        .eq("id", reservation.id)
        .eq("etablissement_id", establishmentId);

      if (updateError) throw updateError;

      setSuccess(`Statut modifié : ${libelles[nouveauStatut]}.`);
      await chargerDonnees();
    } catch (e) {
      console.error("Erreur de modification :", e);
      setError(erreurMessage(e));
    }
  }

  const compter = (statut: StatutReservation) =>
    reservations.filter((reservation) => reservation.statut === statut).length;

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h2 style={{ margin: "0 0 6px", fontSize: 24 }}>
            Réservations de la Terrasse
          </h2>
          <p style={{ margin: 0, color: "#71717a", fontSize: 13 }}>
            Gestion des clients, des tables et des créneaux horaires
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button style={styles.button} type="button" onClick={onBack}>
            ← Retour
          </button>
          <button
            style={styles.button}
            type="button"
            onClick={() => void chargerDonnees()}
            disabled={loading}
          >
            Actualiser
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            padding: 12,
            marginBottom: 14,
            borderRadius: 8,
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
          }}
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          style={{
            padding: 12,
            marginBottom: 14,
            borderRadius: 8,
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            color: "#166534",
          }}
        >
          {success}
        </div>
      )}

      <div style={styles.grid}>
        <div style={styles.card}>
          <div style={{ color: "#71717a", fontSize: 13 }}>En attente</div>
          <h3 style={{ marginBottom: 0 }}>{compter("en_attente")}</h3>
        </div>
        <div style={styles.card}>
          <div style={{ color: "#71717a", fontSize: 13 }}>Confirmées</div>
          <h3 style={{ marginBottom: 0 }}>{compter("confirmee")}</h3>
        </div>
        <div style={styles.card}>
          <div style={{ color: "#71717a", fontSize: 13 }}>Clients arrivés</div>
          <h3 style={{ marginBottom: 0 }}>{compter("arrivee")}</h3>
        </div>
        <div style={styles.card}>
          <div style={{ color: "#71717a", fontSize: 13 }}>
            Tables disponibles
          </div>
          <h3 style={{ marginBottom: 0 }}>{tables.length}</h3>
        </div>
      </div>

      <section style={styles.card}>
        <h3 style={{ marginTop: 0 }}>Nouvelle réservation</h3>

        {tables.length === 0 && (
          <p style={{ color: "#b91c1c" }}>
            Aucune table active n'est disponible. Crée ou active une table dans
            le module Tables avant d'ajouter une réservation.
          </p>
        )}

        <form onSubmit={creerReservation}>
          <div style={styles.grid}>
            <label style={styles.label}>
              Nom du client *
              <input
                style={styles.input}
                value={nomClient}
                onChange={(e) => setNomClient(e.target.value)}
                required
                maxLength={150}
                placeholder="Nom complet"
              />
            </label>

            <label style={styles.label}>
              Téléphone
              <input
                style={styles.input}
                value={telephone}
                onChange={(e) => setTelephone(e.target.value)}
                maxLength={40}
                placeholder="+243..."
              />
            </label>

            <label style={styles.label}>
              Table *
              <select
                style={styles.input}
                value={tableId}
                onChange={(e) => setTableId(e.target.value)}
                required
                disabled={tables.length === 0}
              >
                {tables.map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.nom} — capacité {table.capacite}
                  </option>
                ))}
              </select>
            </label>

            <label style={styles.label}>
              Nombre de personnes *
              <input
                style={styles.input}
                type="number"
                min="1"
                max="1000"
                value={nombrePersonnes}
                onChange={(e) => setNombrePersonnes(e.target.value)}
                required
              />
            </label>

            <label style={styles.label}>
              Date *
              <input
                style={styles.input}
                type="date"
                value={dateReservation}
                min={dateInitiale}
                onChange={(e) => setDateReservation(e.target.value)}
                required
              />
            </label>

            <label style={styles.label}>
              Heure de début *
              <input
                style={styles.input}
                type="time"
                value={heureDebut}
                onChange={(e) => setHeureDebut(e.target.value)}
                required
              />
            </label>

            <label style={styles.label}>
              Heure de fin *
              <input
                style={styles.input}
                type="time"
                value={heureFin}
                onChange={(e) => setHeureFin(e.target.value)}
                required
              />
            </label>

            <label style={styles.label}>
              Commentaire
              <input
                style={styles.input}
                value={commentaire}
                onChange={(e) => setCommentaire(e.target.value)}
                maxLength={1000}
                placeholder="Occasion, préférences..."
              />
            </label>
          </div>

          <div style={{ marginTop: 16 }}>
            <button
              type="submit"
              style={{
                ...styles.primary,
                opacity: saving || tables.length === 0 ? 0.6 : 1,
              }}
              disabled={saving || tables.length === 0}
            >
              {saving ? "Enregistrement..." : "Enregistrer la réservation"}
            </button>
          </div>
        </form>
      </section>

      <section style={styles.card}>
        <h3 style={{ marginTop: 0 }}>Liste des réservations</h3>

        <div style={styles.grid}>
          <label style={styles.label}>
            Rechercher
            <input
              style={styles.input}
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Client, téléphone ou table"
            />
          </label>

          <label style={styles.label}>
            Filtrer par date
            <input
              style={styles.input}
              type="date"
              value={filtreDate}
              onChange={(e) => setFiltreDate(e.target.value)}
            />
          </label>

          <label style={styles.label}>
            Filtrer par statut
            <select
              style={styles.input}
              value={filtreStatut}
              onChange={(e) =>
                setFiltreStatut(e.target.value as StatutReservation | "tous")
              }
            >
              {STATUTS.map((statut) => (
                <option key={statut.value} value={statut.value}>
                  {statut.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </section>

      {loading ? (
        <div style={styles.card}>Chargement des réservations...</div>
      ) : reservationsFiltrees.length === 0 ? (
        <div style={styles.card}>
          Aucune réservation ne correspond à ces critères.
        </div>
      ) : (
        <div style={styles.tableWrap}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Date</th>
                <th style={styles.th}>Horaire</th>
                <th style={styles.th}>Client</th>
                <th style={styles.th}>Téléphone</th>
                <th style={styles.th}>Table</th>
                <th style={styles.th}>Personnes</th>
                <th style={styles.th}>Statut</th>
                <th style={styles.th}>Commentaire</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {reservationsFiltrees.map((reservation) => (
                <tr key={reservation.id}>
                  <td style={styles.td}>
                    {formatDate(reservation.date_reservation)}
                  </td>
                  <td style={styles.td}>
                    {formatHeure(reservation.heure_debut)} –{" "}
                    {formatHeure(reservation.heure_fin)}
                  </td>
                  <td style={styles.td}>{reservation.nom_client}</td>
                  <td style={styles.td}>
                    {reservation.telephone_client || "—"}
                  </td>
                  <td style={styles.td}>
                    {reservation.terrasse_tables?.nom ||
                      tables.find((t) => t.id === reservation.table_id)?.nom ||
                      "Table"}
                  </td>
                  <td style={styles.td}>{reservation.nombre_personnes}</td>
                  <td style={styles.td}>{reservation.statut}</td>
                  <td style={styles.td}>{reservation.commentaire || "—"}</td>
                  <td style={styles.td}>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                        minWidth: 135,
                      }}
                    >
                      {reservation.statut === "en_attente" && (
                        <button
                          style={styles.primary}
                          type="button"
                          onClick={() =>
                            void changerStatut(reservation, "confirmee")
                          }
                        >
                          Confirmer
                        </button>
                      )}

                      {reservation.statut === "confirmee" && (
                        <button
                          style={styles.button}
                          type="button"
                          onClick={() =>
                            void changerStatut(reservation, "arrivee")
                          }
                        >
                          Client arrivé
                        </button>
                      )}

                      {reservation.statut === "arrivee" && (
                        <button
                          style={styles.button}
                          type="button"
                          onClick={() =>
                            void changerStatut(reservation, "terminee")
                          }
                        >
                          Terminer
                        </button>
                      )}

                      {["en_attente", "confirmee"].includes(
                        reservation.statut,
                      ) && (
                        <button
                          style={styles.button}
                          type="button"
                          onClick={() =>
                            void changerStatut(reservation, "annulee")
                          }
                        >
                          Annuler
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

      <p style={{ color: "#71717a", fontSize: 12, marginTop: 12 }}>
        {reservationsFiltrees.length} réservation(s) affichée(s) sur{" "}
        {reservations.length} chargée(s). Les réservations annulées ne bloquent
        pas un créneau horaire.
      </p>
    </div>
  );
}
