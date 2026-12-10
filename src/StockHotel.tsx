
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

type Produit = {
  id: string;
  etablissement_id: string;
  nom: string;
  categorie: string | null;
  unite: string;
  quantite: number;
  seuil_alerte: number;
  prix_achat: number;
  prix_vente: number;
  devise: string;
  description: string | null;
  actif: boolean;
  created_at: string;
};

type Mouvement = {
  id: string;
  stock_id: string;
  type_mouvement: string;
  quantite: number;
  ancienne_quantite: number;
  nouvelle_quantite: number;
  motif: string | null;
  created_at: string;
};

type FormProduit = {
  nom: string;
  categorie: string;
  unite: string;
  quantite: string;
  seuil_alerte: string;
  prix_achat: string;
  prix_vente: string;
  devise: string;
  description: string;
};

type FormMouvement = {
  stock_id: string;
  type_mouvement: "entree" | "sortie" | "ajustement";
  quantite: string;
  motif: string;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

const produitVide: FormProduit = {
  nom: "",
  categorie: "Consommables",
  unite: "pièce",
  quantite: "0",
  seuil_alerte: "10",
  prix_achat: "0",
  prix_vente: "0",
  devise: "CDF",
  description: "",
};

const mouvementVide: FormMouvement = {
  stock_id: "",
  type_mouvement: "entree",
  quantite: "",
  motif: "",
};

const categories = [
  "Boissons",
  "Alimentation",
  "Produits d'entretien",
  "Linge et literie",
  "Hygiène",
  "Électricité",
  "Plomberie",
  "Fournitures",
  "Consommables",
  "Autres",
];

const inputStyle: React.CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  padding: "11px 12px",
  border: "1px solid #d1d5db",
  borderRadius: 8,
  background: "#fff",
  color: "#171717",
  fontSize: 14,
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 13,
  fontWeight: 600,
  marginBottom: 6,
  color: "#374151",
};

const cardStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  padding: 18,
};

