
import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";
import ApercuImpressionTerrasse from "./ApercuImpressionTerrasse";

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

type ProduitStock = {
  id: string;
  nom: string;
  categorie: string | null;
  unite: string;
  quantite: number;
  prix_vente: number;
  devise: string;
  actif: boolean;
};

type TableTerrasse = {
  id: string;
  nom: string;
  capacite: number;
  statut: string;
  actif: boolean;
};

type CompteConsommation = {
  id: string;
  numero_compte: string;
  table_id: string;
  nom_client: string | null;
  devise: string;
  montant_total: number;
  montant_paye: number;
  statut: string;
  date_ouverture: string;
  terrasse_tables?: { nom: string } | null;
};

type PersonnelTerrasse = {
  id: string;
  nom: string;
  postnom: string | null;
  prenom: string | null;
  poste: string;
  statut: string;
};

type LignePanier = {
  stock_id: string;
  quantite: string;
};

type Vente = {
  id: string;
  numero_vente: string;
  nom_client: string | null;
  personnel_id: string | null;
  date_vente: string;
  montant_total: number;
  montant_paye: number;
  devise: string;
  mode_paiement: string;
  statut: string;
  commentaire: string | null;
  terrasse_tables?: { nom: string } | null;
};

type LigneRecu = {
  nom_produit: string;
  quantite: number;
  prix_unitaire: number;
  montant_ligne: number;
};

type DonneesRecu = {
  numero_vente: string;
  numero_compte?: string | null;
  date_vente: string;
  nom_client: string | null;
  nom_table: string | null;
  nom_serveur: string;
  lignes: LigneRecu[];
  montant_total: number;
  montant_paye: number;
  devise: string;
  mode_paiement: string;
  commentaire: string | null;
};

type ModeCommande = "nouveau" | "existant";

const styles: Record<string, CSSProperties> = {
  page: {
    display: "grid",
    gap: 18,
    color: "#18181b",
    fontFamily: "Arial, sans-serif",
  },
  card: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 16,
    boxShadow: "0 2px 8px rgba(0,0,0,.04)",
    minWidth: 0,
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    padding: "10px 11px",
    background: "#fff",
    color: "#111827",
  },
  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 600,
    marginBottom: 5,
    color: "#374151",
  },
  button: {
    border: 0,
    background: "#8f1d1d",
    color: "#fff",
    borderRadius: 8,
    padding: "10px 14px",
    fontWeight: 700,
    cursor: "pointer",
  },
};

const formatMoney = (value: number, devise: string) =>
  `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(Number(value || 0))} ${devise}`;

