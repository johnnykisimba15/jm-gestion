
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Produit = {
  id: string;
  etablissement_id: string;
  nom: string;
  reference: string | null;
  code_barres: string | null;
  marque: string | null;
  categorie: string;
  unite: string;
  quantite: number;
  seuil_alerte: number;
  prix_achat: number;
  prix_vente: number;
  devise: "CDF" | "USD";
  date_fabrication: string | null;
  date_peremption: string | null;
  fournisseur: string | null;
  description: string | null;
  actif: boolean;
};

type FormulaireProduit = {
  nom: string;
  reference: string;
  code_barres: string;
  marque: string;
  categorie: string;
  unite: string;
  quantite: string;
  seuil_alerte: string;
  prix_achat: string;
  prix_vente: string;
  devise: "CDF" | "USD";
  date_fabrication: string;
  date_peremption: string;
  fournisseur: string;
  description: string;
};

type Mouvement = {
  id: string;
  produit_id: string;
  type_mouvement: "entree" | "sortie" | "ajustement";
  quantite: number;
  ancienne_quantite: number;
  nouvelle_quantite: number;
  motif: string | null;
  created_at: string;
};

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

const formulaireVide: FormulaireProduit = {
  nom: "",
  reference: "",
  code_barres: "",
  marque: "",
  categorie: "Soins du visage",
  unite: "pièce",
  quantite: "0",
  seuil_alerte: "5",
  prix_achat: "0",
  prix_vente: "0",
  devise: "CDF",
  date_fabrication: "",
  date_peremption: "",
  fournisseur: "",
  description: "",
};

const categories = [
  "Parfums",
  "Maquillage",
  "Soins du visage",
  "Soins du corps",
  "Lotions et crèmes",
  "Produits capillaires",
  "Savons",
  "Accessoires de beauté",
  "Autre",
];

const nombre = (valeur: number | string | null | undefined) =>
  Number(valeur ?? 0);

const monnaie = (valeur: number, devise: string) =>
  `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(valeur)} ${devise}`;

