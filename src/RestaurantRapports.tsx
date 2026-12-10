
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Commande = {
  id: string;
  numero_commande: string;
  statut: string;
  devise: string;
  sous_total: number;
  remise: number;
  total: number;
  montant_paye: number;
  reste_a_payer: number;
  date_commande: string;
};

type Paiement = {
  id: string;
  commande_id: string;
  montant: number;
  devise: string;
  mode_paiement: string;
  date_paiement: string;
};

type LigneCommande = {
  id: string;
  commande_id: string;
  nom_article: string;
  quantite: number;
  prix_unitaire: number;
  total_ligne: number;
};

type Depense = {
  id: string;
  libelle: string;
  categorie: string | null;
  montant: number;
  devise: string;
  date_depense: string;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

type Periode = "jour" | "mois" | "personnalisee";

const rouge = "#b91c1c";

function montant(value: number) {
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

function dateLocale(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("fr-FR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

function debutJour(date: string) {
  return `${date}T00:00:00`;
}

function finJour(date: string) {
  return `${date}T23:59:59.999`;
}

function dateISO(date: Date) {
  const annee = date.getFullYear();
  const mois = String(date.getMonth() + 1).padStart(2, "0");
  const jour = String(date.getDate()).padStart(2, "0");
  return `${annee}-${mois}-${jour}`;
}

function aujourdHui() {
  return dateISO(new Date());
}

function premierJourMois() {
  const date = new Date();
  date.setDate(1);
  return dateISO(date);
}

function nombre(value: number | string | null | undefined) {
  const resultat = Number(value ?? 0);
  return Number.isFinite(resultat) ? resultat : 0;
}

export default function RestaurantRapports({
  establishmentId,
  onBack,
}: Props) {
  const [commandes, setCommandes] = useState<Commande[]>([]);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [lignes, setLignes] = useState<LigneCommande[]>([]);
  const [depenses, setDepenses] = useState<Depense[]>([]);

  const [periode, setPeriode] = useState<Periode>("mois");
  const [dateDebut, setDateDebut] = useState(premierJourMois);
  const [dateFin, setDateFin] = useState(aujourdHui);
  const [devise, setDevise] = useState("CDF");
  const [inclureDepenses, setInclureDepenses] = useState(false);
  const [loading, setLoading] = useState(true);
  const [erreur, setErreur] = useState("");

  const charger = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setErreur("");

    try {
      const [commandesResult, paiementsResult, depensesResult] =
        await Promise.all([
          supabase
            .from("restaurant_commandes")
            .select(
              "id, numero_commande, statut, devise, sous_total, remise, total, montant_paye, reste_a_payer, date_commande"
            )
            .eq("etablissement_id", establishmentId)
            .order("date_commande", { ascending: false }),

          supabase
            .from("restaurant_paiements")
            .select(
              "id, commande_id, montant, devise, mode_paiement, date_paiement"
            )
            .eq("etablissement_id", establishmentId)
            .order("date_paiement", { ascending: false }),

          supabase
            .from("depenses")
            .select("id, libelle, categorie, montant, devise, date_depense")
            .eq("etablissement_id", establishmentId)
            .order("date_depense", { ascending: false }),
        ]);

      if (commandesResult.error) throw commandesResult.error;
      if (paiementsResult.error) throw paiementsResult.error;
      if (depensesResult.error) throw depensesResult.error;

      const commandesData = (commandesResult.data ?? []) as Commande[];
      const paiementsData = (paiementsResult.data ?? []) as Paiement[];
      const depensesData = (depensesResult.data ?? []) as Depense[];

      setCommandes(commandesData);
      setPaiements(paiementsData);
      setDepenses(depensesData);

      const ids = commandesData.map((commande) => commande.id);

      if (ids.length === 0) {
        setLignes([]);
      } else {
        const { data, error } = await supabase
          .from("restaurant_commande_lignes")
          .select(
            "id, commande_id, nom_article, quantite, prix_unitaire, total_ligne"
          )
          .in("commande_id", ids);

        if (error) throw error;
        setLignes((data ?? []) as LigneCommande[]);
      }
    } catch (error) {
      console.error("Erreur chargement des rapports restaurant :", error);
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de charger les rapports."
      );
    } finally {
      setLoading(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void charger();
  }, [charger]);

  useEffect(() => {
    if (periode === "jour") {
      setDateDebut(aujourdHui());
      setDateFin(aujourdHui());
    } else if (periode === "mois") {
      setDateDebut(premierJourMois());
      setDateFin(aujourdHui());
    }
  }, [periode]);

  const dateValide = dateDebut !== "" && dateFin !== "" && dateDebut <= dateFin;

  const commandesFiltrees = useMemo(() => {
    if (!dateValide) return [];

    return commandes.filter((commande) => {
      const date = new Date(commande.date_commande);
      return (
        date >= new Date(debutJour(dateDebut)) &&
        date <= new Date(finJour(dateFin)) &&
        commande.devise === devise &&
        commande.statut !== "annulee"
      );
    });
  }, [commandes, dateDebut, dateFin, dateValide, devise]);

  const idsCommandes = useMemo(
    () => new Set(commandesFiltrees.map((commande) => commande.id)),
    [commandesFiltrees]
  );

  const paiementsFiltres = useMemo(() => {
    if (!dateValide) return [];

    return paiements.filter((paiement) => {
      const date = new Date(paiement.date_paiement);

      return (
        idsCommandes.has(paiement.commande_id) &&
        paiement.devise === devise &&
        date >= new Date(debutJour(dateDebut)) &&
        date <= new Date(finJour(dateFin))
      );
    });
  }, [paiements, idsCommandes, dateDebut, dateFin, dateValide, devise]);

  const depensesFiltrees = useMemo(() => {
    if (!dateValide) return [];

    return depenses.filter((depense) => {
      const date = new Date(depense.date_depense);
      return (
        depense.devise === devise &&
        date >= new Date(debutJour(dateDebut)) &&
        date <= new Date(finJour(dateFin))
      );
    });
  }, [depenses, dateDebut, dateFin, dateValide, devise]);

  const lignesFiltrees = useMemo(
    () => lignes.filter((ligne) => idsCommandes.has(ligne.commande_id)),
    [lignes, idsCommandes]
  );

  const totalCommandes = commandesFiltrees.reduce(
    (somme, commande) => somme + nombre(commande.total),
    0
  );

  const totalPayeSurCommandes = commandesFiltrees.reduce(
    (somme, commande) => somme + nombre(commande.montant_paye),
    0
  );

  const totalPaiementsPeriode = paiementsFiltres.reduce(
    (somme, paiement) => somme + nombre(paiement.montant),
    0
  );

  const resteAPayer = commandesFiltrees.reduce(
    (somme, commande) => somme + nombre(commande.reste_a_payer),
    0
  );

  const totalRemises = commandesFiltrees.reduce(
    (somme, commande) => somme + nombre(commande.remise),
    0
  );

  const totalDepenses = depensesFiltrees.reduce(
    (somme, depense) => somme + nombre(depense.montant),
    0
  );

  const commandesEnAttente = commandesFiltrees.filter(
    (commande) =>
      commande.statut === "en_attente" ||
      commande.statut === "en_preparation"
  ).length;

  const commandesTerminees = commandesFiltrees.filter((commande) =>
    ["servie", "terminee"].includes(commande.statut)
  ).length;

  const ventesParArticle = useMemo(() => {
    const resultat = new Map<
      string,
      { nom: string; quantite: number; total: number }
    >();

    for (const ligne of lignesFiltrees) {
      const existant = resultat.get(ligne.nom_article) ?? {
        nom: ligne.nom_article,
        quantite: 0,
        total: 0,
      };

      existant.quantite += nombre(ligne.quantite);
      existant.total += nombre(ligne.total_ligne);
      resultat.set(ligne.nom_article, existant);
    }

    return [...resultat.values()].sort((a, b) => b.total - a.total);
  }, [lignesFiltrees]);

  const modesPaiement = useMemo(() => {
    const resultat = new Map<string, number>();

    for (const paiement of paiementsFiltres) {
      const mode = paiement.mode_paiement || "Non précisé";
      resultat.set(
        mode,
        (resultat.get(mode) ?? 0) + nombre(paiement.montant)
      );
    }

    return [...resultat.entries()].sort((a, b) => b[1] - a[1]);
  }, [paiementsFiltres]);

  const imprimer = () => window.print();

  return (
    <div
      style={{
        minHeight: "100%",
        padding: "24px",
        background: "#f7f7f8",
        color: "#222",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "14px",
          flexWrap: "wrap",
          marginBottom: "22px",
        }}
      >
        <div>
          <h1 style={{ margin: 0, color: rouge, fontSize: "27px" }}>
            Rapports du restaurant
          </h1>
          <p style={{ color: "#666", marginBottom: 0 }}>
            Analyse des commandes, paiements et dépenses.
          </p>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            onClick={() => void charger()}
            disabled={loading}
            style={bouton("#b91c1c", "#fff")}
          >
            Actualiser
          </button>
          <button onClick={imprimer} style={bouton("#222", "#fff")}>
            Imprimer
          </button>
          <button onClick={onBack} style={bouton("#e5e5e5", "#222")}>
            Retour
          </button>
        </div>
      </header>

      {erreur && (
        <div
          role="alert"
          style={{
            background: "#fee2e2",
            color: "#991b1b",
            borderRadius: "9px",
            padding: "14px",
            marginBottom: "18px",
          }}
        >
          <strong>Erreur :</strong> {erreur}
        </div>
      )}

      <section
        style={{
          background: "#fff",
          border: "1px solid #eee",
          borderRadius: "12px",
          padding: "18px",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(165px, 1fr))",
          gap: "14px",
          marginBottom: "20px",
        }}
      >
        <div>
          <label style={labelStyle}>Période</label>
          <select
            value={periode}
            onChange={(event) => setPeriode(event.target.value as Periode)}
            style={inputStyle}
          >
            <option value="jour">Aujourd'hui</option>
            <option value="mois">Mois en cours</option>
            <option value="personnalisee">Période personnalisée</option>
          </select>
        </div>

        <div>
          <label style={labelStyle}>Date de début</label>
          <input
            type="date"
            value={dateDebut}
            onChange={(event) => {
              setPeriode("personnalisee");
              setDateDebut(event.target.value);
            }}
            style={inputStyle}
          />
        </div>

        <div>
          <label style={labelStyle}>Date de fin</label>
          <input
            type="date"
            value={dateFin}
            min={dateDebut || undefined}
            onChange={(event) => {
              setPeriode("personnalisee");
              setDateFin(event.target.value);
            }}
            style={inputStyle}
          />
        </div>

        <div>
          <label style={labelStyle}>Devise</label>
          <select
            value={devise}
            onChange={(event) => setDevise(event.target.value)}
            style={inputStyle}
          >
            <option value="CDF">CDF</option>
            <option value="USD">USD</option>
          </select>
        </div>
      </section>

      {!dateValide && (
        <p style={{ color: "#b91c1c" }}>
          Choisis une période valide : la date de début doit précéder la date de fin.
        </p>
      )}

      {loading ? (
        <div style={carteStyle}>Chargement des rapports...</div>
      ) : (
        <>
          <section
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
              gap: "14px",
              marginBottom: "20px",
            }}
          >
            <Carte
              titre="Total des commandes"
              valeur={`${montant(totalCommandes)} ${devise}`}
              detail={`${commandesFiltrees.length} commande(s) non annulée(s)`}
            />
            <Carte
              titre="Montant payé sur les commandes"
              valeur={`${montant(totalPayeSurCommandes)} ${devise}`}
              detail="Cumul enregistré sur les commandes"
            />
            <Carte
              titre="Paiements encaissés pendant la période"
              valeur={`${montant(totalPaiementsPeriode)} ${devise}`}
              detail={`${paiementsFiltres.length} paiement(s) enregistré(s)`}
            />
            <Carte
              titre="Reste à payer"
              valeur={`${montant(resteAPayer)} ${devise}`}
              detail="Solde des commandes non annulées de la période"
            />
            <Carte
              titre="Remises accordées"
              valeur={`${montant(totalRemises)} ${devise}`}
              detail="Total des remises sur les commandes"
            />
            <Carte
              titre="Commandes en attente / préparation"
              valeur={String(commandesEnAttente)}
              detail={`${commandesTerminees} commande(s) servie(s) ou terminée(s)`}
            />
          </section>

          <section style={{ ...carteStyle, marginBottom: "20px" }}>
            <h2 style={titreSection}>Ventes par article</h2>

            {ventesParArticle.length === 0 ? (
              <p style={{ color: "#666" }}>Aucun article pour cette période.</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Article</th>
                      <th style={thStyle}>Quantité vendue</th>
                      <th style={thStyle}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ventesParArticle.map((article) => (
                      <tr key={article.nom}>
                        <td style={tdStyle}>{article.nom}</td>
                        <td style={tdStyle}>{montant(article.quantite)}</td>
                        <td style={tdStyle}>
                          {montant(article.total)} {devise}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section style={{ ...carteStyle, marginBottom: "20px" }}>
            <h2 style={titreSection}>Répartition des paiements</h2>

            {modesPaiement.length === 0 ? (
              <p style={{ color: "#666" }}>
                Aucun paiement enregistré pendant cette période.
              </p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Mode de paiement</th>
                      <th style={thStyle}>Montant reçu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {modesPaiement.map(([mode, total]) => (
                      <tr key={mode}>
                        <td style={tdStyle}>{mode}</td>
                        <td style={tdStyle}>
                          {montant(total)} {devise}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section style={{ ...carteStyle, marginBottom: "20px" }}>
            <h2 style={titreSection}>Dépenses de l'établissement</h2>
            <p style={{ color: "#666" }}>
              Les dépenses ci-dessous concernent l'ensemble de l'établissement,
              pas nécessairement le restaurant uniquement.
            </p>

            <label
              style={{
                display: "flex",
                gap: "9px",
                alignItems: "center",
                margin: "12px 0",
              }}
            >
              <input
                type="checkbox"
                checked={inclureDepenses}
                onChange={(event) => setInclureDepenses(event.target.checked)}
              />
              Afficher les dépenses dans le détail du rapport
            </label>

            <div style={{ fontSize: "20px", fontWeight: 700 }}>
              Total des dépenses : {montant(totalDepenses)} {devise}
            </div>

            {inclureDepenses && (
              depensesFiltrees.length === 0 ? (
                <p style={{ color: "#666" }}>Aucune dépense trouvée.</p>
              ) : (
                <div style={{ overflowX: "auto", marginTop: "14px" }}>
                  <table style={tableStyle}>
                    <thead>
                      <tr>
                        <th style={thStyle}>Date</th>
                        <th style={thStyle}>Libellé</th>
                        <th style={thStyle}>Catégorie</th>
                        <th style={thStyle}>Montant</th>
                      </tr>
                    </thead>
                    <tbody>
                      {depensesFiltrees.map((depense) => (
                        <tr key={depense.id}>
                          <td style={tdStyle}>{dateLocale(depense.date_depense)}</td>
                          <td style={tdStyle}>{depense.libelle}</td>
                          <td style={tdStyle}>{depense.categorie || "—"}</td>
                          <td style={tdStyle}>
                            {montant(nombre(depense.montant))} {devise}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </section>

          <section style={carteStyle}>
            <h2 style={titreSection}>Détail des commandes</h2>

            {commandesFiltrees.length === 0 ? (
              <p style={{ color: "#666" }}>
                Aucune commande pour cette période et cette devise.
              </p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={tableStyle}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Date</th>
                      <th style={thStyle}>Numéro</th>
                      <th style={thStyle}>Statut</th>
                      <th style={thStyle}>Total</th>
                      <th style={thStyle}>Payé</th>
                      <th style={thStyle}>Reste</th>
                    </tr>
                  </thead>
                  <tbody>
                    {commandesFiltrees.map((commande) => (
                      <tr key={commande.id}>
                        <td style={tdStyle}>{dateLocale(commande.date_commande)}</td>
                        <td style={tdStyle}>{commande.numero_commande}</td>
                        <td style={tdStyle}>{commande.statut}</td>
                        <td style={tdStyle}>
                          {montant(nombre(commande.total))} {devise}
                        </td>
                        <td style={tdStyle}>
                          {montant(nombre(commande.montant_paye))} {devise}
                        </td>
                        <td style={tdStyle}>
                          {montant(nombre(commande.reste_a_payer))} {devise}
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

      <style>
        {`
          @media print {
            body { background: white !important; }
            button, select, input, label { print-color-adjust: exact; }
            button { display: none !important; }
            section { break-inside: avoid; }
          }
        `}
      </style>
    </div>
  );
}

function bouton(background: string, color: string): React.CSSProperties {
  return {
    background,
    color,
    border: "none",
    borderRadius: "8px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 600,
  };
}

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: "13px",
  fontWeight: 600,
  marginBottom: "7px",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px",
  borderRadius: "8px",
  border: "1px solid #ddd",
  background: "#fff",
  boxSizing: "border-box",
};

const carteStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #eee",
  borderRadius: "12px",
  padding: "18px",
};

const titreSection: React.CSSProperties = {
  marginTop: 0,
  marginBottom: "16px",
  fontSize: "19px",
};

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  minWidth: "650px",
  fontSize: "14px",
};

const thStyle: React.CSSProperties = {
  textAlign: "left",
  padding: "12px",
  background: "#292929",
  color: "#fff",
  whiteSpace: "nowrap",
};

const tdStyle: React.CSSProperties = {
  padding: "12px",
  borderBottom: "1px solid #eee",
};

function Carte({
  titre,
  valeur,
  detail,
}: {
  titre: string;
  valeur: string;
  detail: string;
}) {
  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #eee",
        borderRadius: "12px",
        padding: "18px",
      }}
    >
      <div style={{ color: "#666", fontSize: "13px" }}>{titre}</div>
      <div
        style={{
          color: rouge,
          fontSize: "23px",
          fontWeight: 700,
          margin: "10px 0",
        }}
      >
        {valeur}
      </div>
      <div style={{ color: "#777", fontSize: "12px" }}>{detail}</div>
    </div>
  );
}
