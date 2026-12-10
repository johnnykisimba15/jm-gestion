
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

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
};

type Client = {
  id: string;
  nom: string;
  postnom?: string | null;
  prenom?: string | null;
  telephone?: string | null;
  email?: string | null;
};

type Vente = {
  id: string;
  numero_vente: string;
  numero_facture: string;
  date_vente: string;
  client_id: string | null;
  devise: string;
  sous_total: number;
  remise: number;
  total: number;
  montant_paye: number;
  reste_a_payer: number;
  statut: string;
};

type Garantie = {
  id: string;
  etablissement_id: string;
  vente_id: string | null;
  ligne_vente_id: string | null;
  client_id: string | null;
  stock_id: string | null;
  nom_produit: string;
  marque: string | null;
  modele: string | null;
  numero_serie: string | null;
  date_achat: string;
  duree_garantie_mois: number;
  date_expiration: string;
  statut: string;
  notes: string | null;
  created_at: string;
};

type PanierLigne = {
  stock_id: string;
  nom: string;
  unite: string;
  quantite: number;
  prix_unitaire: number;
  devise: string;
};

const CATEGORIES = [
  "Téléviseur",
  "Réfrigérateur",
  "Congélateur",
  "Climatiseur",
  "Ventilateur",
  "Baffle et enceinte",
  "Radio et chaîne musicale",
  "Ordinateur",
  "Imprimante",
  "Téléphone",
  "Table",
  "Chaise",
  "Armoire",
  "Boumaire",
  "Lit",
  "Canapé",
  "Matelas",
  "Bureau",
  "Autre électroménager",
  "Autre mobilier",
];

const DEVISES = ["CDF", "USD"];

const nombre = (valeur: unknown): number => {
  const n = Number(valeur ?? 0);
  return Number.isFinite(n) ? n : 0;
};

const formatMontant = (montant: number, devise = "CDF"): string => {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(nombre(montant)) + " " + devise;
};

const formatDate = (date?: string | null): string => {
  if (!date) return "—";
  const valeur = new Date(date);
  if (Number.isNaN(valeur.getTime())) return date;
  return valeur.toLocaleDateString("fr-FR");
};

const dateLocale = (): string => {
  const date = new Date();
  const annee = date.getFullYear();
  const mois = String(date.getMonth() + 1).padStart(2, "0");
  const jour = String(date.getDate()).padStart(2, "0");
  return `${annee}-${mois}-${jour}`;
};

