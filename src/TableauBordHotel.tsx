
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

type Chambre = {
  id: string;
  statut: string;
};

type Sejour = {
  id: string;
  date_arrivee: string;
  date_depart_prevue: string;
  statut: string;
};

type Paiement = {
  id: string;
  montant: number;
  devise: string;
  date_paiement: string;
};

type Depense = {
  id: string;
  montant: number;
  devise: string;
  date_depense: string;
};

type Produit = {
  id: string;
  nom: string;
  quantite: number;
  seuil_alerte: number;
  unite: string;
};

const rouge = "#c62828";
const noir = "#171717";
const gris = "#6b7280";
const bordure = "#e5e7eb";

function dateAujourdhui() {
  const maintenant = new Date();
  const decalage = maintenant.getTimezoneOffset() * 60000;
  return new Date(maintenant.getTime() - decalage)
    .toISOString()
    .slice(0, 10);
}

function deviseValide(devise: string) {
  return devise?.toUpperCase() === "USD" ? "USD" : "CDF";
}

function formaterMontant(valeur: number, devise: string) {
  return (
    new Intl.NumberFormat("fr-FR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(valeur) || 0) +
    " " +
    deviseValide(devise)
  );
}

export default function TableauBordHotel({
  establishmentId,
  onBack,
}: Props) {
  const [chambres, setChambres] = useState<Chambre[]>([]);
  const [sejours, setSejours] = useState<Sejour[]>([]);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [depenses, setDepenses] = useState<Depense[]>([]);
  const [produits, setProduits] = useState<Produit[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [actualisation, setActualisation] = useState("");

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Identifiant de l’établissement introuvable.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [
        rChambres,
        rSejours,
        rPaiements,
        rDepenses,
        rStock,
      ] = await Promise.all([
        supabase
          .from("chambres")
          .select("id,statut")
          .eq("etablissement_id", establishmentId)
          .eq("actif", true),

        supabase
          .from("hotel_sejours")
          .select(
            "id,date_arrivee,date_depart_prevue,statut"
          )
          .eq("etablissement_id", establishmentId),

        supabase
          .from("hotel_paiements")
          .select("id,montant,devise,date_paiement")
          .eq("etablissement_id", establishmentId),

        supabase
          .from("depenses")
          .select("id,montant,devise,date_depense")
          .eq("etablissement_id", establishmentId),

        supabase
          .from("stock")
          .select("id,nom,quantite,seuil_alerte,unite")
          .eq("etablissement_id", establishmentId)
          .eq("actif", true),
      ]);

      const resultats = [
        rChambres,
        rSejours,
        rPaiements,
        rDepenses,
        rStock,
      ];

      const resultatEnErreur = resultats.find((r) => r.error);
      if (resultatEnErreur?.error) {
        throw new Error(resultatEnErreur.error.message);
      }

      setChambres((rChambres.data ?? []) as Chambre[]);
      setSejours((rSejours.data ?? []) as Sejour[]);
      setPaiements((rPaiements.data ?? []) as Paiement[]);
      setDepenses((rDepenses.data ?? []) as Depense[]);
      setProduits((rStock.data ?? []) as Produit[]);
      setActualisation(new Date().toLocaleString("fr-FR"));
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger le tableau de bord."
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const aujourdHui = dateAujourdhui();
  const debutJour = new Date(`${aujourdHui}T00:00:00`).getTime();
  const finJour = new Date(`${aujourdHui}T23:59:59.999`).getTime();
  const debutMois = new Date(`${aujourdHui.slice(0, 7)}-01T00:00:00`).getTime();

  const dateDansMois = (valeur: string) => {
    const temps = new Date(valeur).getTime();
    return Number.isFinite(temps) && temps >= debutMois && temps <= finJour;
  };

  const dateDansJour = (valeur: string) => {
    const temps = new Date(valeur).getTime();
    return Number.isFinite(temps) && temps >= debutJour && temps <= finJour;
  };

  const compterStatutChambre = (statut: string) =>
    chambres.filter(
      (c) => c.statut?.toLowerCase() === statut.toLowerCase()
    ).length;

  const chambresOccupees = compterStatutChambre("occupee");
  const chambresReservees = compterStatutChambre("reservee");
  const chambresLibres = compterStatutChambre("libre");
  const chambresMaintenance = compterStatutChambre("maintenance");

  const sejoursEnCours = sejours.filter(
    (s) => s.statut === "en_cours"
  );

  const reservationsEnAttente = sejours.filter(
    (s) => s.statut === "en_attente"
  );

  const arriveesDuJour = sejours.filter(
    (s) =>
      dateDansJour(s.date_arrivee) &&
      ["en_attente", "en_cours"].includes(s.statut)
  );

  const departsDuJour = sejours.filter(
    (s) =>
      dateDansJour(s.date_depart_prevue) &&
      ["en_attente", "en_cours"].includes(s.statut)
  );

  const paiementsDuMois = paiements.filter((p) =>
    dateDansMois(p.date_paiement)
  );

  const depensesDuMois = depenses.filter((d) =>
    dateDansMois(d.date_depense)
  );

  const sommeDevise = (
    lignes: { montant: number; devise: string }[],
    devise: "CDF" | "USD"
  ) =>
    lignes
      .filter((ligne) => deviseValide(ligne.devise) === devise)
      .reduce((total, ligne) => total + Number(ligne.montant || 0), 0);

  const recettesCDF = sommeDevise(paiementsDuMois, "CDF");
  const recettesUSD = sommeDevise(paiementsDuMois, "USD");
  const depensesCDF = sommeDevise(depensesDuMois, "CDF");
  const depensesUSD = sommeDevise(depensesDuMois, "USD");

  const soldeCDF = recettesCDF - depensesCDF;
  const soldeUSD = recettesUSD - depensesUSD;

  const stockFaible = produits.filter(
    (p) => Number(p.quantite) <= Number(p.seuil_alerte)
  );

  const styles: Record<string, React.CSSProperties> = {
    page: {
      padding: 22,
      minHeight: "100%",
      background: "#f7f7f8",
      color: noir,
      fontFamily: "Arial, sans-serif",
    },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 12,
      flexWrap: "wrap",
      marginBottom: 22,
    },
    titre: { margin: 0, fontSize: 26, fontWeight: 800 },
    sousTitre: { color: gris, fontSize: 13, marginTop: 7 },
    bouton: {
      border: `1px solid ${bordure}`,
      borderRadius: 9,
      background: "#fff",
      padding: "10px 14px",
      color: noir,
      fontWeight: 700,
      cursor: "pointer",
    },
    boutonRouge: {
      border: `1px solid ${rouge}`,
      borderRadius: 9,
      background: rouge,
      color: "#fff",
      padding: "10px 14px",
      fontWeight: 700,
      cursor: "pointer",
    },
    grille: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
      gap: 14,
      marginBottom: 22,
    },
    carte: {
      background: "#fff",
      border: `1px solid ${bordure}`,
      borderRadius: 13,
      padding: 17,
      minWidth: 0,
    },
    etiquette: {
      color: gris,
      fontSize: 12,
      fontWeight: 700,
      marginBottom: 10,
    },
    valeur: {
      color: noir,
      fontSize: 25,
      fontWeight: 800,
      overflowWrap: "anywhere",
    },
    detail: { color: gris, fontSize: 12, marginTop: 8 },
    panneau: {
      background: "#fff",
      border: `1px solid ${bordure}`,
      borderRadius: 13,
      padding: 18,
      marginBottom: 20,
    },
    titreSection: { margin: "0 0 15px", fontSize: 17, fontWeight: 800 },
    ligne: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      padding: "12px 0",
      borderBottom: `1px solid ${bordure}`,
    },
    badge: {
      display: "inline-block",
      padding: "5px 9px",
      borderRadius: 20,
      background: "#fff0f0",
      color: rouge,
      fontSize: 12,
      fontWeight: 700,
    },
  };

  const carte = (
    titre: string,
    valeur: string,
    detail: string,
    accent = noir
  ) => (
    <div style={styles.carte} key={titre}>
      <div style={styles.etiquette}>{titre}</div>
      <div style={{ ...styles.valeur, color: accent }}>{valeur}</div>
      <div style={styles.detail}>{detail}</div>
    </div>
  );

  if (chargement && chambres.length === 0 && sejours.length === 0) {
    return (
      <div style={styles.page}>
        <p>Chargement du tableau de bord hôtelier…</p>
      </div>
    );
  }

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.titre}>Tableau de bord hôtelier</h1>
          <div style={styles.sousTitre}>
            JM GESTION · Vue générale de votre établissement
          </div>
          {actualisation && (
            <div style={styles.detail}>
              Actualisé le {actualisation}
            </div>
          )}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {onBack && (
            <button style={styles.bouton} onClick={onBack}>
              ← Retour
            </button>
          )}
          <button
            style={styles.boutonRouge}
            onClick={() => void chargerDonnees()}
            disabled={chargement}
          >
            {chargement ? "Chargement…" : "↻ Actualiser"}
          </button>
        </div>
      </header>

      {erreur && (
        <div
          role="alert"
          style={{
            ...styles.panneau,
            color: rouge,
            borderColor: "#efb0b0",
          }}
        >
          <strong>Erreur de chargement :</strong> {erreur}
          <p style={styles.detail}>
            Vérifie les autorisations de lecture Supabase et l’identifiant
            de l’établissement. Ne désactive pas la sécurité RLS.
          </p>
        </div>
      )}

      <h2 style={styles.titreSection}>Occupation des chambres</h2>
      <section style={styles.grille}>
        {carte("Total chambres actives", String(chambres.length), "Chambres enregistrées")}
        {carte("Chambres libres", String(chambresLibres), "Disponibles", "#187444")}
        {carte("Chambres occupées", String(chambresOccupees), "Occupation actuelle", rouge)}
        {carte("Chambres réservées", String(chambresReservees), "Réservations enregistrées")}
        {carte("En maintenance", String(chambresMaintenance), "Hors disponibilité")}
      </section>

      <h2 style={styles.titreSection}>Finances du mois</h2>
      <section style={styles.grille}>
        {carte("Recettes encaissées", formaterMontant(recettesCDF, "CDF"), "Paiements du mois en CDF", "#187444")}
        {carte("Recettes encaissées", formaterMontant(recettesUSD, "USD"), "Paiements du mois en USD", "#187444")}
        {carte("Dépenses", formaterMontant(depensesCDF, "CDF"), "Dépenses du mois en CDF", rouge)}
        {carte("Dépenses", formaterMontant(depensesUSD, "USD"), "Dépenses du mois en USD", rouge)}
        {carte("Solde recettes − dépenses", formaterMontant(soldeCDF, "CDF"), "Solde du mois en CDF", soldeCDF < 0 ? rouge : noir)}
        {carte("Solde recettes − dépenses", formaterMontant(soldeUSD, "USD"), "Solde du mois en USD", soldeUSD < 0 ? rouge : noir)}
      </section>

      <section style={styles.panneau}>
        <h2 style={styles.titreSection}>Séjours et réservations</h2>
        <div style={styles.grille}>
          {carte("Séjours en cours", String(sejoursEnCours.length), "Clients actuellement enregistrés")}
          {carte("Réservations en attente", String(reservationsEnAttente.length), "Séjours à venir ou en attente")}
          {carte("Arrivées du jour", String(arriveesDuJour.length), "Selon la date d’arrivée")}
          {carte("Départs prévus aujourd’hui", String(departsDuJour.length), "Selon la date de départ prévue")}
        </div>
      </section>

      <section style={styles.panneau}>
        <h2 style={styles.titreSection}>Alertes de stock</h2>
        {stockFaible.length === 0 ? (
          <p style={{ color: "#187444" }}>
            Aucun produit n’est sous son seuil d’alerte.
          </p>
        ) : (
          <>
            <p style={{ color: gris, fontSize: 13 }}>
              {stockFaible.length} produit(s) nécessitent une vérification.
            </p>
            {stockFaible.slice(0, 10).map((produit) => (
              <div style={styles.ligne} key={produit.id}>
                <div>
                  <strong>{produit.nom}</strong>
                  <div style={styles.detail}>
                    Seuil : {produit.seuil_alerte} {produit.unite}
                  </div>
                </div>
                <span style={styles.badge}>
                  {produit.quantite} {produit.unite}
                </span>
              </div>
            ))}
            {stockFaible.length > 10 && (
              <p style={styles.detail}>
                10 premiers produits affichés sur {stockFaible.length}.
              </p>
            )}
          </>
        )}
      </section>

      <footer style={styles.detail}>
        JM GESTION · Les recettes correspondent aux paiements enregistrés.
        Les montants CDF et USD sont présentés séparément. Le solde affiché
        n’est pas nécessairement le bénéfice comptable complet.
      </footer>
    </main>
  );
}
