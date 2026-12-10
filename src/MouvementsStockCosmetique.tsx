
import { useCallback, useEffect, useMemo, useState } from "react";

type Produit = {
  id: string;
  nom: string;
  reference: string | null;
  unite: string;
  quantite: number;
  devise: string;
  actif: boolean;
};

type Mouvement = {
  id: string;
  produit_id: string;
  type_mouvement: "entree" | "sortie" | "ajustement";
  quantite: number;
  ancienne_quantite: number | null;
  nouvelle_quantite: number | null;
  motif: string | null;
  reference_document: string | null;
  created_at: string;
  cosmetique_produits?: {
    nom: string;
    reference: string | null;
    unite: string;
  } | null;
};

type Props = {
  etablissementId: string;
  supabase: any;
};

const nombre = (valeur: unknown) =>
  Number(valeur ?? 0).toLocaleString("fr-FR", {
    maximumFractionDigits: 3,
  });

const dateLisible = (valeur: string) =>
  new Date(valeur).toLocaleString("fr-FR");

export default function MouvementsStockCosmetique({
  etablissementId,
  supabase,
}: Props) {
  const [produits, setProduits] = useState<Produit[]>([]);
  const [mouvements, setMouvements] = useState<Mouvement[]>([]);
  const [produitId, setProduitId] = useState("");
  const [type, setType] = useState<"entree" | "sortie" | "ajustement">(
    "entree"
  );
  const [quantite, setQuantite] = useState("");
  const [motif, setMotif] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtreType, setFiltreType] = useState("tous");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const chargerDonnees = useCallback(async () => {
    if (!etablissementId) {
      setProduits([]);
      setMouvements([]);
      setErreur("Aucun établissement sélectionné.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    const [resultatProduits, resultatMouvements] = await Promise.all([
      supabase
        .from("cosmetique_produits")
        .select("id, nom, reference, unite, quantite, devise, actif")
        .eq("etablissement_id", etablissementId)
        .eq("actif", true)
        .order("nom"),

      supabase
        .from("cosmetique_mouvements_stock")
        .select(
          "id, produit_id, type_mouvement, quantite, ancienne_quantite, nouvelle_quantite, motif, reference_document, created_at, cosmetique_produits(nom, reference, unite)"
        )
        .eq("etablissement_id", etablissementId)
        .order("created_at", { ascending: false })
        .limit(1000),
    ]);

    if (resultatProduits.error) {
      console.error(resultatProduits.error);
      setErreur("Impossible de charger les produits.");
    } else {
      setProduits((resultatProduits.data ?? []) as Produit[]);
    }

    if (resultatMouvements.error) {
      console.error(resultatMouvements.error);
      setErreur(
        "Impossible de charger l'historique. Vérifiez les autorisations de lecture de la table des mouvements."
      );
    } else {
      setMouvements((resultatMouvements.data ?? []) as Mouvement[]);
    }

    setChargement(false);
  }, [etablissementId, supabase]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const mouvementsFiltres = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase();

    return mouvements.filter((m) => {
      const nom = m.cosmetique_produits?.nom ?? "";
      const reference = m.cosmetique_produits?.reference ?? "";
      const motifTexte = m.motif ?? "";
      const document = m.reference_document ?? "";

      const correspondRecherche =
        !terme ||
        [nom, reference, motifTexte, document, m.type_mouvement].some(
          (v) => v.toLocaleLowerCase().includes(terme)
        );

      const correspondType =
        filtreType === "tous" || m.type_mouvement === filtreType;

      const dateMouvement = new Date(m.created_at).getTime();
      const debut = dateDebut
        ? new Date(`${dateDebut}T00:00:00`).getTime()
        : null;
      const fin = dateFin
        ? new Date(`${dateFin}T23:59:59.999`).getTime()
        : null;

      return (
        correspondRecherche &&
        correspondType &&
        (debut === null || dateMouvement >= debut) &&
        (fin === null || dateMouvement <= fin)
      );
    });
  }, [mouvements, recherche, filtreType, dateDebut, dateFin]);

  const totalEntrees = mouvementsFiltres
    .filter((m) => m.type_mouvement === "entree")
    .reduce((total, m) => total + Number(m.quantite), 0);

  const totalSorties = mouvementsFiltres
    .filter((m) => m.type_mouvement === "sortie")
    .reduce((total, m) => total + Number(m.quantite), 0);

  const enregistrerMouvement = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    setErreur("");
    setMessage("");

    const qte = Number(quantite);

    if (!produitId) {
      setErreur("Sélectionnez un produit.");
      return;
    }

    if (!Number.isFinite(qte) || qte <= 0) {
      setErreur("La quantité doit être un nombre supérieur à zéro.");
      return;
    }

    if (!motif.trim()) {
      setErreur("Indiquez le motif du mouvement.");
      return;
    }

    const produit = produits.find((p) => p.id === produitId);

    if (!produit) {
      setErreur("Produit introuvable ou inactif.");
      return;
    }

    if (type === "sortie" && qte > Number(produit.quantite)) {
      setErreur(
        `Stock insuffisant. Stock disponible : ${nombre(produit.quantite)} ${produit.unite}.`
      );
      return;
    }

    if (
      type === "ajustement" &&
      qte === Number(produit.quantite)
    ) {
      setErreur("La quantité saisie est identique au stock actuel.");
      return;
    }

    setEnregistrement(true);

    try {
      const { data, error: rpcError } = await supabase.rpc(
        "cosmetique_effectuer_mouvement_stock",
        {
          p_produit_id: produitId,
          p_type_mouvement: type,
          p_quantite: qte,
          p_motif: motif.trim(),
        }
      );

      if (rpcError) {
        console.error("Erreur mouvement stock :", rpcError);
        setErreur(
          rpcError.message ||
            "Impossible d'enregistrer le mouvement de stock."
        );
        return;
      }

      if (data?.success === false || data?.error) {
        setErreur(
          data?.message || data?.error || "Le mouvement a été refusé."
        );
        return;
      }

      setMessage(
        data?.message || "Mouvement de stock enregistré avec succès."
      );
      setQuantite("");
      setMotif("");
      await chargerDonnees();
    } catch (error) {
      console.error(error);
      setErreur("Une erreur inattendue est survenue.");
    } finally {
      setEnregistrement(false);
    }
  };

  const styles: Record<string, React.CSSProperties> = {
    page: {
      padding: 24,
      background: "#f7f7f8",
      color: "#242424",
      minHeight: "100%",
      fontFamily: "Arial, sans-serif",
    },
    header: {
      display: "flex",
      flexWrap: "wrap",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 14,
      marginBottom: 22,
    },
    titre: { margin: 0, fontSize: 26, fontWeight: 800 },
    sousTitre: { color: "#6b7280", fontSize: 14, marginTop: 7 },
    grille: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
      gap: 14,
      marginBottom: 20,
    },
    carte: {
      background: "#fff",
      padding: 18,
      border: "1px solid #e5e5e5",
      borderRadius: 12,
    },
    etiquette: {
      color: "#6b7280",
      fontSize: 12,
      display: "block",
      marginBottom: 8,
    },
    valeur: { fontSize: 25, fontWeight: 800 },
    panneau: {
      background: "#fff",
      padding: 20,
      border: "1px solid #e5e5e5",
      borderRadius: 12,
      marginBottom: 20,
    },
    grilleForm: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
      gap: 14,
    },
    label: {
      display: "block",
      fontSize: 13,
      fontWeight: 700,
      marginBottom: 6,
    },
    champ: {
      width: "100%",
      boxSizing: "border-box",
      padding: "10px 11px",
      border: "1px solid #d5d5d5",
      borderRadius: 7,
      background: "#fff",
      color: "#222",
      fontSize: 14,
    },
    bouton: {
      border: 0,
      borderRadius: 8,
      padding: "11px 15px",
      cursor: "pointer",
      fontWeight: 700,
      fontSize: 13,
    },
    tableauWrapper: {
      overflowX: "auto",
      background: "#fff",
      border: "1px solid #e5e5e5",
      borderRadius: 12,
    },
    tableau: {
      width: "100%",
      minWidth: 850,
      borderCollapse: "collapse",
    },
    th: {
      padding: 13,
      background: "#242424",
      color: "#fff",
      fontSize: 12,
      textAlign: "left",
      whiteSpace: "nowrap",
    },
    td: {
      padding: 12,
      borderBottom: "1px solid #eee",
      fontSize: 13,
      verticalAlign: "top",
    },
  };

  return (
    <div style={styles.page}>
      <style>{`
        @media print {
          body { background: white !important; }
          .mouvements-no-print { display: none !important; }
          .mouvements-page { padding: 0 !important; background: white !important; }
          .mouvements-table { min-width: 0 !important; }
          .mouvements-table th { background: #eee !important; color: #111 !important; }
          tr { break-inside: avoid; }
        }
      `}</style>

      <div className="mouvements-page">
        <header style={styles.header}>
          <div>
            <h1 style={styles.titre}>Mouvements de stock</h1>
            <p style={styles.sousTitre}>
              Suivi des entrées, sorties et corrections du stock cosmétique.
            </p>
          </div>

          <button
            type="button"
            className="mouvements-no-print"
            style={{ ...styles.bouton, background: "#242424", color: "#fff" }}
            onClick={() => window.print()}
          >
            Imprimer l'historique
          </button>
        </header>

        {erreur && (
          <div
            role="alert"
            style={{
              padding: 13,
              marginBottom: 15,
              background: "#fff0f0",
              color: "#a12622",
              border: "1px solid #efb5b5",
              borderRadius: 8,
            }}
          >
            {erreur}
          </div>
        )}

        {message && (
          <div
            role="status"
            style={{
              padding: 13,
              marginBottom: 15,
              background: "#edf8ef",
              color: "#17672b",
              border: "1px solid #b7dfbd",
              borderRadius: 8,
            }}
          >
            {message}
          </div>
        )}

        <section style={styles.grille}>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Produits actifs</span>
            <div style={styles.valeur}>{produits.length}</div>
          </div>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Entrées filtrées</span>
            <div style={{ ...styles.valeur, color: "#23813a" }}>
              {nombre(totalEntrees)}
            </div>
          </div>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Sorties filtrées</span>
            <div style={{ ...styles.valeur, color: "#b42318" }}>
              {nombre(totalSorties)}
            </div>
          </div>
          <div style={styles.carte}>
            <span style={styles.etiquette}>Mouvements affichés</span>
            <div style={styles.valeur}>{mouvementsFiltres.length}</div>
          </div>
        </section>

        <section style={styles.panneau} className="mouvements-no-print">
          <h2 style={{ margin: "0 0 17px", fontSize: 19 }}>
            Enregistrer un mouvement
          </h2>

          <form onSubmit={enregistrerMouvement}>
            <div style={styles.grilleForm}>
              <div>
                <label style={styles.label}>Produit *</label>
                <select
                  style={styles.champ}
                  value={produitId}
                  onChange={(e) => setProduitId(e.target.value)}
                  required
                >
                  <option value="">Sélectionner un produit</option>
                  {produits.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nom}
                      {p.reference ? ` (${p.reference})` : ""} — Stock :{" "}
                      {nombre(p.quantite)} {p.unite}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={styles.label}>Type de mouvement *</label>
                <select
                  style={styles.champ}
                  value={type}
                  onChange={(e) =>
                    setType(
                      e.target.value as "entree" | "sortie" | "ajustement"
                    )
                  }
                >
                  <option value="entree">Entrée de stock</option>
                  <option value="sortie">Sortie de stock</option>
                  <option value="ajustement">Ajustement du stock</option>
                </select>
              </div>

              <div>
                <label style={styles.label}>
                  {type === "ajustement"
                    ? "Quantité réelle constatée *"
                    : "Quantité à déplacer *"}
                </label>
                <input
                  style={styles.champ}
                  type="number"
                  min="0.001"
                  step="0.001"
                  value={quantite}
                  onChange={(e) => setQuantite(e.target.value)}
                  required
                />
                {type === "ajustement" && produitId && (
                  <small style={{ color: "#666" }}>
                    Stock actuel :{" "}
                    {nombre(
                      produits.find((p) => p.id === produitId)?.quantite
                    )}
                  </small>
                )}
              </div>

              <div>
                <label style={styles.label}>Motif *</label>
                <input
                  style={styles.champ}
                  value={motif}
                  onChange={(e) => setMotif(e.target.value)}
                  maxLength={500}
                  required
                  placeholder="Achat, perte, casse, inventaire..."
                />
              </div>
            </div>

            <p style={{ fontSize: 12, color: "#777", lineHeight: 1.5 }}>
              Une entrée augmente le stock, une sortie le diminue. Pour un
              ajustement, indique la quantité totale réellement constatée après
              inventaire, et non la différence.
            </p>

            <button
              type="submit"
              disabled={enregistrement || chargement || produits.length === 0}
              style={{
                ...styles.bouton,
                background: "#c62828",
                color: "#fff",
                opacity: enregistrement ? 0.6 : 1,
              }}
            >
              {enregistrement ? "Enregistrement..." : "Valider le mouvement"}
            </button>
          </form>
        </section>

        <section style={styles.panneau} className="mouvements-no-print">
          <div style={styles.grilleForm}>
            <div>
              <label style={styles.label}>Recherche</label>
              <input
                style={styles.champ}
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Produit, référence, motif..."
              />
            </div>

            <div>
              <label style={styles.label}>Type</label>
              <select
                style={styles.champ}
                value={filtreType}
                onChange={(e) => setFiltreType(e.target.value)}
              >
                <option value="tous">Tous les mouvements</option>
                <option value="entree">Entrées</option>
                <option value="sortie">Sorties</option>
                <option value="ajustement">Ajustements</option>
              </select>
            </div>

            <div>
              <label style={styles.label}>Date de début</label>
              <input
                style={styles.champ}
                type="date"
                value={dateDebut}
                onChange={(e) => setDateDebut(e.target.value)}
              />
            </div>

            <div>
              <label style={styles.label}>Date de fin</label>
              <input
                style={styles.champ}
                type="date"
                value={dateFin}
                min={dateDebut || undefined}
                onChange={(e) => setDateFin(e.target.value)}
              />
            </div>
          </div>

          <button
            type="button"
            style={{
              ...styles.bouton,
              marginTop: 14,
              background: "#242424",
              color: "#fff",
            }}
            onClick={() => void chargerDonnees()}
            disabled={chargement}
          >
            {chargement ? "Chargement..." : "Actualiser"}
          </button>
        </section>

        <p style={{ fontSize: 13, color: "#555", marginBottom: 10 }}>
          {mouvementsFiltres.length} mouvement(s) affiché(s). L'historique
          chargé est limité aux 1 000 mouvements les plus récents.
        </p>

        <div style={styles.tableauWrapper}>
          <table style={styles.tableau} className="mouvements-table">
            <thead>
              <tr>
                <th style={styles.th}>Date</th>
                <th style={styles.th}>Produit</th>
                <th style={styles.th}>Type</th>
                <th style={styles.th}>Quantité</th>
                <th style={styles.th}>Stock avant</th>
                <th style={styles.th}>Stock après</th>
                <th style={styles.th}>Motif</th>
              </tr>
            </thead>

            <tbody>
              {chargement ? (
                <tr>
                  <td colSpan={7} style={styles.td}>
                    Chargement de l'historique...
                  </td>
                </tr>
              ) : mouvementsFiltres.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ ...styles.td, textAlign: "center" }}>
                    Aucun mouvement trouvé.
                  </td>
                </tr>
              ) : (
                mouvementsFiltres.map((m) => {
                  const couleur =
                    m.type_mouvement === "entree"
                      ? "#23813a"
                      : m.type_mouvement === "sortie"
                        ? "#b42318"
                        : "#855d00";

                  const libelle =
                    m.type_mouvement === "entree"
                      ? "Entrée"
                      : m.type_mouvement === "sortie"
                        ? "Sortie"
                        : "Ajustement";

                  return (
                    <tr key={m.id}>
                      <td style={styles.td}>{dateLisible(m.created_at)}</td>
                      <td style={styles.td}>
                        <strong>
                          {m.cosmetique_produits?.nom ?? "Produit supprimé"}
                        </strong>
                        {m.cosmetique_produits?.reference && (
                          <div style={{ color: "#777", marginTop: 4 }}>
                            {m.cosmetique_produits.reference}
                          </div>
                        )}
                      </td>
                      <td style={styles.td}>
                        <strong style={{ color: couleur }}>{libelle}</strong>
                      </td>
                      <td style={styles.td}>
                        {nombre(m.quantite)}{" "}
                        {m.cosmetique_produits?.unite ?? ""}
                      </td>
                      <td style={styles.td}>
                        {m.ancienne_quantite === null
                          ? "—"
                          : nombre(m.ancienne_quantite)}
                      </td>
                      <td style={styles.td}>
                        {m.nouvelle_quantite === null
                          ? "—"
                          : nombre(m.nouvelle_quantite)}
                      </td>
                      <td style={styles.td}>
                        {m.motif || "—"}
                        {m.reference_document && (
                          <div style={{ color: "#777", marginTop: 4 }}>
                            Réf. : {m.reference_document}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <p style={{ color: "#777", fontSize: 12, marginTop: 15 }}>
          JM GESTION — Stock cosmétique
        </p>
      </div>
    </div>
  );
}
