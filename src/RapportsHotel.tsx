
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Props = {
  establishmentId: string;
  onBack: () => void;
};

type Chambre = {
  id: string;
  numero: string;
  nom: string | null;
  statut: string;
  devise: string;
};

type Sejour = {
  id: string;
  chambre_id: string;
  date_arrivee: string;
  date_depart_prevue: string;
  date_depart_reelle: string | null;
  nombre_nuits: number;
  montant_total: number;
  montant_paye: number;
  devise: string;
  statut: string;
};

type Paiement = {
  id: string;
  sejour_id: string;
  montant: number;
  devise: string;
  date_paiement: string;
  mode_paiement: string;
};

type Depense = {
  id: string;
  libelle: string;
  categorie: string | null;
  montant: number;
  devise: string;
  date_depense: string;
};

type Produit = {
  id: string;
  nom: string;
  quantite: number;
  seuil_alerte: number;
  prix_achat: number;
  devise: string;
  actif: boolean;
};

type Mouvement = {
  id: string;
  stock_id: string;
  type_mouvement: string;
  quantite: number;
  created_at: string;
};

const rouge = "#c62828";
const noir = "#171717";
const gris = "#666666";
const bordure = "#e5e5e5";

const deviseValide = (devise: string) =>
  devise?.toUpperCase() === "USD" ? "USD" : "CDF";

const montant = (valeur: number, devise: string) =>
  new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(valeur) || 0) + " " + deviseValide(devise);

const dateLocale = (valeur?: string | null) => {
  if (!valeur) return "—";
  const date = new Date(valeur);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("fr-FR");
};

const debutDuJour = (date: string) => `${date}T00:00:00`;
const finDuJour = (date: string) => `${date}T23:59:59.999`;

function aujourdHui() {
  const maintenant = new Date();
  const decalage = maintenant.getTimezoneOffset() * 60000;
  return new Date(maintenant.getTime() - decalage)
    .toISOString()
    .slice(0, 10);
}

function premierJourMois() {
  return `${aujourdHui().slice(0, 7)}-01`;
}