const echapperHtml = (valeur: unknown): string => {
  return String(valeur ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

const nomClient = (client?: Client | null): string => {
  if (!client) return "Client de passage";
  return [
    client.nom,
    client.postnom,
    client.prenom,
  ].filter(Boolean).join(" ");
};

export default function ElectromenagerMobilier({
  establishmentId,
  onBack,
}: Props) {
  const [onglet, setOnglet] = useState<
    "tableau" | "stock" | "vente" | "historique" | "garanties"
  >("tableau");

  const [produits, setProduits] = useState<Produit[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [garanties, setGaranties] = useState<Garantie[]>([]);

  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const [recherche, setRecherche] = useState("");
  const [filtreCategorie, setFiltreCategorie] = useState("Toutes");
  const [filtreDevise, setFiltreDevise] = useState("Toutes");

  const [produitEnEdition, setProduitEnEdition] =
    useState<Produit | null>(null);

  const [formProduit, setFormProduit] = useState({
    nom: "",
    categorie: "Téléviseur",
    unite: "pièce",
    quantite: "0",
    seuil_alerte: "2",
    prix_achat: "",
    prix_vente: "",
    devise: "USD",
    description: "",
  });

  const [formMouvement, setFormMouvement] = useState({
    stock_id: "",
    type_mouvement: "entree",
    quantite: "1",
    motif: "",
  });

  const [panier, setPanier] = useState<PanierLigne[]>([]);
  const [produitVenteId, setProduitVenteId] = useState("");
  const [quantiteVente, setQuantiteVente] = useState("1");
  const [clientVenteId, setClientVenteId] = useState("");
  const [deviseVente, setDeviseVente] = useState("USD");
  const [remise, setRemise] = useState("0");
  const [montantPaye, setMontantPaye] = useState("0");
  const [modePaiement, setModePaiement] = useState("especes");
  const [referencePaiement, setReferencePaiement] = useState("");

  const [garantieVenteId, setGarantieVenteId] = useState("");
  const [garantieClientId, setGarantieClientId] = useState("");
  const [garantieProduitId, setGarantieProduitId] = useState("");
  const [formGarantie, setFormGarantie] = useState({
    nom_produit: "",
    marque: "",
    modele: "",
    numero_serie: "",
    date_achat: dateLocale(),
    duree_garantie_mois: "12",
    notes: "",
  });

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Identifiant de l'établissement introuvable.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [
        resultatStock,
        resultatClients,
        resultatVentes,
        resultatGaranties,
      ] = await Promise.all([
        supabase
          .from("stock")
          .select(
            "id,etablissement_id,nom,categorie,unite,quantite,seuil_alerte,prix_achat,prix_vente,devise,description,actif"
          )
          .eq("etablissement_id", establishmentId)
          .eq("actif", true)
          .order("nom"),

        supabase
          .from("clients")
          .select("id,nom,postnom,prenom,telephone,email")
          .eq("etablissement_id", establishmentId)
          .eq("actif", true)
          .order("nom"),

        supabase
          .from("ventes")
          .select(
            "id,numero_vente,numero_facture,date_vente,client_id,devise,sous_total,remise,total,montant_paye,reste_a_payer,statut"
          )
          .eq("etablissement_id", establishmentId)
          .order("date_vente", { ascending: false })
          .limit(100),

        supabase
          .from("electromenager_garanties")
          .select(
            "id,etablissement_id,vente_id,ligne_vente_id,client_id,stock_id,nom_produit,marque,modele,numero_serie,date_achat,duree_garantie_mois,date_expiration,statut,notes,created_at"
          )
          .eq("etablissement_id", establishmentId)
          .order("created_at", { ascending: false }),
      ]);

      if (resultatStock.error) throw resultatStock.error;
      if (resultatClients.error) throw resultatClients.error;
      if (resultatVentes.error) throw resultatVentes.error;
      if (resultatGaranties.error) throw resultatGaranties.error;

      setProduits((resultatStock.data ?? []) as Produit[]);
      setClients((resultatClients.data ?? []) as Client[]);
      setVentes((resultatVentes.data ?? []) as Vente[]);
      setGaranties((resultatGaranties.data ?? []) as Garantie[]);
    } catch (e: unknown) {
      const detail =
        e instanceof Error ? e.message : "Erreur inconnue";
      setErreur(
        "Impossible de charger les données du module : " + detail
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const clientsParId = useMemo(() => {
    return new Map(clients.map((client) => [client.id, client]));
  }, [clients]);

  const produitsFiltres = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");
    return produits.filter((produit) => {
      const correspondRecherche =
        !terme ||
        produit.nom.toLocaleLowerCase("fr").includes(terme) ||
        (produit.categorie ?? "").toLocaleLowerCase("fr").includes(terme);

      const correspondCategorie =
        filtreCategorie === "Toutes" ||
        produit.categorie === filtreCategorie;

      const correspondDevise =
        filtreDevise === "Toutes" ||
        produit.devise === filtreDevise;

      return (
        correspondRecherche &&
        correspondCategorie &&
        correspondDevise
      );
    });
  }, [produits, recherche, filtreCategorie, filtreDevise]);

  const stockFaible = useMemo(
    () =>
      produits.filter(
        (produit) =>
          nombre(produit.quantite) <= nombre(produit.seuil_alerte)
      ),
    [produits]
  );

  const garantiesActives = useMemo(() => {
    return garanties.filter(
      (garantie) =>
        garantie.statut === "active" &&
        garantie.date_expiration >= dateLocale()
    );
  }, [garanties]);

  const garantiesExpirees = useMemo(() => {
    return garanties.filter(
      (garantie) =>
        garantie.statut === "expiree" ||
        garantie.date_expiration < dateLocale()
    );
  }, [garanties]);

  const totalPanier = useMemo(
    () =>
      panier.reduce(
        (total, ligne) =>
          total + ligne.quantite * ligne.prix_unitaire,
        0
      ),
    [panier]
  );

  const remiseValeur = Math.max(0, nombre(remise));
  const totalApresRemise = Math.max(0, totalPanier - remiseValeur);
  const paiementValeur = Math.max(0, nombre(montantPaye));
  const resteAPayer = Math.max(0, totalApresRemise - paiementValeur);

  const ventesDuJour = useMemo(() => {
    return ventes.filter(
      (vente) => vente.date_vente.slice(0, 10) === dateLocale()
    );
  }, [ventes]);

  const reinitialiserFormProduit = () => {
    setProduitEnEdition(null);
    setFormProduit({
      nom: "",
      categorie: "Téléviseur",
      unite: "pièce",
      quantite: "0",
      seuil_alerte: "2",
      prix_achat: "",
      prix_vente: "",
      devise: "USD",
      description: "",
    });
  };

  const enregistrerProduit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErreur("");
    setMessage("");

    const quantiteInitiale = Math.max(0, nombre(formProduit.quantite));
    const prixAchat = nombre(formProduit.prix_achat);
    const prixVente = nombre(formProduit.prix_vente);
    const seuil = Math.max(0, nombre(formProduit.seuil_alerte));

    if (!formProduit.nom.trim()) {
      setErreur("Le nom du produit est obligatoire.");
      return;
    }

    if (prixAchat < 0 || prixVente < 0 || seuil < 0) {
      setErreur("Les montants et le seuil doivent être positifs.");
      return;
    }

    if (!produitEnEdition && quantiteInitiale < 0) {
      setErreur("La quantité initiale est invalide.");
      return;
    }

    setEnregistrement(true);

    try {
      const donnees = {
        etablissement_id: establishmentId,
        nom: formProduit.nom.trim(),
        categorie: formProduit.categorie,
        unite: formProduit.unite.trim() || "pièce",
        seuil_alerte: seuil,
        prix_achat: prixAchat,
        prix_vente: prixVente,
        devise: formProduit.devise,
        description: formProduit.description.trim() || null,
        actif: true,
      };

      if (produitEnEdition) {
        const { error: erreurMaj } = await supabase
          .from("stock")
          .update(donnees)
          .eq("id", produitEnEdition.id)
          .eq("etablissement_id", establishmentId);

        if (erreurMaj) throw erreurMaj;

        setMessage("Produit modifié avec succès.");
      } else {
        const { data, error: erreurInsertion } = await supabase
          .from("stock")
          .insert({
            ...donnees,
            quantite: 0,
          })
          .select("id")
          .single();

        if (erreurInsertion) throw erreurInsertion;

        if (quantiteInitiale > 0) {
          const { error: erreurMouvement } = await supabase.rpc(
            "effectuer_mouvement_stock",
            {
              p_stock_id: data.id,
              p_type_mouvement: "entree",
              p_quantite: quantiteInitiale,
              p_motif: "Stock initial - électroménager et mobilier",
            }
          );

          if (erreurMouvement) {
            setMessage(
              "Produit créé, mais le stock initial n'a pas été ajouté. " +
                "Enregistre une entrée de stock séparément."
            );
          }
        }

        if (!erreurMouvementInitial()) {
          // Aucun traitement supplémentaire nécessaire.
        }
      }

      reinitialiserFormProduit();
      await chargerDonnees();
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible d'enregistrer le produit."
      );
    } finally {
      setEnregistrement(false);
    }
  };

  function erreurMouvementInitial(): boolean {
    return false;
  }

  const editerProduit = (produit: Produit) => {
    setProduitEnEdition(produit);
    setFormProduit({
      nom: produit.nom,
      categorie: produit.categorie || "Autre mobilier",
      unite: produit.unite || "pièce",
      quantite: String(produit.quantite),
      seuil_alerte: String(produit.seuil_alerte),
      prix_achat: String(produit.prix_achat),
      prix_vente: String(produit.prix_vente),
      devise: produit.devise,
      description: produit.description || "",
    });

    setOnglet("stock");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const desactiverProduit = async (produit: Produit) => {
    const confirme = window.confirm(
      `Désactiver le produit « ${produit.nom} » ?`
    );

    if (!confirme) return;

    setErreur("");
    setMessage("");

    try {
      const { error: erreurMaj } = await supabase
        .from("stock")
        .update({ actif: false })
        .eq("id", produit.id)
        .eq("etablissement_id", establishmentId);

      if (erreurMaj) throw erreurMaj;

      setMessage("Produit désactivé.");
      await chargerDonnees();
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de désactiver le produit."
      );
    }
  };

  const enregistrerMouvement = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setErreur("");
    setMessage("");

    const quantite = nombre(formMouvement.quantite);

    if (!formMouvement.stock_id) {
      setErreur("Sélectionne un produit.");
      return;
    }

    if (quantite <= 0) {
      setErreur("La quantité doit être supérieure à zéro.");
      return;
    }

    setEnregistrement(true);

    try {
      const { error: erreurRpc } = await supabase.rpc(
        "effectuer_mouvement_stock",
        {
          p_stock_id: formMouvement.stock_id,
          p_type_mouvement: formMouvement.type_mouvement,
          p_quantite: quantite,
          p_motif:
            formMouvement.motif.trim() ||
            "Mouvement de stock - électroménager et mobilier",
        }
      );

      if (erreurRpc) throw erreurRpc;

      setMessage("Mouvement de stock enregistré.");
      setFormMouvement({
        stock_id: "",
        type_mouvement: "entree",
        quantite: "1",
        motif: "",
      });

      await chargerDonnees();
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible d'enregistrer le mouvement."
      );
    } finally {
      setEnregistrement(false);
    }
  };

  const ajouterAuPanier = () => {
    setErreur("");
    setMessage("");

    const produit = produits.find(
      (element) => element.id === produitVenteId
    );

    const quantite = nombre(quantiteVente);

    if (!produit) {
      setErreur("Sélectionne un produit à vendre.");
      return;
    }

    if (quantite <= 0) {
      setErreur("La quantité doit être supérieure à zéro.");
      return;
    }

    if (produit.devise !== deviseVente) {
      setErreur(
        `Ce produit est enregistré en ${produit.devise}. ` +
          "Choisis la même devise pour la vente."
      );
      return;
    }

    const dejaDansPanier = panier.find(
      (ligne) => ligne.stock_id === produit.id
    );

    const quantiteTotale =
      quantite +
      (dejaDansPanier ? dejaDansPanier.quantite : 0);

    if (quantiteTotale > nombre(produit.quantite)) {
      setErreur(
        `Stock insuffisant pour ${produit.nom}. ` +
          `Disponible : ${produit.quantite}.`
      );
      return;
    }

    if (dejaDansPanier) {
      setPanier((ancien) =>
        ancien.map((ligne) =>
          ligne.stock_id === produit.id
            ? { ...ligne, quantite: quantiteTotale }
            : ligne
        )
      );
    } else {
      setPanier((ancien) => [
        ...ancien,
        {
          stock_id: produit.id,
          nom: produit.nom,
          unite: produit.unite,
          quantite,
          prix_unitaire: nombre(produit.prix_vente),
          devise: produit.devise,
        },
      ]);
    }

    setProduitVenteId("");
    setQuantiteVente("1");
  };

  const retirerDuPanier = (stockId: string) => {
    setPanier((ancien) =>
      ancien.filter((ligne) => ligne.stock_id !== stockId)
    );
  };

  const changerQuantitePanier = (
    stockId: string,
    nouvelleQuantite: number
  ) => {
    if (nouvelleQuantite <= 0) {
      retirerDuPanier(stockId);
      return;
    }

    const produit = produits.find(
      (element) => element.id === stockId
    );

    if (produit && nouvelleQuantite > nombre(produit.quantite)) {
      setErreur(
        `Stock insuffisant pour ${produit.nom}. Disponible : ${produit.quantite}.`
      );
      return;
    }

    setErreur("");
    setPanier((ancien) =>
      ancien.map((ligne) =>
        ligne.stock_id === stockId
          ? { ...ligne, quantite: nouvelleQuantite }
          : ligne
      )
    );
  };

  const enregistrerVente = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setErreur("");
    setMessage("");

    if (panier.length === 0) {
      setErreur("Ajoute au moins un produit au panier.");
      return;
    }

    if (panier.some((ligne) => ligne.devise !== deviseVente)) {
      setErreur("Tous les produits doivent utiliser la devise choisie.");
      return;
    }

    if (remiseValeur > totalPanier) {
      setErreur("La remise ne peut pas dépasser le sous-total.");
      return;
    }

    if (paiementValeur > totalApresRemise) {
      setErreur("Le paiement dépasse le montant total à payer.");
      return;
    }

    setEnregistrement(true);

    try {
      const { data, error: erreurVente } = await supabase.rpc(
        "enregistrer_vente",
        {
          p_etablissement_id: establishmentId,
          p_client_id: clientVenteId || null,
          p_devise: deviseVente,
          p_remise: remiseValeur,
          p_montant_paye: paiementValeur,
          p_mode_paiement: paiementValeur > 0 ? modePaiement : null,
          p_reference_paiement:
            paiementValeur > 0
              ? referencePaiement.trim() || null
              : null,
          p_lignes: panier.map((ligne) => ({
            stock_id: ligne.stock_id,
            quantite: ligne.quantite,
          })),
        }
      );

      if (erreurVente) throw erreurVente;

      const resultat = data as {
        success?: boolean;
        vente_id?: string;
        numero_vente?: string;
        numero_facture?: string;
        total?: number;
        statut?: string;
        devise?: string;
      };

      if (!resultat?.success || !resultat.vente_id) {
        throw new Error("La vente n'a pas été confirmée par le serveur.");
      }

      setMessage(
        `Vente ${resultat.numero_vente || ""} enregistrée. ` +
          `Facture : ${resultat.numero_facture || "créée"}.`
      );

      setPanier([]);
      setRemise("0");
      setMontantPaye("0");
      setReferencePaiement("");
      setClientVenteId("");
      setOnglet("historique");

      await chargerDonnees();
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible d'enregistrer la vente."
      );
    } finally {
      setEnregistrement(false);
    }
  };

  const enregistrerGarantie = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setErreur("");
    setMessage("");

    const duree = Math.floor(
      nombre(formGarantie.duree_garantie_mois)
    );

    if (!formGarantie.nom_produit.trim()) {
      setErreur("Le nom du produit est obligatoire pour la garantie.");
      return;
    }

    if (!formGarantie.date_achat || duree <= 0) {
      setErreur("Vérifie la date d'achat et la durée de garantie.");
      return;
    }

    if (garantieVenteId && !garantieClientId) {
      setErreur("Sélectionne le client de cette garantie.");
      return;
    }

    setEnregistrement(true);

    try {
      let venteId: string | null = garantieVenteId || null;
      let ligneVenteId: string | null = null;
      let stockId: string | null = garantieProduitId || null;
      let nomProduit = formGarantie.nom_produit.trim();

      if (venteId) {
        const { data: lignes, error: erreurLignes } = await supabase
          .from("lignes_vente")
          .select("id,stock_id,nom_produit,vente_id")
          .eq("vente_id", venteId);

        if (erreurLignes) throw erreurLignes;

        const ligne = (lignes ?? []).find(
          (item) =>
            !stockId ||
            String(item.stock_id) === stockId
        );

        if (!ligne) {
          throw new Error(
            "Aucune ligne correspondante n'a été trouvée dans cette vente."
          );
        }

        ligneVenteId = ligne.id;
        stockId = ligne.stock_id;
        nomProduit = ligne.nom_produit;
      }

      const { error: erreurGarantie } = await supabase
        .from("electromenager_garanties")
        .insert({
          etablissement_id: establishmentId,
          vente_id: venteId,
          ligne_vente_id: ligneVenteId,
          client_id: garantieClientId || null,
          stock_id: stockId,
          nom_produit: nomProduit,
          marque: formGarantie.marque.trim() || null,
          modele: formGarantie.modele.trim() || null,
          numero_serie: formGarantie.numero_serie.trim() || null,
          date_achat: formGarantie.date_achat,
          duree_garantie_mois: duree,
          statut: "active",
          notes: formGarantie.notes.trim() || null,
        });

      if (erreurGarantie) throw erreurGarantie;

      setMessage("Garantie enregistrée avec succès.");
      setFormGarantie({
        nom_produit: "",
        marque: "",
        modele: "",
        numero_serie: "",
        date_achat: dateLocale(),
        duree_garantie_mois: "12",
        notes: "",
      });
      setGarantieVenteId("");
      setGarantieClientId("");
      setGarantieProduitId("");

      await chargerDonnees();
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible d'enregistrer la garantie."
      );
    } finally {
      setEnregistrement(false);
    }
  };

  const imprimerDocument = (titre: string, contenu: string) => {
    const fenetre = window.open("", "_blank", "width=900,height=700");

    if (!fenetre) {
      setErreur(
        "L'impression a été bloquée. Autorise les fenêtres contextuelles dans ton navigateur."
      );
      return;
    }

    fenetre.document.open();
    fenetre.document.write(`
      <!doctype html>
      <html lang="fr">
        <head>
          <meta charset="utf-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>${echapperHtml(titre)}</title>
          <style>
            body {
              font-family: Arial, sans-serif;
              color: #222;
              padding: 28px;
              max-width: 900px;
              margin: auto;
            }
            h1 { color: #b91c1c; margin-bottom: 4px; }
            h2 { margin-top: 28px; }
            .entete { border-bottom: 3px solid #b91c1c; padding-bottom: 16px; }
            .muted { color: #666; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; }
            th, td { border: 1px solid #ddd; padding: 9px; text-align: left; }
            th { background: #f4f4f4; }
            .total { font-size: 18px; font-weight: bold; text-align: right; margin-top: 20px; }
            .signature { margin-top: 65px; display: flex; justify-content: space-between; }
            @media print { button { display: none; } body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="entete">
            <h1>JM GESTION</h1>
            <div class="muted">Électroménager et mobilier</div>
          </div>
          ${contenu}
          <p class="muted">Document généré le ${echapperHtml(
            new Date().toLocaleString("fr-FR")
          )}</p>
          <button onclick="window.print()">Imprimer le document</button>
        </body>
      </html>
    `);
    fenetre.document.close();
  };

  const imprimerFacture = async (vente: Vente) => {
    try {
      const { data: lignes, error: erreurLignes } = await supabase
        .from("lignes_vente")
        .select("nom_produit,unite,quantite,prix_unitaire,total_ligne,devise")
        .eq("vente_id", vente.id);

      if (erreurLignes) throw erreurLignes;

      const client = clientsParId.get(vente.client_id || "");
      const lignesHtml = (lignes ?? [])
        .map(
          (ligne) => `
            <tr>
              <td>${echapperHtml(ligne.nom_produit)}</td>
              <td>${echapperHtml(ligne.quantite)} ${echapperHtml(ligne.unite)}</td>
              <td>${echapperHtml(formatMontant(nombre(ligne.prix_unitaire), ligne.devise))}</td>
              <td>${echapperHtml(formatMontant(nombre(ligne.total_ligne), ligne.devise))}</td>
            </tr>`
        )
        .join("");

      imprimerDocument(
        `Facture ${vente.numero_facture}`,
        `
          <h2>FACTURE : ${echapperHtml(vente.numero_facture)}</h2>
          <p><strong>Vente :</strong> ${echapperHtml(vente.numero_vente)}</p>
          <p><strong>Date :</strong> ${echapperHtml(formatDate(vente.date_vente))}</p>
          <p><strong>Client :</strong> ${echapperHtml(nomClient(client))}</p>
          <table>
            <thead>
              <tr><th>Produit</th><th>Quantité</th><th>Prix unitaire</th><th>Total</th></tr>
            </thead>
            <tbody>${lignesHtml}</tbody>
          </table>
          <p class="total">Sous-total : ${echapperHtml(formatMontant(vente.sous_total, vente.devise))}</p>
          <p class="total">Remise : ${echapperHtml(formatMontant(vente.remise, vente.devise))}</p>
          <p class="total">TOTAL : ${echapperHtml(formatMontant(vente.total, vente.devise))}</p>
          <p class="total">Payé : ${echapperHtml(formatMontant(vente.montant_paye, vente.devise))}</p>
          <p class="total">Reste à payer : ${echapperHtml(formatMontant(vente.reste_a_payer, vente.devise))}</p>
          <p><strong>Statut :</strong> ${echapperHtml(vente.statut)}</p>
          <div class="signature">
            <div>Signature du vendeur : __________________</div>
            <div>Signature du client : __________________</div>
          </div>
        `
      );
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de préparer la facture."
      );
    }
  };

  const imprimerGarantie = (garantie: Garantie) => {
    const client = clientsParId.get(garantie.client_id || "");

    imprimerDocument(
      `Certificat de garantie - ${garantie.nom_produit}`,
      `
        <h2>CERTIFICAT DE GARANTIE</h2>
        <p><strong>Produit :</strong> ${echapperHtml(garantie.nom_produit)}</p>
        <p><strong>Marque :</strong> ${echapperHtml(garantie.marque || "—")}</p>
        <p><strong>Modèle :</strong> ${echapperHtml(garantie.modele || "—")}</p>
        <p><strong>Numéro de série :</strong> ${echapperHtml(garantie.numero_serie || "—")}</p>
        <p><strong>Client :</strong> ${echapperHtml(nomClient(client))}</p>
        <p><strong>Date d'achat :</strong> ${echapperHtml(formatDate(garantie.date_achat))}</p>
        <p><strong>Durée :</strong> ${echapperHtml(garantie.duree_garantie_mois)} mois</p>
        <p><strong>Date d'expiration :</strong> ${echapperHtml(formatDate(garantie.date_expiration))}</p>
        <p><strong>Statut :</strong> ${echapperHtml(
          garantie.date_expiration < dateLocale()
            ? "Expirée"
            : garantie.statut
        )}</p>
        <p><strong>Conditions / remarques :</strong> ${echapperHtml(garantie.notes || "Voir les conditions du vendeur.")}</p>
        <div class="signature">
          <div>Cachet et signature du vendeur : __________________</div>
          <div>Signature du client : __________________</div>
        </div>
      `
    );
  };

  return (
    <div className="em-root">
      <style>{`
        .em-root {
          --em-red: #b91c1c;
          --em-dark: #18181b;
          --em-muted: #71717a;
          --em-border: #e4e4e7;
          --em-bg: #f7f7f8;
          color: #27272a;
          background: var(--em-bg);
          min-height: 100vh;
          padding: 24px;
          font-family: Inter, system-ui, -apple-system, sans-serif;
          box-sizing: border-box;
        }
        .em-root * { box-sizing: border-box; }
        .em-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          margin-bottom: 22px;
        }
        .em-title { margin: 0; color: var(--em-dark); font-size: 26px; font-weight: 800; }
        .em-subtitle { margin: 7px 0 0; color: var(--em-muted); font-size: 14px; }
        .em-brand {
          display: inline-flex;
          align-items: center;
          gap: 10px;
        }
        .em-brand-icon {
          background: var(--em-red);
          color: white;
          border-radius: 12px;
          width: 46px;
          height: 46px;
          display: grid;
          place-items: center;
          font-size: 23px;
          font-weight: 900;
        }
        .em-actions { display: flex; flex-wrap: wrap; gap: 9px; }
        .em-btn {
          border: 1px solid var(--em-border);
          border-radius: 9px;
          background: white;
          color: #27272a;
          padding: 10px 14px;
          cursor: pointer;
          font-weight: 650;
          font-size: 13px;
          transition: .15s ease;
        }
        .em-btn:hover { border-color: var(--em-red); }
        .em-btn:disabled { opacity: .55; cursor: not-allowed; }
        .em-btn-primary { background: var(--em-red); border-color: var(--em-red); color: white; }
        .em-btn-dark { background: var(--em-dark); border-color: var(--em-dark); color: white; }
        .em-btn-danger { color: #b91c1c; }
        .em-nav {
          display: flex;
          gap: 7px;
          overflow-x: auto;
          padding: 7px;
          margin-bottom: 22px;
          background: white;
          border: 1px solid var(--em-border);
          border-radius: 12px;
        }
        .em-nav button {
          white-space: nowrap;
          border: 0;
          border-radius: 8px;
          padding: 11px 15px;
          background: transparent;
          color: #52525b;
          cursor: pointer;
          font-weight: 700;
          font-size: 13px;
        }
        .em-nav button.active { color: white; background: var(--em-red); }
        .em-stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 15px;
          margin-bottom: 22px;
        }
        .em-stat {
          background: white;
          border: 1px solid var(--em-border);
          border-radius: 13px;
          padding: 19px;
          min-width: 0;
        }
        .em-stat-label { color: var(--em-muted); font-size: 13px; margin-bottom: 12px; }
        .em-stat-value { color: var(--em-dark); font-size: 25px; font-weight: 850; overflow-wrap: anywhere; }
        .em-stat-note { font-size: 12px; color: var(--em-muted); margin-top: 8px; }
        .em-card {
          background: white;
          border: 1px solid var(--em-border);
          border-radius: 13px;
          padding: 20px;
          margin-bottom: 18px;
          min-width: 0;
        }
        .em-card h2, .em-card h3 { margin: 0 0 16px; color: var(--em-dark); }
        .em-card h2 { font-size: 18px; }
        .em-card h3 { font-size: 15px; }
        .em-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
        .em-form-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 13px; }
        .em-field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
        .em-field label { font-size: 12px; color: #52525b; font-weight: 750; }
        .em-field input, .em-field select, .em-field textarea,
        .em-toolbar input, .em-toolbar select {
          width: 100%;
          min-width: 0;
          border: 1px solid #d4d4d8;
          border-radius: 8px;
          padding: 10px 11px;
          background: white;
          color: #27272a;
          font: inherit;
          font-size: 13px;
        }
        .em-field textarea { min-height: 75px; resize: vertical; }
        .em-field input:focus, .em-field select:focus, .em-field textarea:focus {
          outline: 2px solid #fecaca;
          border-color: var(--em-red);
        }
        .em-form-actions { display: flex; gap: 9px; flex-wrap: wrap; margin-top: 16px; }
        .em-toolbar { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; }
        .em-toolbar > * { flex: 1 1 160px; }
        .em-table-wrap { overflow-x: auto; width: 100%; }
        .em-table { width: 100%; border-collapse: collapse; font-size: 13px; }
        .em-table th {
          text-align: left;
          background: #f4f4f5;
          color: #52525b;
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: .04em;
          padding: 12px;
          white-space: nowrap;
        }
        .em-table td { padding: 12px; border-bottom: 1px solid #f0f0f1; vertical-align: middle; }
        .em-table tr:last-child td { border-bottom: 0; }
        .em-table strong { color: var(--em-dark); }
        .em-badge {
          display: inline-flex;
          align-items: center;
          border-radius: 999px;
          padding: 5px 9px;
          font-size: 11px;
          font-weight: 800;
          white-space: nowrap;
        }
        .em-badge-ok { background: #dcfce7; color: #166534; }
        .em-badge-warning { background: #fef3c7; color: #92400e; }
        .em-badge-danger { background: #fee2e2; color: #991b1b; }
        .em-badge-neutral { background: #e4e4e7; color: #3f3f46; }
        .em-alert { padding: 12px 14px; border-radius: 9px; margin-bottom: 14px; font-size: 13px; overflow-wrap: anywhere; }
        .em-alert-error { background: #fee2e2; color: #991b1b; border: 1px solid #fecaca; }
        .em-alert-success { background: #dcfce7; color: #166534; border: 1px solid #bbf7d0; }
        .em-empty { padding: 28px 12px; text-align: center; color: var(--em-muted); font-size: 13px; }
        .em-total-box { background: #fafafa; border: 1px solid var(--em-border); border-radius: 10px; padding: 15px; }
        .em-total-line { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; font-size: 13px; }
        .em-total-main { border-top: 1px solid var(--em-border); margin-top: 5px; padding-top: 12px; font-size: 17px; font-weight: 850; }
        .em-inline { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .em-muted { color: var(--em-muted); font-size: 12px; }
        .em-section-title { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 15px; }
        .em-section-title h2 { margin: 0; }
        .em-link-btn { background: none; border: 0; color: var(--em-red); cursor: pointer; font-weight: 750; font-size: 12px; padding: 5px; }
        .em-footer { color: #a1a1aa; text-align: center; font-size: 11px; padding: 15px 0 0; }
        @media (max-width: 950px) {
          .em-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .em-form-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .em-grid-2 { grid-template-columns: 1fr; }
        }
        @media (max-width: 600px) {
          .em-root { padding: 12px; }
          .em-title { font-size: 21px; }
          .em-stats { gap: 9px; }
          .em-stat { padding: 13px; }
          .em-stat-value { font-size: 21px; }
          .em-form-grid { grid-template-columns: 1fr; }
          .em-card { padding: 14px; }
          .em-header { align-items: flex-start; }
        }
      `}</style>

      <header className="em-header">
        <div className="em-brand">
          <div className="em-brand-icon">JM</div>
          <div>
            <h1 className="em-title">Électroménager & Mobilier</h1>
            <p className="em-subtitle">
              Gestion des appareils, meubles, ventes et garanties
            </p>
          </div>
        </div>
        <div className="em-actions">
          {onBack && (
            <button className="em-btn" onClick={onBack}>
              ← Retour
            </button>
          )}
          <button className="em-btn" onClick={() => void chargerDonnees()}>
            ↻ Actualiser
          </button>
        </div>
      </header>

      {erreur && (
        <div className="em-alert em-alert-error" role="alert">
          <strong>Erreur : </strong>{erreur}
          <button
            className="em-link-btn"
            onClick={() => setErreur("")}
            aria-label="Fermer le message d'erreur"
          >
            Fermer
          </button>
        </div>
      )}

      {message && (
        <div className="em-alert em-alert-success" role="status">
          {message}
          <button
            className="em-link-btn"
            onClick={() => setMessage("")}
            aria-label="Fermer le message"
          >
            Fermer
          </button>
        </div>
      )}

      <nav className="em-nav" aria-label="Navigation du module">
        {([
          ["tableau", "▦ Tableau de bord"],
          ["stock", "▣ Stock et produits"],
          ["vente", "＋ Nouvelle vente"],
          ["historique", "▤ Historique"],
          ["garanties", "✓ Garanties"],
        ] as const).map(([id, libelle]) => (
          <button
            key={id}
            className={onglet === id ? "active" : ""}
            onClick={() => setOnglet(id)}
          >
            {libelle}
          </button>
        ))}
      </nav>

      {chargement ? (
        <div className="em-card em-empty">
          Chargement des données du module…
        </div>
      ) : (
        <>
          {onglet === "tableau" && (
            <>
              <div className="em-stats">
                <div className="em-stat">
                  <div className="em-stat-label">Produits en stock</div>
                  <div className="em-stat-value">{produits.length}</div>
                  <div className="em-stat-note">Références actives</div>
                </div>
                <div className="em-stat">
                  <div className="em-stat-label">Stock faible</div>
                  <div className="em-stat-value">{stockFaible.length}</div>
                  <div className="em-stat-note">À réapprovisionner</div>
                </div>
                <div className="em-stat">
                  <div className="em-stat-label">Ventes du jour</div>
                  <div className="em-stat-value">{ventesDuJour.length}</div>
                  <div className="em-stat-note">Transactions enregistrées</div>
                </div>
                <div className="em-stat">
                  <div className="em-stat-label">Garanties actives</div>
                  <div className="em-stat-value">{garantiesActives.length}</div>
                  <div className="em-stat-note">
                    {garantiesExpirees.length} garantie(s) expirée(s)
                  </div>
                </div>
              </div>

              <div className="em-grid-2">
                <section className="em-card">
                  <div className="em-section-title">
                    <h2>Alertes de stock</h2>
                    <button
                      className="em-link-btn"
                      onClick={() => setOnglet("stock")}
                    >
                      Voir le stock →
                    </button>
                  </div>
                  {stockFaible.length === 0 ? (
                    <div className="em-empty">
                      Aucun produit sous le seuil d'alerte.
                    </div>
                  ) : (
                    <div className="em-table-wrap">
                      <table className="em-table">
                        <thead>
                          <tr>
                            <th>Produit</th>
                            <th>Disponible</th>
                            <th>Seuil</th>
                          </tr>
                        </thead>
                        <tbody>
                          {stockFaible.slice(0, 8).map((produit) => (
                            <tr key={produit.id}>
                              <td>
                                <strong>{produit.nom}</strong>
                                <div className="em-muted">
                                  {produit.categorie || "Sans catégorie"}
                                </div>
                              </td>
                              <td>
                                <span className="em-badge em-badge-danger">
                                  {produit.quantite} {produit.unite}
                                </span>
                              </td>
                              <td>{produit.seuil_alerte}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="em-card">
                  <div className="em-section-title">
                    <h2>Ventes récentes</h2>
                    <button
                      className="em-link-btn"
                      onClick={() => setOnglet("historique")}
                    >
                      Tout voir →
                    </button>
                  </div>
                  {ventes.length === 0 ? (
                    <div className="em-empty">
                      Aucune vente enregistrée pour cet établissement.
                    </div>
                  ) : (
                    <div className="em-table-wrap">
                      <table className="em-table">
                        <thead>
                          <tr>
                            <th>Référence</th>
                            <th>Date</th>
                            <th>Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ventes.slice(0, 8).map((vente) => (
                            <tr key={vente.id}>
                              <td>
                                <strong>{vente.numero_vente}</strong>
                                <div className="em-muted">
                                  {nomClient(
                                    clientsParId.get(vente.client_id || "")
                                  )}
                                </div>
                              </td>
                              <td>{formatDate(vente.date_vente)}</td>
                              <td>
                                {formatMontant(vente.total, vente.devise)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>

              <section className="em-card">
                <h2>Accès rapide</h2>
                <div className="em-actions">
                  <button
                    className="em-btn em-btn-primary"
                    onClick={() => {
                      reinitialiserFormProduit();
                      setOnglet("stock");
                    }}
                  >
                    + Ajouter un produit
                  </button>
                  <button
                    className="em-btn em-btn-dark"
                    onClick={() => {
                      setPanier([]);
                      setOnglet("vente");
                    }}
                  >
                    + Enregistrer une vente
                  </button>
                  <button
                    className="em-btn"
                    onClick={() => setOnglet("garanties")}
                  >
                    + Enregistrer une garantie
                  </button>
                </div>
              </section>
            </>
          )}

          {onglet === "stock" && (
            <>
              <section className="em-card">
                <h2>
                  {produitEnEdition ? "Modifier un produit" : "Ajouter un produit"}
                </h2>
                <form onSubmit={enregistrerProduit}>
                  <div className="em-form-grid">
                    <div className="em-field">
                      <label>Nom du produit *</label>
                      <input
                        required
                        value={formProduit.nom}
                        onChange={(e) =>
                          setFormProduit({ ...formProduit, nom: e.target.value })
                        }
                        placeholder="Ex. Téléviseur Samsung 43 pouces"
                      />
                    </div>
                    <div className="em-field">
                      <label>Catégorie *</label>
                      <select
                        value={formProduit.categorie}
                        onChange={(e) =>
                          setFormProduit({
                            ...formProduit,
                            categorie: e.target.value,
                          })
                        }
                      >
                        {CATEGORIES.map((categorie) => (
                          <option key={categorie}>{categorie}</option>
                        ))}
                      </select>
                    </div>
                    <div className="em-field">
                      <label>Unité</label>
                      <input
                        value={formProduit.unite}
                        onChange={(e) =>
                          setFormProduit({ ...formProduit, unite: e.target.value })
                        }
                        placeholder="pièce"
                        required
                      />
                    </div>
                    <div className="em-field">
                      <label>
                        Quantité initiale {produitEnEdition ? "(inchangée ici)" : "*"}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        disabled={Boolean(produitEnEdition)}
                        value={formProduit.quantite}
                        onChange={(e) =>
                          setFormProduit({
                            ...formProduit,
                            quantite: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="em-field">
                      <label>Seuil d'alerte</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={formProduit.seuil_alerte}
                        onChange={(e) =>
                          setFormProduit({
                            ...formProduit,
                            seuil_alerte: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="em-field">
                      <label>Devise</label>
                      <select
                        value={formProduit.devise}
                        onChange={(e) =>
                          setFormProduit({ ...formProduit, devise: e.target.value })
                        }
                      >
                        {DEVISES.map((devise) => (
                          <option key={devise}>{devise}</option>
                        ))}
                      </select>
                    </div>
                    <div className="em-field">
                      <label>Prix d'achat *</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        required
                        value={formProduit.prix_achat}
                        onChange={(e) =>
                          setFormProduit({
                            ...formProduit,
                            prix_achat: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="em-field">
                      <label>Prix de vente *</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        required
                        value={formProduit.prix_vente}
                        onChange={(e) =>
                          setFormProduit({
                            ...formProduit,
                            prix_vente: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="em-field">
                      <label>Description</label>
                      <input
                        value={formProduit.description}
                        onChange={(e) =>
                          setFormProduit({
                            ...formProduit,
                            description: e.target.value,
                          })
                        }
                        placeholder="Marque, couleur, dimensions…"
                      />
                    </div>
                  </div>
                  <div className="em-form-actions">
                    <button
                      type="submit"
                      className="em-btn em-btn-primary"
                      disabled={enregistrement}
                    >
                      {enregistrement
                        ? "Enregistrement…"
                        : produitEnEdition
                          ? "Enregistrer les modifications"
                          : "Créer le produit"}
                    </button>
                    <button
                      type="button"
                      className="em-btn"
                      onClick={reinitialiserFormProduit}
                    >
                      Effacer le formulaire
                    </button>
                  </div>
                </form>
              </section>

              <section className="em-card">
                <h2>Mouvement de stock</h2>
                <p className="em-muted">
                  Utilise une entrée pour les nouveaux achats et une sortie pour
                  les produits retirés du stock. Les ventes diminuent le stock
                  automatiquement.
                </p>
                <form onSubmit={enregistrerMouvement}>
                  <div className="em-form-grid">
                    <div className="em-field">
                      <label>Produit *</label>
                      <select
                        required
                        value={formMouvement.stock_id}
                        onChange={(e) =>
                          setFormMouvement({
                            ...formMouvement,
                            stock_id: e.target.value,
                          })
                        }
                      >
                        <option value="">Choisir un produit</option>
                        {produits.map((produit) => (
                          <option key={produit.id} value={produit.id}>
                            {produit.nom} — disponible : {produit.quantite}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="em-field">
                      <label>Type de mouvement *</label>
                      <select
                        value={formMouvement.type_mouvement}
                        onChange={(e) =>
                          setFormMouvement({
                            ...formMouvement,
                            type_mouvement: e.target.value,
                          })
                        }
                      >
                        <option value="entree">Entrée de stock</option>
                        <option value="sortie">Sortie de stock</option>
                      </select>
                    </div>
                    <div className="em-field">
                      <label>Quantité *</label>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        required
                        value={formMouvement.quantite}
                        onChange={(e) =>
                          setFormMouvement({
                            ...formMouvement,
                            quantite: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="em-field">
                      <label>Motif</label>
                      <input
                        value={formMouvement.motif}
                        onChange={(e) =>
                          setFormMouvement({
                            ...formMouvement,
                            motif: e.target.value,
                          })
                        }
                        placeholder="Réapprovisionnement, casse…"
                      />
                    </div>
                  </div>
                  <div className="em-form-actions">
                    <button
                      type="submit"
                      className="em-btn em-btn-dark"
                      disabled={enregistrement}
                    >
                      Enregistrer le mouvement
                    </button>
                  </div>
                </form>
              </section>

              <section className="em-card">
                <div className="em-section-title">
                  <h2>Catalogue des produits</h2>
                  <span className="em-badge em-badge-neutral">
                    {produitsFiltres.length} produit(s)
                  </span>
                </div>
                <div className="em-toolbar">
                  <input
                    value={recherche}
                    onChange={(e) => setRecherche(e.target.value)}
                    placeholder="Rechercher un produit…"
                    aria-label="Rechercher un produit"
                  />
                  <select
                    value={filtreCategorie}
                    onChange={(e) => setFiltreCategorie(e.target.value)}
                    aria-label="Filtrer par catégorie"
                  >
                    <option value="Toutes">Toutes les catégories</option>
                    {CATEGORIES.map((categorie) => (
                      <option key={categorie}>{categorie}</option>
                    ))}
                  </select>
                  <select
                    value={filtreDevise}
                    onChange={(e) => setFiltreDevise(e.target.value)}
                    aria-label="Filtrer par devise"
                  >
                    <option value="Toutes">Toutes les devises</option>
                    {DEVISES.map((devise) => (
                      <option key={devise}>{devise}</option>
                    ))}
                  </select>
                </div>
                {produitsFiltres.length === 0 ? (
                  <div className="em-empty">Aucun produit trouvé.</div>
                ) : (
                  <div className="em-table-wrap">
                    <table className="em-table">
                      <thead>
                        <tr>
                          <th>Produit</th>
                          <th>Catégorie</th>
                          <th>Quantité</th>
                          <th>Prix d'achat</th>
                          <th>Prix de vente</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {produitsFiltres.map((produit) => (
                          <tr key={produit.id}>
                            <td>
                              <strong>{produit.nom}</strong>
                              <div className="em-muted">{produit.unite}</div>
                            </td>
                            <td>{produit.categorie || "—"}</td>
                            <td>
                              <span
                                className={
                                  nombre(produit.quantite) <=
                                  nombre(produit.seuil_alerte)
                                    ? "em-badge em-badge-danger"
                                    : "em-badge em-badge-ok"
                                }
                              >
                                {produit.quantite}
                              </span>
                            </td>
                            <td>{formatMontant(produit.prix_achat, produit.devise)}</td>
                            <td>{formatMontant(produit.prix_vente, produit.devise)}</td>
                            <td>
                              <div className="em-inline">
                                <button
                                  className="em-btn"
                                  onClick={() => editerProduit(produit)}
                                >
                                  Modifier
                                </button>
                                <button
                                  className="em-btn em-btn-danger"
                                  onClick={() => void desactiverProduit(produit)}
                                >
                                  Désactiver
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {onglet === "vente" && (
            <>
              <section className="em-card">
                <h2>Nouvelle vente</h2>
                <form onSubmit={enregistrerVente}>
                  <div className="em-form-grid">
                    <div className="em-field">
                      <label>Client</label>
                      <select
                        value={clientVenteId}
                        onChange={(e) => setClientVenteId(e.target.value)}
                      >
                        <option value="">Client de passage</option>
                        {clients.map((client) => (
                          <option key={client.id} value={client.id}>
                            {nomClient(client)}
                            {client.telephone ? ` — ${client.telephone}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="em-field">
                      <label>Devise de vente *</label>
                      <select
                        value={deviseVente}
                        onChange={(e) => {
                          const devise = e.target.value;
                          setDeviseVente(devise);
                          setPanier((ancien) =>
                            ancien.filter((ligne) => ligne.devise === devise)
                          );
                        }}
                      >
                        {DEVISES.map((devise) => (
                          <option key={devise}>{devise}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="em-divider" />

                  <h3 style={{ marginTop: 20 }}>Ajouter des articles</h3>
                  <div className="em-form-grid">
                    <div className="em-field">
                      <label>Produit *</label>
                      <select
                        value={produitVenteId}
                        onChange={(e) => setProduitVenteId(e.target.value)}
                      >
                        <option value="">Choisir un produit</option>
                        {produits
                          .filter(
                            (produit) =>
                              produit.devise === deviseVente &&
                              nombre(produit.quantite) > 0
                          )
                          .map((produit) => (
                            <option key={produit.id} value={produit.id}>
                              {produit.nom} — stock {produit.quantite} —{" "}
                              {formatMontant(produit.prix_vente, produit.devise)}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div className="em-field">
                      <label>Quantité *</label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={quantiteVente}
                        onChange={(e) => setQuantiteVente(e.target.value)}
                      />
                    </div>
                    <div className="em-field">
                      <label>&nbsp;</label>
                      <button
                        type="button"
                        className="em-btn em-btn-dark"
                        onClick={ajouterAuPanier}
                      >
                        + Ajouter au panier
                      </button>
                    </div>
                  </div>

                  <div style={{ marginTop: 22 }}>
                    <h3>Articles de la vente</h3>
                    {panier.length === 0 ? (
                      <div className="em-empty">
                        Le panier est vide. Ajoute les produits à vendre.
                      </div>
                    ) : (
                      <div className="em-table-wrap">
                        <table className="em-table">
                          <thead>
                            <tr>
                              <th>Produit</th>
                              <th>Prix unitaire</th>
                              <th>Quantité</th>
                              <th>Total</th>
                              <th>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {panier.map((ligne) => (
                              <tr key={ligne.stock_id}>
                                <td>
                                  <strong>{ligne.nom}</strong>
                                  <div className="em-muted">{ligne.unite}</div>
                                </td>
                                <td>
                                  {formatMontant(ligne.prix_unitaire, ligne.devise)}
                                </td>
                                <td>
                                  <input
                                    aria-label={`Quantité de ${ligne.nom}`}
                                    type="number"
                                    min="1"
                                    step="1"
                                    value={ligne.quantite}
                                    style={{
                                      width: 80,
                                      padding: 7,
                                      border: "1px solid #d4d4d8",
                                      borderRadius: 7,
                                    }}
                                    onChange={(e) =>
                                      changerQuantitePanier(
                                        ligne.stock_id,
                                        nombre(e.target.value)
                                      )
                                    }
                                  />
                                </td>
                                <td>
                                  <strong>
                                    {formatMontant(
                                      ligne.quantite * ligne.prix_unitaire,
                                      ligne.devise
                                    )}
                                  </strong>
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    className="em-btn em-btn-danger"
                                    onClick={() => retirerDuPanier(ligne.stock_id)}
                                  >
                                    Retirer
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="em-grid-2" style={{ marginTop: 20 }}>
                    <div>
                      <h3>Paiement</h3>
                      <div className="em-form-grid">
                        <div className="em-field">
                          <label>Remise ({deviseVente})</label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={remise}
                            onChange={(e) => setRemise(e.target.value)}
                          />
                        </div>
                        <div className="em-field">
                          <label>Montant payé ({deviseVente})</label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={montantPaye}
                            onChange={(e) => setMontantPaye(e.target.value)}
                          />
                        </div>
                        <div className="em-field">
                          <label>Mode de paiement</label>
                          <select
                            value={modePaiement}
                            onChange={(e) => setModePaiement(e.target.value)}
                          >
                            <option value="especes">Espèces</option>
                            <option value="mobile_money">Mobile Money</option>
                            <option value="banque">Banque</option>
                            <option value="carte">Carte</option>
                            <option value="virement">Virement</option>
                            <option value="autre">Autre</option>
                          </select>
                        </div>
                        <div className="em-field">
                          <label>Référence de paiement</label>
                          <input
                            value={referencePaiement}
                            onChange={(e) =>
                              setReferencePaiement(e.target.value)
                            }
                            placeholder="Référence Mobile Money…"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="em-total-box">
                      <div className="em-total-line">
                        <span>Sous-total</span>
                        <strong>{formatMontant(totalPanier, deviseVente)}</strong>
                      </div>
                      <div className="em-total-line">
                        <span>Remise</span>
                        <strong>{formatMontant(remiseValeur, deviseVente)}</strong>
                      </div>
                      <div className="em-total-line em-total-main">
                        <span>Total à payer</span>
                        <span>
                          {formatMontant(totalApresRemise, deviseVente)}
                        </span>
                      </div>
                      <div className="em-total-line">
                        <span>Montant payé</span>
                        <strong>{formatMontant(paiementValeur, deviseVente)}</strong>
                      </div>
                      <div className="em-total-line">
                        <span>Reste à payer</span>
                        <strong style={{ color: resteAPayer > 0 ? "#b91c1c" : "#15803d" }}>
                          {formatMontant(resteAPayer, deviseVente)}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="em-form-actions">
                    <button
                      type="submit"
                      className="em-btn em-btn-primary"
                      disabled={enregistrement || panier.length === 0}
                    >
                      {enregistrement ? "Enregistrement…" : "Confirmer la vente"}
                    </button>
                    <button
                      type="button"
                      className="em-btn"
                      onClick={() => {
                        setPanier([]);
                        setRemise("0");
                        setMontantPaye("0");
                        setErreur("");
                      }}
                    >
                      Vider le panier
                    </button>
                  </div>
                </form>
              </section>
            </>
          )}

          {onglet === "historique" && (
            <>
              <section className="em-card">
                <div className="em-section-title">
                  <h2>Historique des ventes</h2>
                  <span className="em-badge em-badge-neutral">
                    {ventes.length} vente(s) chargée(s)
                  </span>
                </div>
                <div className="em-toolbar">
                  <input
                    placeholder="Rechercher une vente ou une facture…"
                    value={recherche}
                    onChange={(e) => setRecherche(e.target.value)}
                  />
                </div>
                {ventes.filter((vente) => {
                  const terme = recherche.toLowerCase().trim();
                  return (
                    !terme ||
                    vente.numero_vente.toLowerCase().includes(terme) ||
                    vente.numero_facture.toLowerCase().includes(terme) ||
                    nomClient(
                      clientsParId.get(vente.client_id || "")
                    ).toLowerCase().includes(terme)
                  );
                }).length === 0 ? (
                  <div className="em-empty">Aucune vente correspondante.</div>
                ) : (
                  <div className="em-table-wrap">
                    <table className="em-table">
                      <thead>
                        <tr>
                          <th>Vente / Facture</th>
                          <th>Date</th>
                          <th>Client</th>
                          <th>Total</th>
                          <th>Payé</th>
                          <th>Reste</th>
                          <th>Statut</th>
                          <th>Facture</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ventes
                          .filter((vente) => {
                            const terme = recherche.toLowerCase().trim();
                            return (
                              !terme ||
                              vente.numero_vente.toLowerCase().includes(terme) ||
                              vente.numero_facture.toLowerCase().includes(terme) ||
                              nomClient(
                                clientsParId.get(vente.client_id || "")
                              ).toLowerCase().includes(terme)
                            );
                          })
                          .map((vente) => (
                            <tr key={vente.id}>
                              <td>
                                <strong>{vente.numero_vente}</strong>
                                <div className="em-muted">
                                  {vente.numero_facture}
                                </div>
                              </td>
                              <td>{formatDate(vente.date_vente)}</td>
                              <td>
                                {nomClient(
                                  clientsParId.get(vente.client_id || "")
                                )}
                              </td>
                              <td>{formatMontant(vente.total, vente.devise)}</td>
                              <td>
                                {formatMontant(vente.montant_paye, vente.devise)}
                              </td>
                              <td>
                                {formatMontant(vente.reste_a_payer, vente.devise)}
                              </td>
                              <td>
                                <span
                                  className={
                                    nombre(vente.reste_a_payer) <= 0
                                      ? "em-badge em-badge-ok"
                                      : "em-badge em-badge-warning"
                                  }
                                >
                                  {vente.statut}
                                </span>
                              </td>
                              <td>
                                <button
                                  className="em-btn"
                                  onClick={() => void imprimerFacture(vente)}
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
              </section>
            </>
          )}

          {onglet === "garanties" && (
            <>
              <section className="em-card">
                <h2>Enregistrer une garantie</h2>
                <p className="em-muted">
                  Enregistre les informations de garantie du produit vendu. La
                  date d'expiration est calculée par la base de données.
                </p>
                <form onSubmit={enregistrerGarantie}>
                  <div className="em-form-grid">
                    <div className="em-field">
                      <label>Produit *</label>
                      <input
                        required
                        value={formGarantie.nom_produit}
                        onChange={(e) =>
                          setFormGarantie({
                            ...formGarantie,
                            nom_produit: e.target.value,
                          })
                        }
                        placeholder="Ex. Téléviseur Samsung 43 pouces"
                      />
                    </div>
                    <div className="em-field">
                      <label>Marque</label>
                      <input
                        value={formGarantie.marque}
                        onChange={(e) =>
                          setFormGarantie({
                            ...formGarantie,
                            marque: e.target.value,
                          })
                        }
                        placeholder="Samsung, LG, Sony…"
                      />
                    </div>
                    <div className="em-field">
                      <label>Modèle</label>
                      <input
                        value={formGarantie.modele}
                        onChange={(e) =>
                          setFormGarantie({
                            ...formGarantie,
                            modele: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="em-field">
                      <label>Numéro de série</label>
                      <input
                        value={formGarantie.numero_serie}
                        onChange={(e) =>
                          setFormGarantie({
                            ...formGarantie,
                            numero_serie: e.target.value,
                          })
                        }
                        placeholder="Numéro figurant sur l'appareil"
                      />
                    </div>
                    <div className="em-field">
                      <label>Date d'achat *</label>
                      <input
                        type="date"
                        required
                        value={formGarantie.date_achat}
                        onChange={(e) =>
                          setFormGarantie({
                            ...formGarantie,
                            date_achat: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="em-field">
                      <label>Durée de garantie (mois) *</label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        required
                        value={formGarantie.duree_garantie_mois}
                        onChange={(e) =>
                          setFormGarantie({
                            ...formGarantie,
                            duree_garantie_mois: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="em-field">
                      <label>Client</label>
                      <select
                        value={garantieClientId}
                        onChange={(e) => setGarantieClientId(e.target.value)}
                      >
                        <option value="">Client non renseigné</option>
                        {clients.map((client) => (
                          <option key={client.id} value={client.id}>
                            {nomClient(client)}
                            {client.telephone ? ` — ${client.telephone}` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="em-field">
                      <label>Vente associée (facultatif)</label>
                      <select
                        value={garantieVenteId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setGarantieVenteId(id);
                          const vente = ventes.find((item) => item.id === id);
                          if (vente?.client_id) {
                            setGarantieClientId(vente.client_id);
                          }
                        }}
                      >
                        <option value="">Aucune vente sélectionnée</option>
                        {ventes.map((vente) => (
                          <option key={vente.id} value={vente.id}>
                            {vente.numero_vente} — {formatDate(vente.date_vente)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="em-field">
                      <label>Produit du stock (facultatif)</label>
                      <select
                        value={garantieProduitId}
                        onChange={(e) => {
                          const id = e.target.value;
                          setGarantieProduitId(id);
                          const produit = produits.find((item) => item.id === id);
                          if (produit) {
                            setFormGarantie((ancien) => ({
                              ...ancien,
                              nom_produit: produit.nom,
                            }));
                          }
                        }}
                      >
                        <option value="">Choisir dans le stock</option>
                        {produits.map((produit) => (
                          <option key={produit.id} value={produit.id}>
                            {produit.nom}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="em-field" style={{ gridColumn: "1 / -1" }}>
                      <label>Remarques / conditions</label>
                      <textarea
                        value={formGarantie.notes}
                        onChange={(e) =>
                          setFormGarantie({
                            ...formGarantie,
                            notes: e.target.value,
                          })
                        }
                        placeholder="Conditions particulières, accessoires, état du produit…"
                      />
                    </div>
                  </div>
                  <div className="em-form-actions">
                    <button
                      type="submit"
                      className="em-btn em-btn-primary"
                      disabled={enregistrement}
                    >
                      {enregistrement
                        ? "Enregistrement…"
                        : "Enregistrer la garantie"}
                    </button>
                  </div>
                </form>
              </section>

              <section className="em-card">
                <div className="em-section-title">
                  <h2>Registre des garanties</h2>
                  <span className="em-badge em-badge-neutral">
                    {garanties.length} garantie(s)
                  </span>
                </div>
                {garanties.length === 0 ? (
                  <div className="em-empty">
                    Aucune garantie enregistrée.
                  </div>
                ) : (
                  <div className="em-table-wrap">
                    <table className="em-table">
                      <thead>
                        <tr>
                          <th>Produit</th>
                          <th>Marque / modèle</th>
                          <th>Client</th>
                          <th>Date d'achat</th>
                          <th>Expiration</th>
                          <th>Statut</th>
                          <th>Certificat</th>
                        </tr>
                      </thead>
                      <tbody>
                        {garanties.map((garantie) => {
                          const expiree =
                            garantie.date_expiration < dateLocale() ||
                            garantie.statut === "expiree";

                          return (
                            <tr key={garantie.id}>
                              <td>
                                <strong>{garantie.nom_produit}</strong>
                                <div className="em-muted">
                                  Série : {garantie.numero_serie || "—"}
                                </div>
                              </td>
                              <td>
                                {garantie.marque || "—"}
                                <div className="em-muted">
                                  {garantie.modele || "—"}
                                </div>
                              </td>
                              <td>
                                {nomClient(
                                  clientsParId.get(garantie.client_id || "")
                                )}
                              </td>
                              <td>{formatDate(garantie.date_achat)}</td>
                              <td>{formatDate(garantie.date_expiration)}</td>
                              <td>
                                <span
                                  className={
                                    expiree
                                      ? "em-badge em-badge-danger"
                                      : "em-badge em-badge-ok"
                                  }
                                >
                                  {expiree ? "Expirée" : "Active"}
                                </span>
                              </td>
                              <td>
                                <button
                                  className="em-btn"
                                  onClick={() => imprimerGarantie(garantie)}
                                >
                                  Imprimer
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}

      <footer className="em-footer">
        JM GESTION · Module Électroménager & Mobilier
      </footer>
    </div>
  );
}
