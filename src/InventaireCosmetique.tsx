import { useCallback, useEffect, useMemo, useState } from "react";

type Produit = {
  id: string;
  nom: string;
  reference?: string | null;
  code_barres?: string | null;
  unite: string;
  quantite: number | string;
  prix_achat: number | string;
  devise: string;
  actif: boolean;
};

type LigneInventaire = {
  produit: Produit;
  quantiteReelle: string;
  observation: string;
};

type Props = {
  etablissementId: string;
  supabase: any;
};

const nombre = (valeur: unknown) => {
  const n = Number(valeur ?? 0);
  return Number.isFinite(n) ? n : 0;
};

const monnaie = (valeur: number, devise: string) =>
  new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valeur) + (devise === "USD" ? " $" : " FC");

export default function InventaireCosmetique({
  etablissementId,
  supabase,
}: Props) {
  const [produits, setProduits] = useState<Produit[]>([]);
  const [lignes, setLignes] = useState<Record<string, LigneInventaire>>({});
  const [recherche, setRecherche] = useState("");
  const [chargement, setChargement] = useState(false);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [dateInventaire, setDateInventaire] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(d.getDate()).padStart(2, "0")}`;
  });

  const chargerProduits = useCallback(async () => {
    if (!etablissementId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    setChargement(true);
    setErreur("");
    setMessage("");

    try {
      const { data, error } = await supabase
        .from("cosmetique_produits")
        .select(
          "id, nom, reference, code_barres, unite, quantite, prix_achat, devise, actif"
        )
        .eq("etablissement_id", etablissementId)
        .eq("actif", true)
        .order("nom", { ascending: true });

      if (error) throw error;

      const liste: Produit[] = data ?? [];
      setProduits(liste);

      setLignes((anciennes) => {
        const nouvelles = { ...anciennes };

        for (const produit of liste) {
          if (!nouvelles[produit.id]) {
            nouvelles[produit.id] = {
              produit,
              quantiteReelle: String(nombre(produit.quantite)),
              observation: "",
            };
          } else {
            nouvelles[produit.id] = {
              ...nouvelles[produit.id],
              produit,
            };
          }
        }

        return nouvelles;
      });
    } catch (e: any) {
      setErreur(
        e?.message || "Impossible de charger les produits de cet établissement."
      );
    } finally {
      setChargement(false);
    }
  }, [etablissementId, supabase]);

  useEffect(() => {
    void chargerProduits();
  }, [chargerProduits]);

  const produitsFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();

    if (!terme) return produits;

    return produits.filter((produit) =>
      [
        produit.nom,
        produit.reference,
        produit.code_barres,
        produit.unite,
      ]
        .filter(Boolean)
        .some((valeur) => String(valeur).toLowerCase().includes(terme))
    );
  }, [produits, recherche]);

  const ecarts = useMemo(() => {
    return produits
      .map((produit) => {
        const ligne = lignes[produit.id];
        const quantiteTheorique = nombre(produit.quantite);
        const quantiteReelle = nombre(ligne?.quantiteReelle);
        const ecart = quantiteReelle - quantiteTheorique;

        return {
          produit,
          quantiteTheorique,
          quantiteReelle,
          ecart,
          observation: ligne?.observation ?? "",
        };
      })
      .filter((ligne) => ligne.ecart !== 0);
  }, [produits, lignes]);

  const statistiques = useMemo(() => {
    const valeurParDevise = { CDF: 0, USD: 0 };

    for (const produit of produits) {
      const devise = produit.devise?.toUpperCase();

      if (devise === "CDF" || devise === "USD") {
        valeurParDevise[devise] +=
          nombre(produit.quantite) * nombre(produit.prix_achat);
      }
    }

    return {
      nombreProduits: produits.length,
      nombreEcarts: ecarts.length,
      surplus: ecarts.filter((ligne) => ligne.ecart > 0).length,
      manquants: ecarts.filter((ligne) => ligne.ecart < 0).length,
      valeurParDevise,
    };
  }, [produits, ecarts]);

  const modifierLigne = (
    produit: Produit,
    champ: "quantiteReelle" | "observation",
    valeur: string
  ) => {
    setLignes((anciennes) => ({
      ...anciennes,
      [produit.id]: {
        produit,
        quantiteReelle:
          champ === "quantiteReelle"
            ? valeur
            : anciennes[produit.id]?.quantiteReelle ??
              String(nombre(produit.quantite)),
        observation:
          champ === "observation"
            ? valeur
            : anciennes[produit.id]?.observation ?? "",
      },
    }));
  };

  const enregistrerInventaire = async () => {
    if (!etablissementId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    if (!dateInventaire) {
      setErreur("Veuillez sélectionner la date de l'inventaire.");
      return;
    }

    const lignesAvecErreur = produits.filter((produit) => {
      const valeur = lignes[produit.id]?.quantiteReelle;

      return (
        valeur === undefined ||
        valeur.trim() === "" ||
        !Number.isFinite(Number(valeur)) ||
        Number(valeur) < 0
      );
    });

    if (lignesAvecErreur.length > 0) {
      setErreur(
        `Veuillez vérifier les quantités réelles de ${lignesAvecErreur.length} produit(s).`
      );
      return;
    }

    const corrections = ecarts;

    if (corrections.length === 0) {
      setMessage("Aucun écart détecté. Le stock théorique correspond à l'inventaire.");
      setErreur("");
      return;
    }

    const confirme = window.confirm(
      `Confirmer l'inventaire du ${dateInventaire} ?\n\n` +
        `${corrections.length} produit(s) présentent un écart.\n` +
        "Les corrections modifieront les stocks et seront inscrites dans l'historique."
    );

    if (!confirme) return;

    setEnregistrement(true);
    setErreur("");
    setMessage("");

    try {
      for (const ligne of corrections) {
        const { data: produitActuel, error: lectureErreur } = await supabase
          .from("cosmetique_produits")
          .select("id, quantite")
          .eq("id", ligne.produit.id)
          .eq("etablissement_id", etablissementId)
          .single();

        if (lectureErreur) throw lectureErreur;

        const quantiteActuelle = nombre(produitActuel.quantite);

        // Éviter d'appliquer un écart calculé sur un stock qui a changé
        // depuis le chargement de l'inventaire.
        if (quantiteActuelle !== ligne.quantiteTheorique) {
          throw new Error(
            `Le stock de « ${ligne.produit.nom} » a changé depuis le chargement. Rechargez les produits puis recommencez l'inventaire.`
          );
        }

        const { error: mouvementErreur } = await supabase.rpc(
          "cosmetique_effectuer_mouvement_stock",
          {
            p_produit_id: ligne.produit.id,
            p_type_mouvement: "ajustement",
            p_quantite: ligne.quantiteReelle,
            p_motif:
              `Inventaire physique du ${dateInventaire}. ` +
              `Stock théorique : ${ligne.quantiteTheorique}; ` +
              `stock réel : ${ligne.quantiteReelle}. ` +
              (ligne.observation.trim()
                ? `Observation : ${ligne.observation.trim()}`
                : ""),
          }
        );

        if (mouvementErreur) throw mouvementErreur;
      }

      setMessage(
        `Inventaire terminé : ${corrections.length} correction(s) appliquée(s).`
      );

      await chargerProduits();
    } catch (e: any) {
      setErreur(
        (e?.message || "Erreur lors de l'enregistrement de l'inventaire.") +
          " Vérifiez les mouvements déjà enregistrés avant de relancer l'opération."
      );
    } finally {
      setEnregistrement(false);
    }
  };

  const imprimer = () => window.print();

  const cellule: React.CSSProperties = {
    padding: "12px 10px",
    borderBottom: "1px solid #e5e7eb",
    textAlign: "left",
    verticalAlign: "middle",
  };

  const bouton: React.CSSProperties = {
    padding: "10px 14px",
    borderRadius: 9,
    border: "1px solid #d1d5db",
    background: "#fff",
    color: "#111827",
    fontWeight: 700,
    cursor: "pointer",
  };

  const carte: React.CSSProperties = {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 13,
    padding: 16,
    minWidth: 0,
  };

  return (
    <div
      className="inventaire-cosmetique"
      style={{
        padding: 20,
        minHeight: "100%",
        background: "#f8fafc",
        color: "#111827",
      }}
    >
      <style>{`
        @media print {
          body * { visibility: hidden; }
          .inventaire-cosmetique,
          .inventaire-cosmetique * { visibility: visible; }
          .inventaire-cosmetique {
            position: absolute;
            inset: 0;
            width: 100%;
            padding: 0 !important;
            background: white !important;
          }
          .inventaire-commandes,
          .inventaire-saisie { display: none !important; }
          .inventaire-cosmetique table { font-size: 10px !important; }
        }
      `}</style>

      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 15,
          flexWrap: "wrap",
          marginBottom: 22,
        }}
      >
        <div>
          <div
            style={{
              color: "#dc2626",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 1,
            }}
          >
            MAISON COSMÉTIQUE
          </div>
          <h1 style={{ margin: "6px 0", fontSize: 26, fontWeight: 800 }}>
            Inventaire physique
          </h1>
          <p style={{ margin: 0, color: "#64748b", fontSize: 14 }}>
            Comparez le stock réel au stock enregistré et corrigez les écarts.
          </p>
        </div>

        <div
          className="inventaire-commandes"
          style={{ display: "flex", gap: 9, flexWrap: "wrap" }}
        >
          <button
            type="button"
            onClick={() => void chargerProduits()}
            disabled={chargement || enregistrement}
            style={bouton}
          >
            {chargement ? "Chargement..." : "Actualiser"}
          </button>
          <button type="button" onClick={imprimer} style={bouton}>
            Imprimer
          </button>
          <button
            type="button"
            onClick={() => void enregistrerInventaire()}
            disabled={chargement || enregistrement || produits.length === 0}
            style={{
              ...bouton,
              color: "#fff",
              background: "#dc2626",
              borderColor: "#dc2626",
              opacity: enregistrement ? 0.7 : 1,
            }}
          >
            {enregistrement ? "Enregistrement..." : "Valider l'inventaire"}
          </button>
        </div>
      </header>

      {erreur && (
        <div
          role="alert"
          style={{
            padding: 13,
            marginBottom: 14,
            background: "#fee2e2",
            color: "#991b1b",
            borderRadius: 9,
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
            marginBottom: 14,
            background: "#dcfce7",
            color: "#166534",
            borderRadius: 9,
          }}
        >
          {message}
        </div>
      )}

      <section
        className="inventaire-commandes"
        style={{
          ...carte,
          display: "flex",
          gap: 15,
          alignItems: "end",
          flexWrap: "wrap",
          marginBottom: 18,
        }}
      >
        <div style={{ flex: "1 1 190px" }}>
          <label
            htmlFor="date-inventaire"
            style={{ display: "block", fontWeight: 700, fontSize: 13, marginBottom: 7 }}
          >
            Date de l'inventaire
          </label>
          <input
            id="date-inventaire"
            type="date"
            value={dateInventaire}
            onChange={(e) => setDateInventaire(e.target.value)}
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: 11,
              border: "1px solid #d1d5db",
              borderRadius: 8,
            }}
          />
        </div>

        <div style={{ flex: "2 1 260px" }}>
          <label
            htmlFor="recherche-inventaire"
            style={{ display: "block", fontWeight: 700, fontSize: 13, marginBottom: 7 }}
          >
            Rechercher un produit
          </label>
          <input
            id="recherche-inventaire"
            type="search"
            placeholder="Nom, référence ou code-barres..."
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: 11,
              border: "1px solid #d1d5db",
              borderRadius: 8,
            }}
          />
        </div>
      </section>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: 12,
          marginBottom: 20,
        }}
      >
        {[
          { titre: "Produits actifs", valeur: statistiques.nombreProduits },
          { titre: "Produits avec écart", valeur: statistiques.nombreEcarts },
          { titre: "Stocks en surplus", valeur: statistiques.surplus },
          { titre: "Stocks manquants", valeur: statistiques.manquants },
        ].map((item) => (
          <div key={item.titre} style={carte}>
            <div style={{ color: "#64748b", fontSize: 13 }}>{item.titre}</div>
            <div style={{ fontSize: 25, fontWeight: 800, marginTop: 8 }}>
              {item.valeur}
            </div>
          </div>
        ))}
      </div>

      <section style={{ ...carte, marginBottom: 20 }}>
        <h2 style={{ margin: "0 0 15px", fontSize: 17, fontWeight: 800 }}>
          Valeur théorique du stock
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: 14,
          }}
        >
          <div>
            <div style={{ color: "#64748b", fontSize: 13 }}>En CDF</div>
            <div style={{ fontSize: 21, fontWeight: 800, marginTop: 5 }}>
              {monnaie(statistiques.valeurParDevise.CDF, "CDF")}
            </div>
          </div>
          <div>
            <div style={{ color: "#64748b", fontSize: 13 }}>En USD</div>
            <div style={{ fontSize: 21, fontWeight: 800, marginTop: 5 }}>
              {monnaie(statistiques.valeurParDevise.USD, "USD")}
            </div>
          </div>
        </div>
      </section>

      <section
        style={{
          ...carte,
          padding: 0,
          overflow: "hidden",
        }}
      >
        <div style={{ padding: 17 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
            Comptage des produits
          </h2>
          <p style={{ color: "#64748b", fontSize: 13, marginBottom: 0 }}>
            Saisissez la quantité physiquement comptée pour chaque produit.
            Une quantité réelle de zéro est autorisée.
          </p>
        </div>

        {chargement ? (
          <p style={{ padding: 18 }}>Chargement des produits...</p>
        ) : produitsFiltres.length === 0 ? (
          <p style={{ padding: 18, color: "#64748b" }}>
            Aucun produit trouvé.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#f1f5f9" }}>
                  {[
                    "Produit",
                    "Référence",
                    "Stock théorique",
                    "Quantité réelle",
                    "Écart",
                    "Observation",
                  ].map((titre) => (
                    <th key={titre} style={cellule}>
                      {titre}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {produitsFiltres.map((produit) => {
                  const ligne = lignes[produit.id];
                  const reel = nombre(ligne?.quantiteReelle);
                  const ecart = reel - nombre(produit.quantite);

                  return (
                    <tr key={produit.id}>
                      <td style={{ ...cellule, fontWeight: 700 }}>
                        {produit.nom}
                        <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>
                          {produit.unite}
                        </div>
                      </td>
                      <td style={cellule}>
                        {produit.reference || produit.code_barres || "—"}
                      </td>
                      <td style={cellule}>
                        {nombre(produit.quantite)} {produit.unite}
                      </td>
                      <td className="inventaire-saisie" style={cellule}>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={ligne?.quantiteReelle ?? ""}
                          onChange={(e) =>
                            modifierLigne(produit, "quantiteReelle", e.target.value)
                          }
                          aria-label={`Quantité réelle de ${produit.nom}`}
                          style={{
                            width: 110,
                            padding: 9,
                            border: "1px solid #d1d5db",
                            borderRadius: 7,
                          }}
                        />
                      </td>
                      <td
                        style={{
                          ...cellule,
                          fontWeight: 800,
                          color:
                            ecart < 0
                              ? "#dc2626"
                              : ecart > 0
                                ? "#15803d"
                                : "#64748b",
                        }}
                      >
                        {ecart > 0 ? "+" : ""}
                        {ecart} {produit.unite}
                      </td>
                      <td className="inventaire-saisie" style={cellule}>
                        <input
                          type="text"
                          value={ligne?.observation ?? ""}
                          onChange={(e) =>
                            modifierLigne(produit, "observation", e.target.value)
                          }
                          placeholder="Motif de l'écart..."
                          aria-label={`Observation pour ${produit.nom}`}
                          style={{
                            minWidth: 150,
                            width: "100%",
                            boxSizing: "border-box",
                            padding: 9,
                            border: "1px solid #d1d5db",
                            borderRadius: 7,
                          }}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section style={{ ...carte, marginTop: 20 }}>
        <h2 style={{ margin: "0 0 14px", fontSize: 17, fontWeight: 800 }}>
          Écarts détectés
        </h2>

        {ecarts.length === 0 ? (
          <p style={{ color: "#64748b", margin: 0 }}>
            Aucun écart détecté pour le moment.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ background: "#f1f5f9" }}>
                  {["Produit", "Théorique", "Réel", "Écart", "Observation"].map(
                    (titre) => (
                      <th key={titre} style={cellule}>
                        {titre}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {ecarts.map((ligne) => (
                  <tr key={ligne.produit.id}>
                    <td style={cellule}>{ligne.produit.nom}</td>
                    <td style={cellule}>{ligne.quantiteTheorique}</td>
                    <td style={cellule}>{ligne.quantiteReelle}</td>
                    <td
                      style={{
                        ...cellule,
                        color: ligne.ecart < 0 ? "#dc2626" : "#15803d",
                        fontWeight: 800,
                      }}
                    >
                      {ligne.ecart > 0 ? "+" : ""}
                      {ligne.ecart}
                    </td>
                    <td style={cellule}>{ligne.observation || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p style={{ marginTop: 18, color: "#64748b", fontSize: 12, lineHeight: 1.6 }}>
        Attention : les corrections sont appliquées une par une. Si une erreur
        survient pendant la validation, certains produits peuvent déjà avoir été
        corrigés. Consultez l'historique des mouvements avant de recommencer.
      </p>
    </div>
  );
}