export default function RapportsHotel({
  establishmentId,
  onBack,
}: Props) {
  const [debut, setDebut] = useState(premierJourMois());
  const [fin, setFin] = useState(aujourdHui());

  const [chambres, setChambres] = useState<Chambre[]>([]);
  const [sejours, setSejours] = useState<Sejour[]>([]);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [depenses, setDepenses] = useState<Depense[]>([]);
  const [produits, setProduits] = useState<Produit[]>([]);
  const [mouvements, setMouvements] = useState<Mouvement[]>([]);

  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [actualiseLe, setActualiseLe] = useState("");

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Identifiant de l’établissement manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [
        resultatChambres,
        resultatSejours,
        resultatPaiements,
        resultatDepenses,
        resultatProduits,
        resultatMouvements,
      ] = await Promise.all([
        supabase
          .from("chambres")
          .select(
            "id,numero,nom,statut,devise"
          )
          .eq("etablissement_id", establishmentId)
          .eq("actif", true),

        supabase
          .from("hotel_sejours")
          .select(
            "id,chambre_id,date_arrivee,date_depart_prevue,date_depart_reelle,nombre_nuits,montant_total,montant_paye,devise,statut"
          )
          .eq("etablissement_id", establishmentId),

        supabase
          .from("hotel_paiements")
          .select(
            "id,sejour_id,montant,devise,date_paiement,mode_paiement"
          )
          .eq("etablissement_id", establishmentId),

        supabase
          .from("depenses")
          .select(
            "id,libelle,categorie,montant,devise,date_depense"
          )
          .eq("etablissement_id", establishmentId),

        supabase
          .from("stock")
          .select(
            "id,nom,quantite,seuil_alerte,prix_achat,devise,actif"
          )
          .eq("etablissement_id", establishmentId)
          .eq("actif", true),

        supabase
          .from("mouvements_stock")
          .select(
            "id,stock_id,type_mouvement,quantite,created_at"
          )
          .eq("etablissement_id", establishmentId),
      ]);

      const resultats = [
        resultatChambres,
        resultatSejours,
        resultatPaiements,
        resultatDepenses,
        resultatProduits,
        resultatMouvements,
      ];

      const erreurResultat = resultats.find((resultat) => resultat.error);

      if (erreurResultat?.error) {
        throw new Error(erreurResultat.error.message);
      }

      setChambres((resultatChambres.data ?? []) as Chambre[]);
      setSejours((resultatSejours.data ?? []) as Sejour[]);
      setPaiements((resultatPaiements.data ?? []) as Paiement[]);
      setDepenses((resultatDepenses.data ?? []) as Depense[]);
      setProduits((resultatProduits.data ?? []) as Produit[]);
      setMouvements((resultatMouvements.data ?? []) as Mouvement[]);
      setActualiseLe(new Date().toLocaleString("fr-FR"));
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les rapports."
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const dateDebut = debut ? new Date(debutDuJour(debut)).getTime() : 0;
  const dateFin = fin ? new Date(finDuJour(fin)).getTime() : Infinity;

  const dansPeriode = (valeur: string) => {
    const temps = new Date(valeur).getTime();
    return Number.isFinite(temps) && temps >= dateDebut && temps <= dateFin;
  };

  const sejoursPeriode = useMemo(
    () => sejours.filter((s) => dansPeriode(s.date_arrivee)),
    [sejours, debut, fin]
  );

  const paiementsPeriode = useMemo(
    () => paiements.filter((p) => dansPeriode(p.date_paiement)),
    [paiements, debut, fin]
  );

  const depensesPeriode = useMemo(
    () => depenses.filter((d) => dansPeriode(d.date_depense)),
    [depenses, debut, fin]
  );

  const totalParDevise = (
    lignes: { montant: number; devise: string }[]
  ) => ({
    CDF: lignes
      .filter((ligne) => deviseValide(ligne.devise) === "CDF")
      .reduce((total, ligne) => total + Number(ligne.montant || 0), 0),
    USD: lignes
      .filter((ligne) => deviseValide(ligne.devise) === "USD")
      .reduce((total, ligne) => total + Number(ligne.montant || 0), 0),
  });

  const recettes = totalParDevise(paiementsPeriode);
  const depensesTotales = totalParDevise(depensesPeriode);

  const solde = {
    CDF: recettes.CDF - depensesTotales.CDF,
    USD: recettes.USD - depensesTotales.USD,
  };

  const reservations = sejoursPeriode.filter(
    (s) => s.statut === "en_attente"
  ).length;

  const sejoursEnCours = sejours.filter(
    (s) => s.statut === "en_cours"
  ).length;

  const sejoursTermines = sejoursPeriode.filter(
    (s) => s.statut === "termine"
  ).length;

  const chambresOccupees = chambres.filter(
    (c) => c.statut?.toLowerCase() === "occupee"
  ).length;

  const chambresReservees = chambres.filter(
    (c) => c.statut?.toLowerCase() === "reservee"
  ).length;

  const chambresMaintenance = chambres.filter(
    (c) => c.statut?.toLowerCase() === "maintenance"
  ).length;

  const chambresLibres = chambres.filter(
    (c) => c.statut?.toLowerCase() === "libre"
  ).length;


  const montantSejours = totalParDevise(
    sejoursPeriode.map((s) => ({
      montant: Number(s.montant_total || 0),
      devise: s.devise,
    }))
  );

  const resteAPayer = totalParDevise(
    sejours
      .filter((s) => !["annule"].includes(s.statut))
      .map((s) => ({
        montant: Math.max(
          0,
          Number(s.montant_total || 0) - Number(s.montant_paye || 0)
        ),
        devise: s.devise,
      }))
  );

  const stockFaible = produits.filter(
    (p) => Number(p.quantite) <= Number(p.seuil_alerte)
  );

  const valeurStock = totalParDevise(
    produits.map((p) => ({
      montant: Number(p.quantite || 0) * Number(p.prix_achat || 0),
      devise: p.devise,
    }))
  );

  const mouvementsPeriode = mouvements.filter((m) =>
    dansPeriode(m.created_at)
  );

  const categoriesDepenses = useMemo(() => {
    const groupes: Record<string, { CDF: number; USD: number }> = {};

    depensesPeriode.forEach((d) => {
      const categorie = d.categorie?.trim() || "Sans catégorie";
      const devise = deviseValide(d.devise);
      if (!groupes[categorie]) groupes[categorie] = { CDF: 0, USD: 0 };
      groupes[categorie][devise] += Number(d.montant || 0);
    });

    return Object.entries(groupes).sort(
      (a, b) =>
        b[1].CDF + b[1].USD - (a[1].CDF + a[1].USD)
    );
  }, [depensesPeriode]);

  const imprimer = () => {
    if (debut && fin && debut > fin) {
      setErreur("La date de début doit précéder la date de fin.");
      return;
    }

    window.print();
  };

  const styles: Record<string, React.CSSProperties> = {
    page: {
      minHeight: "100%",
      padding: 20,
      background: "#f7f7f8",
      color: noir,
      fontFamily: "Arial, sans-serif",
    },
    header: {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: 12,
      marginBottom: 20,
    },
    titre: { margin: 0, fontSize: 25, fontWeight: 800 },
    sousTitre: { marginTop: 6, color: gris, fontSize: 13 },
    bouton: {
      border: `1px solid ${bordure}`,
      borderRadius: 9,
      background: "#fff",
      color: noir,
      padding: "10px 14px",
      cursor: "pointer",
      fontWeight: 700,
    },
    boutonRouge: {
      border: `1px solid ${rouge}`,
      borderRadius: 9,
      background: rouge,
      color: "#fff",
      padding: "10px 14px",
      cursor: "pointer",
      fontWeight: 700,
    },
    panneau: {
      background: "#fff",
      border: `1px solid ${bordure}`,
      borderRadius: 13,
      padding: 18,
      marginBottom: 18,
    },
    grille: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
      gap: 12,
      marginBottom: 18,
    },
    carte: {
      background: "#fff",
      border: `1px solid ${bordure}`,
      borderRadius: 12,
      padding: 16,
      minWidth: 0,
    },
    etiquette: {
      color: gris,
      fontSize: 12,
      fontWeight: 700,
      marginBottom: 9,
    },
    valeur: { fontSize: 23, fontWeight: 800, overflowWrap: "anywhere" },
    petit: { color: gris, fontSize: 12, marginTop: 8 },
    champ: {
      display: "flex",
      flexDirection: "column",
      gap: 6,
      fontSize: 13,
      fontWeight: 700,
    },
    input: {
      padding: 10,
      border: `1px solid ${bordure}`,
      borderRadius: 8,
      background: "#fff",
      minWidth: 0,
    },
    titreSection: { margin: "0 0 14px", fontSize: 17, fontWeight: 800 },
    tableWrap: { overflowX: "auto" },
    table: {
      width: "100%",
      borderCollapse: "collapse",
      fontSize: 13,
      minWidth: 420,
    },
    cellule: {
      textAlign: "left",
      padding: "11px 9px",
      borderBottom: `1px solid ${bordure}`,
      verticalAlign: "top",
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
      <div style={styles.petit}>{detail}</div>
    </div>
  );

  const ligneTableau = (cellules: (string | number)[]) => (
    <tr key={cellules.join("-")}>
      {cellules.map((cellule, index) => (
        <td style={styles.cellule} key={index}>
          {cellule}
        </td>
      ))}
    </tr>
  );

  if (chargement && chambres.length === 0 && sejours.length === 0) {
    return (
      <div style={styles.page}>
        <button style={styles.bouton} onClick={onBack}>
          ← Retour
        </button>
        <p>Chargement des rapports hôteliers…</p>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <style>{`
        @media print {
          body { background: white !important; }
          .no-print { display: none !important; }
          .rapport-page { padding: 0 !important; background: white !important; }
          .rapport-panneau, .rapport-carte { break-inside: avoid; }
          table { font-size: 10px !important; }
        }
      `}</style>

      <div className="rapport-page">
        <header style={styles.header}>
          <div>
            <h1 style={styles.titre}>Rapports hôteliers</h1>
            <div style={styles.sousTitre}>
              JM GESTION · Synthèse des chambres, séjours, recettes,
              dépenses et stocks
            </div>
            {actualiseLe && (
              <div style={styles.petit}>
                Dernière actualisation : {actualiseLe}
              </div>
            )}
          </div>

          <div
            className="no-print"
            style={{ display: "flex", flexWrap: "wrap", gap: 8 }}
          >
            <button style={styles.bouton} onClick={onBack}>
              ← Retour
            </button>
            <button
              style={styles.bouton}
              onClick={() => void chargerDonnees()}
              disabled={chargement}
            >
              {chargement ? "Actualisation…" : "↻ Actualiser"}
            </button>
            <button style={styles.boutonRouge} onClick={imprimer}>
              Imprimer le rapport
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
            <strong>Erreur :</strong> {erreur}
            <div className="no-print" style={{ marginTop: 10 }}>
              Vérifie les autorisations Supabase (RLS) et l’identifiant
              de l’établissement.
            </div>
          </div>
        )}

        <section className="no-print" style={styles.panneau}>
          <h2 style={styles.titreSection}>Période du rapport</h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 12,
              alignItems: "end",
            }}
          >
            <label style={styles.champ}>
              Du
              <input
                style={styles.input}
                type="date"
                value={debut}
                max={fin || undefined}
                onChange={(e) => setDebut(e.target.value)}
              />
            </label>
            <label style={styles.champ}>
              Au
              <input
                style={styles.input}
                type="date"
                value={fin}
                min={debut || undefined}
                onChange={(e) => setFin(e.target.value)}
              />
            </label>
            <button
              style={styles.bouton}
              onClick={() => {
                setDebut(premierJourMois());
                setFin(aujourdHui());
                setErreur("");
              }}
            >
              Ce mois
            </button>
            <button
              style={styles.bouton}
              onClick={() => {
                const maintenant = new Date();
                const annee = maintenant.getFullYear();
                setDebut(`${annee}-01-01`);
                setFin(aujourdHui());
                setErreur("");
              }}
            >
              Cette année
            </button>
          </div>
          {debut && fin && debut > fin && (
            <p style={{ color: rouge }}>
              La date de début doit précéder la date de fin.
            </p>
          )}
        </section>

        <div style={styles.panneau}>
          <h2 style={styles.titreSection}>Résumé financier de la période</h2>
          <div style={styles.grille}>
            {carte(
              "Recettes encaissées · CDF",
              montant(recettes.CDF, "CDF"),
              "Paiements enregistrés pendant la période",
              "#187444"
            )}
            {carte(
              "Recettes encaissées · USD",
              montant(recettes.USD, "USD"),
              "Paiements enregistrés pendant la période",
              "#187444"
            )}
            {carte(
              "Dépenses · CDF",
              montant(depensesTotales.CDF, "CDF"),
              "Dépenses enregistrées pendant la période",
              rouge
            )}
            {carte(
              "Dépenses · USD",
              montant(depensesTotales.USD, "USD"),
              "Dépenses enregistrées pendant la période",
              rouge
            )}
            {carte(
              "Solde recettes − dépenses · CDF",
              montant(solde.CDF, "CDF"),
              "Différence sur les mouvements enregistrés",
              solde.CDF < 0 ? rouge : noir
            )}
            {carte(
              "Solde recettes − dépenses · USD",
              montant(solde.USD, "USD"),
              "Différence sur les mouvements enregistrés",
              solde.USD < 0 ? rouge : noir
            )}
          </div>
          <p style={styles.petit}>
            Le solde présenté correspond aux paiements encaissés moins les
            dépenses enregistrées dans la période. Il ne représente pas
            nécessairement le bénéfice comptable complet de l’hôtel.
          </p>
        </div>

        <section className="rapport-panneau" style={styles.panneau}>
          <h2 style={styles.titreSection}>État des chambres</h2>
          <div style={styles.grille}>
            {carte("Total des chambres actives", String(chambres.length), "Hors chambres archivées")}
            {carte("Chambres libres", String(chambresLibres), "Disponibles selon leur statut", "#187444")}
            {carte("Chambres occupées", String(chambresOccupees), "Statut actuel")}
            {carte("Chambres réservées", String(chambresReservees), "Statut actuel")}
            {carte("En maintenance", String(chambresMaintenance), "Indisponibles pour entretien", rouge)}
          </div>

          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.cellule}>Numéro</th>
                  <th style={styles.cellule}>Nom</th>
                  <th style={styles.cellule}>Statut</th>
                  <th style={styles.cellule}>Devise</th>
                </tr>
              </thead>
              <tbody>
                {chambres.map((chambre) =>
                  ligneTableau([
                    chambre.numero,
                    chambre.nom || "—",
                    chambre.statut,
                    deviseValide(chambre.devise),
                  ])
                )}
                {chambres.length === 0 &&
                  ligneTableau(["Aucune chambre active", "—", "—", "—"])}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rapport-panneau" style={styles.panneau}>
          <h2 style={styles.titreSection}>Activité des séjours</h2>
          <div style={styles.grille}>
            {carte("Séjours commencés sur la période", String(sejoursPeriode.length), "Selon la date d’arrivée")}
            {carte("Réservations en attente", String(reservations), "Parmi les séjours de la période")}
            {carte("Séjours en cours", String(sejoursEnCours), "État actuel")}
            {carte("Séjours terminés sur la période", String(sejoursTermines), "Selon la date d’arrivée")}
            {carte("Montant total des séjours · CDF", montant(montantSejours.CDF, "CDF"), "Séjours commencés sur la période")}
            {carte("Montant total des séjours · USD", montant(montantSejours.USD, "USD"), "Séjours commencés sur la période")}
          </div>

          <h3 style={{ fontSize: 15 }}>Soldes clients encore à payer</h3>
          <div style={styles.grille}>
            {carte("Reste à payer · CDF", montant(resteAPayer.CDF, "CDF"), "Tous les séjours non annulés")}
            {carte("Reste à payer · USD", montant(resteAPayer.USD, "USD"), "Tous les séjours non annulés")}
          </div>

          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.cellule}>Arrivée</th>
                  <th style={styles.cellule}>Départ prévu</th>
                  <th style={styles.cellule}>Nuits</th>
                  <th style={styles.cellule}>Montant total</th>
                  <th style={styles.cellule}>Payé (séjour)</th>
                  <th style={styles.cellule}>Statut</th>
                </tr>
              </thead>
              <tbody>
                {sejoursPeriode.map((s) =>
                  ligneTableau([
                    dateLocale(s.date_arrivee),
                    dateLocale(s.date_depart_prevue),
                    s.nombre_nuits,
                    montant(Number(s.montant_total), s.devise),
                    montant(Number(s.montant_paye), s.devise),
                    s.statut,
                  ])
                )}
                {sejoursPeriode.length === 0 &&
                  ligneTableau(["Aucun séjour sur cette période", "—", "—", "—", "—", "—"])}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rapport-panneau" style={styles.panneau}>
          <h2 style={styles.titreSection}>Paiements encaissés</h2>
          <p style={styles.petit}>
            Ce tableau se base sur les enregistrements de
            hotel_paiements, et non uniquement sur le montant payé
            renseigné dans chaque séjour.
          </p>
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.cellule}>Date</th>
                  <th style={styles.cellule}>Mode de paiement</th>
                  <th style={styles.cellule}>Montant</th>
                  <th style={styles.cellule}>Devise</th>
                </tr>
              </thead>
              <tbody>
                {paiementsPeriode.map((p) =>
                  ligneTableau([
                    dateLocale(p.date_paiement),
                    p.mode_paiement,
                    montant(Number(p.montant), p.devise),
                    deviseValide(p.devise),
                  ])
                )}
                {paiementsPeriode.length === 0 &&
                  ligneTableau(["Aucun paiement sur cette période", "—", "—", "—"])}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rapport-panneau" style={styles.panneau}>
          <h2 style={styles.titreSection}>Dépenses par catégorie</h2>
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.cellule}>Catégorie</th>
                  <th style={styles.cellule}>Total CDF</th>
                  <th style={styles.cellule}>Total USD</th>
                </tr>
              </thead>
              <tbody>
                {categoriesDepenses.map(([categorie, totaux]) =>
                  ligneTableau([
                    categorie,
                    montant(totaux.CDF, "CDF"),
                    montant(totaux.USD, "USD"),
                  ])
                )}
                {categoriesDepenses.length === 0 &&
                  ligneTableau(["Aucune dépense sur cette période", "—", "—"])}
              </tbody>
            </table>
          </div>

          <h3 style={{ fontSize: 15, marginTop: 22 }}>Détail des dépenses</h3>
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.cellule}>Date</th>
                  <th style={styles.cellule}>Libellé</th>
                  <th style={styles.cellule}>Catégorie</th>
                  <th style={styles.cellule}>Montant</th>
                </tr>
              </thead>
              <tbody>
                {depensesPeriode.map((d) =>
                  ligneTableau([
                    dateLocale(d.date_depense),
                    d.libelle,
                    d.categorie || "Sans catégorie",
                    montant(Number(d.montant), d.devise),
                  ])
                )}
                {depensesPeriode.length === 0 &&
                  ligneTableau(["Aucune dépense", "—", "—", "—"])}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rapport-panneau" style={styles.panneau}>
          <h2 style={styles.titreSection}>Stock hôtelier</h2>
          <div style={styles.grille}>
            {carte("Produits actifs", String(produits.length), "Articles actuellement actifs")}
            {carte("Produits sous le seuil", String(stockFaible.length), "À réapprovisionner", stockFaible.length ? rouge : noir)}
            {carte("Valeur du stock · CDF", montant(valeurStock.CDF, "CDF"), "Valorisation au prix d’achat")}
            {carte("Valeur du stock · USD", montant(valeurStock.USD, "USD"), "Valorisation au prix d’achat")}
            {carte("Mouvements sur la période", String(mouvementsPeriode.length), "Entrées, sorties et ajustements")}
          </div>

          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.cellule}>Produit</th>
                  <th style={styles.cellule}>Quantité</th>
                  <th style={styles.cellule}>Seuil d’alerte</th>
                  <th style={styles.cellule}>Valeur d’achat</th>
                  <th style={styles.cellule}>État</th>
                </tr>
              </thead>
              <tbody>
                {produits.map((p) =>
                  ligneTableau([
                    p.nom,
                    p.quantite,
                    p.seuil_alerte,
                    montant(Number(p.quantite) * Number(p.prix_achat), p.devise),
                    Number(p.quantite) <= Number(p.seuil_alerte)
                      ? "Stock faible"
                      : "Normal",
                  ])
                )}
                {produits.length === 0 &&
                  ligneTableau(["Aucun produit actif", "—", "—", "—", "—"])}
              </tbody>
            </table>
          </div>

          <h3 style={{ fontSize: 15, marginTop: 22 }}>Mouvements de stock</h3>
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.cellule}>Date</th>
                  <th style={styles.cellule}>Produit</th>
                  <th style={styles.cellule}>Type</th>
                  <th style={styles.cellule}>Quantité</th>
                </tr>
              </thead>
              <tbody>
                {mouvementsPeriode.map((m) => {
                  const produit = produits.find((p) => p.id === m.stock_id);
                  return ligneTableau([
                    dateLocale(m.created_at),
                    produit?.nom || "Produit archivé ou indisponible",
                    m.type_mouvement,
                    m.quantite,
                  ]);
                })}
                {mouvementsPeriode.length === 0 &&
                  ligneTableau(["Aucun mouvement sur la période", "—", "—", "—"])}
              </tbody>
            </table>
          </div>
        </section>

        <footer style={{ color: gris, fontSize: 11, padding: "10px 0 20px" }}>
          Rapport généré le {new Date().toLocaleString("fr-FR")} · JM GESTION
          <br />
          Les chiffres reflètent les données enregistrées et accessibles
          pour cet établissement.
        </footer>
      </div>
    </div>
  );
}
