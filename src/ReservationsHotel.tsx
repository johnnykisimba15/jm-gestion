
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Chambre = {
  id: string;
  numero: string;
  nom: string | null;
  type_chambre: string;
  capacite: number;
  prix_nuit: number;
  devise: string;
  statut: string;
  actif: boolean;
};

type Client = {
  id: string;
  nom: string;
  postnom: string | null;
  prenom: string | null;
  telephone: string | null;
  actif: boolean;
};

type Reservation = {
  id: string;
  etablissement_id: string;
  chambre_id: string;
  client_id: string;
  date_arrivee_prevue: string;
  heure_arrivee_prevue: string | null;
  date_depart_prevue: string;
  heure_depart_prevue: string | null;
  nombre_nuits: number;
  prix_nuit: number;
  montant_total: number;
  acompte: number;
  devise: string;
  statut: string;
  notes: string | null;
  utilisateur_id: string | null;
  created_at: string;
  updated_at: string;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

type Formulaire = {
  chambre_id: string;
  client_id: string;
  date_arrivee_prevue: string;
  heure_arrivee_prevue: string;
  date_depart_prevue: string;
  heure_depart_prevue: string;
  prix_nuit: string;
  acompte: string;
  devise: string;
  statut: string;
  notes: string;
};

const aujourdHui = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const formulaireVide = (): Formulaire => ({
  chambre_id: "",
  client_id: "",
  date_arrivee_prevue: aujourdHui(),
  heure_arrivee_prevue: "14:00",
  date_depart_prevue: "",
  heure_depart_prevue: "12:00",
  prix_nuit: "",
  acompte: "0",
  devise: "CDF",
  statut: "CONFIRMEE",
  notes: "",
});

const num = (v: number | string | null | undefined) => {
  const resultat = Number(v ?? 0);
  return Number.isFinite(resultat) ? resultat : 0;
};

const formatMontant = (v: number) =>
  new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v);

const nomClient = (c?: Client) =>
  c ? [c.nom, c.postnom, c.prenom].filter(Boolean).join(" ") : "Client inconnu";

const calculerNuits = (arrivee: string, depart: string) => {
  if (!arrivee || !depart) return 0;

  const debut = new Date(`${arrivee}T12:00:00`);
  const fin = new Date(`${depart}T12:00:00`);

  if (Number.isNaN(debut.getTime()) || Number.isNaN(fin.getTime())) {
    return 0;
  }

  return Math.round((fin.getTime() - debut.getTime()) / 86400000);
};

const statuts = [
  { value: "EN_ATTENTE", label: "En attente" },
  { value: "CONFIRMEE", label: "Confirmée" },
  { value: "ANNULEE", label: "Annulée" },
  { value: "ARRIVEE", label: "Client arrivé" },
  { value: "TERMINEE", label: "Terminée" },
];

const statutsActifs = ["EN_ATTENTE", "CONFIRMEE", "ARRIVEE"];

const messageErreurSupabase = (e: unknown): string => {
  const erreur = e as {
    message?: string;
    code?: string;
    details?: string;
    hint?: string;
  };

  const code = erreur?.code ?? "";
  const detail = erreur?.message ?? "";

  if (
    code === "23P01" ||
    detail.toLowerCase().includes("hotel_reservations_pas_chevauchement")
  ) {
    return "Cette chambre est déjà réservée sur une partie de ces dates. Choisissez une autre chambre ou une autre période.";
  }

  if (code === "23503") {
    return "La chambre ou le client sélectionné n'existe plus. Actualisez la liste puis réessayez.";
  }

  if (code === "23514") {
    return "Certaines valeurs ne respectent pas les règles de la base de données. Vérifiez les dates, le nombre de nuits, la devise et l'acompte.";
  }

  if (code === "42501" || detail.toLowerCase().includes("permission denied")) {
    return "Vous n'avez pas les droits nécessaires pour effectuer cette opération dans cet établissement.";
  }

  if (detail.toLowerCase().includes("row-level security")) {
    return "Accès refusé par les règles de sécurité Supabase. Vérifiez les droits de votre compte pour cet établissement.";
  }

  return detail || "Une erreur inattendue est survenue. Réessayez.";
};

