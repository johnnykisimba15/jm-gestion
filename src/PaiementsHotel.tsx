
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { supabase } from "./lib/supabaseClient";

const db = supabase as any;

type Devise = "CDF" | "USD";

type Chambre = {
  id: string;
  numero: string;
  nom?: string | null;
};

type Client = {
  id: string;
  nom: string;
  prenom?: string | null;
  postnom?: string | null;
  telephone?: string | null;
};

type Sejour = {
  id: string;
  etablissement_id: string;
  chambre_id: string;
  client_id: string | null;
  date_arrivee: string;
  date_depart_prevue: string;
  nombre_nuits: number;
  prix_nuit: number;
  montant_total: number;
  montant_paye: number;
  devise: Devise;
  statut: string;
  chambre?: Chambre | null;
  client?: Client | null;
};

type Paiement = {
  id: string;
  etablissement_id: string;
  sejour_id: string;
  montant: number;
  devise: Devise;
  mode_paiement: string;
  reference?: string | null;
  utilisateur_id?: string | null;
  date_paiement: string;
  created_at: string;
  facture_id?: string | null;
  sejour?: Sejour | null;
};

type FormulairePaiement = {
  sejour_id: string;
  montant: string;
  devise: Devise;
  mode_paiement: string;
  reference: string;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

const ROUGE = "#c62828";
const NOIR = "#202124";
const GRIS = "#6b7280";
const BORDURE = "#e5e7eb";

const formatMontant = (montant: number, devise: Devise) =>
  new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(montant) +
  " " +
  devise;

const formatDate = (date?: string | null) => {
  if (!date) return "—";

  const valeur = new Date(date);
  if (Number.isNaN(valeur.getTime())) return "—";

  return valeur.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
};

const formatDateHeure = (date?: string | null) => {
  if (!date) return "—";

  const valeur = new Date(date);
  if (Number.isNaN(valeur.getTime())) return "—";

  return valeur.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const nomClient = (client?: Client | null) => {
  if (!client) return "Client non renseigné";

  return [client.nom, client.postnom, client.prenom]
    .filter(Boolean)
    .join(" ");
};

const statutPaiement = (sejour: Sejour) => {
  const total = Number(sejour.montant_total) || 0;
  const paye = Number(sejour.montant_paye) || 0;

  if (total <= 0 || paye >= total) return "Payé";
  if (paye > 0) return "Partiellement payé";

  return "Non payé";
};

export default function PaiementsHotel({
  establishmentId,
  onBack,
}: Props) {
  const [sejours, setSejours] = useState<Sejour[]>([]);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState("tous");
  const [afficherFormulaire, setAfficherFormulaire] = useState(false);
  const [sejourSelectionne, setSejourSelectionne] =
    useState<Sejour | null>(null);

  const [formulaire, setFormulaire] = useState<FormulairePaiement>({
    sejour_id: "",
    montant: "",
    devise: "CDF",
    mode_paiement: "Espèces",
    reference: "",
  });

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
        resultatSejours,
        resultatChambres,
        resultatClients,
        resultatPaiements,
      ] = await Promise.all([
        db
          .from("hotel_sejours")
          .select("*")
          .eq("etablissement_id", establishmentId)
          .neq("statut", "annule")
          .order("date_arrivee", { ascending: false }),

        db
          .from("chambres")
          .select("id, numero, nom")
          .eq("etablissement_id", establishmentId),

        db
          .from("clients")
          .select("id, nom, prenom, postnom, telephone")
          .eq("etablissement_id", establishmentId),

        db
          .from("hotel_paiements")
          .select("*")
          .eq("etablissement_id", establishmentId)
          .order("date_paiement", { ascending: false }),
      ]);

      if (resultatSejours.error) throw resultatSejours.error;
      if (resultatChambres.error) throw resultatChambres.error;
      if (resultatClients.error) throw resultatClients.error;
      if (resultatPaiements.error) throw resultatPaiements.error;

      const chambres: Chambre[] = resultatChambres.data || [];
      const clients: Client[] = resultatClients.data || [];

      const listeSejours: Sejour[] = (
        resultatSejours.data || []
      ).map((sejour: Sejour) => ({
        ...sejour,
        chambre:
          chambres.find((c) => c.id === sejour.chambre_id) || null,
        client:
          clients.find((c) => c.id === sejour.client_id) || null,
      }));

      const listePaiements: Paiement[] = (
        resultatPaiements.data || []
      ).map((paiement: Paiement) => ({
        ...paiement,
        sejour:
          listeSejours.find((s) => s.id === paiement.sejour_id) || null,
      }));

      setSejours(listeSejours);
      setPaiements(listePaiements);
    } catch (e: any) {
      console.error(
        "Erreur de chargement des paiements hôteliers :",
        e
      );

      setErreur(
        e?.message ||
          "Impossible de charger les paiements. Vérifie les tables et les autorisations Supabase."
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const sejoursFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();

    return sejours.filter((sejour) => {
      const nom = nomClient(sejour.client).toLowerCase();

      const chambre = (
        sejour.chambre?.numero ||
        sejour.chambre?.nom ||
        ""
      ).toLowerCase();

      const correspondRecherche =
        !terme ||
        nom.includes(terme) ||
        chambre.includes(terme) ||
        sejour.id.toLowerCase().includes(terme);

      const paye = Number(sejour.montant_paye) || 0;
      const total = Number(sejour.montant_total) || 0;

      let correspondFiltre = true;

      if (filtre === "non_paye") {
        correspondFiltre = paye <= 0;
      }

      if (filtre === "partiel") {
        correspondFiltre = paye > 0 && paye < total;
      }

      if (filtre === "paye") {
        correspondFiltre = total > 0 && paye >= total;
      }

      return correspondRecherche && correspondFiltre;
    });
  }, [sejours, recherche, filtre]);

  const statistiques = useMemo(() => {
    const totalSejours = sejours.length;

    const cdf = sejours.filter((s) => s.devise === "CDF");
    const usd = sejours.filter((s) => s.devise === "USD");

    const somme = (
      liste: Sejour[],
      champ: "montant_total" | "montant_paye"
    ) =>
      liste.reduce(
        (total, s) => total + (Number(s[champ]) || 0),
        0
      );

    return {
      totalSejours,
      totalCDF: somme(cdf, "montant_total"),
      payeCDF: somme(cdf, "montant_paye"),
      totalUSD: somme(usd, "montant_total"),
      payeUSD: somme(usd, "montant_paye"),
      nonPayes: sejours.filter(
        (s) => (Number(s.montant_paye) || 0) <= 0
      ).length,
      partiels: sejours.filter(
        (s) =>
          (Number(s.montant_paye) || 0) > 0 &&
          (Number(s.montant_paye) || 0) <
            (Number(s.montant_total) || 0)
      ).length,
    };
  }, [sejours]);

  const ouvrirFormulaire = (sejour?: Sejour) => {
    setErreur("");
    setSucces("");
    setSejourSelectionne(sejour || null);

    setFormulaire({
      sejour_id: sejour?.id || "",
      montant: "",
      devise: sejour?.devise || "CDF",
      mode_paiement: "Espèces",
      reference: "",
    });

    setAfficherFormulaire(true);
  };

  const changerSejour = (id: string) => {
    const sejour = sejours.find((s) => s.id === id) || null;

    setSejourSelectionne(sejour);

    setFormulaire((ancien) => ({
      ...ancien,
      sejour_id: id,
      devise: sejour?.devise || "CDF",
      montant: "",
    }));
  };

  // Enregistrement atomique par la fonction SQL Supabase.
  const enregistrerPaiement = async (
    e: FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setErreur("");
    setSucces("");

    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    const sejour = sejours.find(
      (s) => s.id === formulaire.sejour_id
    );

    if (!sejour) {
      setErreur("Sélectionne un séjour valide.");
      return;
    }

    if (
      sejour.statut === "annule" ||
      sejour.statut === "termine"
    ) {
      setErreur(
        "Ce séjour est terminé ou annulé. Aucun nouveau paiement ne peut être enregistré."
      );
      return;
    }

    const montant = Number(formulaire.montant);
    const total = Number(sejour.montant_total) || 0;
    const dejaPaye = Number(sejour.montant_paye) || 0;
    const solde = Math.max(0, total - dejaPaye);

    if (!Number.isFinite(montant) || montant <= 0) {
      setErreur("Saisis un montant supérieur à zéro.");
      return;
    }

    if (formulaire.devise !== sejour.devise) {
      setErreur(
        "La devise doit être identique à celle du séjour."
      );
      return;
    }

    if (montant > solde + 0.000001) {
      setErreur(
        `Le paiement dépasse le solde restant de ${formatMontant(
          solde,
          sejour.devise
        )}.`
      );
      return;
    }

    setEnregistrement(true);

    try {
      const { data, error } = await db.rpc(
        "enregistrer_paiement_hotel",
        {
          p_etablissement_id: establishmentId,
          p_sejour_id: sejour.id,
          p_montant: montant,
          p_devise: formulaire.devise,
          p_mode_paiement: formulaire.mode_paiement,
          p_reference: formulaire.reference.trim() || null,
          p_facture_id: null,
        }
      );

      if (error) {
        console.error(
          "Erreur SQL lors de l'enregistrement du paiement :",
          error
        );

        throw error;
      }

      if (!data) {
        throw new Error(
          "Aucun identifiant de paiement n'a été retourné. Actualise les données et vérifie l'historique avant de réessayer."
        );
      }

      setSucces(
        "Paiement enregistré avec succès. Le cumul du séjour a été actualisé."
      );

      setAfficherFormulaire(false);
      setSejourSelectionne(null);

      await chargerDonnees();
    } catch (e: any) {
      console.error(
        "Erreur d'enregistrement du paiement hôtelier :",
        e
      );

      setErreur(
        e?.message ||
          "Impossible d'enregistrer ce paiement. Vérifie les autorisations Supabase et la fonction SQL."
      );
    } finally {
      setEnregistrement(false);
    }
  };

  const imprimerRecu = (paiement: Paiement) => {
    const sejour =
      paiement.sejour ||
      sejours.find((s) => s.id === paiement.sejour_id);

    if (!sejour) {
      setErreur(
        "Impossible de retrouver le séjour associé à ce paiement."
      );
      return;
    }

    const numero = paiement.id.slice(0, 8).toUpperCase();

    const chambre =
      sejour.chambre?.numero ||
      sejour.chambre?.nom ||
      "—";

    const total = Number(sejour.montant_total) || 0;
    const paye = Number(sejour.montant_paye) || 0;
    const solde = Math.max(0, total - paye);

    const echapper = (valeur: string) =>
      valeur.replace(/[&<>"']/g, (caractere) => {
        const entites: Record<string, string> = {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        };

        return entites[caractere];
      });

    const contenu = `
      <!DOCTYPE html>
      <html lang="fr">
      <head>
        <meta charset="UTF-8">
        <title>Reçu de paiement ${numero}</title>
        <style>
          * { box-sizing: border-box; }
          body {
            font-family: Arial, sans-serif;
            color: #202124;
            max-width: 700px;
            margin: 30px auto;
            padding: 25px;
          }
          .entete {
            text-align: center;
            border-bottom: 3px solid #c62828;
            padding-bottom: 15px;
          }
          h1 { margin: 0; font-size: 25px; }
          h2 { color: #c62828; font-size: 19px; }
          .ligne {
            display: flex;
            justify-content: space-between;
            gap: 20px;
            padding: 9px 0;
            border-bottom: 1px solid #ddd;
          }
          .important { font-size: 18px; font-weight: bold; }
          .pied {
            margin-top: 35px;
            text-align: center;
            color: #666;
            font-size: 12px;
          }
          @media print {
            body { margin: 0; padding: 10px; }
          }
        </style>
      </head>
      <body>
        <div class="entete">
          <h1>MAISON D'HÔTEL</h1>
          <p>Reçu officiel de paiement</p>
          <h2>REÇU N° ${numero}</h2>
        </div>

        <div class="ligne">
          <span>Date du paiement</span>
          <strong>${echapper(formatDateHeure(paiement.date_paiement))}</strong>
        </div>

        <div class="ligne">
          <span>Client</span>
          <strong>${echapper(nomClient(sejour.client))}</strong>
        </div>

        <div class="ligne">
          <span>Chambre</span>
          <strong>${echapper(chambre)}</strong>
        </div>

        <div class="ligne">
          <span>Arrivée</span>
          <strong>${echapper(formatDate(sejour.date_arrivee))}</strong>
        </div>

        <div class="ligne">
          <span>Départ prévu</span>
          <strong>${echapper(formatDate(sejour.date_depart_prevue))}</strong>
        </div>

        <div class="ligne">
          <span>Mode de paiement</span>
          <strong>${echapper(paiement.mode_paiement)}</strong>
        </div>

        <div class="ligne">
          <span>Référence</span>
          <strong>${echapper(paiement.reference || "—")}</strong>
        </div>

        <div class="ligne important">
          <span>Montant reçu</span>
          <strong>${echapper(formatMontant(Number(paiement.montant), paiement.devise))}</strong>
        </div>

        <h2>Situation du séjour</h2>

        <div class="ligne">
          <span>Montant total</span>
          <strong>${echapper(formatMontant(total, sejour.devise))}</strong>
        </div>

        <div class="ligne">
          <span>Total payé à ce jour</span>
          <strong>${echapper(formatMontant(paye, sejour.devise))}</strong>
        </div>

        <div class="ligne important">
          <span>Solde restant</span>
          <strong>${echapper(formatMontant(solde, sejour.devise))}</strong>
        </div>

        <div class="pied">
          Merci pour votre confiance.<br>
          Reçu généré par JM GESTION — Maison d'hôtel
        </div>

        <script>
          window.onload = () => window.print();
        <\/script>
      </body>
      </html>
    `;

    const fenetre = window.open(
      "",
      "_blank",
      "width=800,height=900"
    );

    if (!fenetre) {
      setErreur(
        "La fenêtre du reçu a été bloquée. Autorise les fenêtres contextuelles puis réessaie."
      );
      return;
    }

    fenetre.document.open();
    fenetre.document.write(contenu);
    fenetre.document.close();
  };

  const styles = {
    page: {
      minHeight: "100%",
      padding: "22px",
      background: "#f7f7f8",
      color: NOIR,
      fontFamily: "Arial, sans-serif",
    } as const,

    bouton: {
      border: "none",
      borderRadius: "8px",
      padding: "10px 15px",
      background: ROUGE,
      color: "#fff",
      fontWeight: 700,
      cursor: "pointer",
    } as const,

    champ: {
      width: "100%",
      padding: "11px 12px",
      border: `1px solid ${BORDURE}`,
      borderRadius: "8px",
      background: "#fff",
      color: NOIR,
      boxSizing: "border-box" as const,
      fontSize: "14px",
    },

    carte: {
      background: "#fff",
      border: `1px solid ${BORDURE}`,
      borderRadius: "12px",
      padding: "17px",
      minWidth: 0,
    } as const,
  };

  return (
    <div style={styles.page}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "22px",
        }}
      >
        <div>
          <button
            type="button"
            onClick={onBack}
            style={{
              border: "none",
              background: "transparent",
              color: GRIS,
              padding: "0 0 12px",
              cursor: "pointer",
              fontSize: "14px",
            }}
          >
            ← Retour au menu
          </button>

          <h1
            style={{
              margin: 0,
              fontSize: "26px",
              color: NOIR,
            }}
          >
            Paiements hôteliers
          </h1>

          <p
            style={{
              margin: "7px 0 0",
              color: GRIS,
              fontSize: "14px",
            }}
          >
            Encaissements, acomptes, soldes et reçus des clients.
          </p>
        </div>

        <div
          style={{
            display: "flex",
            gap: "8px",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            onClick={() => void chargerDonnees()}
            style={{
              ...styles.bouton,
              background: "#fff",
              color: NOIR,
              border: `1px solid ${BORDURE}`,
            }}
          >
            ↻ Actualiser
          </button>

          <button
            type="button"
            onClick={() => ouvrirFormulaire()}
            style={styles.bouton}
          >
            + Nouveau paiement
          </button>
        </div>
      </div>

      {erreur && (
        <div
          role="alert"
          style={{
            background: "#fef2f2",
            color: "#991b1b",
            border: "1px solid #fecaca",
            padding: "13px",
            borderRadius: "8px",
            marginBottom: "15px",
          }}
        >
          {erreur}
        </div>
      )}

      {succes && (
        <div
          role="status"
          style={{
            background: "#f0fdf4",
            color: "#166534",
            border: "1px solid #bbf7d0",
            padding: "13px",
            borderRadius: "8px",
            marginBottom: "15px",
          }}
        >
          {succes}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "13px",
          marginBottom: "22px",
        }}
      >
        <div style={styles.carte}>
          <div style={{ color: GRIS, fontSize: "13px" }}>
            Séjours enregistrés
          </div>
          <div
            style={{
              fontSize: "27px",
              fontWeight: 800,
              marginTop: "8px",
            }}
          >
            {statistiques.totalSejours}
          </div>
        </div>

        <div style={styles.carte}>
          <div style={{ color: GRIS, fontSize: "13px" }}>
            Total payé en CDF
          </div>
          <div
            style={{
              fontSize: "21px",
              fontWeight: 800,
              marginTop: "8px",
              color: "#15803d",
            }}
          >
            {formatMontant(statistiques.payeCDF, "CDF")}
          </div>
          <div
            style={{
              color: GRIS,
              fontSize: "12px",
              marginTop: "5px",
            }}
          >
            Sur {formatMontant(statistiques.totalCDF, "CDF")}
          </div>
        </div>

        <div style={styles.carte}>
          <div style={{ color: GRIS, fontSize: "13px" }}>
            Total payé en USD
          </div>
          <div
            style={{
              fontSize: "21px",
              fontWeight: 800,
              marginTop: "8px",
              color: "#15803d",
            }}
          >
            {formatMontant(statistiques.payeUSD, "USD")}
          </div>
          <div
            style={{
              color: GRIS,
              fontSize: "12px",
              marginTop: "5px",
            }}
          >
            Sur {formatMontant(statistiques.totalUSD, "USD")}
          </div>
        </div>

        <div style={styles.carte}>
          <div style={{ color: GRIS, fontSize: "13px" }}>
            Séjours non payés
          </div>
          <div
            style={{
              fontSize: "27px",
              fontWeight: 800,
              marginTop: "8px",
              color: ROUGE,
            }}
          >
            {statistiques.nonPayes}
          </div>
          <div
            style={{
              color: GRIS,
              fontSize: "12px",
              marginTop: "5px",
            }}
          >
            {statistiques.partiels} paiement(s) partiel(s)
          </div>
        </div>
      </div>

      <div
        style={{
          background: "#fff",
          border: `1px solid ${BORDURE}`,
          borderRadius: "12px",
          padding: "16px",
          marginBottom: "22px",
        }}
      >
        <h2 style={{ fontSize: "18px", margin: "0 0 14px" }}>
          Situation des séjours
        </h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "12px",
            marginBottom: "15px",
          }}
        >
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher client, chambre..."
            style={styles.champ}
          />

          <select
            value={filtre}
            onChange={(e) => setFiltre(e.target.value)}
            style={styles.champ}
          >
            <option value="tous">Tous les séjours</option>
            <option value="non_paye">Non payés</option>
            <option value="partiel">Partiellement payés</option>
            <option value="paye">Entièrement payés</option>
          </select>
        </div>

        {chargement ? (
          <p style={{ color: GRIS }}>
            Chargement des séjours et paiements...
          </p>
        ) : sejoursFiltres.length === 0 ? (
          <div
            style={{
              padding: "30px 10px",
              textAlign: "center",
              color: GRIS,
            }}
          >
            Aucun séjour ne correspond à la recherche.
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                minWidth: "850px",
                fontSize: "13px",
              }}
            >
              <thead>
                <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                  {[
                    "Client",
                    "Chambre",
                    "Arrivée",
                    "Total",
                    "Payé",
                    "Solde",
                    "Situation",
                    "Action",
                  ].map((titre) => (
                    <th
                      key={titre}
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {titre}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {sejoursFiltres.map((sejour) => {
                  const total = Number(sejour.montant_total) || 0;
                  const paye = Number(sejour.montant_paye) || 0;
                  const solde = Math.max(0, total - paye);
                  const statut = statutPaiement(sejour);

                  const cloture =
                    sejour.statut === "termine" ||
                    sejour.statut === "annule";

                  return (
                    <tr key={sejour.id}>
                      <td
                        style={{
                          padding: "12px 10px",
                          borderBottom: `1px solid ${BORDURE}`,
                        }}
                      >
                        <strong>{nomClient(sejour.client)}</strong>
                        {sejour.client?.telephone && (
                          <div
                            style={{
                              color: GRIS,
                              marginTop: "4px",
                            }}
                          >
                            {sejour.client.telephone}
                          </div>
                        )}
                      </td>

                      <td
                        style={{
                          padding: "12px 10px",
                          borderBottom: `1px solid ${BORDURE}`,
                        }}
                      >
                        {sejour.chambre?.numero ||
                          sejour.chambre?.nom ||
                          "—"}
                      </td>

                      <td
                        style={{
                          padding: "12px 10px",
                          borderBottom: `1px solid ${BORDURE}`,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatDate(sejour.date_arrivee)}
                      </td>

                      <td
                        style={{
                          padding: "12px 10px",
                          borderBottom: `1px solid ${BORDURE}`,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatMontant(total, sejour.devise)}
                      </td>

                      <td
                        style={{
                          padding: "12px 10px",
                          borderBottom: `1px solid ${BORDURE}`,
                          color: "#15803d",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatMontant(paye, sejour.devise)}
                      </td>

                      <td
                        style={{
                          padding: "12px 10px",
                          borderBottom: `1px solid ${BORDURE}`,
                          color: solde > 0 ? ROUGE : "#15803d",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatMontant(solde, sejour.devise)}
                      </td>

                      <td
                        style={{
                          padding: "12px 10px",
                          borderBottom: `1px solid ${BORDURE}`,
                        }}
                      >
                        <span
                          style={{
                            display: "inline-block",
                            padding: "5px 8px",
                            borderRadius: "20px",
                            fontSize: "11px",
                            fontWeight: 700,
                            whiteSpace: "nowrap",
                            background:
                              statut === "Payé"
                                ? "#dcfce7"
                                : statut === "Partiellement payé"
                                  ? "#fef3c7"
                                  : "#fee2e2",
                            color:
                              statut === "Payé"
                                ? "#166534"
                                : statut === "Partiellement payé"
                                  ? "#92400e"
                                  : "#991b1b",
                          }}
                        >
                          {statut}
                        </span>
                      </td>

                      <td
                        style={{
                          padding: "12px 10px",
                          borderBottom: `1px solid ${BORDURE}`,
                        }}
                      >
                        {!cloture && solde > 0 && (
                          <button
                            type="button"
                            onClick={() => ouvrirFormulaire(sejour)}
                            style={{
                              ...styles.bouton,
                              padding: "7px 10px",
                              fontSize: "12px",
                              whiteSpace: "nowrap",
                            }}
                          >
                            Encaisser
                          </button>
                        )}

                        {(cloture || solde <= 0) && (
                          <span
                            style={{
                              color: GRIS,
                              fontSize: "12px",
                            }}
                          >
                            {cloture ? "Séjour clôturé" : "Soldé"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div
        style={{
          background: "#fff",
          border: `1px solid ${BORDURE}`,
          borderRadius: "12px",
          padding: "16px",
        }}
      >
        <h2 style={{ fontSize: "18px", margin: "0 0 15px" }}>
          Historique des paiements
        </h2>

        {chargement ? (
          <p style={{ color: GRIS }}>
            Chargement de l'historique...
          </p>
        ) : paiements.length === 0 ? (
          <p style={{ color: GRIS, padding: "15px 0" }}>
            Aucun paiement n'a encore été enregistré.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                minWidth: "750px",
                borderCollapse: "collapse",
                fontSize: "13px",
              }}
            >
              <thead>
                <tr style={{ background: "#f9fafb", textAlign: "left" }}>
                  {[
                    "Date",
                    "Client",
                    "Chambre",
                    "Montant reçu",
                    "Mode",
                    "Référence",
                    "Reçu",
                  ].map((titre) => (
                    <th
                      key={titre}
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {titre}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {paiements.map((paiement) => (
                  <tr key={paiement.id}>
                    <td
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formatDateHeure(paiement.date_paiement)}
                    </td>

                    <td
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                      }}
                    >
                      {nomClient(paiement.sejour?.client)}
                    </td>

                    <td
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                      }}
                    >
                      {paiement.sejour?.chambre?.numero ||
                        paiement.sejour?.chambre?.nom ||
                        "—"}
                    </td>

                    <td
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                        color: "#15803d",
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formatMontant(
                        Number(paiement.montant),
                        paiement.devise
                      )}
                    </td>

                    <td
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                      }}
                    >
                      {paiement.mode_paiement}
                    </td>

                    <td
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                      }}
                    >
                      {paiement.reference || "—"}
                    </td>

                    <td
                      style={{
                        padding: "12px 10px",
                        borderBottom: `1px solid ${BORDURE}`,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => imprimerRecu(paiement)}
                        style={{
                          ...styles.bouton,
                          background: "#fff",
                          color: NOIR,
                          border: `1px solid ${BORDURE}`,
                          padding: "7px 10px",
                          whiteSpace: "nowrap",
                        }}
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

      {afficherFormulaire && (
        <div
          onClick={(e) => {
            if (
              e.target === e.currentTarget &&
              !enregistrement
            ) {
              setAfficherFormulaire(false);
            }
          }}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
            zIndex: 1000,
            overflowY: "auto",
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titre-paiement"
            style={{
              width: "100%",
              maxWidth: "520px",
              background: "#fff",
              borderRadius: "14px",
              padding: "22px",
              boxShadow: "0 15px 45px rgba(0,0,0,0.25)",
              margin: "auto",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                marginBottom: "18px",
              }}
            >
              <h2
                id="titre-paiement"
                style={{ margin: 0, fontSize: "21px" }}
              >
                Enregistrer un paiement
              </h2>

              <button
                type="button"
                disabled={enregistrement}
                onClick={() => setAfficherFormulaire(false)}
                aria-label="Fermer"
                style={{
                  border: "none",
                  background: "#f3f4f6",
                  borderRadius: "8px",
                  width: "34px",
                  height: "34px",
                  cursor: "pointer",
                  fontSize: "20px",
                }}
              >
                ×
              </button>
            </div>

            <form onSubmit={enregistrerPaiement}>
              <div style={{ marginBottom: "15px" }}>
                <label
                  htmlFor="sejour-paiement"
                  style={{
                    display: "block",
                    fontSize: "13px",
                    fontWeight: 700,
                    marginBottom: "7px",
                  }}
                >
                  Séjour / client *
                </label>

                <select
                  id="sejour-paiement"
                  required
                  value={formulaire.sejour_id}
                  onChange={(e) => changerSejour(e.target.value)}
                  style={styles.champ}
                >
                  <option value="">Sélectionner un séjour</option>

                  {sejours
                    .filter(
                      (s) =>
                        s.statut !== "termine" &&
                        s.statut !== "annule" &&
                        Number(s.montant_paye) <
                          Number(s.montant_total)
                    )
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {nomClient(s.client)} — Chambre{" "}
                        {s.chambre?.numero || s.chambre?.nom || "—"} — Solde{" "}
                        {formatMontant(
                          Math.max(
                            0,
                            Number(s.montant_total) -
                              Number(s.montant_paye)
                          ),
                          s.devise
                        )}
                      </option>
                    ))}
                </select>
              </div>

              {sejourSelectionne && (
                <div
                  style={{
                    padding: "13px",
                    background: "#f9fafb",
                    border: `1px solid ${BORDURE}`,
                    borderRadius: "9px",
                    marginBottom: "15px",
                    fontSize: "13px",
                  }}
                >
                  <div style={{ marginBottom: "7px" }}>
                    <span style={{ color: GRIS }}>
                      Montant total :{" "}
                    </span>
                    <strong>
                      {formatMontant(
                        Number(sejourSelectionne.montant_total),
                        sejourSelectionne.devise
                      )}
                    </strong>
                  </div>

                  <div style={{ marginBottom: "7px" }}>
                    <span style={{ color: GRIS }}>Déjà payé : </span>
                    <strong>
                      {formatMontant(
                        Number(sejourSelectionne.montant_paye),
                        sejourSelectionne.devise
                      )}
                    </strong>
                  </div>

                  <div>
                    <span style={{ color: GRIS }}>
                      Solde restant :{" "}
                    </span>
                    <strong style={{ color: ROUGE }}>
                      {formatMontant(
                        Math.max(
                          0,
                          Number(sejourSelectionne.montant_total) -
                            Number(sejourSelectionne.montant_paye)
                        ),
                        sejourSelectionne.devise
                      )}
                    </strong>
                  </div>
                </div>
              )}

              <div style={{ marginBottom: "15px" }}>
                <label
                  htmlFor="montant-paiement"
                  style={{
                    display: "block",
                    fontSize: "13px",
                    fontWeight: 700,
                    marginBottom: "7px",
                  }}
                >
                  Montant reçu *
                </label>

                <input
                  id="montant-paiement"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={formulaire.montant}
                  onChange={(e) =>
                    setFormulaire((f) => ({
                      ...f,
                      montant: e.target.value,
                    }))
                  }
                  placeholder="Saisir le montant"
                  style={styles.champ}
                />
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(auto-fit, minmax(150px, 1fr))",
                  gap: "12px",
                  marginBottom: "15px",
                }}
              >
                <div>
                  <label
                    htmlFor="devise-paiement"
                    style={{
                      display: "block",
                      fontSize: "13px",
                      fontWeight: 700,
                      marginBottom: "7px",
                    }}
                  >
                    Devise
                  </label>

                  <select
                    id="devise-paiement"
                    value={formulaire.devise}
                    disabled={Boolean(sejourSelectionne)}
                    onChange={(e) =>
                      setFormulaire((f) => ({
                        ...f,
                        devise: e.target.value as Devise,
                      }))
                    }
                    style={styles.champ}
                  >
                    <option value="CDF">Franc congolais (CDF)</option>
                    <option value="USD">Dollar américain (USD)</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="mode-paiement"
                    style={{
                      display: "block",
                      fontSize: "13px",
                      fontWeight: 700,
                      marginBottom: "7px",
                    }}
                  >
                    Mode de paiement *
                  </label>

                  <select
                    id="mode-paiement"
                    value={formulaire.mode_paiement}
                    onChange={(e) =>
                      setFormulaire((f) => ({
                        ...f,
                        mode_paiement: e.target.value,
                      }))
                    }
                    style={styles.champ}
                  >
                    <option value="Espèces">Espèces</option>
                    <option value="Mobile Money">Mobile Money</option>
                    <option value="Virement bancaire">
                      Virement bancaire
                    </option>
                    <option value="Carte bancaire">Carte bancaire</option>
                    <option value="Autre">Autre</option>
                  </select>
                </div>
              </div>

              <div style={{ marginBottom: "20px" }}>
                <label
                  htmlFor="reference-paiement"
                  style={{
                    display: "block",
                    fontSize: "13px",
                    fontWeight: 700,
                    marginBottom: "7px",
                  }}
                >
                  Référence du paiement (facultatif)
                </label>

                <input
                  id="reference-paiement"
                  value={formulaire.reference}
                  onChange={(e) =>
                    setFormulaire((f) => ({
                      ...f,
                      reference: e.target.value,
                    }))
                  }
                  placeholder="Ex. référence Mobile Money"
                  style={styles.champ}
                />
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "10px",
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="button"
                  disabled={enregistrement}
                  onClick={() => setAfficherFormulaire(false)}
                  style={{
                    ...styles.bouton,
                    background: "#fff",
                    color: NOIR,
                    border: `1px solid ${BORDURE}`,
                  }}
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  disabled={
                    enregistrement || !formulaire.sejour_id
                  }
                  style={{
                    ...styles.bouton,
                    opacity: enregistrement ? 0.65 : 1,
                  }}
                >
                  {enregistrement
                    ? "Enregistrement..."
                    : "Confirmer le paiement"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
