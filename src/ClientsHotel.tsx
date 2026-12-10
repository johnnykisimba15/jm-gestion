
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

type Client = {
  id: string;
  etablissement_id: string;
  nom: string;
  postnom: string | null;
  prenom: string | null;
  telephone: string | null;
  email: string | null;
  adresse: string | null;
  type_client: string;
  notes: string | null;
  actif: boolean;
  created_at: string;
};

type Sejour = {
  id: string;
  client_id: string | null;
  chambre_id: string;
  date_arrivee: string;
  date_depart_prevue: string;
  date_depart_reelle: string | null;
  montant_total: number;
  montant_paye: number;
  devise: string;
  statut: string;
};

type Chambre = {
  id: string;
  numero: string;
  nom: string | null;
};

type FormClient = {
  nom: string;
  postnom: string;
  prenom: string;
  telephone: string;
  email: string;
  adresse: string;
  type_client: string;
  notes: string;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

const formulaireVide: FormClient = {
  nom: "",
  postnom: "",
  prenom: "",
  telephone: "",
  email: "",
  adresse: "",
  type_client: "client",
  notes: "",
};

const champ: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "11px 12px",
  border: "1px solid #d1d5db",
  borderRadius: 8,
  background: "#fff",
  color: "#171717",
  fontSize: 14,
};

const etiquette: React.CSSProperties = {
  display: "block",
  fontSize: 13,
  fontWeight: 600,
  color: "#374151",
  marginBottom: 6,
};

