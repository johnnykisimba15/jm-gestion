
import { useEffect, useMemo, useState } from "react";

type Fournisseur = {
  id: string;
  etablissement_id: string;
  nom: string;
  entreprise: string | null;
  telephone: string | null;
  telephone_secondaire: string | null;
  email: string | null;
  adresse: string | null;
  ville: string | null;
  categorie_produits: string | null;
  numero_identification: string | null;
  conditions_paiement: string | null;
  notes: string | null;
  actif: boolean;
  created_at: string;
  updated_at: string;
};

type FormulaireFournisseur = {
  nom: string;
  entreprise: string;
  telephone: string;
  telephone_secondaire: string;
  email: string;
  adresse: string;
  ville: string;
  categorie_produits: string;
  numero_identification: string;
  conditions_paiement: string;
  notes: string;
};

const formulaireVide: FormulaireFournisseur = {
  nom: "",
  entreprise: "",
  telephone: "",
  telephone_secondaire: "",
  email: "",
  adresse: "",
  ville: "",
  categorie_produits: "",
  numero_identification: "",
  conditions_paiement: "",
  notes: "",
};

type Props = {
  etablissementId: string;
  supabase: any;
};

export default function FournisseursCosmetique({
  etablissementId,
  supabase,
}: Props) {
  const [fournisseurs, setFournisseurs] = useState<Fournisseur[]>([]);
  const [formulaire, setFormulaire] =
    useState<FormulaireFournisseur>(formulaireVide);
  const [editionId, setEditionId] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [filtreStatut, setFiltreStatut] = useState("tous");
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [afficherFormulaire, setAfficherFormulaire] = useState(false);

  const chargerFournisseurs = async () => {
    if (!etablissementId) {
      setFournisseurs([]);
      setChargement(false);
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    setChargement(true);
    setErreur("");

    const { data, error } = await supabase
      .from("cosmetique_fournisseurs")
      .select("*")
      .eq("etablissement_id", etablissementId)
      .order("nom", { ascending: true });

    if (error) {
      setErreur(
        "Impossible de charger les fournisseurs. Vérifiez les droits Supabase."
      );
      console.error("Erreur fournisseurs cosmétiques :", error);
    } else {
      setFournisseurs((data ?? []) as Fournisseur[]);
    }

    setChargement(false);
  };

  useEffect(() => {
    void chargerFournisseurs();
    // Le chargement est déclenché lorsque l'établissement ou Supabase change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etablissementId, supabase]);

  const fournisseursFiltres = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase();

    return fournisseurs.filter((f) => {
      const correspondRecherche =
        !terme ||
        [
          f.nom,
          f.entreprise,
          f.telephone,
          f.telephone_secondaire,
          f.email,
          f.ville,
          f.categorie_produits,
        ].some((valeur) => valeur?.toLocaleLowerCase().includes(terme));

      const correspondStatut =
        filtreStatut === "tous" ||
        (filtreStatut === "actifs" && f.actif) ||
        (filtreStatut === "inactifs" && !f.actif);

      return correspondRecherche && correspondStatut;
    });
  }, [fournisseurs, recherche, filtreStatut]);

  const nombreActifs = fournisseurs.filter((f) => f.actif).length;
  const nombreInactifs = fournisseurs.length - nombreActifs;

  const modifierChamp = (
    champ: keyof FormulaireFournisseur,
    valeur: string
  ) => {
    setFormulaire((precedent) => ({ ...precedent, [champ]: valeur }));
  };

  const reinitialiser = () => {
    setFormulaire({ ...formulaireVide });
    setEditionId(null);
    setErreur("");
    setAfficherFormulaire(false);
  };

  const ouvrirNouveau = () => {
    setFormulaire({ ...formulaireVide });
    setEditionId(null);
    setErreur("");
    setMessage("");
    setAfficherFormulaire(true);
  };

  const ouvrirModification = (f: Fournisseur) => {
    setFormulaire({
      nom: f.nom ?? "",
      entreprise: f.entreprise ?? "",
      telephone: f.telephone ?? "",
      telephone_secondaire: f.telephone_secondaire ?? "",
      email: f.email ?? "",
      adresse: f.adresse ?? "",
      ville: f.ville ?? "",
      categorie_produits: f.categorie_produits ?? "",
      numero_identification: f.numero_identification ?? "",
      conditions_paiement: f.conditions_paiement ?? "",
      notes: f.notes ?? "",
    });

    setEditionId(f.id);
    setErreur("");
    setMessage("");
    setAfficherFormulaire(true);

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const enregistrer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErreur("");
    setMessage("");

    if (!etablissementId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    if (!formulaire.nom.trim()) {
      setErreur("Le nom du fournisseur est obligatoire.");
      return;
    }

    setEnregistrement(true);

    const donnees = {
      etablissement_id: etablissementId,
      nom: formulaire.nom.trim(),
      entreprise: formulaire.entreprise.trim() || null,
      telephone: formulaire.telephone.trim() || null,
      telephone_secondaire: formulaire.telephone_secondaire.trim() || null,
      email: formulaire.email.trim() || null,
      adresse: formulaire.adresse.trim() || null,
      ville: formulaire.ville.trim() || null,
      categorie_produits: formulaire.categorie_produits.trim() || null,
      numero_identification:
        formulaire.numero_identification.trim() || null,
      conditions_paiement: formulaire.conditions_paiement.trim() || null,
      notes: formulaire.notes.trim() || null,
      updated_at: new Date().toISOString(),
    };

    let resultat;

    if (editionId) {
      resultat = await supabase
        .from("cosmetique_fournisseurs")
        .update(donnees)
        .eq("id", editionId)
        .eq("etablissement_id", etablissementId)
        .select()
        .maybeSingle();
    } else {
      resultat = await supabase
        .from("cosmetique_fournisseurs")
        .insert(donnees)
        .select()
        .maybeSingle();
    }

    setEnregistrement(false);

    if (resultat.error || !resultat.data) {
      console.error("Erreur enregistrement fournisseur :", resultat.error);
      setErreur(
        resultat.error?.message ??
          "Enregistrement impossible. Vérifiez vos autorisations."
      );
      return;
    }

    const estModification = Boolean(editionId);

    setMessage(
      estModification
        ? "Fournisseur modifié avec succès."
        : "Fournisseur ajouté avec succès."
    );

    setFormulaire({ ...formulaireVide });
    setEditionId(null);
    setAfficherFormulaire(false);

    await chargerFournisseurs();
  };

  const changerStatut = async (f: Fournisseur) => {
    setErreur("");
    setMessage("");

    const { error } = await supabase
      .from("cosmetique_fournisseurs")
      .update({
        actif: !f.actif,
        updated_at: new Date().toISOString(),
      })
      .eq("id", f.id)
      .eq("etablissement_id", etablissementId);

    if (error) {
      console.error("Erreur changement statut :", error);
      setErreur("Impossible de modifier le statut du fournisseur.");
      return;
    }

    setMessage(
      f.actif
        ? "Fournisseur désactivé."
        : "Fournisseur réactivé."
    );

    await chargerFournisseurs();
  };

  const imprimer = () => {
    window.print();
  };

  const styles: Record<string, React.CSSProperties> = {
    page: {
      color: "#202020",
      padding: "24px",
      fontFamily: "Arial, sans-serif",
      background: "#f7f7f8",
      minHeight: "100%",
    },
    header: {
      display: "flex",
      flexWrap: "wrap",
      justifyContent: "space-between",
      alignItems: "center",
      gap: "14px",
      marginBottom: "22px",
    },
    titre: {
      margin: 0,
      fontSize: "26px",
      fontWeight: 800,
      color: "#202020",
    },
    sousTitre: {
      margin: "7px 0 0",
      color: "#6b7280",
      fontSize: "14px",
    },
    bouton: {
      border: "none",
      borderRadius: "8px",
      padding: "11px 15px",
      cursor: "pointer",
      fontWeight: 700,
      fontSize: "13px",
    },
    rouge: { background: "#c62828", color: "#fff" },
    noir: { background: "#222", color: "#fff" },
    secondaire: {
      background: "#fff",
      color: "#333",
      border: "1px solid #ddd",
    },
    grille: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
      gap: "14px",
      marginBottom: "20px",
    },
    carte: {
      background: "#fff",
      border: "1px solid #e7e7e7",
      borderRadius: "12px",
      padding: "18px",
    },
    etiquette: {
      display: "block",
      fontSize: "12px",
      color: "#6b7280",
      marginBottom: "8px",
    },
    nombre: { fontSize: "27px", fontWeight: 800 },
    panneau: {
      background: "#fff",
      border: "1px solid #e5e5e5",
      borderRadius: "12px",
      padding: "20px",
      marginBottom: "20px",
    },
    champ: {
      width: "100%",
      boxSizing: "border-box",
      border: "1px solid #d7d7d7",
      borderRadius: "7px",
      padding: "10px 11px",
      fontSize: "14px",
      background: "#fff",
      color: "#222",
    },
    label: {
      display: "block",
      fontSize: "13px",
      fontWeight: 700,
      marginBottom: "6px",
    },
    grilleFormulaire: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
      gap: "15px",
    },
    tableauConteneur: {
      overflowX: "auto",
      background: "#fff",
      border: "1px solid #e5e5e5",
      borderRadius: "12px",
    },
    tableau: {
      width: "100%",
      borderCollapse: "collapse",
      minWidth: "900px",
    },
    th: {
      textAlign: "left",
      padding: "13px",
      background: "#242424",
      color: "#fff",
      fontSize: "12px",
      whiteSpace: "nowrap",
    },
    td: {
      padding: "13px",
      borderBottom: "1px solid #eee",
      fontSize: "13px",
      verticalAlign: "top",
    },
    badge: {
      display: "inline-block",
      borderRadius: "20px",
      padding: "5px 9px",
      fontSize: "11px",
      fontWeight: 700,
    },
  };

  return (
    <div style={styles.page}>
      <style>{`
        @media print {
          body { background: white !important; }
          .cosmetique-no-print { display: none !important; }
          .cosmetique-print-page { padding: 0 !important; background: white !important; }
          .cosmetique-print-table { min-width: 0 !important; }
          .cosmetique-print-table th { background: #eee !important; color: #111 !important; }
          tr { break-inside: avoid; }
        }
      `}</style>

      <div className="cosmetique-print-page">
        <header style={styles.header}>
          <div>
            <h1 style={styles.titre}>Fournisseurs cosmétiques</h1>
            <p style={styles.sousTitre}>
              Gérez vos partenaires, leurs coordonnées et les produits fournis.
            </p>
          </div>

          <div
            className="cosmetique-no-print"
            style={{ display: "flex", flexWrap: "wrap", gap: "9px" }}
          >
            <button
              type="button"
              style={{ ...styles.bouton, ...styles.secondaire }}
              onClick={imprimer}
            >
              Imprimer la liste
            </button>

            <button
              type="button"
              style={{ ...styles.bouton, ...styles.rouge }}
              onClick={ouvrirNouveau}
            >
              + Nouveau fournisseur
            </button>
          </div>
        </header>

        {erreur && (
          <div
            role="alert"
            style={{
              padding: "12px 14px",
              marginBottom: "15px",
              background: "#fff0f0",
              border: "1px solid #f1b5b5",
              color: "#a31515",
              borderRadius: "8px",
            }}
          >
            {erreur}
          </div>
        )}

        {message && (
          <div
            role="status"
            style={{
              padding: "12px 14px",
              marginBottom: "15px",
              background: "#edf8ef",
              border: "1px solid #b7dfbd",
              color: "#17672b",
              borderRadius: "8px",
            }}
          >
            {message}
          </div>
        )}

        <section style={styles.grille}>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Total fournisseurs</span>
            <div style={styles.nombre}>{fournisseurs.length}</div>
          </div>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Fournisseurs actifs</span>
            <div style={{ ...styles.nombre, color: "#25803a" }}>
              {nombreActifs}
            </div>
          </div>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Fournisseurs inactifs</span>
            <div style={{ ...styles.nombre, color: "#b42318" }}>
              {nombreInactifs}
            </div>
          </div>
        </section>

        {afficherFormulaire && (
          <section style={styles.panneau}>
            <h2 style={{ margin: "0 0 18px", fontSize: "19px" }}>
              {editionId ? "Modifier le fournisseur" : "Nouveau fournisseur"}
            </h2>

            <form onSubmit={enregistrer}>
              <div style={styles.grilleFormulaire}>
                <div>
                  <label style={styles.label}>Nom du contact *</label>
                  <input
                    style={styles.champ}
                    value={formulaire.nom}
                    onChange={(e) => modifierChamp("nom", e.target.value)}
                    required
                    maxLength={150}
                    placeholder="Nom et prénom"
                  />
                </div>

                <div>
                  <label style={styles.label}>Nom de l'entreprise</label>
                  <input
                    style={styles.champ}
                    value={formulaire.entreprise}
                    onChange={(e) =>
                      modifierChamp("entreprise", e.target.value)
                    }
                    maxLength={150}
                    placeholder="Entreprise ou boutique"
                  />
                </div>

                <div>
                  <label style={styles.label}>Téléphone principal</label>
                  <input
                    style={styles.champ}
                    value={formulaire.telephone}
                    onChange={(e) =>
                      modifierChamp("telephone", e.target.value)
                    }
                    maxLength={40}
                    placeholder="+243..."
                  />
                </div>

                <div>
                  <label style={styles.label}>Téléphone secondaire</label>
                  <input
                    style={styles.champ}
                    value={formulaire.telephone_secondaire}
                    onChange={(e) =>
                      modifierChamp("telephone_secondaire", e.target.value)
                    }
                    maxLength={40}
                    placeholder="Autre numéro"
                  />
                </div>

                <div>
                  <label style={styles.label}>Adresse e-mail</label>
                  <input
                    style={styles.champ}
                    type="email"
                    value={formulaire.email}
                    onChange={(e) => modifierChamp("email", e.target.value)}
                    maxLength={200}
                    placeholder="contact@exemple.com"
                  />
                </div>

                <div>
                  <label style={styles.label}>Ville</label>
                  <input
                    style={styles.champ}
                    value={formulaire.ville}
                    onChange={(e) => modifierChamp("ville", e.target.value)}
                    maxLength={100}
                    placeholder="Ex. Likasi"
                  />
                </div>

                <div>
                  <label style={styles.label}>Catégories de produits</label>
                  <input
                    style={styles.champ}
                    value={formulaire.categorie_produits}
                    onChange={(e) =>
                      modifierChamp("categorie_produits", e.target.value)
                    }
                    maxLength={250}
                    placeholder="Crèmes, parfums, savons..."
                  />
                </div>

                <div>
                  <label style={styles.label}>N° d'identification</label>
                  <input
                    style={styles.champ}
                    value={formulaire.numero_identification}
                    onChange={(e) =>
                      modifierChamp("numero_identification", e.target.value)
                    }
                    maxLength={100}
                    placeholder="N° fiscal ou autre référence"
                  />
                </div>

                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={styles.label}>Adresse complète</label>
                  <input
                    style={styles.champ}
                    value={formulaire.adresse}
                    onChange={(e) => modifierChamp("adresse", e.target.value)}
                    maxLength={250}
                    placeholder="Quartier, avenue, numéro..."
                  />
                </div>

                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={styles.label}>Conditions de paiement</label>
                  <input
                    style={styles.champ}
                    value={formulaire.conditions_paiement}
                    onChange={(e) =>
                      modifierChamp("conditions_paiement", e.target.value)
                    }
                    maxLength={250}
                    placeholder="Comptant, crédit à 30 jours..."
                  />
                </div>

                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={styles.label}>Notes</label>
                  <textarea
                    style={{ ...styles.champ, minHeight: "85px", resize: "vertical" }}
                    value={formulaire.notes}
                    onChange={(e) => modifierChamp("notes", e.target.value)}
                    maxLength={2000}
                    placeholder="Informations complémentaires..."
                  />
                </div>
              </div>

              <div
                className="cosmetique-no-print"
                style={{
                  display: "flex",
                  gap: "10px",
                  flexWrap: "wrap",
                  marginTop: "20px",
                }}
              >
                <button
                  type="submit"
                  disabled={enregistrement}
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
                      : "Enregistrer le fournisseur"}
                </button>

                <button
                  type="button"
                  style={{ ...styles.bouton, ...styles.secondaire }}
                  onClick={reinitialiser}
                  disabled={enregistrement}
                >
                  Annuler
                </button>
              </div>
            </form>
          </section>
        )}

        <section style={styles.panneau} className="cosmetique-no-print">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: "12px",
            }}
          >
            <div>
              <label style={styles.label}>Rechercher</label>
              <input
                style={styles.champ}
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Nom, entreprise, téléphone, ville..."
              />
            </div>

            <div>
              <label style={styles.label}>Statut</label>
              <select
                style={styles.champ}
                value={filtreStatut}
                onChange={(e) => setFiltreStatut(e.target.value)}
              >
                <option value="tous">Tous les fournisseurs</option>
                <option value="actifs">Actifs uniquement</option>
                <option value="inactifs">Inactifs uniquement</option>
              </select>
            </div>

            <div style={{ alignSelf: "end" }}>
              <button
                type="button"
                style={{ ...styles.bouton, ...styles.noir }}
                onClick={() => void chargerFournisseurs()}
                disabled={chargement}
              >
                {chargement ? "Chargement..." : "Actualiser"}
              </button>
            </div>
          </div>
        </section>

        <div style={{ marginBottom: "12px", color: "#555", fontSize: "13px" }}>
          {fournisseursFiltres.length} fournisseur(s) affiché(s)
        </div>

        <div style={styles.tableauConteneur}>
          <table
            style={styles.tableau}
            className="cosmetique-print-table"
          >
            <thead>
              <tr>
                <th style={styles.th}>Fournisseur</th>
                <th style={styles.th}>Contacts</th>
                <th style={styles.th}>Ville / adresse</th>
                <th style={styles.th}>Produits fournis</th>
                <th style={styles.th}>Statut</th>
                <th style={styles.th} className="cosmetique-no-print">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody>
              {chargement ? (
                <tr>
                  <td style={styles.td} colSpan={6}>
                    Chargement des fournisseurs...
                  </td>
                </tr>
              ) : fournisseursFiltres.length === 0 ? (
                <tr>
                  <td
                    style={{ ...styles.td, padding: "30px", textAlign: "center" }}
                    colSpan={6}
                  >
                    Aucun fournisseur trouvé.
                  </td>
                </tr>
              ) : (
                fournisseursFiltres.map((f) => (
                  <tr key={f.id}>
                    <td style={styles.td}>
                      <strong>{f.nom}</strong>
                      {f.entreprise && (
                        <div style={{ color: "#666", marginTop: "4px" }}>
                          {f.entreprise}
                        </div>
                      )}
                      {f.numero_identification && (
                        <div style={{ color: "#777", marginTop: "4px" }}>
                          ID : {f.numero_identification}
                        </div>
                      )}
                    </td>

                    <td style={styles.td}>
                      {f.telephone || "—"}
                      {f.telephone_secondaire && (
                        <div style={{ marginTop: "4px" }}>
                          {f.telephone_secondaire}
                        </div>
                      )}
                      {f.email && (
                        <div style={{ color: "#666", marginTop: "4px" }}>
                          {f.email}
                        </div>
                      )}
                    </td>

                    <td style={styles.td}>
                      {f.ville || "—"}
                      {f.adresse && (
                        <div style={{ color: "#666", marginTop: "4px" }}>
                          {f.adresse}
                        </div>
                      )}
                    </td>

                    <td style={styles.td}>
                      {f.categorie_produits || "—"}
                    </td>

                    <td style={styles.td}>
                      <span
                        style={{
                          ...styles.badge,
                          background: f.actif ? "#e5f5e9" : "#fce8e6",
                          color: f.actif ? "#207337" : "#a12622",
                        }}
                      >
                        {f.actif ? "Actif" : "Inactif"}
                      </span>
                    </td>

                    <td style={styles.td} className="cosmetique-no-print">
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "7px",
                        }}
                      >
                        <button
                          type="button"
                          style={{
                            ...styles.bouton,
                            ...styles.secondaire,
                            padding: "7px 9px",
                          }}
                          onClick={() => ouvrirModification(f)}
                        >
                          Modifier
                        </button>

                        <button
                          type="button"
                          style={{
                            ...styles.bouton,
                            background: f.actif ? "#fff0f0" : "#eaf7ed",
                            color: f.actif ? "#a12622" : "#207337",
                            padding: "7px 9px",
                          }}
                          onClick={() => void changerStatut(f)}
                        >
                          {f.actif ? "Désactiver" : "Réactiver"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <p style={{ color: "#777", fontSize: "12px", marginTop: "14px" }}>
          JM GESTION — Module Fournisseurs cosmétiques
        </p>
      </div>
    </div>
  );
}