const styles: Record<string, React.CSSProperties> = {
  page: {
    padding: 24,
    background: "#f7f7f8",
    minHeight: "100%",
    color: "#18181b",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 22,
  },
  titre: { fontSize: 25, fontWeight: 800, margin: 0 },
  secondaire: { color: "#71717a", fontSize: 13, marginTop: 6 },
  bouton: {
    border: "1px solid #e4e4e7",
    borderRadius: 8,
    padding: "10px 13px",
    background: "#fff",
    color: "#18181b",
    fontWeight: 700,
    cursor: "pointer",
  },
  rouge: {
    background: "#b91c1c",
    color: "#fff",
    borderColor: "#b91c1c",
  },
  panneau: {
    padding: 18,
    background: "#fff",
    border: "1px solid #e4e4e7",
    borderRadius: 12,
    marginBottom: 20,
  },
  grille: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: 14,
  },
  label: { display: "block", fontSize: 13, fontWeight: 700 },
  champ: {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 11px",
    border: "1px solid #d4d4d8",
    borderRadius: 8,
    background: "#fff",
    color: "#18181b",
    marginTop: 6,
    fontSize: 14,
  },
  cartes: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
    gap: 14,
    marginBottom: 20,
  },
  carte: {
    background: "#fff",
    border: "1px solid #e4e4e7",
    borderRadius: 12,
    padding: 17,
  },
  tableauWrapper: { overflowX: "auto", width: "100%" },
  tableau: {
    width: "100%",
    minWidth: 1050,
    borderCollapse: "collapse",
    fontSize: 13,
  },
  cellule: {
    borderBottom: "1px solid #e4e4e7",
    padding: 11,
    textAlign: "left",
    verticalAlign: "middle",
  },
  erreur: {
    background: "#fef2f2",
    color: "#991b1b",
    border: "1px solid #fecaca",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  succes: {
    background: "#f0fdf4",
    color: "#166534",
    border: "1px solid #bbf7d0",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
};

export default function ReservationsHotel({
  establishmentId,
  onBack,
}: Props) {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [reservationsConverties, setReservationsConverties] = useState<Set<string>>(
    () => new Set()
  );
  const [chambres, setChambres] = useState<Chambre[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [form, setForm] = useState<Formulaire>(formulaireVide());
  const [editionId, setEditionId] = useState<string | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [recherche, setRecherche] = useState("");
  const [filtreStatut, setFiltreStatut] = useState("TOUS");
  const [filtreDate, setFiltreDate] = useState("");
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const charger = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Identifiant de l'établissement manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [r, ch, cl, sejours] = await Promise.all([
        supabase
          .from("hotel_reservations")
          .select("*")
          .eq("etablissement_id", establishmentId)
          .order("date_arrivee_prevue", { ascending: true }),

        supabase
          .from("chambres")
          .select(
            "id, numero, nom, type_chambre, capacite, prix_nuit, devise, statut, actif"
          )
          .eq("etablissement_id", establishmentId)
          .eq("actif", true)
          .order("numero", { ascending: true }),

        supabase
          .from("clients")
          .select("id, nom, postnom, prenom, telephone, actif")
          .eq("etablissement_id", establishmentId)
          .eq("actif", true)
          .order("nom", { ascending: true }),

        supabase
          .from("hotel_sejours")
          .select("reservation_id")
          .eq("etablissement_id", establishmentId)
          .not("reservation_id", "is", null),
      ]);

      if (r.error) throw r.error;
      if (ch.error) throw ch.error;
      if (cl.error) throw cl.error;
      if (sejours.error) throw sejours.error;

      setReservations((r.data ?? []) as Reservation[]);
      setChambres((ch.data ?? []) as Chambre[]);
      setClients((cl.data ?? []) as Client[]);
      setReservationsConverties(
        new Set(
          (sejours.data ?? [])
            .map((sejour: { reservation_id: string | null }) => sejour.reservation_id)
            .filter((id: string | null): id is string => Boolean(id))
        )
      );
    } catch (e) {
      setErreur(messageErreurSupabase(e));
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const chambresParId = useMemo(
    () => new Map(chambres.map((c) => [c.id, c])),
    [chambres]
  );

  const clientsParId = useMemo(
    () => new Map(clients.map((c) => [c.id, c])),
    [clients]
  );

  const nuits = calculerNuits(
    form.date_arrivee_prevue,
    form.date_depart_prevue
  );

  const prixNuit = num(form.prix_nuit);
  const total = nuits > 0 ? nuits * prixNuit : 0;
  const acompte = num(form.acompte);
  const solde = Math.max(total - acompte, 0);

  const reservationFiltree = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");

    return reservations.filter((r) => {
      const client = clientsParId.get(r.client_id);
      const chambre = chambresParId.get(r.chambre_id);

      const texte = [
        nomClient(client),
        client?.telephone ?? "",
        chambre?.numero ?? "",
        chambre?.nom ?? "",
        r.notes ?? "",
      ]
        .join(" ")
        .toLocaleLowerCase("fr");

      return (
        (!terme || texte.includes(terme)) &&
        (filtreStatut === "TOUS" || r.statut === filtreStatut) &&
        (!filtreDate || r.date_arrivee_prevue === filtreDate)
      );
    });
  }, [
    reservations,
    clientsParId,
    chambresParId,
    recherche,
    filtreStatut,
    filtreDate,
  ]);

  const compter = (statut?: string) =>
    reservations.filter((r) => !statut || r.statut === statut).length;

  const modifier = (champ: keyof Formulaire, valeur: string) => {
    setForm((ancien) => {
      const suivant = { ...ancien, [champ]: valeur };

      if (champ === "chambre_id") {
        const chambre = chambres.find((c) => c.id === valeur);

        if (chambre) {
          suivant.prix_nuit = String(num(chambre.prix_nuit));
          suivant.devise = ["CDF", "USD"].includes(chambre.devise)
            ? chambre.devise
            : "CDF";
        }
      }

      return suivant;
    });
  };

  const nouvelleReservation = () => {
    setEditionId(null);
    setForm(formulaireVide());
    setErreur("");
    setMessage("");
    setOuvert(true);
  };

  const ouvrirEdition = (r: Reservation) => {
    if (reservationsConverties.has(r.id)) {
      setErreur(
        "Cette réservation est déjà liée à un séjour. Gérez maintenant le séjour dans le module Séjours."
      );
      return;
    }

    setEditionId(r.id);

    setForm({
      chambre_id: r.chambre_id,
      client_id: r.client_id,
      date_arrivee_prevue: r.date_arrivee_prevue,
      heure_arrivee_prevue: r.heure_arrivee_prevue?.slice(0, 5) ?? "",
      date_depart_prevue: r.date_depart_prevue,
      heure_depart_prevue: r.heure_depart_prevue?.slice(0, 5) ?? "",
      prix_nuit: String(r.prix_nuit),
      acompte: String(r.acompte),
      devise: r.devise,
      statut: r.statut,
      notes: r.notes ?? "",
    });

    setErreur("");
    setMessage("");
    setOuvert(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const enregistrer = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setErreur("");
    setMessage("");

    if (!establishmentId) {
      setErreur("Identifiant de l'établissement manquant.");
      return;
    }

    if (!form.chambre_id || !form.client_id) {
      setErreur("Sélectionnez une chambre et un client.");
      return;
    }

    const chambreChoisie = chambresParId.get(form.chambre_id);
    const clientChoisi = clientsParId.get(form.client_id);

    // Lors d'une modification, une chambre ou un client peut avoir été
    // archivé depuis l'ouverture du formulaire. On refuse les références
    // qui ne sont plus disponibles dans les listes actives.
    if (!chambreChoisie || !clientChoisi) {
      setErreur(
        "La chambre ou le client n'est plus actif ou disponible. Actualisez les données puis réessayez."
      );
      return;
    }

    if (!form.date_arrivee_prevue || !form.date_depart_prevue || nuits <= 0) {
      setErreur(
        "La date de départ doit être postérieure à la date d'arrivée."
      );
      return;
    }

    if (
      !Number.isFinite(prixNuit) ||
      prixNuit < 0 ||
      !Number.isFinite(acompte) ||
      acompte < 0
    ) {
      setErreur("Le prix et l'acompte doivent être positifs ou nuls.");
      return;
    }

    if (!["CDF", "USD"].includes(form.devise)) {
      setErreur("Sélectionnez une devise valide.");
      return;
    }

    if (form.devise !== chambreChoisie.devise) {
      setErreur(
        `La chambre sélectionnée est tarifée en ${chambreChoisie.devise}. La réservation doit utiliser cette devise.`
      );
      return;
    }

    if (acompte > total) {
      setErreur("L'acompte ne peut pas dépasser le montant total.");
      return;
    }

    if (!statuts.some((s) => s.value === form.statut)) {
      setErreur("Sélectionnez un statut de réservation valide.");
      return;
    }

    if (
      ["ANNULEE", "TERMINEE", "ARRIVEE"].includes(form.statut) &&
      !editionId
    ) {
      setErreur(
        "Pour une nouvelle réservation, choisissez En attente ou Confirmée. Le statut évoluera ensuite."
      );
      return;
    }

    // Vérification rapide côté interface. La contrainte PostgreSQL
    // hotel_reservations_pas_chevauchement reste la protection définitive,
    // y compris si deux utilisateurs enregistrent en même temps.
    const conflit = reservations.find((r) => {
      if (r.id === editionId) return false;
      if (r.etablissement_id !== establishmentId) return false;
      if (r.chambre_id !== form.chambre_id) return false;
      if (!statutsActifs.includes(r.statut)) return false;
      if (!statutsActifs.includes(form.statut)) return false;

      return (
        form.date_arrivee_prevue < r.date_depart_prevue &&
        form.date_depart_prevue > r.date_arrivee_prevue
      );
    });

    if (conflit) {
      setErreur(
        `Cette chambre est déjà réservée du ${conflit.date_arrivee_prevue} au ${conflit.date_depart_prevue}. Choisissez d'autres dates ou une autre chambre.`
      );
      return;
    }

    setEnregistrement(true);

    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getUser();

      if (sessionError) throw sessionError;

      const utilisateurId = sessionData.user?.id;

      if (!utilisateurId) {
        throw new Error(
          "Votre session a expiré. Connectez-vous de nouveau avant d'enregistrer."
        );
      }

      // Ne jamais traiter l'acompte comme un paiement de séjour ici.
      // Il sera enregistré dans l'historique des paiements lorsque
      // le processus de création du séjour aura été relié à cette réservation.
      const donnees = {
        etablissement_id: establishmentId,
        chambre_id: form.chambre_id,
        client_id: form.client_id,
        date_arrivee_prevue: form.date_arrivee_prevue,
        heure_arrivee_prevue: form.heure_arrivee_prevue || null,
        date_depart_prevue: form.date_depart_prevue,
        heure_depart_prevue: form.heure_depart_prevue || null,
        nombre_nuits: nuits,
        prix_nuit: prixNuit,
        montant_total: total,
        acompte,
        devise: form.devise,
        statut: form.statut,
        notes: form.notes.trim() || null,
        utilisateur_id: utilisateurId,
        updated_at: new Date().toISOString(),
      };

      if (editionId) {
        const { error: updateError } = await supabase
          .from("hotel_reservations")
          .update(donnees)
          .eq("id", editionId)
          .eq("etablissement_id", establishmentId);

        if (updateError) throw updateError;

        setMessage("Réservation modifiée avec succès.");
      } else {
        const { error: insertError } = await supabase
          .from("hotel_reservations")
          .insert(donnees);

        if (insertError) throw insertError;

        setMessage("Réservation enregistrée avec succès.");
      }

      setOuvert(false);
      setEditionId(null);
      setForm(formulaireVide());

      await charger();
    } catch (e) {
      setErreur(messageErreurSupabase(e));
    } finally {
      setEnregistrement(false);
    }
  };

  const changerStatut = async (r: Reservation, statut: string) => {
    setErreur("");
    setMessage("");

    if (reservationsConverties.has(r.id)) {
      setErreur(
        "Cette réservation est déjà liée à un séjour. Gérez son état dans le module Séjours."
      );
      return;
    }

    if (statut === "ARRIVEE" || statut === "TERMINEE") {
      setErreur(
        "Pour enregistrer l'arrivée, utilisez « Créer le séjour ». La fin du séjour se gère dans le module Séjours."
      );
      return;
    }

    if (!statuts.some((s) => s.value === statut)) {
      setErreur("Statut invalide.");
      return;
    }

    if (r.statut === "TERMINEE" || r.statut === "ANNULEE") {
      setErreur(
        "Cette réservation est terminée ou annulée. Son statut ne peut plus être modifié ici."
      );
      return;
    }

    if (statut === "ARRIVEE") {
      const conflit = reservations.find(
        (autre) =>
          autre.id !== r.id &&
          autre.etablissement_id === establishmentId &&
          autre.chambre_id === r.chambre_id &&
          autre.statut === "ARRIVEE" &&
          r.date_arrivee_prevue < autre.date_depart_prevue &&
          r.date_depart_prevue > autre.date_arrivee_prevue
      );

      if (conflit) {
        setErreur(
          "Cette chambre est déjà associée à une autre réservation avec un client arrivé."
        );
        return;
      }
    }

    setEnregistrement(true);

    try {
      const { error: updateError } = await supabase
        .from("hotel_reservations")
        .update({
          statut,
          updated_at: new Date().toISOString(),
        })
        .eq("id", r.id)
        .eq("etablissement_id", establishmentId);

      if (updateError) throw updateError;

      setMessage("Statut de réservation mis à jour.");
      await charger();
    } catch (e) {
      setErreur(messageErreurSupabase(e));
    } finally {
      setEnregistrement(false);
    }
  };

  const creerSejour = async (r: Reservation) => {
    setErreur("");
    setMessage("");

    if (reservationsConverties.has(r.id)) {
      setErreur("Un séjour existe déjà pour cette réservation.");
      return;
    }

    if (!["EN_ATTENTE", "CONFIRMEE"].includes(r.statut)) {
      setErreur(
        "Seules les réservations en attente ou confirmées peuvent être converties en séjour."
      );
      return;
    }

    const chambre = chambresParId.get(r.chambre_id);
    const client = clientsParId.get(r.client_id);

    const confirme = window.confirm(
      `Créer le séjour pour ${nomClient(client)} — chambre ${chambre?.numero ?? "inconnue"} ?\n\n` +
        `Total : ${formatMontant(num(r.montant_total))} ${r.devise}.\n` +
        `Acompte déclaré : ${formatMontant(num(r.acompte))} ${r.devise}.\n\n` +
        "L'acompte ne sera pas enregistré comme paiement. Vous devrez enregistrer tout paiement réellement reçu dans Paiements hôtel."
    );

    if (!confirme) return;

    setEnregistrement(true);

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "convertir_reservation_en_sejour",
        {
          p_etablissement_id: establishmentId,
          p_reservation_id: r.id,
        }
      );

      if (rpcError) throw rpcError;

      if (!data || typeof data !== "string") {
        throw new Error(
          "Supabase n'a pas retourné l'identifiant du séjour créé. Actualisez la liste avant de réessayer."
        );
      }

      setReservationsConverties((precedentes) => {
        const suivantes = new Set(precedentes);
        suivantes.add(r.id);
        return suivantes;
      });
      setMessage(
        "Séjour créé avec succès. Enregistrez séparément tout paiement réellement reçu dans Paiements hôtel."
      );
      await charger();
    } catch (e) {
      setErreur(messageErreurSupabase(e));
    } finally {
      setEnregistrement(false);
    }
  };

  const supprimer = async (r: Reservation) => {
    setErreur("");
    setMessage("");

    if (reservationsConverties.has(r.id)) {
      setErreur(
        "Cette réservation est liée à un séjour et ne peut pas être supprimée ici."
      );
      return;
    }

    if (r.statut === "ARRIVEE" || r.statut === "TERMINEE") {
      setErreur(
        "Une réservation arrivée ou terminée ne peut pas être supprimée ici."
      );
      return;
    }

    if (
      !window.confirm(
        "Supprimer définitivement cette réservation ? Cette action est irréversible."
      )
    ) {
      return;
    }

    setEnregistrement(true);

    try {
      const { error: deleteError } = await supabase
        .from("hotel_reservations")
        .delete()
        .eq("id", r.id)
        .eq("etablissement_id", establishmentId);

      if (deleteError) throw deleteError;

      setMessage("Réservation supprimée.");
      await charger();
    } catch (e) {
      setErreur(messageErreurSupabase(e));
    } finally {
      setEnregistrement(false);
    }
  };

  const imprimer = () => window.print();

  return (
    <div style={styles.page}>
      <style>{`
        @media print {
          body { background: white !important; }
          .reservation-no-print { display: none !important; }
          .reservation-print { padding: 0 !important; background: white !important; }
          .reservation-print table { min-width: 0 !important; font-size: 10px !important; }
          .reservation-print th, .reservation-print td { padding: 5px !important; }
        }
      `}</style>

      <div className="reservation-print">
        <header
          style={styles.header}
          className="reservation-no-print"
        >
          <div>
            <h1 style={styles.titre}>Réservations hôtelières</h1>
            <div style={styles.secondaire}>
              Gestion des chambres, clients, dates et acomptes
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              style={styles.bouton}
              onClick={onBack}
            >
              ← Retour
            </button>

            <button
              type="button"
              style={styles.bouton}
              onClick={imprimer}
            >
              Imprimer
            </button>

            <button
              type="button"
              style={{ ...styles.bouton, ...styles.rouge }}
              onClick={nouvelleReservation}
              disabled={enregistrement}
            >
              + Nouvelle réservation
            </button>
          </div>
        </header>

        {erreur && (
          <div style={styles.erreur} role="alert">
            {erreur}
          </div>
        )}

        {message && (
          <div style={styles.succes} role="status">
            {message}
          </div>
        )}

        <section style={styles.cartes}>
          {[
            {
              label: "Toutes les réservations",
              value: compter(),
            },
            {
              label: "Confirmées",
              value: compter("CONFIRMEE"),
            },
            {
              label: "En attente",
              value: compter("EN_ATTENTE"),
            },
            {
              label: "Clients arrivés",
              value: compter("ARRIVEE"),
            },
          ].map((c) => (
            <div style={styles.carte} key={c.label}>
              <div style={styles.secondaire}>{c.label}</div>
              <div
                style={{
                  fontSize: 27,
                  fontWeight: 800,
                  marginTop: 8,
                }}
              >
                {c.value}
              </div>
            </div>
          ))}
        </section>

        {ouvert && (
          <section style={styles.panneau}>
            <h2 style={{ marginTop: 0 }}>
              {editionId
                ? "Modifier une réservation"
                : "Nouvelle réservation"}
            </h2>

            {chambres.length === 0 && (
              <div style={styles.erreur}>
                Aucune chambre active n'a été trouvée pour cet établissement.
                Ajoutez d'abord une chambre dans le module Chambres.
              </div>
            )}

            {clients.length === 0 && (
              <div style={styles.erreur}>
                Aucun client actif n'a été trouvé. Ajoutez d'abord un client
                dans le module Clients.
              </div>
            )}

            <form onSubmit={enregistrer}>
              <div style={styles.grille}>
                <label style={styles.label}>
                  Chambre
                  <select
                    style={styles.champ}
                    required
                    value={form.chambre_id}
                    onChange={(e) =>
                      modifier("chambre_id", e.target.value)
                    }
                  >
                    <option value="">Choisir une chambre</option>
                    {chambres.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.numero}
                        {c.nom ? ` — ${c.nom}` : ""} · {c.type_chambre} ·{" "}
                        {formatMontant(num(c.prix_nuit))} {c.devise}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={styles.label}>
                  Client
                  <select
                    style={styles.champ}
                    required
                    value={form.client_id}
                    onChange={(e) =>
                      modifier("client_id", e.target.value)
                    }
                  >
                    <option value="">Choisir un client</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {nomClient(c)}
                        {c.telephone ? ` — ${c.telephone}` : ""}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={styles.label}>
                  Date d'arrivée
                  <input
                    style={styles.champ}
                    type="date"
                    required
                    value={form.date_arrivee_prevue}
                    onChange={(e) =>
                      modifier("date_arrivee_prevue", e.target.value)
                    }
                  />
                </label>

                <label style={styles.label}>
                  Heure d'arrivée prévue
                  <input
                    style={styles.champ}
                    type="time"
                    value={form.heure_arrivee_prevue}
                    onChange={(e) =>
                      modifier("heure_arrivee_prevue", e.target.value)
                    }
                  />
                </label>

                <label style={styles.label}>
                  Date de départ
                  <input
                    style={styles.champ}
                    type="date"
                    required
                    value={form.date_depart_prevue}
                    onChange={(e) =>
                      modifier("date_depart_prevue", e.target.value)
                    }
                  />
                </label>

                <label style={styles.label}>
                  Heure de départ prévue
                  <input
                    style={styles.champ}
                    type="time"
                    value={form.heure_depart_prevue}
                    onChange={(e) =>
                      modifier("heure_depart_prevue", e.target.value)
                    }
                  />
                </label>

                <label style={styles.label}>
                  Prix par nuit
                  <input
                    style={styles.champ}
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.prix_nuit}
                    onChange={(e) =>
                      modifier("prix_nuit", e.target.value)
                    }
                  />
                </label>

                <label style={styles.label}>
                  Devise
                  <select
                    style={styles.champ}
                    value={form.devise}
                    onChange={(e) => modifier("devise", e.target.value)}
                  >
                    <option value="CDF">CDF</option>
                    <option value="USD">USD</option>
                  </select>
                </label>

                <label style={styles.label}>
                  Acompte déclaré
                  <input
                    style={styles.champ}
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.acompte}
                    onChange={(e) => modifier("acompte", e.target.value)}
                  />
                  <span style={styles.secondaire}>
                    À rapprocher du paiement réel lors de la création du séjour.
                  </span>
                </label>

                <label style={styles.label}>
                  Statut
                  <select
                    style={styles.champ}
                    value={form.statut}
                    onChange={(e) => modifier("statut", e.target.value)}
                  >
                    {statuts.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={styles.label}>
                  Notes
                  <input
                    style={styles.champ}
                    maxLength={2000}
                    value={form.notes}
                    onChange={(e) => modifier("notes", e.target.value)}
                    placeholder="Demandes particulières..."
                  />
                </label>
              </div>

              <div
                style={{
                  ...styles.cartes,
                  marginTop: 18,
                  marginBottom: 0,
                }}
              >
                <div style={styles.carte}>
                  <div style={styles.secondaire}>Nombre de nuits</div>
                  <div style={{ fontSize: 23, fontWeight: 800 }}>
                    {Math.max(nuits, 0)}
                  </div>
                </div>

                <div style={styles.carte}>
                  <div style={styles.secondaire}>Montant total</div>
                  <div style={{ fontSize: 23, fontWeight: 800 }}>
                    {formatMontant(total)} {form.devise}
                  </div>
                </div>

                <div style={styles.carte}>
                  <div style={styles.secondaire}>Solde indicatif</div>
                  <div
                    style={{
                      fontSize: 23,
                      fontWeight: 800,
                      color: "#b91c1c",
                    }}
                  >
                    {formatMontant(solde)} {form.devise}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: 10,
                  marginTop: 18,
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="submit"
                  disabled={enregistrement || chambres.length === 0 || clients.length === 0}
                  style={{
                    ...styles.bouton,
                    ...styles.rouge,
                    opacity: enregistrement ? 0.6 : 1,
                  }}
                >
                  {enregistrement
                    ? "Enregistrement..."
                    : editionId
                      ? "Enregistrer les modifications"
                      : "Enregistrer la réservation"}
                </button>

                <button
                  type="button"
                  style={styles.bouton}
                  disabled={enregistrement}
                  onClick={() => {
                    setOuvert(false);
                    setEditionId(null);
                    setForm(formulaireVide());
                    setErreur("");
                  }}
                >
                  Annuler
                </button>
              </div>
            </form>
          </section>
        )}

        <section style={styles.panneau}>
          <h2 style={{ marginTop: 0 }}>Liste des réservations</h2>
          <p style={styles.secondaire}>
            Utilisez « Créer le séjour » à l'arrivée du client. L'acompte déclaré
            n'est pas enregistré automatiquement comme paiement.
          </p>

          <div
            className="reservation-no-print"
            style={{ ...styles.grille, marginBottom: 18 }}
          >
            <label style={styles.label}>
              Recherche
              <input
                style={styles.champ}
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Client, téléphone, chambre..."
              />
            </label>

            <label style={styles.label}>
              Date d'arrivée
              <input
                style={styles.champ}
                type="date"
                value={filtreDate}
                onChange={(e) => setFiltreDate(e.target.value)}
              />
            </label>

            <label style={styles.label}>
              Statut
              <select
                style={styles.champ}
                value={filtreStatut}
                onChange={(e) => setFiltreStatut(e.target.value)}
              >
                <option value="TOUS">Tous les statuts</option>
                {statuts.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>

            <div style={{ alignSelf: "end", display: "flex", gap: 8 }}>
              <button
                type="button"
                style={styles.bouton}
                onClick={() => {
                  setRecherche("");
                  setFiltreDate("");
                  setFiltreStatut("TOUS");
                }}
              >
                Réinitialiser
              </button>

              <button
                type="button"
                style={styles.bouton}
                onClick={() => void charger()}
                disabled={chargement}
              >
                Actualiser
              </button>
            </div>
          </div>

          {chargement ? (
            <p>Chargement des réservations...</p>
          ) : reservationFiltree.length === 0 ? (
            <p style={styles.secondaire}>Aucune réservation trouvée.</p>
          ) : (
            <div style={styles.tableauWrapper}>
              <table style={styles.tableau}>
                <thead>
                  <tr style={{ background: "#f4f4f5" }}>
                    {[
                      "Chambre",
                      "Client",
                      "Téléphone",
                      "Arrivée",
                      "Départ",
                      "Nuits",
                      "Total",
                      "Acompte",
                      "Solde",
                      "Devise",
                      "Statut",
                      "Actions",
                    ].map((t) => (
                      <th key={t} style={styles.cellule}>
                        {t}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {reservationFiltree.map((r) => {
                    const c = chambresParId.get(r.chambre_id);
                    const cl = clientsParId.get(r.client_id);
                    const reste = Math.max(
                      num(r.montant_total) - num(r.acompte),
                      0
                    );

                    const libelleStatut =
                      statuts.find((s) => s.value === r.statut)?.label ??
                      r.statut;

                    return (
                      <tr key={r.id}>
                        <td style={styles.cellule}>
                          {c
                            ? `${c.numero}${c.nom ? ` — ${c.nom}` : ""}`
                            : "Chambre archivée"}
                        </td>

                        <td style={styles.cellule}>{nomClient(cl)}</td>

                        <td style={styles.cellule}>
                          {cl?.telephone || "—"}
                        </td>

                        <td style={styles.cellule}>
                          {r.date_arrivee_prevue}
                          {r.heure_arrivee_prevue
                            ? ` ${r.heure_arrivee_prevue.slice(0, 5)}`
                            : ""}
                        </td>

                        <td style={styles.cellule}>
                          {r.date_depart_prevue}
                          {r.heure_depart_prevue
                            ? ` ${r.heure_depart_prevue.slice(0, 5)}`
                            : ""}
                        </td>

                        <td style={styles.cellule}>{r.nombre_nuits}</td>

                        <td style={styles.cellule}>
                          {formatMontant(num(r.montant_total))}
                        </td>

                        <td style={styles.cellule}>
                          {formatMontant(num(r.acompte))}
                        </td>

                        <td style={styles.cellule}>
                          {formatMontant(reste)}
                        </td>

                        <td style={styles.cellule}>{r.devise}</td>

                        <td style={styles.cellule}>{libelleStatut}</td>

                        <td style={styles.cellule}>
                          <div
                            className="reservation-no-print"
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              gap: 6,
                            }}
                          >
                            {reservationsConverties.has(r.id) ? (
                              <span
                                style={{
                                  ...styles.bouton,
                                  background: "#f0fdf4",
                                  color: "#166534",
                                  borderColor: "#bbf7d0",
                                  cursor: "default",
                                }}
                              >
                                Séjour créé
                              </span>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  style={styles.bouton}
                                  disabled={enregistrement}
                                  onClick={() => ouvrirEdition(r)}
                                >
                                  Modifier
                                </button>

                                {["EN_ATTENTE", "CONFIRMEE"].includes(r.statut) && (
                                  <button
                                    type="button"
                                    style={{ ...styles.bouton, ...styles.rouge }}
                                    disabled={enregistrement}
                                    onClick={() => void creerSejour(r)}
                                  >
                                    Créer le séjour
                                  </button>
                                )}
                              </>
                            )}

                            {!reservationsConverties.has(r.id) &&
                              r.statut !== "ANNULEE" &&
                              r.statut !== "TERMINEE" && (
                                <button
                                  type="button"
                                  style={{
                                    ...styles.bouton,
                                    color: "#b91c1c",
                                  }}
                                  disabled={enregistrement}
                                  onClick={() =>
                                    void changerStatut(r, "ANNULEE")
                                  }
                                >
                                  Annuler
                                </button>
                              )}

                            <button
                              type="button"
                              style={{
                                ...styles.bouton,
                                color: "#b91c1c",
                              }}
                              disabled={
                                enregistrement ||
                                reservationsConverties.has(r.id) ||
                                r.statut === "ARRIVEE" ||
                                r.statut === "TERMINEE"
                              }
                              onClick={() => void supprimer(r)}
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

          <p style={styles.secondaire}>
            {reservationFiltree.length} réservation(s) affichée(s).
          </p>
        </section>
      </div>
    </div>
  );
}