const dateLisible = (valeur: string | null) =>
  valeur
    ? new Date(`${valeur.slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR")
    : "—";

export default function ProduitsCosmetique({
  establishmentId,
  onBack,
}: Props) {
  const [produits, setProduits] = useState<Produit[]>([]);
  const [chargement, setChargement] = useState(true);
  const [recherche, setRecherche] = useState("");
  const [categorieFiltre, setCategorieFiltre] = useState("Toutes");
  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState("");
  const [enregistrement, setEnregistrement] = useState(false);

  const [modalOuvert, setModalOuvert] = useState(false);
  const [produitEdite, setProduitEdite] = useState<Produit | null>(null);
  const [formulaire, setFormulaire] =
    useState<FormulaireProduit>(formulaireVide);

  const [produitMouvement, setProduitMouvement] =
    useState<Produit | null>(null);
  const [typeMouvement, setTypeMouvement] = useState<
    "entree" | "sortie" | "ajustement"
  >("entree");
  const [quantiteMouvement, setQuantiteMouvement] = useState("");
  const [motifMouvement, setMotifMouvement] = useState("");
  const [historique, setHistorique] = useState<Mouvement[]>([]);
  const [historiqueOuvert, setHistoriqueOuvert] = useState(false);

  const chargerProduits = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      setChargement(false);
      return;
    }

    setChargement(true);

    const { data, error } = await supabase
      .from("cosmetique_produits")
      .select("*")
      .eq("etablissement_id", establishmentId)
      .order("nom", { ascending: true });

    if (error) {
      setErreur(`Chargement impossible : ${error.message}`);
    } else {
      setProduits((data ?? []) as Produit[]);
      setErreur("");
    }

    setChargement(false);
  }, [establishmentId]);

  const chargerHistorique = useCallback(async () => {
    const { data, error } = await supabase
      .from("cosmetique_mouvements_stock")
      .select(
        "id, produit_id, type_mouvement, quantite, ancienne_quantite, nouvelle_quantite, motif, created_at"
      )
      .eq("etablissement_id", establishmentId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      setErreur(`Historique inaccessible : ${error.message}`);
      return;
    }

    setHistorique((data ?? []) as Mouvement[]);
  }, [establishmentId]);

  useEffect(() => {
    void chargerProduits();
  }, [chargerProduits]);

  const statistiques = useMemo(() => {
    const actifs = produits.filter((p) => p.actif);
    const faibles = actifs.filter(
      (p) => nombre(p.quantite) <= nombre(p.seuil_alerte)
    );
    const perimes = actifs.filter(
      (p) =>
        p.date_peremption &&
        p.date_peremption < new Date().toISOString().slice(0, 10)
    );
    const bientotPerimes = actifs.filter((p) => {
      if (!p.date_peremption) return false;
      const aujourdHui = new Date();
      const limite = new Date();
      limite.setDate(limite.getDate() + 30);
      const date = new Date(`${p.date_peremption}T12:00:00`);
      return date >= aujourdHui && date <= limite;
    });

    return {
      actifs: actifs.length,
      unites: actifs.reduce((total, p) => total + nombre(p.quantite), 0),
      faibles: faibles.length,
      valeurAchatCDF: actifs
        .filter((p) => p.devise === "CDF")
        .reduce(
          (total, p) => total + nombre(p.quantite) * nombre(p.prix_achat),
          0
        ),
      valeurAchatUSD: actifs
        .filter((p) => p.devise === "USD")
        .reduce(
          (total, p) => total + nombre(p.quantite) * nombre(p.prix_achat),
          0
        ),
      perimes: perimes.length,
      bientotPerimes: bientotPerimes.length,
    };
  }, [produits]);

  const produitsFiltres = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase();

    return produits.filter((p) => {
      const correspondRecherche =
        !terme ||
        [
          p.nom,
          p.reference,
          p.code_barres,
          p.marque,
          p.categorie,
          p.fournisseur,
        ].some((v) => v?.toLocaleLowerCase().includes(terme));

      const correspondCategorie =
        categorieFiltre === "Toutes" || p.categorie === categorieFiltre;

      return correspondRecherche && correspondCategorie;
    });
  }, [produits, recherche, categorieFiltre]);

  const modifierChamp = <K extends keyof FormulaireProduit>(
    champ: K,
    valeur: FormulaireProduit[K]
  ) => {
    setFormulaire((ancien) => ({ ...ancien, [champ]: valeur }));
  };

  const ouvrirCreation = () => {
    setProduitEdite(null);
    setFormulaire(formulaireVide);
    setErreur("");
    setMessage("");
    setModalOuvert(true);
  };

  const ouvrirModification = (produit: Produit) => {
    setProduitEdite(produit);
    setFormulaire({
      nom: produit.nom,
      reference: produit.reference ?? "",
      code_barres: produit.code_barres ?? "",
      marque: produit.marque ?? "",
      categorie: produit.categorie,
      unite: produit.unite,
      quantite: String(produit.quantite),
      seuil_alerte: String(produit.seuil_alerte),
      prix_achat: String(produit.prix_achat),
      prix_vente: String(produit.prix_vente),
      devise: produit.devise,
      date_fabrication: produit.date_fabrication ?? "",
      date_peremption: produit.date_peremption ?? "",
      fournisseur: produit.fournisseur ?? "",
      description: produit.description ?? "",
    });
    setErreur("");
    setMessage("");
    setModalOuvert(true);
  };

  const enregistrerProduit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErreur("");
    setMessage("");

    if (!formulaire.nom.trim()) {
      setErreur("Le nom du produit est obligatoire.");
      return;
    }

    const prixAchat = Number(formulaire.prix_achat);
    const prixVente = Number(formulaire.prix_vente);
    const quantite = Number(formulaire.quantite);
    const seuil = Number(formulaire.seuil_alerte);

    if (
      ![prixAchat, prixVente, quantite, seuil].every(Number.isFinite) ||
      prixAchat < 0 ||
      prixVente < 0 ||
      quantite < 0 ||
      seuil < 0
    ) {
      setErreur("Vérifie les prix, les quantités et le seuil d'alerte.");
      return;
    }

    if (
      formulaire.date_fabrication &&
      formulaire.date_peremption &&
      formulaire.date_peremption < formulaire.date_fabrication
    ) {
      setErreur("La péremption ne peut pas précéder la fabrication.");
      return;
    }

    setEnregistrement(true);

    const donnees = {
      etablissement_id: establishmentId,
      nom: formulaire.nom.trim(),
      reference: formulaire.reference.trim() || null,
      code_barres: formulaire.code_barres.trim() || null,
      marque: formulaire.marque.trim() || null,
      categorie: formulaire.categorie,
      unite: formulaire.unite.trim() || "pièce",
      quantite: produitEdite ? produitEdite.quantite : quantite,
      seuil_alerte: seuil,
      prix_achat: prixAchat,
      prix_vente: prixVente,
      devise: formulaire.devise,
      date_fabrication: formulaire.date_fabrication || null,
      date_peremption: formulaire.date_peremption || null,
      fournisseur: formulaire.fournisseur.trim() || null,
      description: formulaire.description.trim() || null,
      updated_at: new Date().toISOString(),
    };

    let error;

    if (produitEdite) {
      const resultat = await supabase
        .from("cosmetique_produits")
        .update(donnees)
        .eq("id", produitEdite.id)
        .eq("etablissement_id", establishmentId);

      error = resultat.error;
    } else {
      const resultat = await supabase
        .from("cosmetique_produits")
        .insert({
          ...donnees,
          quantite: 0,
        })
        .select("id")
        .single();

      error = resultat.error;

      // L'initialisation du stock passe par la fonction sécurisée.
      if (!error && quantite > 0 && resultat.data?.id) {
        const mouvement = await supabase.rpc(
          "cosmetique_effectuer_mouvement_stock",
          {
            p_produit_id: resultat.data.id,
            p_type_mouvement: "entree",
            p_quantite: quantite,
            p_motif: "Stock initial",
          }
        );

        if (mouvement.error) {
          setErreur(
            "Produit créé, mais le stock initial n'a pas été enregistré : " +
              mouvement.error.message
          );
          setEnregistrement(false);
          await chargerProduits();
          return;
        }
      }
    }

    setEnregistrement(false);

    if (error) {
      setErreur(`Enregistrement impossible : ${error.message}`);
      return;
    }

    setModalOuvert(false);
    setMessage(
      produitEdite
        ? "Produit modifié avec succès."
        : "Produit ajouté avec succès."
    );

    await chargerProduits();
  };

  const desactiverProduit = async (produit: Produit) => {
    if (
      !window.confirm(
        `Désactiver « ${produit.nom} » ? Il ne sera plus proposé à la vente.`
      )
    ) {
      return;
    }

    const { error } = await supabase
      .from("cosmetique_produits")
      .update({ actif: false, updated_at: new Date().toISOString() })
      .eq("id", produit.id)
      .eq("etablissement_id", establishmentId);

    if (error) {
      setErreur(`Désactivation impossible : ${error.message}`);
      return;
    }

    setMessage("Produit désactivé.");
    await chargerProduits();
  };

  const enregistrerMouvement = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();
    if (!produitMouvement) return;

    const quantite = Number(quantiteMouvement);

    if (!Number.isFinite(quantite) || quantite <= 0) {
      setErreur("Saisis une quantité supérieure à zéro.");
      return;
    }

    setEnregistrement(true);
    setErreur("");
    setMessage("");

    const { error } = await supabase.rpc(
      "cosmetique_effectuer_mouvement_stock",
      {
        p_produit_id: produitMouvement.id,
        p_type_mouvement: typeMouvement,
        p_quantite: quantite,
        p_motif: motifMouvement.trim() || null,
      }
    );

    setEnregistrement(false);

    if (error) {
      setErreur(`Mouvement refusé : ${error.message}`);
      return;
    }

    setProduitMouvement(null);
    setQuantiteMouvement("");
    setMotifMouvement("");
    setMessage("Mouvement de stock enregistré.");
    await Promise.all([chargerProduits(), chargerHistorique()]);
  };

  const afficherHistorique = async () => {
    await chargerHistorique();
    setHistoriqueOuvert(true);
  };

  const styles = {
    page: {
      minHeight: "100%",
      padding: "24px",
      background: "#f5f5f5",
      color: "#171717",
      fontFamily: "Arial, sans-serif",
    } as React.CSSProperties,
    bouton: {
      padding: "10px 14px",
      border: "none",
      borderRadius: "8px",
      background: "#b91c1c",
      color: "#fff",
      fontWeight: 700,
      cursor: "pointer",
    } as React.CSSProperties,
    secondaire: {
      padding: "9px 12px",
      border: "1px solid #ddd",
      borderRadius: "8px",
      background: "#fff",
      color: "#222",
      cursor: "pointer",
    } as React.CSSProperties,
    carte: {
      background: "#fff",
      border: "1px solid #e5e5e5",
      borderRadius: "12px",
      padding: "16px",
    } as React.CSSProperties,
    champ: {
      width: "100%",
      padding: "10px",
      border: "1px solid #d4d4d4",
      borderRadius: "7px",
      boxSizing: "border-box",
      background: "#fff",
      color: "#171717",
    } as React.CSSProperties,
    etiquette: {
      display: "block",
      fontSize: "13px",
      fontWeight: 700,
      marginBottom: "6px",
    } as React.CSSProperties,
  };

  return (
    <div style={styles.page}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 22,
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 26 }}>Maison cosmétique</h1>
          <p style={{ color: "#666", margin: "7px 0 0" }}>
            Gestion indépendante des produits et du stock
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {onBack && (
            <button style={styles.secondaire} onClick={onBack}>
              ← Retour
            </button>
          )}
          <button style={styles.secondaire} onClick={afficherHistorique}>
            Historique du stock
          </button>
          <button style={styles.bouton} onClick={ouvrirCreation}>
            + Nouveau produit
          </button>
        </div>
      </div>

      {message && (
        <div
          role="status"
          style={{
            padding: 12,
            background: "#dcfce7",
            color: "#166534",
            borderRadius: 8,
            marginBottom: 12,
          }}
        >
          {message}
        </div>
      )}

      {erreur && (
        <div
          role="alert"
          style={{
            padding: 12,
            background: "#fee2e2",
            color: "#991b1b",
            borderRadius: 8,
            marginBottom: 12,
          }}
        >
          {erreur}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))",
          gap: 12,
          marginBottom: 20,
        }}
      >
        {[
          ["Produits actifs", String(statistiques.actifs)],
          ["Unités disponibles", String(statistiques.unites)],
          ["Alertes de stock", String(statistiques.faibles)],
          ["Valeur d'achat CDF", monnaie(statistiques.valeurAchatCDF, "CDF")],
          ["Valeur d'achat USD", monnaie(statistiques.valeurAchatUSD, "USD")],
          ["Produits périmés", String(statistiques.perimes)],
          ["Péremption sous 30 j", String(statistiques.bientotPerimes)],
        ].map(([titre, valeur]) => (
          <div key={titre} style={styles.carte}>
            <div style={{ color: "#666", fontSize: 12 }}>{titre}</div>
            <div
              style={{
                fontWeight: 800,
                fontSize: 20,
                marginTop: 8,
                overflowWrap: "anywhere",
              }}
            >
              {valeur}
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 16,
        }}
      >
        <input
          style={{ ...styles.champ, flex: "1 1 250px", maxWidth: 450 }}
          placeholder="Rechercher nom, marque, référence..."
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />

        <select
          style={{ ...styles.champ, width: "auto", minWidth: 190 }}
          value={categorieFiltre}
          onChange={(e) => setCategorieFiltre(e.target.value)}
        >
          <option value="Toutes">Toutes les catégories</option>
          {categories.map((categorie) => (
            <option key={categorie} value={categorie}>
              {categorie}
            </option>
          ))}
        </select>

        <button style={styles.secondaire} onClick={chargerProduits}>
          Actualiser
        </button>
      </div>

      {chargement ? (
        <div style={styles.carte}>Chargement des produits...</div>
      ) : produitsFiltres.length === 0 ? (
        <div style={styles.carte}>
          Aucun produit trouvé. Clique sur « Nouveau produit » pour commencer.
        </div>
      ) : (
        <div
          style={{
            ...styles.carte,
            padding: 0,
            overflowX: "auto",
          }}
        >
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              minWidth: 1050,
            }}
          >
            <thead style={{ background: "#171717", color: "#fff" }}>
              <tr>
                {[
                  "Produit",
                  "Catégorie",
                  "Quantité",
                  "Achat",
                  "Vente",
                  "Péremption",
                  "État",
                  "Actions",
                ].map((titre) => (
                  <th
                    key={titre}
                    style={{
                      textAlign: "left",
                      padding: 12,
                      fontSize: 12,
                    }}
                  >
                    {titre}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {produitsFiltres.map((produit) => {
                const stockFaible =
                  nombre(produit.quantite) <=
                  nombre(produit.seuil_alerte);
                const perime =
                  !!produit.date_peremption &&
                  produit.date_peremption <
                    new Date().toISOString().slice(0, 10);

                return (
                  <tr
                    key={produit.id}
                    style={{ borderBottom: "1px solid #eee" }}
                  >
                    <td style={{ padding: 12 }}>
                      <strong>{produit.nom}</strong>
                      <div style={{ color: "#666", fontSize: 12 }}>
                        {[produit.marque, produit.reference]
                          .filter(Boolean)
                          .join(" • ") || "Sans référence"}
                      </div>
                    </td>
                    <td style={{ padding: 12 }}>{produit.categorie}</td>
                    <td style={{ padding: 12 }}>
                      <strong>{nombre(produit.quantite)}</strong>{" "}
                      {produit.unite}
                      {stockFaible && produit.actif && (
                        <div style={{ color: "#b91c1c", fontSize: 12 }}>
                          Stock faible
                        </div>
                      )}
                    </td>
                    <td style={{ padding: 12 }}>
                      {monnaie(nombre(produit.prix_achat), produit.devise)}
                    </td>
                    <td style={{ padding: 12 }}>
                      {monnaie(nombre(produit.prix_vente), produit.devise)}
                    </td>
                    <td style={{ padding: 12 }}>
                      {dateLisible(produit.date_peremption)}
                      {perime && (
                        <div style={{ color: "#b91c1c", fontSize: 12 }}>
                          Périmé
                        </div>
                      )}
                    </td>
                    <td style={{ padding: 12 }}>
                      <span
                        style={{
                          display: "inline-block",
                          padding: "4px 8px",
                          borderRadius: 20,
                          fontSize: 12,
                          background: !produit.actif
                            ? "#eee"
                            : perime
                              ? "#fee2e2"
                              : stockFaible
                                ? "#fef3c7"
                                : "#dcfce7",
                          color: !produit.actif
                            ? "#555"
                            : perime
                              ? "#991b1b"
                              : stockFaible
                                ? "#92400e"
                                : "#166534",
                        }}
                      >
                        {!produit.actif
                          ? "Désactivé"
                          : perime
                            ? "Périmé"
                            : stockFaible
                              ? "Stock faible"
                              : "Disponible"}
                      </span>
                    </td>
                    <td style={{ padding: 12 }}>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button
                          style={styles.secondaire}
                          onClick={() => ouvrirModification(produit)}
                        >
                          Modifier
                        </button>
                        {produit.actif && (
                          <>
                            <button
                              style={styles.secondaire}
                              onClick={() => {
                                setErreur("");
                                setProduitMouvement(produit);
                                setTypeMouvement("entree");
                                setQuantiteMouvement("");
                                setMotifMouvement("");
                              }}
                            >
                              Mouvement
                            </button>
                            <button
                              style={{
                                ...styles.secondaire,
                                color: "#b91c1c",
                              }}
                              onClick={() => void desactiverProduit(produit)}
                            >
                              Désactiver
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modalOuvert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={produitEdite ? "Modifier un produit" : "Nouveau produit"}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            background: "rgba(0,0,0,.65)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: 16,
          }}
        >
          <form
            onSubmit={enregistrerProduit}
            style={{
              width: "100%",
              maxWidth: 850,
              maxHeight: "92vh",
              overflowY: "auto",
              background: "#fff",
              color: "#171717",
              borderRadius: 14,
              padding: 22,
              boxSizing: "border-box",
            }}
          >
            <h2 style={{ marginTop: 0 }}>
              {produitEdite ? "Modifier le produit" : "Nouveau produit"}
            </h2>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: 14,
              }}
            >
              {(
                [
                  ["nom", "Nom du produit *"],
                  ["reference", "Référence"],
                  ["code_barres", "Code-barres"],
                  ["marque", "Marque"],
                  ["fournisseur", "Fournisseur"],
                ] as const
              ).map(([champ, titre]) => (
                <label key={champ}>
                  <span style={styles.etiquette}>{titre}</span>
                  <input
                    style={styles.champ}
                    value={formulaire[champ]}
                    required={champ === "nom"}
                    onChange={(e) => modifierChamp(champ, e.target.value)}
                  />
                </label>
              ))}

              <label>
                <span style={styles.etiquette}>Catégorie</span>
                <select
                  style={styles.champ}
                  value={formulaire.categorie}
                  onChange={(e) => modifierChamp("categorie", e.target.value)}
                >
                  {categories.map((categorie) => (
                    <option key={categorie}>{categorie}</option>
                  ))}
                </select>
              </label>

              <label>
                <span style={styles.etiquette}>Unité</span>
                <select
                  style={styles.champ}
                  value={formulaire.unite}
                  onChange={(e) => modifierChamp("unite", e.target.value)}
                >
                  {["pièce", "flacon", "boîte", "tube", "pot", "paquet", "lot"]
                    .map((unite) => (
                      <option key={unite}>{unite}</option>
                    ))}
                </select>
              </label>

              <label>
                <span style={styles.etiquette}>Devise</span>
                <select
                  style={styles.champ}
                  value={formulaire.devise}
                  onChange={(e) =>
                    modifierChamp("devise", e.target.value as "CDF" | "USD")
                  }
                >
                  <option value="CDF">CDF</option>
                  <option value="USD">USD</option>
                </select>
              </label>

              <label>
                <span style={styles.etiquette}>Quantité initiale</span>
                <input
                  style={styles.champ}
                  type="number"
                  min="0"
                  step="0.001"
                  value={formulaire.quantite}
                  disabled={!!produitEdite}
                  onChange={(e) => modifierChamp("quantite", e.target.value)}
                />
                {produitEdite && (
                  <small>
                    Utilise « Mouvement » pour changer la quantité du stock.
                  </small>
                )}
              </label>

              {(
                [
                  ["seuil_alerte", "Seuil d'alerte"],
                  ["prix_achat", "Prix d'achat"],
                  ["prix_vente", "Prix de vente"],
                ] as const
              ).map(([champ, titre]) => (
                <label key={champ}>
                  <span style={styles.etiquette}>{titre}</span>
                  <input
                    style={styles.champ}
                    type="number"
                    min="0"
                    step="0.01"
                    value={formulaire[champ]}
                    onChange={(e) => modifierChamp(champ, e.target.value)}
                  />
                </label>
              ))}

              <label>
                <span style={styles.etiquette}>Date de fabrication</span>
                <input
                  style={styles.champ}
                  type="date"
                  value={formulaire.date_fabrication}
                  onChange={(e) =>
                    modifierChamp("date_fabrication", e.target.value)
                  }
                />
              </label>

              <label>
                <span style={styles.etiquette}>Date de péremption</span>
                <input
                  style={styles.champ}
                  type="date"
                  value={formulaire.date_peremption}
                  onChange={(e) =>
                    modifierChamp("date_peremption", e.target.value)
                  }
                />
              </label>
            </div>

            <label style={{ display: "block", marginTop: 14 }}>
              <span style={styles.etiquette}>Description</span>
              <textarea
                style={{ ...styles.champ, minHeight: 80 }}
                value={formulaire.description}
                onChange={(e) => modifierChamp("description", e.target.value)}
              />
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
              <button
                type="button"
                style={styles.secondaire}
                onClick={() => setModalOuvert(false)}
              >
                Annuler
              </button>
              <button style={styles.bouton} disabled={enregistrement}>
                {enregistrement ? "Enregistrement..." : "Enregistrer"}
              </button>
            </div>
          </form>
        </div>
      )}

      {produitMouvement && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mouvement de stock"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1001,
            background: "rgba(0,0,0,.65)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: 16,
          }}
        >
          <form
            onSubmit={enregistrerMouvement}
            style={{
              width: "100%",
              maxWidth: 480,
              background: "#fff",
              borderRadius: 14,
              padding: 22,
              boxSizing: "border-box",
            }}
          >
            <h2 style={{ marginTop: 0 }}>Mouvement de stock</h2>
            <p>
              <strong>{produitMouvement.nom}</strong>
              <br />
              Stock actuel : {produitMouvement.quantite}{" "}
              {produitMouvement.unite}
            </p>

            <label style={{ display: "block", marginBottom: 14 }}>
              <span style={styles.etiquette}>Type de mouvement</span>
              <select
                style={styles.champ}
                value={typeMouvement}
                onChange={(e) =>
                  setTypeMouvement(
                    e.target.value as "entree" | "sortie" | "ajustement"
                  )
                }
              >
                <option value="entree">Entrée de stock</option>
                <option value="sortie">Sortie de stock</option>
                <option value="ajustement">
                  Ajustement — quantité finale
                </option>
              </select>
            </label>

            <label style={{ display: "block", marginBottom: 14 }}>
              <span style={styles.etiquette}>
                {typeMouvement === "ajustement"
                  ? "Quantité finale souhaitée"
                  : "Quantité"}
              </span>
              <input
                style={styles.champ}
                type="number"
                min="0.001"
                step="0.001"
                required
                value={quantiteMouvement}
                onChange={(e) => setQuantiteMouvement(e.target.value)}
              />
            </label>

            <label style={{ display: "block" }}>
              <span style={styles.etiquette}>Motif</span>
              <textarea
                style={{ ...styles.champ, minHeight: 65 }}
                value={motifMouvement}
                onChange={(e) => setMotifMouvement(e.target.value)}
                placeholder="Approvisionnement, vente externe, inventaire..."
              />
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 20 }}>
              <button
                type="button"
                style={styles.secondaire}
                onClick={() => setProduitMouvement(null)}
              >
                Annuler
              </button>
              <button style={styles.bouton} disabled={enregistrement}>
                {enregistrement ? "Enregistrement..." : "Confirmer"}
              </button>
            </div>
          </form>
        </div>
      )}

      {historiqueOuvert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Historique des mouvements"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1002,
            background: "rgba(0,0,0,.65)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: 16,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 950,
              maxHeight: "90vh",
              overflow: "auto",
              background: "#fff",
              borderRadius: 14,
              padding: 20,
              boxSizing: "border-box",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
              <h2 style={{ marginTop: 0 }}>Historique du stock</h2>
              <button
                style={styles.secondaire}
                onClick={() => setHistoriqueOuvert(false)}
              >
                Fermer
              </button>
            </div>

            {historique.length === 0 ? (
              <p>Aucun mouvement enregistré.</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 650 }}>
                  <thead>
                    <tr style={{ background: "#171717", color: "#fff" }}>
                      {["Date", "Produit", "Type", "Quantité", "Avant", "Après", "Motif"].map((titre) => (
                        <th key={titre} style={{ padding: 10, textAlign: "left" }}>{titre}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {historique.map((mouvement) => {
                      const produit = produits.find((p) => p.id === mouvement.produit_id);
                      return (
                        <tr key={mouvement.id} style={{ borderBottom: "1px solid #eee" }}>
                          <td style={{ padding: 10 }}>
                            {new Date(mouvement.created_at).toLocaleString("fr-FR")}
                          </td>
                          <td style={{ padding: 10 }}>{produit?.nom ?? "Produit supprimé"}</td>
                          <td style={{ padding: 10 }}>{mouvement.type_mouvement}</td>
                          <td style={{ padding: 10 }}>{nombre(mouvement.quantite)}</td>
                          <td style={{ padding: 10 }}>{nombre(mouvement.ancienne_quantite)}</td>
                          <td style={{ padding: 10 }}>{nombre(mouvement.nouvelle_quantite)}</td>
                          <td style={{ padding: 10 }}>{mouvement.motif ?? "—"}</td>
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
  );
}