function montant(value: number, devise: string) {
  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(Number(value) || 0)} ${devise}`;
}

function dateLocale(value: string) {
  return new Date(value).toLocaleDateString("fr-FR");
}

export default function ClientsHotel({ establishmentId, onBack }: Props) {
  const [clients, setClients] = useState<Client[]>([]);
  const [sejours, setSejours] = useState<Sejour[]>([]);
  const [chambres, setChambres] = useState<Chambre[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtreType, setFiltreType] = useState("tous");

  const [modalOuvert, setModalOuvert] = useState(false);
  const [clientModifie, setClientModifie] = useState<string | null>(null);
  const [formulaire, setFormulaire] = useState<FormClient>(formulaireVide);

  const [clientSelectionne, setClientSelectionne] = useState<Client | null>(null);
  const [historiqueOuvert, setHistoriqueOuvert] = useState(false);

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Identifiant de l'établissement manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    const [clientsRes, sejoursRes, chambresRes] = await Promise.all([
      supabase
        .from("clients")
        .select(
          "id, etablissement_id, nom, postnom, prenom, telephone, email, adresse, type_client, notes, actif, created_at"
        )
        .eq("etablissement_id", establishmentId)
        .eq("actif", true)
        .order("nom"),
      supabase
        .from("hotel_sejours")
        .select(
          "id, client_id, chambre_id, date_arrivee, date_depart_prevue, date_depart_reelle, montant_total, montant_paye, devise, statut"
        )
        .eq("etablissement_id", establishmentId)
        .order("date_arrivee", { ascending: false }),
      supabase
        .from("chambres")
        .select("id, numero, nom")
        .eq("etablissement_id", establishmentId),
    ]);

    if (clientsRes.error) {
      setErreur("Chargement des clients impossible : " + clientsRes.error.message);
      setChargement(false);
      return;
    }

    if (sejoursRes.error) {
      setErreur("Chargement des séjours impossible : " + sejoursRes.error.message);
      setChargement(false);
      return;
    }

    if (chambresRes.error) {
      setErreur("Chargement des chambres impossible : " + chambresRes.error.message);
      setChargement(false);
      return;
    }

    setClients((clientsRes.data ?? []) as Client[]);
    setSejours((sejoursRes.data ?? []) as Sejour[]);
    setChambres((chambresRes.data ?? []) as Chambre[]);
    setChargement(false);
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const clientsFiltres = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");

    return clients.filter((client) => {
      const nomComplet = [
        client.nom,
        client.postnom,
        client.prenom,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("fr");

      const correspondRecherche =
        !terme ||
        nomComplet.includes(terme) ||
        (client.telephone ?? "").toLowerCase().includes(terme) ||
        (client.email ?? "").toLowerCase().includes(terme);

      const correspondType =
        filtreType === "tous" || client.type_client === filtreType;

      return correspondRecherche && correspondType;
    });
  }, [clients, recherche, filtreType]);

  function nomComplet(client: Client) {
    return [client.nom, client.postnom, client.prenom]
      .filter(Boolean)
      .join(" ");
  }

  function ouvrirNouveau() {
    setClientModifie(null);
    setFormulaire(formulaireVide);
    setErreur("");
    setMessage("");
    setModalOuvert(true);
  }

  function ouvrirModification(client: Client) {
    setClientModifie(client.id);
    setFormulaire({
      nom: client.nom,
      postnom: client.postnom ?? "",
      prenom: client.prenom ?? "",
      telephone: client.telephone ?? "",
      email: client.email ?? "",
      adresse: client.adresse ?? "",
      type_client: client.type_client,
      notes: client.notes ?? "",
    });
    setErreur("");
    setMessage("");
    setModalOuvert(true);
  }

  async function enregistrerClient(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setMessage("");

    if (!formulaire.nom.trim()) {
      setErreur("Le nom du client est obligatoire.");
      return;
    }

    if (
      formulaire.email.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formulaire.email.trim())
    ) {
      setErreur("L'adresse e-mail semble invalide.");
      return;
    }

    const donnees = {
      etablissement_id: establishmentId,
      nom: formulaire.nom.trim(),
      postnom: formulaire.postnom.trim() || null,
      prenom: formulaire.prenom.trim() || null,
      telephone: formulaire.telephone.trim() || null,
      email: formulaire.email.trim() || null,
      adresse: formulaire.adresse.trim() || null,
      type_client: formulaire.type_client,
      notes: formulaire.notes.trim() || null,
      updated_at: new Date().toISOString(),
    };

    if (clientModifie) {
      const { error } = await supabase
        .from("clients")
        .update(donnees)
        .eq("id", clientModifie)
        .eq("etablissement_id", establishmentId);

      if (error) {
        setErreur("Modification impossible : " + error.message);
        return;
      }

      setMessage("Fiche client modifiée avec succès.");
    } else {
      const { error } = await supabase.from("clients").insert({
        ...donnees,
        actif: true,
      });

      if (error) {
        setErreur("Création du client impossible : " + error.message);
        return;
      }

      setMessage("Client enregistré avec succès.");
    }

    setModalOuvert(false);
    await chargerDonnees();
  }

  async function archiverClient(client: Client) {
    const confirme = window.confirm(
      `Archiver la fiche de ${nomComplet(client)} ? Les séjours existants seront conservés.`
    );

    if (!confirme) return;

    const { error } = await supabase
      .from("clients")
      .update({
        actif: false,
        updated_at: new Date().toISOString(),
      })
      .eq("id", client.id)
      .eq("etablissement_id", establishmentId);

    if (error) {
      setErreur("Archivage impossible : " + error.message);
      return;
    }

    setMessage("Client archivé. Son historique est conservé.");
    await chargerDonnees();
  }

  function imprimer() {
    window.print();
  }

  const boutonRouge: React.CSSProperties = {
    background: "#b91c1c",
    color: "#fff",
    border: "none",
    borderRadius: 8,
    padding: "10px 14px",
    fontWeight: 600,
    cursor: "pointer",
  };

  const boutonClair: React.CSSProperties = {
    background: "#fff",
    color: "#262626",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    padding: "9px 12px",
    fontWeight: 600,
    cursor: "pointer",
  };

  const sejoursClient = clientSelectionne
    ? sejours.filter((s) => s.client_id === clientSelectionne.id)
    : [];

  return (
    <div
      style={{
        minHeight: "100%",
        padding: 20,
        background: "#f5f5f5",
        color: "#171717",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <style>{`
        @media print {
          .clients-no-print { display: none !important; }
          body { background: #fff !important; }
          .clients-print-area { padding: 0 !important; }
        }
        .clients-table { width: 100%; border-collapse: collapse; }
        .clients-table th, .clients-table td {
          padding: 11px 9px; text-align: left;
          border-bottom: 1px solid #e5e7eb; font-size: 13px;
        }
        .clients-table th { background: #f9fafb; color: #4b5563; }
        .clients-form-grid {
          display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 13px;
        }
        @media (max-width: 650px) {
          .clients-form-grid { grid-template-columns: 1fr; }
          .clients-responsive { overflow-x: auto; }
        }
      `}</style>

      <div className="clients-print-area" style={{ maxWidth: 1400, margin: "0 auto" }}>
        <div
          className="clients-no-print"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
            marginBottom: 22,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button style={boutonClair} onClick={onBack}>← Retour</button>
            <div>
              <div style={{ color: "#b91c1c", fontSize: 12, fontWeight: 800 }}>
                JM GESTION · HÔTELLERIE
              </div>
              <h1 style={{ margin: "4px 0", fontSize: 25 }}>Gestion des clients</h1>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button style={boutonClair} onClick={imprimer}>Imprimer la liste</button>
            <button style={boutonRouge} onClick={ouvrirNouveau}>+ Nouveau client</button>
          </div>
        </div>

        {erreur && (
          <div
            role="alert"
            style={{
              background: "#fef2f2",
              color: "#991b1b",
              border: "1px solid #fecaca",
              padding: 12,
              borderRadius: 8,
              marginBottom: 14,
            }}
          >
            {erreur}
          </div>
        )}

        {message && (
          <div
            role="status"
            style={{
              background: "#f0fdf4",
              color: "#166534",
              border: "1px solid #bbf7d0",
              padding: 12,
              borderRadius: 8,
              marginBottom: 14,
            }}
          >
            {message}
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: 13,
            marginBottom: 18,
          }}
        >
          {[
            { label: "Clients actifs", value: clients.length },
            {
              label: "Clients avec séjour",
              value: new Set(
                sejours
                  .filter((s) => s.statut !== "annule")
                  .map((s) => s.client_id)
                  .filter(Boolean)
              ).size,
            },
            {
              label: "Séjours enregistrés",
              value: sejours.filter((s) => s.statut !== "annule").length,
            },
          ].map((stat) => (
            <div
              key={stat.label}
              style={{
                background: "#fff",
                border: "1px solid #e5e7eb",
                borderRadius: 12,
                padding: 18,
              }}
            >
              <div style={{ color: "#6b7280", fontSize: 13 }}>{stat.label}</div>
              <div style={{ fontSize: 26, fontWeight: 800, marginTop: 8 }}>
                {stat.value}
              </div>
            </div>
          ))}
        </div>

        <div
          className="clients-no-print"
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            padding: 15,
            background: "#fff",
            border: "1px solid #e5e7eb",
            borderRadius: 12,
            marginBottom: 16,
          }}
        >
          <input
            style={{ ...champ, flex: "1 1 230px", width: "auto" }}
            placeholder="Rechercher nom, téléphone, e-mail..."
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            aria-label="Rechercher un client"
          />

          <select
            style={{ ...champ, flex: "0 1 210px", width: "auto" }}
            value={filtreType}
            onChange={(e) => setFiltreType(e.target.value)}
            aria-label="Filtrer par type de client"
          >
            <option value="tous">Tous les types</option>
            <option value="client">Client</option>
            <option value="entreprise">Entreprise</option>
            <option value="partenaire">Partenaire</option>
            <option value="fournisseur">Fournisseur</option>
          </select>

          <button style={boutonClair} onClick={() => void chargerDonnees()}>
            Actualiser
          </button>
        </div>

        <div
          style={{
            background: "#fff",
            border: "1px solid #e5e7eb",
            borderRadius: 12,
            padding: 16,
          }}
        >
          {chargement ? (
            <p>Chargement des clients...</p>
          ) : (
            <div className="clients-responsive">
              <table className="clients-table">
                <thead>
                  <tr>
                    <th>Nom complet</th>
                    <th>Téléphone</th>
                    <th>E-mail</th>
                    <th>Adresse</th>
                    <th>Séjours</th>
                    <th className="clients-no-print">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {clientsFiltres.map((client) => {
                    const nombreSejours = sejours.filter(
                      (s) => s.client_id === client.id && s.statut !== "annule"
                    ).length;

                    return (
                      <tr key={client.id}>
                        <td>
                          <strong>{nomComplet(client)}</strong>
                          <div style={{ color: "#6b7280", fontSize: 12, marginTop: 3 }}>
                            {client.type_client}
                          </div>
                        </td>
                        <td>{client.telephone || "—"}</td>
                        <td>{client.email || "—"}</td>
                        <td>{client.adresse || "—"}</td>
                        <td>{nombreSejours}</td>
                        <td className="clients-no-print">
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button
                              style={boutonClair}
                              onClick={() => {
                                setClientSelectionne(client);
                                setHistoriqueOuvert(true);
                              }}
                            >
                              Historique
                            </button>
                            <button
                              style={boutonClair}
                              onClick={() => ouvrirModification(client)}
                            >
                              Modifier
                            </button>
                            <button
                              style={{ ...boutonClair, color: "#b91c1c" }}
                              onClick={() => void archiverClient(client)}
                            >
                              Archiver
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {clientsFiltres.length === 0 && (
                    <tr>
                      <td colSpan={6} style={{ textAlign: "center", padding: 25 }}>
                        Aucun client trouvé.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {modalOuvert && (
          <div
            className="clients-no-print"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1000,
              background: "rgba(0,0,0,.55)",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              padding: 16,
              overflowY: "auto",
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="titre-form-client"
              style={{
                background: "#fff",
                borderRadius: 14,
                padding: 22,
                width: "100%",
                maxWidth: 650,
                maxHeight: "92vh",
                overflowY: "auto",
              }}
            >
              <h2 id="titre-form-client" style={{ marginTop: 0 }}>
                {clientModifie ? "Modifier le client" : "Nouveau client"}
              </h2>

              <form onSubmit={enregistrerClient}>
                <div className="clients-form-grid">
                  <label>
                    <span style={etiquette}>Nom *</span>
                    <input
                      required
                      style={champ}
                      value={formulaire.nom}
                      onChange={(e) =>
                        setFormulaire({ ...formulaire, nom: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    <span style={etiquette}>Postnom</span>
                    <input
                      style={champ}
                      value={formulaire.postnom}
                      onChange={(e) =>
                        setFormulaire({ ...formulaire, postnom: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    <span style={etiquette}>Prénom</span>
                    <input
                      style={champ}
                      value={formulaire.prenom}
                      onChange={(e) =>
                        setFormulaire({ ...formulaire, prenom: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    <span style={etiquette}>Téléphone</span>
                    <input
                      style={champ}
                      type="tel"
                      value={formulaire.telephone}
                      onChange={(e) =>
                        setFormulaire({ ...formulaire, telephone: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    <span style={etiquette}>E-mail</span>
                    <input
                      style={champ}
                      type="email"
                      value={formulaire.email}
                      onChange={(e) =>
                        setFormulaire({ ...formulaire, email: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    <span style={etiquette}>Type de client</span>
                    <select
                      style={champ}
                      value={formulaire.type_client}
                      onChange={(e) =>
                        setFormulaire({ ...formulaire, type_client: e.target.value })
                      }
                    >
                      <option value="client">Client</option>
                      <option value="entreprise">Entreprise</option>
                      <option value="partenaire">Partenaire</option>
                      <option value="fournisseur">Fournisseur</option>
                    </select>
                  </label>

                  <label style={{ gridColumn: "1 / -1" }}>
                    <span style={etiquette}>Adresse</span>
                    <input
                      style={champ}
                      value={formulaire.adresse}
                      onChange={(e) =>
                        setFormulaire({ ...formulaire, adresse: e.target.value })
                      }
                    />
                  </label>

                  <label style={{ gridColumn: "1 / -1" }}>
                    <span style={etiquette}>Notes</span>
                    <textarea
                      rows={3}
                      style={champ}
                      value={formulaire.notes}
                      onChange={(e) =>
                        setFormulaire({ ...formulaire, notes: e.target.value })
                      }
                      placeholder="Informations complémentaires..."
                    />
                  </label>
                </div>

                {erreur && (
                  <p style={{ color: "#b91c1c", fontSize: 13 }}>{erreur}</p>
                )}

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 9, marginTop: 20 }}>
                  <button
                    type="button"
                    style={boutonClair}
                    onClick={() => setModalOuvert(false)}
                  >
                    Annuler
                  </button>
                  <button type="submit" style={boutonRouge}>
                    Enregistrer
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {historiqueOuvert && clientSelectionne && (
          <div
            className="clients-no-print"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1001,
              background: "rgba(0,0,0,.55)",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              padding: 16,
              overflowY: "auto",
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="titre-historique-client"
              style={{
                background: "#fff",
                borderRadius: 14,
                padding: 22,
                width: "100%",
                maxWidth: 850,
                maxHeight: "90vh",
                overflowY: "auto",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <div>
                  <h2 id="titre-historique-client" style={{ marginTop: 0 }}>
                    Historique de {nomComplet(clientSelectionne)}
                  </h2>
                  <p style={{ color: "#6b7280", fontSize: 13 }}>
                    {clientSelectionne.telephone || "Téléphone non renseigné"}
                  </p>
                </div>
                <button
                  style={boutonClair}
                  onClick={() => setHistoriqueOuvert(false)}
                >
                  Fermer
                </button>
              </div>

              {sejoursClient.length === 0 ? (
                <p>Aucun séjour associé à ce client.</p>
              ) : (
                <div className="clients-responsive">
                  <table className="clients-table">
                    <thead>
                      <tr>
                        <th>Chambre</th>
                        <th>Arrivée</th>
                        <th>Départ prévu</th>
                        <th>Montant total</th>
                        <th>Payé</th>
                        <th>Solde</th>
                        <th>Statut</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sejoursClient.map((sejour) => {
                        const chambre = chambres.find(
                          (c) => c.id === sejour.chambre_id
                        );

                        return (
                          <tr key={sejour.id}>
                            <td>
                              {chambre
                                ? `${chambre.numero}${chambre.nom ? ` - ${chambre.nom}` : ""}`
                                : "—"}
                            </td>
                            <td>{dateLocale(sejour.date_arrivee)}</td>
                            <td>
                              {dateLocale(
                                sejour.date_depart_reelle || sejour.date_depart_prevue
                              )}
                            </td>
                            <td>{montant(sejour.montant_total, sejour.devise)}</td>
                            <td>{montant(sejour.montant_paye, sejour.devise)}</td>
                            <td>
                              {montant(
                                Math.max(
                                  0,
                                  Number(sejour.montant_total) -
                                    Number(sejour.montant_paye)
                                ),
                                sejour.devise
                              )}
                            </td>
                            <td>{sejour.statut}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