function nombre(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function formatMontant(value: number, devise: string) {
  return `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(value)} ${devise}`;
}

function dateFormat(value: string) {
  return new Date(value).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function StockHotel({ establishmentId, onBack }: Props) {
  const [produits, setProduits] = useState<Produit[]>([]);
  const [mouvements, setMouvements] = useState<Mouvement[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtreCategorie, setFiltreCategorie] = useState("Toutes");
  const [filtreStock, setFiltreStock] = useState("tous");
  const [onglet, setOnglet] = useState<"produits" | "mouvements">("produits");

  const [modalProduit, setModalProduit] = useState(false);
  const [produitModifie, setProduitModifie] = useState<string | null>(null);
  const [formProduit, setFormProduit] = useState<FormProduit>(produitVide);

  const [modalMouvement, setModalMouvement] = useState(false);
  const [formMouvement, setFormMouvement] =
    useState<FormMouvement>(mouvementVide);

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Identifiant de l'établissement manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    const [produitsResultat, mouvementsResultat] = await Promise.all([
      supabase
        .from("stock")
        .select(
          "id, etablissement_id, nom, categorie, unite, quantite, seuil_alerte, prix_achat, prix_vente, devise, description, actif, created_at"
        )
        .eq("etablissement_id", establishmentId)
        .eq("actif", true)
        .order("nom"),
      supabase
        .from("mouvements_stock")
        .select(
          "id, stock_id, type_mouvement, quantite, ancienne_quantite, nouvelle_quantite, motif, created_at"
        )
        .eq("etablissement_id", establishmentId)
        .order("created_at", { ascending: false })
        .limit(200),
    ]);

    if (produitsResultat.error) {
      setErreur(
        "Impossible de charger le stock : " + produitsResultat.error.message
      );
      setChargement(false);
      return;
    }

    if (mouvementsResultat.error) {
      setErreur(
        "Impossible de charger les mouvements : " +
          mouvementsResultat.error.message
      );
      setChargement(false);
      return;
    }

    setProduits((produitsResultat.data ?? []) as Produit[]);
    setMouvements((mouvementsResultat.data ?? []) as Mouvement[]);
    setChargement(false);
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const produitsFiltres = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");

    return produits.filter((p) => {
      const correspondRecherche =
        !terme ||
        p.nom.toLocaleLowerCase("fr").includes(terme) ||
        (p.categorie ?? "").toLocaleLowerCase("fr").includes(terme);

      const correspondCategorie =
        filtreCategorie === "Toutes" || p.categorie === filtreCategorie;

      const correspondStock =
        filtreStock === "tous" ||
        (filtreStock === "faible" && nombre(p.quantite) <= nombre(p.seuil_alerte)) ||
        (filtreStock === "disponible" && nombre(p.quantite) > nombre(p.seuil_alerte)) ||
        (filtreStock === "epuise" && nombre(p.quantite) <= 0);

      return correspondRecherche && correspondCategorie && correspondStock;
    });
  }, [produits, recherche, filtreCategorie, filtreStock]);

  const statistiques = useMemo(() => {
    const faible = produits.filter(
      (p) => nombre(p.quantite) <= nombre(p.seuil_alerte)
    );

    const valeur = (devise: string) =>
      produits
        .filter((p) => p.devise === devise)
        .reduce((total, p) => total + nombre(p.quantite) * nombre(p.prix_achat), 0);

    return {
      total: produits.length,
      faible: faible.length,
      epuises: produits.filter((p) => nombre(p.quantite) <= 0).length,
      valeurCDF: valeur("CDF"),
      valeurUSD: valeur("USD"),
    };
  }, [produits]);

  function ouvrirNouveauProduit() {
    setProduitModifie(null);
    setFormProduit(produitVide);
    setErreur("");
    setMessage("");
    setModalProduit(true);
  }

  function ouvrirModification(p: Produit) {
    setProduitModifie(p.id);
    setFormProduit({
      nom: p.nom,
      categorie: p.categorie ?? "Consommables",
      unite: p.unite,
      quantite: String(p.quantite),
      seuil_alerte: String(p.seuil_alerte),
      prix_achat: String(p.prix_achat),
      prix_vente: String(p.prix_vente),
      devise: p.devise,
      description: p.description ?? "",
    });
    setErreur("");
    setMessage("");
    setModalProduit(true);
  }

  async function enregistrerProduit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setMessage("");

    const quantite = Number(formProduit.quantite);
    const seuil = Number(formProduit.seuil_alerte);
    const achat = Number(formProduit.prix_achat);
    const vente = Number(formProduit.prix_vente);

    if (!formProduit.nom.trim()) {
      setErreur("Le nom du produit est obligatoire.");
      return;
    }

    if (
      ![quantite, seuil, achat, vente].every(Number.isFinite) ||
      quantite < 0 ||
      seuil < 0 ||
      achat < 0 ||
      vente < 0
    ) {
      setErreur("Les quantités et les prix doivent être des nombres positifs ou nuls.");
      return;
    }

    const donnees = {
      etablissement_id: establishmentId,
      nom: formProduit.nom.trim(),
      categorie: formProduit.categorie || null,
      unite: formProduit.unite.trim() || "pièce",
      seuil_alerte: seuil,
      prix_achat: achat,
      prix_vente: vente,
      devise: formProduit.devise,
      description: formProduit.description.trim() || null,
      updated_at: new Date().toISOString(),
    };

    if (produitModifie) {
      // La modification du produit ne change pas directement sa quantité.
      const { error } = await supabase
        .from("stock")
        .update(donnees)
        .eq("id", produitModifie)
        .eq("etablissement_id", establishmentId);

      if (error) {
        setErreur("Modification impossible : " + error.message);
        return;
      }

      setMessage("Produit modifié avec succès.");
    } else {
      const { data, error } = await supabase
        .from("stock")
        .insert({
          ...donnees,
          quantite: 0,
          actif: true,
        })
        .select("id")
        .single();

      if (error) {
        setErreur("Création impossible : " + error.message);
        return;
      }

      // La quantité initiale est enregistrée comme une entrée traçable.
      if (quantite > 0 && data) {
        const { error: mouvementErreur } = await supabase
          .from("mouvements_stock")
          .insert({
            etablissement_id: establishmentId,
            stock_id: data.id,
            type_mouvement: "entree",
            quantite,
            ancienne_quantite: 0,
            nouvelle_quantite: quantite,
            motif: "Stock initial",
          });

        if (mouvementErreur) {
          setErreur(
            "Le produit a été créé, mais l'enregistrement du mouvement initial a échoué : " +
              mouvementErreur.message +
              ". Corrigez ce mouvement avant de poursuivre."
          );
          await chargerDonnees();
          return;
        }

        const { error: quantiteErreur } = await supabase
          .from("stock")
          .update({ quantite, updated_at: new Date().toISOString() })
          .eq("id", data.id)
          .eq("etablissement_id", establishmentId);

        if (quantiteErreur) {
          setErreur(
            "Le mouvement initial existe, mais la quantité du produit n'a pas été actualisée : " +
              quantiteErreur.message
          );
          await chargerDonnees();
          return;
        }
      }

      setMessage("Produit ajouté avec succès.");
    }

    setModalProduit(false);
    await chargerDonnees();
  }

  async function enregistrerMouvement(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setMessage("");

    const p = produits.find((item) => item.id === formMouvement.stock_id);
    const quantite = Number(formMouvement.quantite);

    if (!p) {
      setErreur("Sélectionnez un produit valide.");
      return;
    }

    if (!Number.isFinite(quantite) || quantite <= 0) {
      setErreur("La quantité doit être supérieure à zéro.");
      return;
    }

    const ancienne = nombre(p.quantite);
    let nouvelle = ancienne;

    if (formMouvement.type_mouvement === "entree") {
      nouvelle = ancienne + quantite;
    } else if (formMouvement.type_mouvement === "sortie") {
      nouvelle = ancienne - quantite;

      if (nouvelle < 0) {
        setErreur(
          `Stock insuffisant. Quantité disponible : ${ancienne} ${p.unite}.`
        );
        return;
      }
    } else {
      nouvelle = quantite;
    }

    const { error: mouvementErreur } = await supabase
      .from("mouvements_stock")
      .insert({
        etablissement_id: establishmentId,
        stock_id: p.id,
        type_mouvement: formMouvement.type_mouvement,
        quantite,
        ancienne_quantite: ancienne,
        nouvelle_quantite: nouvelle,
        motif: formMouvement.motif.trim() || null,
      });

    if (mouvementErreur) {
      setErreur("Impossible d'enregistrer le mouvement : " + mouvementErreur.message);
      return;
    }

    const { error: stockErreur } = await supabase
      .from("stock")
      .update({
        quantite: nouvelle,
        updated_at: new Date().toISOString(),
      })
      .eq("id", p.id)
      .eq("etablissement_id", establishmentId);

    if (stockErreur) {
      setErreur(
        "Le mouvement a été enregistré, mais le stock n'a pas pu être actualisé. Ne répétez pas l'opération avant vérification : " +
          stockErreur.message
      );
      await chargerDonnees();
      return;
    }

    setModalMouvement(false);
    setFormMouvement(mouvementVide);
    setMessage("Mouvement de stock enregistré avec succès.");
    await chargerDonnees();
  }

  async function archiverProduit(p: Produit) {
    const confirme = window.confirm(
      `Archiver « ${p.nom} » ? Le produit ne sera plus affiché dans le stock actif. Son historique sera conservé.`
    );

    if (!confirme) return;

    const { error } = await supabase
      .from("stock")
      .update({ actif: false, updated_at: new Date().toISOString() })
      .eq("id", p.id)
      .eq("etablissement_id", establishmentId);

    if (error) {
      setErreur("Archivage impossible : " + error.message);
      return;
    }

    setMessage("Produit archivé. Son historique est conservé.");
    await chargerDonnees();
  }

  function imprimerRapport() {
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

  const boutonNeutre: React.CSSProperties = {
    background: "#fff",
    color: "#262626",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    padding: "9px 12px",
    fontWeight: 600,
    cursor: "pointer",
  };

  return (
    <div
      style={{
        minHeight: "100%",
        background: "#f5f5f5",
        padding: 20,
        color: "#171717",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <style>{`
        @media print {
          .stock-no-print { display: none !important; }
          body { background: white !important; }
          .stock-print-area { padding: 0 !important; }
          table { font-size: 10px !important; }
        }
        .stock-table { width: 100%; border-collapse: collapse; }
        .stock-table th, .stock-table td {
          text-align: left; padding: 11px 9px;
          border-bottom: 1px solid #e5e7eb; font-size: 13px;
        }
        .stock-table th { background: #f9fafb; color: #4b5563; }
        .stock-form-grid {
          display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 13px;
        }
        @media (max-width: 680px) {
          .stock-form-grid { grid-template-columns: 1fr; }
          .stock-responsive { overflow-x: auto; }
        }
      `}</style>

      <div className="stock-print-area" style={{ maxWidth: 1400, margin: "0 auto" }}>
        <div
          className="stock-no-print"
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
            <button style={boutonNeutre} onClick={onBack}>
              ← Retour
            </button>
            <div>
              <div style={{ fontSize: 12, color: "#b91c1c", fontWeight: 800 }}>
                JM GESTION · HÔTELLERIE
              </div>
              <h1 style={{ margin: "4px 0", fontSize: 25 }}>
                Stock et consommables
              </h1>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button style={boutonNeutre} onClick={imprimerRapport}>
              Imprimer le rapport
            </button>
            <button
              style={boutonNeutre}
              onClick={() => {
                setErreur("");
                setMessage("");
                setFormMouvement({
                  ...mouvementVide,
                  stock_id: produits[0]?.id ?? "",
                });
                setModalMouvement(true);
              }}
            >
              ± Mouvement
            </button>
            <button style={boutonRouge} onClick={ouvrirNouveauProduit}>
              + Nouveau produit
            </button>
          </div>
        </div>

        {erreur && (
          <div
            role="alert"
            style={{
              padding: 13,
              borderRadius: 8,
              background: "#fef2f2",
              color: "#991b1b",
              border: "1px solid #fecaca",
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
              padding: 13,
              borderRadius: 8,
              background: "#f0fdf4",
              color: "#166534",
              border: "1px solid #bbf7d0",
              marginBottom: 14,
            }}
          >
            {message}
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 13,
            marginBottom: 20,
          }}
        >
          {[
            { titre: "Produits actifs", valeur: statistiques.total, couleur: "#171717" },
            { titre: "Stock faible", valeur: statistiques.faible, couleur: "#b91c1c" },
            { titre: "Stock épuisé", valeur: statistiques.epuises, couleur: "#991b1b" },
            {
              titre: "Valeur du stock (CDF)",
              valeur: formatMontant(statistiques.valeurCDF, "CDF"),
              couleur: "#171717",
            },
            {
              titre: "Valeur du stock (USD)",
              valeur: formatMontant(statistiques.valeurUSD, "USD"),
              couleur: "#171717",
            },
          ].map((stat) => (
            <div key={stat.titre} style={cardStyle}>
              <div style={{ color: "#6b7280", fontSize: 13 }}>{stat.titre}</div>
              <div
                style={{
                  color: stat.couleur,
                  fontSize: 23,
                  fontWeight: 800,
                  marginTop: 9,
                }}
              >
                {stat.valeur}
              </div>
            </div>
          ))}
        </div>

        <div
          className="stock-no-print"
          style={{
            ...cardStyle,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 10,
            marginBottom: 16,
          }}
        >
          <input
            aria-label="Rechercher un produit"
            style={{ ...inputStyle, flex: "1 1 220px", width: "auto" }}
            placeholder="Rechercher un produit..."
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />

          <select
            aria-label="Filtrer par catégorie"
            style={{ ...inputStyle, flex: "1 1 180px", width: "auto" }}
            value={filtreCategorie}
            onChange={(e) => setFiltreCategorie(e.target.value)}
          >
            <option value="Toutes">Toutes les catégories</option>
            {categories.map((categorie) => (
              <option key={categorie} value={categorie}>
                {categorie}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrer par niveau de stock"
            style={{ ...inputStyle, flex: "1 1 170px", width: "auto" }}
            value={filtreStock}
            onChange={(e) => setFiltreStock(e.target.value)}
          >
            <option value="tous">Tous les stocks</option>
            <option value="faible">Stock faible</option>
            <option value="epuise">Épuisés</option>
            <option value="disponible">Disponibles</option>
          </select>

          <button style={boutonNeutre} onClick={() => void chargerDonnees()}>
            Actualiser
          </button>
        </div>

        <div
          className="stock-no-print"
          style={{ display: "flex", gap: 8, marginBottom: 12 }}
        >
          <button
            style={onglet === "produits" ? boutonRouge : boutonNeutre}
            onClick={() => setOnglet("produits")}
          >
            Produits ({produits.length})
          </button>
          <button
            style={onglet === "mouvements" ? boutonRouge : boutonNeutre}
            onClick={() => setOnglet("mouvements")}
          >
            Historique ({mouvements.length})
          </button>
        </div>

        <div style={cardStyle}>
          {chargement ? (
            <p>Chargement du stock...</p>
          ) : onglet === "produits" ? (
            <div className="stock-responsive">
              <table className="stock-table">
                <thead>
                  <tr>
                    <th>Produit</th>
                    <th>Catégorie</th>
                    <th>Quantité</th>
                    <th>Seuil</th>
                    <th>Prix achat</th>
                    <th>Valeur du stock</th>
                    <th>État</th>
                    <th className="stock-no-print">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {produitsFiltres.map((p) => {
                    const q = nombre(p.quantite);
                    const faible = q <= nombre(p.seuil_alerte);

                    return (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.nom}</strong>
                          {p.description && (
                            <div style={{ color: "#6b7280", fontSize: 12, marginTop: 4 }}>
                              {p.description}
                            </div>
                          )}
                        </td>
                        <td>{p.categorie || "—"}</td>
                        <td>
                          <strong>{q} {p.unite}</strong>
                        </td>
                        <td>{p.seuil_alerte}</td>
                        <td>{formatMontant(nombre(p.prix_achat), p.devise)}</td>
                        <td>
                          {formatMontant(q * nombre(p.prix_achat), p.devise)}
                        </td>
                        <td>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "5px 8px",
                              borderRadius: 20,
                              background: q <= 0 ? "#fee2e2" : faible ? "#fef3c7" : "#dcfce7",
                              color: q <= 0 ? "#991b1b" : faible ? "#92400e" : "#166534",
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                          >
                            {q <= 0 ? "Épuisé" : faible ? "Stock faible" : "Disponible"}
                          </span>
                        </td>
                        <td className="stock-no-print">
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button
                              style={boutonNeutre}
                              onClick={() => {
                                setFormMouvement({
                                  ...mouvementVide,
                                  stock_id: p.id,
                                });
                                setErreur("");
                                setMessage("");
                                setModalMouvement(true);
                              }}
                            >
                              Mouvement
                            </button>
                            <button
                              style={boutonNeutre}
                              onClick={() => ouvrirModification(p)}
                            >
                              Modifier
                            </button>
                            <button
                              style={{ ...boutonNeutre, color: "#b91c1c" }}
                              onClick={() => void archiverProduit(p)}
                            >
                              Archiver
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                  {produitsFiltres.length === 0 && (
                    <tr>
                      <td colSpan={8} style={{ textAlign: "center", padding: 28 }}>
                        Aucun produit ne correspond à votre recherche.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="stock-responsive">
              <table className="stock-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Produit</th>
                    <th>Mouvement</th>
                    <th>Quantité mouvement</th>
                    <th>Avant</th>
                    <th>Après</th>
                    <th>Motif</th>
                  </tr>
                </thead>
                <tbody>
                  {mouvements.map((m) => {
                    const p = produits.find((item) => item.id === m.stock_id);

                    return (
                      <tr key={m.id}>
                        <td>{dateFormat(m.created_at)}</td>
                        <td>{p?.nom ?? "Produit archivé ou indisponible"}</td>
                        <td>{m.type_mouvement}</td>
                        <td>{m.quantite}</td>
                        <td>{m.ancienne_quantite}</td>
                        <td>{m.nouvelle_quantite}</td>
                        <td>{m.motif || "—"}</td>
                      </tr>
                    );
                  })}
                  {mouvements.length === 0 && (
                    <tr>
                      <td colSpan={7} style={{ textAlign: "center", padding: 28 }}>
                        Aucun mouvement enregistré.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              <p style={{ color: "#6b7280", fontSize: 12 }}>
                L'historique affiche les 200 mouvements les plus récents.
              </p>
            </div>
          )}
        </div>

        {modalProduit && (
          <div
            role="presentation"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setModalProduit(false);
            }}
            className="stock-no-print"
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
              aria-labelledby="titre-modal-produit"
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
              <h2 id="titre-modal-produit" style={{ marginTop: 0 }}>
                {produitModifie ? "Modifier le produit" : "Nouveau produit"}
              </h2>

              <form onSubmit={enregistrerProduit}>
                <div className="stock-form-grid">
                  <label>
                    <span style={labelStyle}>Nom du produit *</span>
                    <input
                      required
                      style={inputStyle}
                      value={formProduit.nom}
                      onChange={(e) =>
                        setFormProduit({ ...formProduit, nom: e.target.value })
                      }
                      placeholder="Ex. Eau minérale"
                    />
                  </label>

                  <label>
                    <span style={labelStyle}>Catégorie</span>
                    <select
                      style={inputStyle}
                      value={formProduit.categorie}
                      onChange={(e) =>
                        setFormProduit({ ...formProduit, categorie: e.target.value })
                      }
                    >
                      {categories.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    <span style={labelStyle}>Unité</span>
                    <input
                      required
                      style={inputStyle}
                      value={formProduit.unite}
                      onChange={(e) =>
                        setFormProduit({ ...formProduit, unite: e.target.value })
                      }
                      placeholder="pièce, bouteille, carton..."
                    />
                  </label>

                  <label>
                    <span style={labelStyle}>
                      {produitModifie ? "Quantité initiale (non modifiable ici)" : "Quantité initiale"}
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      disabled={Boolean(produitModifie)}
                      style={{ ...inputStyle, background: produitModifie ? "#f3f4f6" : "#fff" }}
                      value={formProduit.quantite}
                      onChange={(e) =>
                        setFormProduit({ ...formProduit, quantite: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    <span style={labelStyle}>Seuil d'alerte</span>
                    <input
                      required
                      type="number"
                      min="0"
                      step="any"
                      style={inputStyle}
                      value={formProduit.seuil_alerte}
                      onChange={(e) =>
                        setFormProduit({ ...formProduit, seuil_alerte: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    <span style={labelStyle}>Devise</span>
                    <select
                      style={inputStyle}
                      value={formProduit.devise}
                      onChange={(e) =>
                        setFormProduit({ ...formProduit, devise: e.target.value })
                      }
                    >
                      <option value="CDF">CDF</option>
                      <option value="USD">USD</option>
                    </select>
                  </label>

                  <label>
                    <span style={labelStyle}>Prix d'achat unitaire</span>
                    <input
                      required
                      type="number"
                      min="0"
                      step="any"
                      style={inputStyle}
                      value={formProduit.prix_achat}
                      onChange={(e) =>
                        setFormProduit({ ...formProduit, prix_achat: e.target.value })
                      }
                    />
                  </label>

                  <label>
                    <span style={labelStyle}>Prix de vente unitaire</span>
                    <input
                      required
                      type="number"
                      min="0"
                      step="any"
                      style={inputStyle}
                      value={formProduit.prix_vente}
                      onChange={(e) =>
                        setFormProduit({ ...formProduit, prix_vente: e.target.value })
                      }
                    />
                  </label>

                  <label style={{ gridColumn: "1 / -1" }}>
                    <span style={labelStyle}>Description</span>
                    <textarea
                      rows={3}
                      style={inputStyle}
                      value={formProduit.description}
                      onChange={(e) =>
                        setFormProduit({ ...formProduit, description: e.target.value })
                      }
                      placeholder="Détails complémentaires..."
                    />
                  </label>
                </div>

                {erreur && (
                  <p style={{ color: "#b91c1c", fontSize: 13 }}>{erreur}</p>
                )}

                <div style={{ display: "flex", justifyContent: "flex-end", gap: 9, marginTop: 20 }}>
                  <button
                    type="button"
                    style={boutonNeutre}
                    onClick={() => setModalProduit(false)}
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

        {modalMouvement && (
          <div
            className="stock-no-print"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 1000,
              background: "rgba(0,0,0,.55)",
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              padding: 16,
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="titre-modal-mouvement"
              style={{
                background: "#fff",
                borderRadius: 14,
                padding: 22,
                width: "100%",
                maxWidth: 500,
              }}
            >
              <h2 id="titre-modal-mouvement" style={{ marginTop: 0 }}>
                Mouvement de stock
              </h2>

              {produits.length === 0 ? (
                <>
                  <p>Ajoutez d'abord un produit avant d'enregistrer un mouvement.</p>
                  <button
                    style={boutonRouge}
                    onClick={() => {
                      setModalMouvement(false);
                      ouvrirNouveauProduit();
                    }}
                  >
                    Ajouter un produit
                  </button>
                  <button
                    style={{ ...boutonNeutre, marginLeft: 8 }}
                    onClick={() => setModalMouvement(false)}
                  >
                    Fermer
                  </button>
                </>
              ) : (
                <form onSubmit={enregistrerMouvement}>
                  <label>
                    <span style={labelStyle}>Produit *</span>
                    <select
                      required
                      style={inputStyle}
                      value={formMouvement.stock_id}
                      onChange={(e) =>
                        setFormMouvement({
                          ...formMouvement,
                          stock_id: e.target.value,
                        })
                      }
                    >
                      <option value="">Sélectionner un produit</option>
                      {produits.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nom} — {p.quantite} {p.unite}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label style={{ display: "block", marginTop: 14 }}>
                    <span style={labelStyle}>Type de mouvement *</span>
                    <select
                      style={inputStyle}
                      value={formMouvement.type_mouvement}
                      onChange={(e) =>
                        setFormMouvement({
                          ...formMouvement,
                          type_mouvement: e.target.value as FormMouvement["type_mouvement"],
                        })
                      }
                    >
                      <option value="entree">Entrée — achat ou réception</option>
                      <option value="sortie">Sortie — utilisation ou perte</option>
                      <option value="ajustement">Ajustement — définir le stock réel</option>
                    </select>
                  </label>

                  <label style={{ display: "block", marginTop: 14 }}>
                    <span style={labelStyle}>
                      {formMouvement.type_mouvement === "ajustement"
                        ? "Nouvelle quantité réelle *"
                        : "Quantité du mouvement *"}
                    </span>
                    <input
                      required
                      type="number"
                      min={formMouvement.type_mouvement === "ajustement" ? "0" : "0.01"}
                      step="any"
                      style={inputStyle}
                      value={formMouvement.quantite}
                      onChange={(e) =>
                        setFormMouvement({ ...formMouvement, quantite: e.target.value })
                      }
                    />
                  </label>

                  <label style={{ display: "block", marginTop: 14 }}>
                    <span style={labelStyle}>Motif / commentaire</span>
                    <textarea
                      rows={3}
                      style={inputStyle}
                      value={formMouvement.motif}
                      onChange={(e) =>
                        setFormMouvement({ ...formMouvement, motif: e.target.value })
                      }
                      placeholder="Ex. achat fournisseur, utilisation chambre..."
                    />
                  </label>

                  {erreur && (
                    <p style={{ color: "#b91c1c", fontSize: 13 }}>{erreur}</p>
                  )}

                  <div style={{ display: "flex", justifyContent: "flex-end", gap: 9, marginTop: 20 }}>
                    <button
                      type="button"
                      style={boutonNeutre}
                      onClick={() => setModalMouvement(false)}
                    >
                      Annuler
                    </button>
                    <button type="submit" style={boutonRouge}>
                      Enregistrer le mouvement
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
