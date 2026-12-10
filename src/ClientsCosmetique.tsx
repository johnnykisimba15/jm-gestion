
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

type Client = {
  id: string;
  etablissement_id: string;
  nom: string;
  telephone: string | null;
  email: string | null;
  adresse: string | null;
  sexe: string | null;
  date_naissance: string | null;
  notes: string | null;
  actif: boolean;
  created_at: string;
  updated_at: string;
};

type Vente = {
  id: string;
  numero_vente: string;
  client_nom: string | null;
  client_telephone: string | null;
  devise: "CDF" | "USD";
  sous_total: number;
  remise: number;
  total: number;
  montant_paye: number;
  reste_a_payer: number;
  statut: string;
  created_at: string;
};

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

type FormulaireClient = {
  nom: string;
  telephone: string;
  email: string;
  adresse: string;
  sexe: string;
  date_naissance: string;
  notes: string;
};

const formulaireVide: FormulaireClient = {
  nom: "",
  telephone: "",
  email: "",
  adresse: "",
  sexe: "",
  date_naissance: "",
  notes: "",
};

const rouge = "#c62828";
const noir = "#181818";

const styles: Record<string, CSSProperties> = {
  page: {
    padding: 20,
    minHeight: "100%",
    background: "#f4f5f7",
    color: noir,
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
    marginBottom: 20,
  },
  title: { margin: 0, fontSize: 25, fontWeight: 800 },
  subtitle: { margin: "6px 0 0", color: "#666", fontSize: 13 },
  card: {
    padding: 17,
    background: "#fff",
    border: "1px solid #e7e7e7",
    borderRadius: 12,
    marginBottom: 16,
    boxShadow: "0 2px 8px #00000005",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 12,
  },
  label: {
    display: "block",
    marginBottom: 6,
    fontSize: 12,
    fontWeight: 700,
    color: "#444",
  },
  input: {
    boxSizing: "border-box",
    width: "100%",
    padding: "10px 11px",
    border: "1px solid #d6d6d6",
    borderRadius: 7,
    background: "#fff",
    color: noir,
  },
  button: {
    padding: "10px 14px",
    border: "none",
    borderRadius: 8,
    background: rouge,
    color: "#fff",
    fontWeight: 700,
    cursor: "pointer",
  },
  secondary: {
    padding: "9px 12px",
    border: "1px solid #ddd",
    borderRadius: 8,
    background: "#fff",
    color: noir,
    fontWeight: 600,
    cursor: "pointer",
  },
  tableWrap: { width: "100%", overflowX: "auto" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: {
    padding: 11,
    textAlign: "left",
    background: "#222",
    color: "#fff",
    whiteSpace: "nowrap",
  },
  td: { padding: 11, borderBottom: "1px solid #eee", verticalAlign: "top" },
  stat: {
    padding: 15,
    background: "#fff",
    border: "1px solid #e8e8e8",
    borderRadius: 10,
  },
  error: {
    padding: 12,
    marginBottom: 14,
    borderRadius: 8,
    color: "#a31919",
    background: "#fff0f0",
    border: "1px solid #ffd4d4",
  },
  success: {
    padding: 12,
    marginBottom: 14,
    borderRadius: 8,
    color: "#176b2c",
    background: "#effaf1",
    border: "1px solid #ccebd3",
  },
};

function nombre(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function monnaie(value: number, devise: string): string {
  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(nombre(value))} ${devise}`;
}

function dateLisible(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("fr-FR");
}

export default function ClientsCosmetique({
  establishmentId,
  onBack,
}: Props) {
  const [clients, setClients] = useState<Client[]>([]);
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [formulaire, setFormulaire] =
    useState<FormulaireClient>(formulaireVide);
  const [clientEnEdition, setClientEnEdition] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [inclureInactifs, setInclureInactifs] = useState(false);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [clientSelectionne, setClientSelectionne] = useState<Client | null>(
    null,
  );

  const chargerDonnees = useCallback(async () => {
    setChargement(true);
    setErreur("");

    try {
      const [resultatClients, resultatVentes] = await Promise.all([
        supabase
          .from("cosmetique_clients")
          .select(
            "id,etablissement_id,nom,telephone,email,adresse,sexe,date_naissance,notes,actif,created_at,updated_at",
          )
          .eq("etablissement_id", establishmentId)
          .order("nom"),
        supabase
          .from("cosmetique_ventes")
          .select(
            "id,numero_vente,client_nom,client_telephone,devise,sous_total,remise,total,montant_paye,reste_a_payer,statut,created_at",
          )
          .eq("etablissement_id", establishmentId)
          .order("created_at", { ascending: false })
          .limit(1000),
      ]);

      if (resultatClients.error) throw resultatClients.error;
      if (resultatVentes.error) throw resultatVentes.error;

      setClients((resultatClients.data ?? []) as Client[]);
      setVentes((resultatVentes.data ?? []) as Vente[]);
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les clients cosmétiques.",
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const ventesDuClient = useCallback(
    (client: Client) =>
      ventes.filter((vente) => {
        const memeNom =
          (vente.client_nom ?? "").trim().toLowerCase() ===
          client.nom.trim().toLowerCase();
        const memeTelephone =
          Boolean(client.telephone) &&
          (vente.client_telephone ?? "").trim() ===
            (client.telephone ?? "").trim();

        return memeNom || memeTelephone;
      }),
    [ventes],
  );

  const resumeClient = useCallback(
    (client: Client) => {
      const historique = ventesDuClient(client);
      const totalCDF = historique
        .filter((vente) => vente.devise === "CDF")
        .reduce((somme, vente) => somme + nombre(vente.total), 0);
      const totalUSD = historique
        .filter((vente) => vente.devise === "USD")
        .reduce((somme, vente) => somme + nombre(vente.total), 0);
      const detteCDF = historique
        .filter((vente) => vente.devise === "CDF")
        .reduce((somme, vente) => somme + nombre(vente.reste_a_payer), 0);
      const detteUSD = historique
        .filter((vente) => vente.devise === "USD")
        .reduce((somme, vente) => somme + nombre(vente.reste_a_payer), 0);

      return { historique, totalCDF, totalUSD, detteCDF, detteUSD };
    },
    [ventesDuClient],
  );

  const clientsFiltres = useMemo(() => {
    const q = recherche.trim().toLowerCase();

    return clients.filter((client) => {
      const actifOK = inclureInactifs || client.actif;
      const rechercheOK =
        !q ||
        client.nom.toLowerCase().includes(q) ||
        (client.telephone ?? "").toLowerCase().includes(q) ||
        (client.email ?? "").toLowerCase().includes(q) ||
        (client.adresse ?? "").toLowerCase().includes(q);

      return actifOK && rechercheOK;
    });
  }, [clients, recherche, inclureInactifs]);

  const nombreActifs = clients.filter((client) => client.actif).length;

  const totalDettes = useMemo(() => {
    const dettes = { CDF: 0, USD: 0 };

    for (const vente of ventes) {
      if (vente.devise === "CDF") {
        dettes.CDF += nombre(vente.reste_a_payer);
      } else if (vente.devise === "USD") {
        dettes.USD += nombre(vente.reste_a_payer);
      }
    }

    return dettes;
  }, [ventes]);

  const modifierChamp = (
    champ: keyof FormulaireClient,
    valeur: string,
  ) => {
    setFormulaire((ancien) => ({ ...ancien, [champ]: valeur }));
  };

  const reinitialiser = () => {
    setFormulaire(formulaireVide);
    setClientEnEdition(null);
    setErreur("");
    setMessage("");
  };

  const commencerModification = (client: Client) => {
    setClientEnEdition(client.id);
    setFormulaire({
      nom: client.nom,
      telephone: client.telephone ?? "",
      email: client.email ?? "",
      adresse: client.adresse ?? "",
      sexe: client.sexe ?? "",
      date_naissance: client.date_naissance ?? "",
      notes: client.notes ?? "",
    });
    setErreur("");
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const enregistrerClient = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErreur("");
    setMessage("");

    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    if (!formulaire.nom.trim()) {
      setErreur("Le nom du client est obligatoire.");
      return;
    }

    if (
      formulaire.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formulaire.email.trim())
    ) {
      setErreur("L'adresse e-mail n'est pas valide.");
      return;
    }

    setEnregistrement(true);

    const donnees = {
      nom: formulaire.nom.trim(),
      telephone: formulaire.telephone.trim() || null,
      email: formulaire.email.trim() || null,
      adresse: formulaire.adresse.trim() || null,
      sexe: formulaire.sexe || null,
      date_naissance: formulaire.date_naissance || null,
      notes: formulaire.notes.trim() || null,
      updated_at: new Date().toISOString(),
    };

    try {
      if (clientEnEdition) {
        const { error: updateError } = await supabase
          .from("cosmetique_clients")
          .update(donnees)
          .eq("id", clientEnEdition)
          .eq("etablissement_id", establishmentId);

        if (updateError) throw updateError;
        setMessage("Client modifié avec succès.");
      } else {
        const { error: insertError } = await supabase
          .from("cosmetique_clients")
          .insert({
            ...donnees,
            etablissement_id: establishmentId,
            actif: true,
          });

        if (insertError) throw insertError;
        setMessage("Client enregistré avec succès.");
      }

      reinitialiser();
      await chargerDonnees();
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible d'enregistrer ce client.",
      );
    } finally {
      setEnregistrement(false);
    }
  };

  const changerStatut = async (client: Client) => {
    const action = client.actif ? "désactiver" : "réactiver";
    if (
      !window.confirm(
        `Veux-tu vraiment ${action} le client « ${client.nom} » ?`,
      )
    ) {
      return;
    }

    setErreur("");
    setMessage("");

    const { error: updateError } = await supabase
      .from("cosmetique_clients")
      .update({
        actif: !client.actif,
        updated_at: new Date().toISOString(),
      })
      .eq("id", client.id)
      .eq("etablissement_id", establishmentId);

    if (updateError) {
      setErreur(updateError.message);
      return;
    }

    setMessage(
      client.actif
        ? "Client désactivé. Son historique est conservé."
        : "Client réactivé.",
    );

    await chargerDonnees();
  };

  const imprimerHistorique = (client: Client) => {
    const resume = resumeClient(client);
    const lignes = resume.historique
      .map(
        (vente) => `
          <tr>
            <td>${echapper(vente.numero_vente)}</td>
            <td>${echapper(dateLisible(vente.created_at))}</td>
            <td>${monnaie(nombre(vente.total), vente.devise)}</td>
            <td>${monnaie(nombre(vente.montant_paye), vente.devise)}</td>
            <td>${monnaie(nombre(vente.reste_a_payer), vente.devise)}</td>
          </tr>`,
      )
      .join("");

    const fenetre = window.open("", "_blank", "width=900,height=700");
    if (!fenetre) {
      setErreur("Autorise les fenêtres contextuelles pour imprimer.");
      return;
    }

    fenetre.document.write(`
      <!doctype html>
      <html lang="fr">
      <head>
        <meta charset="utf-8" />
        <title>Historique client - ${echapper(client.nom)}</title>
        <style>
          body{font-family:Arial,sans-serif;padding:25px;color:#181818}
          h1{color:#c62828}
          table{width:100%;border-collapse:collapse;margin-top:20px}
          th{background:#222;color:#fff;text-align:left}
          th,td{padding:9px;border:1px solid #ddd}
          button{padding:10px;margin-top:20px}
        </style>
      </head>
      <body>
        <h1>JM GESTION — MAISON COSMÉTIQUE</h1>
        <h2>Fiche client : ${echapper(client.nom)}</h2>
        <p>Téléphone : ${echapper(client.telephone || "—")}</p>
        <p>E-mail : ${echapper(client.email || "—")}</p>
        <p>Adresse : ${echapper(client.adresse || "—")}</p>
        <p>Total des achats en CDF : ${monnaie(resume.totalCDF, "CDF")}</p>
        <p>Total des achats en USD : ${monnaie(resume.totalUSD, "USD")}</p>
        <p>Reste dû en CDF : ${monnaie(resume.detteCDF, "CDF")}</p>
        <p>Reste dû en USD : ${monnaie(resume.detteUSD, "USD")}</p>
        <h3>Historique des ventes retrouvées</h3>
        <table>
          <thead><tr><th>N° vente</th><th>Date</th><th>Total</th><th>Payé</th><th>Reste</th></tr></thead>
          <tbody>${lignes || "<tr><td colspan='5'>Aucune vente trouvée</td></tr>"}</tbody>
        </table>
        <button onclick="window.print()">Imprimer</button>
      </body>
      </html>
    `);
    fenetre.document.close();
  };

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>Clients cosmétiques</h1>
          <p style={styles.subtitle}>
            Fiches clients, coordonnées, historique des achats et dettes.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            style={styles.secondary}
            onClick={() => void chargerDonnees()}
          >
            Actualiser
          </button>
          {onBack && (
            <button type="button" style={styles.secondary} onClick={onBack}>
              Retour
            </button>
          )}
        </div>
      </header>

      {erreur && <div style={styles.error}>{erreur}</div>}
      {message && <div style={styles.success}>{message}</div>}

      <div style={{ ...styles.grid, marginBottom: 16 }}>
        <div style={styles.stat}>
          <div style={{ color: "#666", fontSize: 12 }}>Clients enregistrés</div>
          <div style={{ fontSize: 24, fontWeight: 800 }}>{clients.length}</div>
        </div>
        <div style={styles.stat}>
          <div style={{ color: "#666", fontSize: 12 }}>Clients actifs</div>
          <div style={{ fontSize: 24, fontWeight: 800 }}>{nombreActifs}</div>
        </div>
        <div style={styles.stat}>
          <div style={{ color: "#666", fontSize: 12 }}>Dettes clients — CDF</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: rouge }}>
            {monnaie(totalDettes.CDF, "CDF")}
          </div>
        </div>
        <div style={styles.stat}>
          <div style={{ color: "#666", fontSize: 12 }}>Dettes clients — USD</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: rouge }}>
            {monnaie(totalDettes.USD, "USD")}
          </div>
        </div>
      </div>

      <form style={styles.card} onSubmit={enregistrerClient}>
        <h2 style={{ marginTop: 0 }}>
          {clientEnEdition ? "Modifier le client" : "Nouveau client"}
        </h2>

        <div style={styles.grid}>
          <div>
            <label style={styles.label}>Nom complet *</label>
            <input
              style={styles.input}
              value={formulaire.nom}
              onChange={(e) => modifierChamp("nom", e.target.value)}
              placeholder="Nom du client"
              maxLength={150}
              required
            />
          </div>
          <div>
            <label style={styles.label}>Téléphone</label>
            <input
              style={styles.input}
              value={formulaire.telephone}
              onChange={(e) => modifierChamp("telephone", e.target.value)}
              placeholder="+243..."
              maxLength={40}
            />
          </div>
          <div>
            <label style={styles.label}>E-mail</label>
            <input
              style={styles.input}
              type="email"
              value={formulaire.email}
              onChange={(e) => modifierChamp("email", e.target.value)}
              placeholder="client@exemple.com"
              maxLength={200}
            />
          </div>
          <div>
            <label style={styles.label}>Sexe (facultatif)</label>
            <select
              style={styles.input}
              value={formulaire.sexe}
              onChange={(e) => modifierChamp("sexe", e.target.value)}
            >
              <option value="">Non précisé</option>
              <option value="F">Féminin</option>
              <option value="M">Masculin</option>
              <option value="autre">Autre</option>
            </select>
          </div>
          <div>
            <label style={styles.label}>Date de naissance</label>
            <input
              style={styles.input}
              type="date"
              value={formulaire.date_naissance}
              onChange={(e) =>
                modifierChamp("date_naissance", e.target.value)
              }
            />
          </div>
          <div>
            <label style={styles.label}>Adresse</label>
            <input
              style={styles.input}
              value={formulaire.adresse}
              onChange={(e) => modifierChamp("adresse", e.target.value)}
              placeholder="Commune, quartier..."
              maxLength={250}
            />
          </div>
        </div>

        <div style={{ marginTop: 12 }}>
          <label style={styles.label}>Notes</label>
          <textarea
            style={{ ...styles.input, minHeight: 85, resize: "vertical" }}
            value={formulaire.notes}
            onChange={(e) => modifierChamp("notes", e.target.value)}
            placeholder="Informations complémentaires..."
            maxLength={2000}
          />
        </div>

        <div style={{ display: "flex", gap: 10, marginTop: 16, flexWrap: "wrap" }}>
          <button
            type="submit"
            style={styles.button}
            disabled={enregistrement}
          >
            {enregistrement
              ? "Enregistrement..."
              : clientEnEdition
                ? "Enregistrer les modifications"
                : "Enregistrer le client"}
          </button>
          {(clientEnEdition || formulaire.nom) && (
            <button
              type="button"
              style={styles.secondary}
              onClick={reinitialiser}
            >
              Annuler
            </button>
          )}
        </div>
      </form>

      <section style={styles.card}>
        <h2 style={{ marginTop: 0 }}>Liste des clients</h2>

        <div style={{ ...styles.grid, marginBottom: 14 }}>
          <div>
            <label style={styles.label}>Rechercher</label>
            <input
              style={styles.input}
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Nom, téléphone, e-mail ou adresse..."
            />
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            <input
              type="checkbox"
              checked={inclureInactifs}
              onChange={(e) => setInclureInactifs(e.target.checked)}
            />
            Afficher aussi les clients désactivés
          </label>
        </div>

        {chargement ? (
          <p>Chargement des clients...</p>
        ) : clientsFiltres.length === 0 ? (
          <p style={{ color: "#777" }}>Aucun client trouvé.</p>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Client</th>
                  <th style={styles.th}>Coordonnées</th>
                  <th style={styles.th}>Achats CDF</th>
                  <th style={styles.th}>Achats USD</th>
                  <th style={styles.th}>Dettes CDF</th>
                  <th style={styles.th}>Dettes USD</th>
                  <th style={styles.th}>Statut</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {clientsFiltres.map((client) => {
                  const resume = resumeClient(client);

                  return (
                    <tr key={client.id}>
                      <td style={styles.td}>
                        <strong>{client.nom}</strong>
                        <div style={{ fontSize: 11, color: "#777" }}>
                          Inscrit le{" "}
                          {new Date(client.created_at).toLocaleDateString(
                            "fr-FR",
                          )}
                        </div>
                      </td>
                      <td style={styles.td}>
                        {client.telephone || "—"}
                        <div style={{ fontSize: 11, color: "#777" }}>
                          {client.email || ""}
                        </div>
                      </td>
                      <td style={styles.td}>
                        {monnaie(resume.totalCDF, "CDF")}
                      </td>
                      <td style={styles.td}>
                        {monnaie(resume.totalUSD, "USD")}
                      </td>
                      <td style={styles.td}>
                        <strong style={{ color: resume.detteCDF > 0 ? rouge : "#176b2c" }}>
                          {monnaie(resume.detteCDF, "CDF")}
                        </strong>
                      </td>
                      <td style={styles.td}>
                        <strong style={{ color: resume.detteUSD > 0 ? rouge : "#176b2c" }}>
                          {monnaie(resume.detteUSD, "USD")}
                        </strong>
                      </td>
                      <td style={styles.td}>
                        {client.actif ? "Actif" : "Désactivé"}
                      </td>
                      <td style={styles.td}>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button
                            type="button"
                            style={styles.secondary}
                            onClick={() => setClientSelectionne(client)}
                          >
                            Historique
                          </button>
                          <button
                            type="button"
                            style={styles.secondary}
                            onClick={() => commencerModification(client)}
                          >
                            Modifier
                          </button>
                          <button
                            type="button"
                            style={{
                              ...styles.secondary,
                              color: client.actif ? rouge : "#176b2c",
                            }}
                            onClick={() => void changerStatut(client)}
                          >
                            {client.actif ? "Désactiver" : "Réactiver"}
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

      {clientSelectionne && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Historique du client"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "#0009",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            style={{
              width: "min(950px, 100%)",
              maxHeight: "90vh",
              overflow: "auto",
              background: "#fff",
              padding: 20,
              borderRadius: 12,
            }}
          >
            {(() => {
              const resume = resumeClient(clientSelectionne);

              return (
                <>
                  <header style={styles.header}>
                    <div>
                      <h2 style={{ margin: 0 }}>{clientSelectionne.nom}</h2>
                      <p style={styles.subtitle}>
                        Historique des achats retrouvés par nom ou téléphone.
                      </p>
                    </div>
                    <button
                      type="button"
                      style={styles.secondary}
                      onClick={() => setClientSelectionne(null)}
                    >
                      Fermer
                    </button>
                  </header>

                  <div style={styles.grid}>
                    <div style={styles.stat}>
                      <div style={{ color: "#666", fontSize: 12 }}>
                        Achats CDF
                      </div>
                      <strong>{monnaie(resume.totalCDF, "CDF")}</strong>
                    </div>
                    <div style={styles.stat}>
                      <div style={{ color: "#666", fontSize: 12 }}>
                        Achats USD
                      </div>
                      <strong>{monnaie(resume.totalUSD, "USD")}</strong>
                    </div>
                    <div style={styles.stat}>
                      <div style={{ color: "#666", fontSize: 12 }}>
                        Reste dû CDF
                      </div>
                      <strong style={{ color: rouge }}>
                        {monnaie(resume.detteCDF, "CDF")}
                      </strong>
                    </div>
                    <div style={styles.stat}>
                      <div style={{ color: "#666", fontSize: 12 }}>
                        Reste dû USD
                      </div>
                      <strong style={{ color: rouge }}>
                        {monnaie(resume.detteUSD, "USD")}
                      </strong>
                    </div>
                  </div>

                  {resume.historique.length === 0 ? (
                    <p style={{ color: "#777" }}>
                      Aucune vente retrouvée pour ce client. Les ventes sans
                      correspondance exacte du nom ou du téléphone ne seront
                      pas automatiquement attribuées à sa fiche.
                    </p>
                  ) : (
                    <div style={{ ...styles.tableWrap, marginTop: 16 }}>
                      <table style={styles.table}>
                        <thead>
                          <tr>
                            <th style={styles.th}>N° vente</th>
                            <th style={styles.th}>Date</th>
                            <th style={styles.th}>Total</th>
                            <th style={styles.th}>Payé</th>
                            <th style={styles.th}>Reste</th>
                            <th style={styles.th}>Statut</th>
                          </tr>
                        </thead>
                        <tbody>
                          {resume.historique.map((vente) => (
                            <tr key={vente.id}>
                              <td style={styles.td}>{vente.numero_vente}</td>
                              <td style={styles.td}>
                                {dateLisible(vente.created_at)}
                              </td>
                              <td style={styles.td}>
                                {monnaie(nombre(vente.total), vente.devise)}
                              </td>
                              <td style={styles.td}>
                                {monnaie(nombre(vente.montant_paye), vente.devise)}
                              </td>
                              <td style={styles.td}>
                                {monnaie(nombre(vente.reste_a_payer), vente.devise)}
                              </td>
                              <td style={styles.td}>{vente.statut}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <button
                    type="button"
                    style={{ ...styles.button, marginTop: 16 }}
                    onClick={() => imprimerHistorique(clientSelectionne)}
                  >
                    Imprimer la fiche client
                  </button>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}

function echapper(value: string): string {
  return value.replace(/[&<>"']/g, (caractere) => {
    const correspondances: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return correspondances[caractere] ?? caractere;
  });
}