function nouvelleReference() {
  const date = new Date();

  const horodatage = [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
    String(date.getHours()).padStart(2, "0"),
    String(date.getMinutes()).padStart(2, "0"),
    String(date.getSeconds()).padStart(2, "0"),
  ].join("");

  return `VT-${horodatage}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
}

function lignesDuPanier(panier: LignePanier[]) {
  return panier.filter((ligne) => ligne.stock_id !== "").length;
}

export default function VentesTerrasse({
  establishmentId,
  onBack,
}: Props) {
  const [produits, setProduits] = useState<ProduitStock[]>([]);
  const [tables, setTables] = useState<TableTerrasse[]>([]);
  const [personnel, setPersonnel] = useState<PersonnelTerrasse[]>([]);
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [comptesActifs, setComptesActifs] = useState<CompteConsommation[]>([]);

  const [panier, setPanier] = useState<LignePanier[]>([
    { stock_id: "", quantite: "1" },
  ]);

  const [nomClient, setNomClient] = useState("");
  const [tableId, setTableId] = useState("");
  const [personnelId, setPersonnelId] = useState("");
  const [devise, setDevise] = useState("CDF");
  const [modePaiement, setModePaiement] = useState("especes");
  const [montantPaye, setMontantPaye] = useState("0");
  const [commentaire, setCommentaire] = useState("");
  const [recherche, setRecherche] = useState("");

  const [modeCommande, setModeCommande] =
    useState<ModeCommande>("nouveau");
  const [compteSelectionneId, setCompteSelectionneId] = useState("");
  const [rechercheCompte, setRechercheCompte] = useState("");

  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");
  const [recu, setRecu] = useState<DonneesRecu | null>(null);

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("L'identifiant de l'établissement est manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [
        resProduits,
        resTables,
        resPersonnel,
        resVentes,
        resComptes,
      ] = await Promise.all([
        supabase
          .from("stock")
          .select(
            "id,nom,categorie,unite,quantite,prix_vente,devise,actif",
          )
          .eq("etablissement_id", establishmentId)
          .eq("actif", true)
          .order("nom"),

        supabase
          .from("terrasse_tables")
          .select("id,nom,capacite,statut,actif")
          .eq("etablissement_id", establishmentId)
          .eq("actif", true)
          .order("nom"),

        supabase
          .from("personnel")
          .select("id,nom,postnom,prenom,poste,statut")
          .eq("establishment_id", establishmentId)
          .order("nom"),

        supabase
          .from("terrasse_ventes")
          .select(
            "id,numero_vente,nom_client,personnel_id,date_vente,montant_total,montant_paye,devise,mode_paiement,statut,commentaire,terrasse_tables(nom)",
          )
          .eq("etablissement_id", establishmentId)
          .order("date_vente", { ascending: false })
          .limit(100),

        supabase
          .from("terrasse_consommations")
          .select(
            "id,numero_compte,table_id,nom_client,devise,montant_total,montant_paye,statut,date_ouverture,terrasse_tables(nom)",
          )
          .eq("etablissement_id", establishmentId)
          .in("statut", ["ouverte", "partiellement_payee"])
          .order("date_ouverture", { ascending: false }),
      ]);

      if (resProduits.error) throw resProduits.error;
      if (resTables.error) throw resTables.error;
      if (resPersonnel.error) throw resPersonnel.error;
      if (resVentes.error) throw resVentes.error;
      if (resComptes.error) throw resComptes.error;

      setProduits((resProduits.data || []) as ProduitStock[]);
      setTables((resTables.data || []) as TableTerrasse[]);
      setPersonnel((resPersonnel.data || []) as PersonnelTerrasse[]);
      setVentes((resVentes.data || []) as unknown as Vente[]);
      setComptesActifs(
        (resComptes.data || []) as unknown as CompteConsommation[],
      );
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les données de la terrasse.",
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const panierCalcule = useMemo(() => {
    return panier.map((ligne) => {
      const produit = produits.find((p) => p.id === ligne.stock_id);
      const quantite = Number(ligne.quantite || 0);
      const prix = Number(produit?.prix_vente || 0);

      return {
        ...ligne,
        produit,
        quantite,
        prix,
        total: quantite * prix,
      };
    });
  }, [panier, produits]);

  const total = useMemo(
    () => panierCalcule.reduce((somme, ligne) => somme + ligne.total, 0),
    [panierCalcule],
  );

  const compteSelectionne = useMemo(
    () =>
      comptesActifs.find(
        (compte) => compte.id === compteSelectionneId,
      ) || null,
    [comptesActifs, compteSelectionneId],
  );

  const comptesFiltres = useMemo(() => {
    const terme = rechercheCompte.trim().toLowerCase();

    if (!terme) return comptesActifs;

    return comptesActifs.filter((compte) =>
      `${compte.numero_compte} ${compte.nom_client || ""} ${
        compte.terrasse_tables?.nom || ""
      }`
        .toLowerCase()
        .includes(terme),
    );
  }, [comptesActifs, rechercheCompte]);

  const ventesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLowerCase();

    if (!terme) return ventes;

    return ventes.filter((vente) =>
      `${vente.numero_vente} ${vente.nom_client || ""} ${
        vente.statut
      } ${vente.terrasse_tables?.nom || ""} ${
        nomPersonnelPourRecherche(vente.personnel_id, personnel)
      }`
        .toLowerCase()
        .includes(terme),
    );
  }, [ventes, recherche, personnel]);

  function nomPersonnelPourRecherche(
    id: string | null,
    liste: PersonnelTerrasse[],
  ) {
    if (!id) return "";

    const personne = liste.find((p) => p.id === id);

    if (!personne) return "";

    return [personne.nom, personne.postnom, personne.prenom]
      .filter(Boolean)
      .join(" ");
  }

  function nomPersonnel(id: string | null) {
    if (!id) return "Non renseigné";

    const personne = personnel.find((p) => p.id === id);

    if (!personne) return "Personnel non disponible";

    return [personne.nom, personne.postnom, personne.prenom]
      .filter(Boolean)
      .join(" ");
  }

  function modifierLigne(
    index: number,
    changements: Partial<LignePanier>,
  ) {
    setPanier((ancien) =>
      ancien.map((ligne, i) =>
        i === index ? { ...ligne, ...changements } : ligne,
      ),
    );
  }

  function reinitialiserFormulaire() {
    setPanier([{ stock_id: "", quantite: "1" }]);
    setNomClient("");
    setTableId("");
    setPersonnelId("");
    setMontantPaye("0");
    setCommentaire("");
    setModePaiement("especes");
    setDevise("CDF");
    setModeCommande("nouveau");
    setCompteSelectionneId("");
    setRechercheCompte("");
  }

  function choisirModeCommande(mode: ModeCommande) {
    setModeCommande(mode);
    setCompteSelectionneId("");
    setRechercheCompte("");
    setTableId("");
    setNomClient("");
    setDevise("CDF");
    setErreur("");
    setSucces("");
  }

  async function ouvrirRecuHistorique(vente: Vente) {
    setErreur("");

    try {
      const { data, error } = await supabase
        .from("terrasse_vente_lignes")
        .select("nom_produit,quantite,prix_unitaire,montant_ligne")
        .eq("vente_id", vente.id)
        .order("created_at", { ascending: true });

      if (error) throw error;

      setRecu({
        numero_vente: vente.numero_vente,
        date_vente: vente.date_vente,
        nom_client: vente.nom_client,
        nom_table: vente.terrasse_tables?.nom || null,
        nom_serveur: nomPersonnel(vente.personnel_id),
        lignes: (data || []).map((ligne) => ({
          nom_produit: ligne.nom_produit,
          quantite: Number(ligne.quantite),
          prix_unitaire: Number(ligne.prix_unitaire),
          montant_ligne: Number(ligne.montant_ligne),
        })),
        montant_total: Number(vente.montant_total),
        montant_paye: Number(vente.montant_paye),
        devise: vente.devise,
        mode_paiement: vente.mode_paiement || "Non renseigné",
        commentaire: vente.commentaire,
      });
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les lignes de ce reçu.",
      );
    }
  }

  async function enregistrerVente(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setSucces("");

    if (!establishmentId) {
      setErreur("L'identifiant de l'établissement est manquant.");
      return;
    }

    if (modeCommande === "existant" && !compteSelectionne) {
      setErreur(
        "Vous devez sélectionner un compte client existant.",
      );
      return;
    }

    if (modeCommande === "existant" && !tableId) {
      setErreur(
        "La table du compte sélectionné est introuvable. Sélectionnez à nouveau le compte.",
      );
      return;
    }

    if (modeCommande === "nouveau" && !tableId) {
      setErreur("Sélectionnez une table pour créer une consommation.");
      return;
    }

    if (
      modeCommande === "existant" &&
      compteSelectionne &&
      compteSelectionne.table_id !== tableId
    ) {
      setErreur("La table du compte sélectionné ne correspond pas.");
      return;
    }

    if (
      modeCommande === "existant" &&
      compteSelectionne &&
      compteSelectionne.devise !== devise
    ) {
      setErreur(
        `Ce compte est en ${compteSelectionne.devise}.`,
      );
      return;
    }

    const lignesValides = panierCalcule.filter(
      (ligne) => ligne.produit && ligne.quantite > 0,
    );

    if (lignesValides.length === 0) {
      setErreur("Ajoutez au moins un produit avec une quantité valide.");
      return;
    }

    if (lignesValides.length !== panier.length) {
      setErreur("Sélectionnez un produit valide sur chaque ligne.");
      return;
    }

    for (const ligne of lignesValides) {
      if (
        !Number.isFinite(ligne.quantite) ||
        ligne.quantite <= 0 ||
        !Number.isFinite(ligne.prix) ||
        ligne.prix < 0
      ) {
        setErreur("Vérifiez les quantités et les prix des produits.");
        return;
      }

      if (ligne.quantite > Number(ligne.produit?.quantite || 0)) {
        setErreur(
          `Stock insuffisant pour ${ligne.produit?.nom}. Disponible : ${ligne.produit?.quantite}.`,
        );
        return;
      }

      if (
        ligne.produit?.devise &&
        ligne.produit.devise !== devise
      ) {
        setErreur(
          `Le produit ${ligne.produit.nom} est enregistré en ${ligne.produit.devise}. Choisissez cette devise pour la vente.`,
        );
        return;
      }
    }

    // Les commandes à table sont encaissées séparément.
    const paye = tableId ? 0 : Number(montantPaye);

    if (
      !tableId &&
      (!Number.isFinite(paye) || paye < 0 || paye > total)
    ) {
      setErreur(
        "Le montant payé doit être compris entre zéro et le total de la vente.",
      );
      return;
    }

    if (
      personnelId &&
      !personnel.some(
        (p) => p.id === personnelId && p.statut === "actif",
      )
    ) {
      setErreur(
        "Le serveur sélectionné n'est plus actif. Actualisez la liste du personnel.",
      );
      return;
    }

    setEnregistrement(true);

    let venteId: string | null = null;
    let venteCreee = false;

    const mouvementsEffectues: Array<{
      stock_id: string;
      quantite: number;
      nom: string;
    }> = [];

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        throw new Error(
          "Vous devez être connecté pour enregistrer une vente.",
        );
      }

      const numeroVente = nouvelleReference();

      // COMMANDE À TABLE : utilisation de la fonction V2.
      if (tableId) {
        if (
          modeCommande === "existant" &&
          !compteSelectionne
        ) {
          throw new Error(
            "Sélectionnez le compte client auquel ajouter cette commande.",
          );
        }

        const { data: resultatRpc, error: erreurRpc } =
          await supabase.rpc("terrasse_ajouter_commande_v2", {
            p_etablissement_id: establishmentId,
            p_table_id: tableId,
            p_nom_client: nomClient.trim() || null,
            p_personnel_id: personnelId || null,
            p_devise: devise,
            p_commentaire: commentaire.trim() || null,
            p_numero_vente: numeroVente,
            p_lignes: lignesValides.map((ligne) => ({
              stock_id: ligne.produit!.id,
              quantite: ligne.quantite,
            })),
            p_consommation_id:
              modeCommande === "existant"
                ? compteSelectionne!.id
                : null,
          });

        if (erreurRpc) throw erreurRpc;

        const resultat = resultatRpc as {
          vente_id?: string;
          numero_vente: string;
          consommation_id?: string;
          numero_compte: string;
          montant_commande: number;
          montant_total_compte: number;
          devise: string;
        };

        setRecu({
          numero_vente: resultat.numero_vente || numeroVente,
          numero_compte: resultat.numero_compte,
          date_vente: new Date().toISOString(),
          nom_client: nomClient.trim() || null,
          nom_table:
            tables.find((table) => table.id === tableId)?.nom || null,
          nom_serveur: nomPersonnel(personnelId),
          lignes: lignesValides.map((ligne) => ({
            nom_produit: ligne.produit!.nom,
            quantite: ligne.quantite,
            prix_unitaire: ligne.prix,
            montant_ligne: ligne.total,
          })),
          montant_total: total,
          montant_paye: 0,
          devise,
          mode_paiement: "À régler sur le compte de la table",
          commentaire: commentaire.trim() || null,
        });

        setSucces(
          `Commande ${resultat.numero_vente || numeroVente} ajoutée au compte ${resultat.numero_compte}. Total du compte : ${formatMoney(
            Number(resultat.montant_total_compte),
            devise,
          )}. Stock mis à jour.`,
        );

        reinitialiserFormulaire();
        await chargerDonnees();
        return;
      }

      // VENTE COMPTOIR : logique existante conservée.
      const { data: vente, error: erreurVente } = await supabase
        .from("terrasse_ventes")
        .insert({
          etablissement_id: establishmentId,
          numero_vente: numeroVente,
          table_id: null,
          personnel_id: personnelId || null,
          nom_client: nomClient.trim() || null,
          utilisateur_id: user.id,
          date_vente: new Date().toISOString(),
          montant_total: total,
          montant_paye: paye,
          devise,
          mode_paiement: modePaiement,
          statut: paye >= total ? "payee" : "en_attente",
          commentaire: commentaire.trim() || null,
        })
        .select("id")
        .single();

      if (erreurVente) throw erreurVente;

      venteId = vente.id;
      venteCreee = true;

      const lignesPayload = lignesValides.map((ligne) => ({
        vente_id: vente.id,
        stock_id: ligne.produit!.id,
        nom_produit: ligne.produit!.nom,
        quantite: ligne.quantite,
        prix_unitaire: ligne.prix,
        montant_ligne: ligne.total,
        devise,
      }));

      const { error: erreurLignes } = await supabase
        .from("terrasse_vente_lignes")
        .insert(lignesPayload);

      if (erreurLignes) throw erreurLignes;

      for (const ligne of lignesValides) {
        const produit = ligne.produit!;

        const { error: erreurMouvement } = await supabase.rpc(
          "effectuer_mouvement_stock",
          {
            p_stock_id: produit.id,
            p_type_mouvement: "sortie",
            p_quantite: ligne.quantite,
            p_motif: `Vente terrasse ${numeroVente}`,
          },
        );

        if (erreurMouvement) {
          throw new Error(
            `Sortie de stock impossible pour ${produit.nom} : ${erreurMouvement.message}`,
          );
        }

        mouvementsEffectues.push({
          stock_id: produit.id,
          quantite: ligne.quantite,
          nom: produit.nom,
        });
      }

      setRecu({
        numero_vente: numeroVente,
        date_vente: new Date().toISOString(),
        nom_client: nomClient.trim() || null,
        nom_table: null,
        nom_serveur: nomPersonnel(personnelId),
        lignes: lignesValides.map((ligne) => ({
          nom_produit: ligne.produit!.nom,
          quantite: ligne.quantite,
          prix_unitaire: ligne.prix,
          montant_ligne: ligne.total,
        })),
        montant_total: total,
        montant_paye: paye,
        devise,
        mode_paiement: modePaiement,
        commentaire: commentaire.trim() || null,
      });

      setSucces(
        `Vente ${numeroVente} enregistrée. Le stock a été mis à jour.`,
      );

      reinitialiserFormulaire();
      await chargerDonnees();
    } catch (e: unknown) {
      let message =
        e instanceof Error
          ? e.message
          : "Impossible d'enregistrer la vente.";

      if (venteCreee && venteId) {
        let restaurationReussie = true;

        for (const mouvement of [...mouvementsEffectues].reverse()) {
          const { error: erreurRetour } = await supabase.rpc(
            "effectuer_mouvement_stock",
            {
              p_stock_id: mouvement.stock_id,
              p_type_mouvement: "entree",
              p_quantite: mouvement.quantite,
              p_motif: `Annulation technique de vente ${venteId}`,
            },
          );

          if (erreurRetour) {
            restaurationReussie = false;
            message += ` La restauration du stock pour ${mouvement.nom} a échoué : ${erreurRetour.message}.`;
          }
        }

        const { error: erreurAnnulation } = await supabase
          .from("terrasse_ventes")
          .update({ statut: "annulee" })
          .eq("id", venteId)
          .eq("etablissement_id", establishmentId);

        if (erreurAnnulation) {
          message += ` La mise en annulation de la vente a échoué : ${erreurAnnulation.message}.`;
        }

        if (!restaurationReussie) {
          message +=
            " Vérifiez immédiatement les quantités de stock avant de reprendre les ventes.";
        }

        await chargerDonnees();
      }

      setErreur(message);
    } finally {
      setEnregistrement(false);
    }
  }

  const champ = (
    label: string,
    valeur: string,
    modifier: (valeur: string) => void,
    type = "text",
  ) => (
    <label>
      <span style={styles.label}>{label}</span>
      <input
        style={styles.input}
        type={type}
        value={valeur}
        onChange={(e) => modifier(e.target.value)}
      />
    </label>
  );

  if (chargement) {
    return (
      <div style={styles.card}>
        Chargement des ventes de la terrasse…
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <ApercuImpressionTerrasse
        open={!!recu}
        title="Aperçu du reçu de vente"
        onClose={() => setRecu(null)}
      >
        {recu && (
          <div>
            <div
              style={{
                textAlign: "center",
                borderBottom: "1px dashed #777",
                paddingBottom: 10,
                marginBottom: 10,
              }}
            >
              <strong style={{ fontSize: 17 }}>REÇU DE VENTE</strong>
              <div style={{ fontSize: 10, marginTop: 3 }}>
                JM GESTION · TERRASSE
              </div>
            </div>

            <div>
              N° : <strong>{recu.numero_vente}</strong>
            </div>

            {recu.numero_compte && (
              <div>
                Compte table : <strong>{recu.numero_compte}</strong>
              </div>
            )}

            <div>
              Date : {new Date(recu.date_vente).toLocaleString("fr-FR")}
            </div>
            <div>Client : {recu.nom_client || "Client comptoir"}</div>

            {recu.nom_table && <div>Table : {recu.nom_table}</div>}

            <div>Serveur : {recu.nom_serveur}</div>

            <div
              style={{
                borderTop: "1px dashed #777",
                borderBottom: "1px dashed #777",
                margin: "10px 0",
                padding: "8px 0",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr auto",
                  gap: 8,
                  fontWeight: 700,
                  marginBottom: 6,
                }}
              >
                <span>Article</span>
                <span>Total</span>
              </div>

              {recu.lignes.map((ligne, index) => (
                <div
                  key={`${ligne.nom_produit}-${index}`}
                  style={{ marginBottom: 7 }}
                >
                  <div style={{ fontWeight: 700 }}>
                    {ligne.nom_produit}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <span>
                      {ligne.quantite} ×{" "}
                      {formatMoney(ligne.prix_unitaire, recu.devise)}
                    </span>

                    <strong>
                      {formatMoney(ligne.montant_ligne, recu.devise)}
                    </strong>
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 14,
              }}
            >
              <strong>TOTAL</strong>
              <strong>
                {formatMoney(recu.montant_total, recu.devise)}
              </strong>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <span>Montant payé</span>
              <strong>
                {formatMoney(recu.montant_paye, recu.devise)}
              </strong>
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
              }}
            >
              <span>Solde restant</span>
              <strong>
                {formatMoney(
                  Math.max(
                    0,
                    recu.montant_total - recu.montant_paye,
                  ),
                  recu.devise,
                )}
              </strong>
            </div>

            <div style={{ marginTop: 5 }}>
              Paiement : {recu.mode_paiement}
            </div>

            {recu.commentaire && (
              <div style={{ marginTop: 5 }}>
                Note : {recu.commentaire}
              </div>
            )}

            <div
              style={{
                textAlign: "center",
                borderTop: "1px dashed #777",
                marginTop: 12,
                paddingTop: 10,
                fontWeight: 700,
              }}
            >
              Merci de votre visite !
            </div>
          </div>
        )}
      </ApercuImpressionTerrasse>

      <header
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <div
            style={{
              color: "#8f1d1d",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 1,
            }}
          >
            JM GESTION · TERRASSE
          </div>

          <h2 style={{ margin: "5px 0" }}>
            Ventes et encaissements
          </h2>

          <p style={{ margin: 0, color: "#6b7280", fontSize: 14 }}>
            Enregistrez les commandes, paiements et sorties de stock.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {onBack && (
            <button
              type="button"
              style={{ ...styles.button, background: "#3f3f46" }}
              onClick={onBack}
            >
              Retour
            </button>
          )}

          <button
            type="button"
            style={{ ...styles.button, background: "#27272a" }}
            onClick={() => void chargerDonnees()}
          >
            Actualiser
          </button>
        </div>
      </header>

      {erreur && (
        <div
          role="alert"
          style={{
            background: "#fef2f2",
            color: "#991b1b",
            border: "1px solid #fecaca",
            padding: 12,
            borderRadius: 8,
            whiteSpace: "pre-wrap",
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
            padding: 12,
            borderRadius: 8,
          }}
        >
          {succes}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))",
          gap: 12,
        }}
      >
        <div style={styles.card}>
          <div style={{ color: "#71717a", fontSize: 13 }}>
            Produits actifs
          </div>
          <strong style={{ fontSize: 24 }}>{produits.length}</strong>
        </div>

        <div style={styles.card}>
          <div style={{ color: "#71717a", fontSize: 13 }}>
            Ventes chargées
          </div>
          <strong style={{ fontSize: 24 }}>{ventes.length}</strong>
        </div>

        <div style={styles.card}>
          <div style={{ color: "#71717a", fontSize: 13 }}>
            Comptes ouverts
          </div>
          <strong style={{ fontSize: 24 }}>{comptesActifs.length}</strong>
        </div>

        <div style={styles.card}>
          <div style={{ color: "#71717a", fontSize: 13 }}>
            Lignes du panier
          </div>
          <strong style={{ fontSize: 24 }}>
            {lignesDuPanier(panier)}
          </strong>
        </div>
      </div>

      <form
        onSubmit={enregistrerVente}
        style={{ ...styles.card, display: "grid", gap: 14 }}
      >
        <div
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            style={{
              ...styles.button,
              background:
                modeCommande === "nouveau" ? "#8f1d1d" : "#52525b",
            }}
            onClick={() => choisirModeCommande("nouveau")}
          >
            + Nouvelle consommation
          </button>

          <button
            type="button"
            style={{
              ...styles.button,
              background:
                modeCommande === "existant" ? "#8f1d1d" : "#52525b",
            }}
            onClick={() => choisirModeCommande("existant")}
          >
            Ajouter à un compte existant
          </button>
        </div>

        <h3 style={{ margin: 0 }}>
          {modeCommande === "existant"
            ? "Ajouter une commande à un compte"
            : "Nouvelle consommation à table"}
        </h3>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))",
            gap: 12,
          }}
        >
          {modeCommande === "nouveau" ? (
            <>
              {champ(
                "Nom du client (facultatif)",
                nomClient,
                setNomClient,
              )}

              <label>
                <span style={styles.label}>Table *</span>
                <select
                  style={styles.input}
                  value={tableId}
                  onChange={(e) => setTableId(e.target.value)}
                  required
                >
                  <option value="">Choisir une table</option>

                  {tables.map((table) => (
                    <option key={table.id} value={table.id}>
                      {table.nom} — {table.capacite} places (
                      {table.statut})
                    </option>
                  ))}
                </select>
              </label>
            </>
          ) : (
            <>
              <label>
                <span style={styles.label}>
                  Rechercher un compte ouvert
                </span>
                <input
                  style={styles.input}
                  value={rechercheCompte}
                  onChange={(e) =>
                    setRechercheCompte(e.target.value)
                  }
                  placeholder="Numéro, client ou table..."
                />
              </label>

              <label>
                <span style={styles.label}>
                  Sélectionner le compte *
                </span>

                <select
                  style={styles.input}
                  value={compteSelectionneId}
                  onChange={(e) => {
                    const id = e.target.value;

                    const compte = comptesActifs.find(
                      (c) => c.id === id,
                    );

                    setCompteSelectionneId(id);
                    setTableId(compte?.table_id || "");
                    setNomClient(compte?.nom_client || "");
                    setDevise(compte?.devise || "CDF");
                  }}
                  required
                >
                  <option value="">
                    Choisir un compte ouvert
                  </option>

                  {comptesFiltres.map((compte) => (
                    <option key={compte.id} value={compte.id}>
                      {compte.numero_compte} —{" "}
                      {compte.nom_client || "Client sans nom"} —{" "}
                      {compte.terrasse_tables?.nom || "Table"} — Solde :{" "}
                      {formatMoney(
                        Number(compte.montant_total) -
                          Number(compte.montant_paye),
                        compte.devise,
                      )}
                    </option>
                  ))}
                </select>
              </label>

              {compteSelectionne && (
                <div
                  style={{
                    gridColumn: "1 / -1",
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    borderRadius: 8,
                    padding: 12,
                    color: "#166534",
                  }}
                >
                  <strong>
                    Compte sélectionné :{" "}
                    {compteSelectionne.numero_compte}
                  </strong>

                  <div>
                    Client :{" "}
                    {compteSelectionne.nom_client || "Non renseigné"}
                  </div>

                  <div>
                    Table :{" "}
                    {compteSelectionne.terrasse_tables?.nom ||
                      "Non renseignée"}
                  </div>

                  <div>
                    Total actuel :{" "}
                    {formatMoney(
                      Number(compteSelectionne.montant_total),
                      compteSelectionne.devise,
                    )}
                  </div>

                  <div>
                    Déjà payé :{" "}
                    {formatMoney(
                      Number(compteSelectionne.montant_paye),
                      compteSelectionne.devise,
                    )}
                  </div>

                  <div>
                    Solde actuel :{" "}
                    {formatMoney(
                      Number(compteSelectionne.montant_total) -
                        Number(compteSelectionne.montant_paye),
                      compteSelectionne.devise,
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          <label>
            <span style={styles.label}>
              Serveur / Serveuse (facultatif)
            </span>

            <select
              style={styles.input}
              value={personnelId}
              onChange={(e) => setPersonnelId(e.target.value)}
            >
              <option value="">Aucun serveur associé</option>

              {personnel
                .filter((p) => p.statut === "actif")
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {[p.nom, p.postnom, p.prenom]
                      .filter(Boolean)
                      .join(" ")}
                    {" — "}
                    {p.poste}
                  </option>
                ))}
            </select>
          </label>

          <label>
            <span style={styles.label}>Devise</span>

            <select
              style={styles.input}
              value={devise}
              onChange={(e) => setDevise(e.target.value)}
              disabled={modeCommande === "existant" && !!compteSelectionne}
            >
              <option value="CDF">CDF</option>
              <option value="USD">USD</option>
            </select>
          </label>

          {modeCommande === "nouveau" && (
            <label>
              <span style={styles.label}>Mode de paiement</span>

              <select
                style={styles.input}
                value={modePaiement}
                onChange={(e) => setModePaiement(e.target.value)}
              >
                <option value="especes">Espèces</option>
                <option value="mobile_money">Mobile Money</option>
                <option value="carte">Carte</option>
                <option value="virement">Virement</option>
                <option value="autre">Autre</option>
              </select>
            </label>
          )}
        </div>

        <h3 style={{ margin: "6px 0 0" }}>
          Produits commandés
        </h3>

        {panier.map((ligne, index) => {
          const produit = produits.find(
            (p) => p.id === ligne.stock_id,
          );

          return (
            <div
              key={index}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))",
                gap: 10,
                border: "1px solid #e5e7eb",
                borderRadius: 10,
                padding: 12,
                alignItems: "end",
              }}
            >
              <label>
                <span style={styles.label}>Produit *</span>

                <select
                  style={styles.input}
                  required
                  value={ligne.stock_id}
                  onChange={(e) =>
                    modifierLigne(index, {
                      stock_id: e.target.value,
                    })
                  }
                >
                  <option value="">Choisir un produit</option>

                  {produits.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nom} — stock : {p.quantite} {p.unite}
                    </option>
                  ))}
                </select>
              </label>

              {champ(
                `Quantité${produit?.unite ? ` (${produit.unite})` : ""}`,
                ligne.quantite,
                (v) => modifierLigne(index, { quantite: v }),
                "number",
              )}

              <div>
                <span style={styles.label}>Prix unitaire</span>

                <div style={{ padding: "10px 0", fontWeight: 700 }}>
                  {produit
                    ? formatMoney(
                        Number(produit.prix_vente),
                        devise,
                      )
                    : "—"}
                </div>
              </div>

              <div>
                <span style={styles.label}>Sous-total</span>

                <div style={{ padding: "10px 0", fontWeight: 700 }}>
                  {formatMoney(
                    Number(ligne.quantite || 0) *
                      Number(produit?.prix_vente || 0),
                    devise,
                  )}
                </div>
              </div>

              {panier.length > 1 && (
                <button
                  type="button"
                  style={{
                    ...styles.button,
                    background: "#52525b",
                  }}
                  onClick={() =>
                    setPanier((ancien) =>
                      ancien.filter((_, i) => i !== index),
                    )
                  }
                >
                  Retirer
                </button>
              )}
            </div>
          );
        })}

        <div>
          <button
            type="button"
            style={{
              ...styles.button,
              background: "#3f3f46",
            }}
            onClick={() =>
              setPanier((ancien) => [
                ...ancien,
                { stock_id: "", quantite: "1" },
              ])
            }
          >
            + Ajouter un produit
          </button>
        </div>

        <div
          style={{
            background: "#fafafa",
            borderRadius: 10,
            padding: 14,
            display: "grid",
            gap: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <strong>Total de la commande</strong>

            <strong style={{ color: "#8f1d1d", fontSize: 22 }}>
              {formatMoney(total, devise)}
            </strong>
          </div>

          {modeCommande === "nouveau" ? (
            <>
              {champ(
                "Montant reçu",
                montantPaye,
                setMontantPaye,
                "number",
              )}

              <div style={{ color: "#52525b", fontSize: 13 }}>
                Solde restant :{" "}
                {formatMoney(
                  Math.max(0, total - Number(montantPaye || 0)),
                  devise,
                )}
              </div>
            </>
          ) : (
            <div
              style={{
                color: "#1f4d35",
                background: "#f0fdf4",
                border: "1px solid #bbf7d0",
                borderRadius: 8,
                padding: 10,
                fontSize: 13,
              }}
            >
              Cette commande sera ajoutée au compte client sélectionné.
              Aucun paiement ne sera encaissé maintenant.
            </div>
          )}

          <label>
            <span style={styles.label}>
              Commentaire (facultatif)
            </span>

            <textarea
              style={{ ...styles.input, minHeight: 75 }}
              value={commentaire}
              onChange={(e) => setCommentaire(e.target.value)}
              placeholder="Observations sur la commande…"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={enregistrement || produits.length === 0}
          style={{
            ...styles.button,
            opacity: enregistrement ? 0.65 : 1,
          }}
        >
          {enregistrement
            ? "Enregistrement en cours…"
            : modeCommande === "existant"
              ? "Ajouter la commande à ce compte"
              : "Créer le compte et enregistrer la commande"}
        </button>

        {modeCommande === "existant" &&
          comptesFiltres.length === 0 && (
            <p style={{ color: "#991b1b", margin: 0 }}>
              Aucun compte ouvert ne correspond à votre recherche.
            </p>
          )}

        {produits.length === 0 && (
          <p style={{ color: "#991b1b", margin: 0 }}>
            Aucun produit actif dans le stock de cet établissement.
            Ajoutez d'abord les produits dans le module Produits de la
            terrasse.
          </p>
        )}
      </form>

      <section style={styles.card}>
        <h3 style={{ marginTop: 0 }}>Historique des ventes</h3>

        <input
          style={{ ...styles.input, marginBottom: 14 }}
          placeholder="Rechercher une vente, un client, une table ou un serveur…"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
        />

        <div style={{ display: "grid", gap: 10 }}>
          {ventesFiltrees.map((vente) => (
            <article
              key={vente.id}
              style={{
                border: "1px solid #e5e7eb",
                borderRadius: 10,
                padding: 12,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <strong>{vente.numero_vente}</strong>

                <span
                  style={{
                    padding: "4px 8px",
                    borderRadius: 20,
                    fontSize: 12,
                    background:
                      vente.statut === "payee"
                        ? "#dcfce7"
                        : vente.statut === "annulee"
                          ? "#fee2e2"
                          : "#fef3c7",
                  }}
                >
                  {vente.statut}
                </span>
              </div>

              <p style={{ margin: "8px 0", color: "#52525b" }}>
                Client : {vente.nom_client || "Client comptoir"}
                {vente.terrasse_tables?.nom
                  ? ` · Table ${vente.terrasse_tables.nom}`
                  : ""}
              </p>

              <p
                style={{
                  margin: "5px 0",
                  fontSize: 13,
                  color: "#52525b",
                }}
              >
                Serveur / Serveuse :{" "}
                {nomPersonnel(vente.personnel_id)}
              </p>

              <p
                style={{
                  margin: "5px 0",
                  fontSize: 13,
                  color: "#71717a",
                }}
              >
                {new Date(vente.date_vente).toLocaleString("fr-FR")} ·{" "}
                {vente.mode_paiement}
              </p>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 10,
                }}
              >
                <strong>
                  {formatMoney(
                    Number(vente.montant_total),
                    vente.devise,
                  )}
                </strong>

                <span>
                  Payé :{" "}
                  {formatMoney(
                    Number(vente.montant_paye),
                    vente.devise,
                  )}
                </span>
              </div>

              <button
                type="button"
                style={{
                  ...styles.button,
                  marginTop: 10,
                  background: "#3f3f46",
                }}
                onClick={() => void ouvrirRecuHistorique(vente)}
              >
                Aperçu / réimprimer le reçu
              </button>
            </article>
          ))}

          {ventesFiltrees.length === 0 && (
            <p style={{ color: "#6b7280" }}>
              Aucune vente trouvée.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
