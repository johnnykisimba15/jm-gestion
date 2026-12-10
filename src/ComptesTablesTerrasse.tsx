import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";
import ApercuImpressionTerrasse from "./ApercuImpressionTerrasse";

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

type CompteTable = {
  id: string;
  etablissement_id: string;
  table_id: string;
  numero_compte: string;
  nom_client: string | null;
  personnel_id: string | null;
  devise: "CDF" | "USD" | string;
  montant_total: number;
  montant_paye: number;
  statut: "ouverte" | "partiellement_payee" | "payee" | "annulee" | string;
  date_ouverture: string;
  date_cloture: string | null;
  commentaire: string | null;
  terrasse_tables?: { nom: string } | null;
};

type VenteCompte = {
  id: string;
  numero_vente: string;
  date_vente: string;
  nom_client: string | null;
  montant_total: number;
  montant_paye: number;
  devise: string;
  statut: string;
};

type LigneRecuCompte = {
  id: string;
  nom_produit: string;
  quantite: number;
  prix_unitaire: number;
  montant_ligne: number;
  devise: string;
};

type RecuCompte = {
  paiement: PaiementCompte;
  lignes: LigneRecuCompte[];
};

type PaiementCompte = {
  id: string;
  montant: number;
  devise: string;
  mode_paiement: string;
  reference: string | null;
  date_paiement: string;
  observation: string | null;
};

const styles: Record<string, CSSProperties> = {
  page: {
    display: "grid",
    gap: 16,
    color: "#18181b",
    fontFamily: "Arial, sans-serif",
    minWidth: 0,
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
    minWidth: 0,
    boxSizing: "border-box",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    padding: "10px 11px",
    background: "#fff",
    color: "#111827",
    font: "inherit",
  },
  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 700,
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
  mutedButton: {
    border: 0,
    background: "#3f3f46",
    color: "#fff",
    borderRadius: 8,
    padding: "10px 14px",
    fontWeight: 700,
    cursor: "pointer",
  },
};

const formatMoney = (value: number, devise: string) =>
  `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(
    Number(value || 0),
  )} ${devise}`;

const statutLabel = (statut: string) => {
  if (statut === "ouverte") return "Ouvert";
  if (statut === "partiellement_payee") return "Partiellement payé";
  if (statut === "payee") return "Payé / clôturé";
  if (statut === "annulee") return "Annulé";
  return statut;
};

const statutStyle = (statut: string): CSSProperties => ({
  display: "inline-block",
  borderRadius: 20,
  padding: "5px 9px",
  fontSize: 12,
  fontWeight: 700,
  background:
    statut === "payee"
      ? "#dcfce7"
      : statut === "annulee"
        ? "#fee2e2"
        : statut === "partiellement_payee"
          ? "#dbeafe"
          : "#fef3c7",
  color:
    statut === "payee"
      ? "#166534"
      : statut === "annulee"
        ? "#991b1b"
        : statut === "partiellement_payee"
          ? "#1d4ed8"
          : "#92400e",
});

export default function ComptesTablesTerrasse({
  establishmentId,
  onBack,
}: Props) {
  const [comptes, setComptes] = useState<CompteTable[]>([]);
  const [compteSelectionne, setCompteSelectionne] =
    useState<CompteTable | null>(null);
  const [ventes, setVentes] = useState<VenteCompte[]>([]);
  const [paiements, setPaiements] = useState<PaiementCompte[]>([]);
  const [filtre, setFiltre] = useState("actifs");
  const [recherche, setRecherche] = useState("");
  const [montant, setMontant] = useState("");
  const [modePaiement, setModePaiement] = useState("especes");
  const [reference, setReference] = useState("");
  const [observation, setObservation] = useState("");
  const [chargement, setChargement] = useState(true);
  const [chargementDetails, setChargementDetails] = useState(false);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");
  const [recuPaiement, setRecuPaiement] = useState<RecuCompte | null>(null);
  const [chargementRecu, setChargementRecu] = useState(false);

  const chargerComptes = useCallback(async () => {
    if (!establishmentId) {
      setErreur("L'identifiant de l'établissement est manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");
    try {
      const { data, error } = await supabase
        .from("terrasse_consommations")
        .select(
          "id,etablissement_id,table_id,numero_compte,nom_client,personnel_id,devise,montant_total,montant_paye,statut,date_ouverture,date_cloture,commentaire,terrasse_tables(nom)",
        )
        .eq("etablissement_id", establishmentId)
        .order("date_ouverture", { ascending: false });

      if (error) throw error;
      const liste = (data || []) as unknown as CompteTable[];
      setComptes(liste);
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les comptes des tables.",
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  const chargerDetails = useCallback(async (compte: CompteTable) => {
    setChargementDetails(true);
    setErreur("");
    try {
      const [ventesResult, paiementsResult] = await Promise.all([
        supabase
          .from("terrasse_ventes")
          .select(
            "id,numero_vente,date_vente,nom_client,montant_total,montant_paye,devise,statut",
          )
          .eq("etablissement_id", compte.etablissement_id)
          .eq("consommation_id", compte.id)
          .order("date_vente", { ascending: true }),
        supabase
          .from("terrasse_consommation_paiements")
          .select(
            "id,montant,devise,mode_paiement,reference,date_paiement,observation",
          )
          .eq("etablissement_id", compte.etablissement_id)
          .eq("consommation_id", compte.id)
          .order("date_paiement", { ascending: false }),
      ]);

      if (ventesResult.error) throw ventesResult.error;
      if (paiementsResult.error) throw paiementsResult.error;

      setVentes((ventesResult.data || []) as VenteCompte[]);
      setPaiements((paiementsResult.data || []) as PaiementCompte[]);
      setCompteSelectionne(compte);
      setMontant("");
      setReference("");
      setObservation("");
      setSucces("");
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger le détail du compte.",
      );
    } finally {
      setChargementDetails(false);
    }
  }, []);

  useEffect(() => {
    void chargerComptes();
  }, [chargerComptes]);

  const comptesFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();
    return comptes.filter((compte) => {
      const actif =
        compte.statut === "ouverte" ||
        compte.statut === "partiellement_payee";
      if (filtre === "actifs" && !actif) return false;
      if (filtre === "ouverts" && compte.statut !== "ouverte") return false;
      if (filtre === "partiels" && compte.statut !== "partiellement_payee")
        return false;
      if (filtre === "payes" && compte.statut !== "payee") return false;
      if (filtre === "annules" && compte.statut !== "annulee") return false;
      if (!terme) return true;
      return `${compte.numero_compte} ${compte.nom_client || ""} ${
        compte.terrasse_tables?.nom || ""
      } ${compte.statut}`
        .toLowerCase()
        .includes(terme);
    });
  }, [comptes, filtre, recherche]);

  const totauxActifs = useMemo(() => {
    const actifs = comptes.filter(
      (c) => c.statut === "ouverte" || c.statut === "partiellement_payee",
    );
    return {
      CDF: actifs
        .filter((c) => c.devise === "CDF")
        .reduce((sum, c) => sum + Number(c.montant_total), 0),
      USD: actifs
        .filter((c) => c.devise === "USD")
        .reduce((sum, c) => sum + Number(c.montant_total), 0),
    };
  }, [comptes]);

  const soldeCompte = compteSelectionne
    ? Math.max(
        0,
        Number(compteSelectionne.montant_total) -
          Number(compteSelectionne.montant_paye),
      )
    : 0;

  async function enregistrerPaiement(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!compteSelectionne) return;

    setErreur("");
    setSucces("");

    const montantNumerique = Number(montant);
    if (!Number.isFinite(montantNumerique) || montantNumerique <= 0) {
      setErreur("Saisissez un montant de paiement supérieur à zéro.");
      return;
    }
    if (montantNumerique > soldeCompte) {
      setErreur(
        `Le paiement dépasse le solde restant (${formatMoney(
          soldeCompte,
          compteSelectionne.devise,
        )}).`,
      );
      return;
    }

    setEnregistrement(true);
    try {
      // Cette RPC doit être créée dans Supabase avant d'utiliser l'encaissement.
      // Elle enregistre le paiement et met à jour le compte dans une seule transaction.
      const { data, error } = await supabase.rpc(
        "terrasse_enregistrer_paiement_compte",
        {
          p_etablissement_id: establishmentId,
          p_consommation_id: compteSelectionne.id,
          p_montant: montantNumerique,
          p_devise: compteSelectionne.devise,
          p_mode_paiement: modePaiement,
          p_reference: reference.trim() || null,
          p_observation: observation.trim() || null,
        },
      );

      if (error) throw error;

      const resultat = data as
        | { success?: boolean; message?: string; solde_restant?: number }
        | null;

      await chargerComptes();
      const { data: compteData, error: compteError } = await supabase
        .from("terrasse_consommations")
        .select(
          "id,etablissement_id,table_id,numero_compte,nom_client,personnel_id,devise,montant_total,montant_paye,statut,date_ouverture,date_cloture,commentaire,terrasse_tables(nom)",
        )
        .eq("id", compteSelectionne.id)
        .eq("etablissement_id", establishmentId)
        .single();

      if (compteError) throw compteError;
      const compteActualise = compteData as unknown as CompteTable;
      await chargerDetails(compteActualise);
      setSucces(
        resultat?.message ||
          (compteActualise.statut === "payee"
            ? "Paiement enregistré. Le compte est entièrement réglé et clôturé."
            : "Paiement enregistré. Le solde du compte a été actualisé."),
      );
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible d'enregistrer le paiement.",
      );
    } finally {
      setEnregistrement(false);
    }
  }

  async function imprimerRecuPaiement(paiement: PaiementCompte) {
    if (!compteSelectionne) return;
    setErreur("");
    setChargementRecu(true);
    try {
      const venteIds = ventes.map((vente) => vente.id);
      let lignes: LigneRecuCompte[] = [];
      if (venteIds.length > 0) {
        const { data, error } = await supabase
          .from("terrasse_vente_lignes")
          .select("id,vente_id,nom_produit,quantite,prix_unitaire,montant_ligne,devise")
          .in("vente_id", venteIds)
          .order("created_at", { ascending: true });
        if (error) throw error;
        lignes = (data || []).map((ligne) => ({
          id: ligne.id,
          nom_produit: ligne.nom_produit,
          quantite: Number(ligne.quantite),
          prix_unitaire: Number(ligne.prix_unitaire),
          montant_ligne: Number(ligne.montant_ligne),
          devise: ligne.devise || compteSelectionne.devise,
        }));
      }
      setRecuPaiement({ paiement, lignes });
    } catch (e: unknown) {
      setErreur(e instanceof Error ? e.message : "Impossible de charger les consommations du compte.");
    } finally {
      setChargementRecu(false);
    }
  }

  if (chargement) {
    return <div style={styles.card}>Chargement des comptes des tables…</div>;
  }

  return (
    <div style={styles.page}>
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
          <h2 style={{ margin: "5px 0" }}>Comptes des tables</h2>
          <p style={{ margin: 0, color: "#6b7280", fontSize: 14 }}>
            Suivez les consommations, les encaissements et les soldes de chaque
            table.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {onBack && (
            <button
              type="button"
              style={styles.mutedButton}
              onClick={onBack}
            >
              Retour
            </button>
          )}
          <button
            type="button"
            style={styles.mutedButton}
            onClick={() => void chargerComptes()}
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
          gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))",
          gap: 12,
        }}
      >
        <div style={styles.card}>
          <div style={{ color: "#71717a", fontSize: 13 }}>Comptes actifs</div>
          <strong style={{ fontSize: 24 }}>
            {
              comptes.filter(
                (c) =>
                  c.statut === "ouverte" ||
                  c.statut === "partiellement_payee",
              ).length
            }
          </strong>
        </div>
        <div style={styles.card}>
          <div style={{ color: "#71717a", fontSize: 13 }}>
            Valeur des comptes actifs
          </div>
          <strong style={{ display: "block", fontSize: 18, color: "#8f1d1d" }}>
            {formatMoney(totauxActifs.CDF, "CDF")}
          </strong>
          <strong style={{ display: "block", fontSize: 18, color: "#8f1d1d" }}>
            {formatMoney(totauxActifs.USD, "USD")}
          </strong>
        </div>
        <div style={styles.card}>
          <div style={{ color: "#71717a", fontSize: 13 }}>Comptes réglés</div>
          <strong style={{ fontSize: 24 }}>
            {comptes.filter((c) => c.statut === "payee").length}
          </strong>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,360px),1fr))",
          gap: 16,
          alignItems: "start",
        }}
      >
        <section style={styles.card}>
          <h3 style={{ marginTop: 0 }}>Liste des comptes</h3>
          <input
            style={{ ...styles.input, marginBottom: 10 }}
            placeholder="Rechercher un compte, client ou table…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
          <select
            style={{ ...styles.input, marginBottom: 14 }}
            value={filtre}
            onChange={(e) => setFiltre(e.target.value)}
          >
            <option value="actifs">Comptes actifs</option>
            <option value="ouverts">Ouverts</option>
            <option value="partiels">Partiellement payés</option>
            <option value="payes">Payés / clôturés</option>
            <option value="annules">Annulés</option>
            <option value="tous">Tous les comptes</option>
          </select>

          <div style={{ display: "grid", gap: 9 }}>
            {comptesFiltres.map((compte) => {
              const solde = Math.max(
                0,
                Number(compte.montant_total) - Number(compte.montant_paye),
              );
              const selectionne = compteSelectionne?.id === compte.id;
              return (
                <button
                  key={compte.id}
                  type="button"
                  onClick={() => void chargerDetails(compte)}
                  style={{
                    textAlign: "left",
                    width: "100%",
                    border: selectionne
                      ? "2px solid #8f1d1d"
                      : "1px solid #e5e7eb",
                    borderRadius: 10,
                    padding: 12,
                    background: selectionne ? "#fffafa" : "#fff",
                    color: "#18181b",
                    cursor: "pointer",
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 8,
                    }}
                  >
                    <strong>{compte.numero_compte}</strong>
                    <span style={statutStyle(compte.statut)}>
                      {statutLabel(compte.statut)}
                    </span>
                  </div>
                  <div style={{ marginTop: 7, fontSize: 13, color: "#52525b" }}>
                    {compte.terrasse_tables?.nom || "Table inconnue"} ·{" "}
                    {compte.nom_client || "Client non renseigné"}
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 8,
                      marginTop: 8,
                    }}
                  >
                    <strong>
                      {formatMoney(Number(compte.montant_total), compte.devise)}
                    </strong>
                    <span style={{ fontSize: 13, color: "#71717a" }}>
                      Solde : {formatMoney(solde, compte.devise)}
                    </span>
                  </div>
                  <small style={{ color: "#71717a" }}>
                    {new Date(compte.date_ouverture).toLocaleString("fr-FR")}
                  </small>
                </button>
              );
            })}
            {comptesFiltres.length === 0 && (
              <p style={{ color: "#71717a" }}>
                Aucun compte ne correspond à cette recherche.
              </p>
            )}
          </div>
        </section>

        <section style={styles.card}>
          {!compteSelectionne ? (
            <div style={{ color: "#71717a" }}>
              <h3 style={{ color: "#18181b", marginTop: 0 }}>
                Détail du compte
              </h3>
              Sélectionnez un compte dans la liste pour consulter ses commandes,
              ses paiements et son solde.
              <p style={{ fontSize: 13 }}>
                Les comptes sont créés automatiquement lors de la première
                commande passée à une table depuis le module Ventes.
              </p>
            </div>
          ) : (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: 10,
                  alignItems: "start",
                }}
              >
                <div>
                  <h3 style={{ margin: "0 0 5px" }}>
                    {compteSelectionne.numero_compte}
                  </h3>
                  <div style={{ color: "#52525b", fontSize: 13 }}>
                    {compteSelectionne.terrasse_tables?.nom || "Table"} ·{" "}
                    {compteSelectionne.nom_client || "Client non renseigné"}
                  </div>
                </div>
                <span style={statutStyle(compteSelectionne.statut)}>
                  {statutLabel(compteSelectionne.statut)}
                </span>
              </div>

              {chargementDetails ? (
                <p>Chargement du détail…</p>
              ) : (
                <>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))",
                      gap: 8,
                      margin: "16px 0",
                    }}
                  >
                    <div style={{ background: "#f9fafb", padding: 10, borderRadius: 8 }}>
                      <small>Total</small>
                      <strong style={{ display: "block" }}>
                        {formatMoney(
                          Number(compteSelectionne.montant_total),
                          compteSelectionne.devise,
                        )}
                      </strong>
                    </div>
                    <div style={{ background: "#f0fdf4", padding: 10, borderRadius: 8 }}>
                      <small>Payé</small>
                      <strong style={{ display: "block", color: "#166534" }}>
                        {formatMoney(
                          Number(compteSelectionne.montant_paye),
                          compteSelectionne.devise,
                        )}
                      </strong>
                    </div>
                    <div style={{ background: "#fff7ed", padding: 10, borderRadius: 8 }}>
                      <small>Reste</small>
                      <strong style={{ display: "block", color: "#9a3412" }}>
                        {formatMoney(soldeCompte, compteSelectionne.devise)}
                      </strong>
                    </div>
                  </div>

                  <h4>Commandes associées</h4>
                  <div style={{ display: "grid", gap: 7 }}>
                    {ventes.map((vente) => (
                      <div
                        key={vente.id}
                        style={{
                          border: "1px solid #e5e7eb",
                          borderRadius: 8,
                          padding: 10,
                          display: "flex",
                          justifyContent: "space-between",
                          flexWrap: "wrap",
                          gap: 8,
                        }}
                      >
                        <div>
                          <strong>{vente.numero_vente}</strong>
                          <div style={{ color: "#71717a", fontSize: 12 }}>
                            {new Date(vente.date_vente).toLocaleString("fr-FR")}
                          </div>
                        </div>
                        <strong>
                          {formatMoney(Number(vente.montant_total), vente.devise)}
                        </strong>
                      </div>
                    ))}
                    {ventes.length === 0 && (
                      <p style={{ color: "#71717a" }}>
                        Aucune commande liée à ce compte.
                      </p>
                    )}
                  </div>

                  <h4>Historique des paiements</h4>
                  <div style={{ display: "grid", gap: 7 }}>
                    {paiements.map((paiement) => (
                      <div
                        key={paiement.id}
                        style={{
                          border: "1px solid #e5e7eb",
                          borderRadius: 8,
                          padding: 10,
                          display: "flex",
                          justifyContent: "space-between",
                          flexWrap: "wrap",
                          gap: 8,
                        }}
                      >
                        <div>
                          <strong>
                            {formatMoney(Number(paiement.montant), paiement.devise)}
                          </strong>
                          <div style={{ color: "#71717a", fontSize: 12 }}>
                            {paiement.mode_paiement} ·{" "}
                            {new Date(paiement.date_paiement).toLocaleString("fr-FR")}
                          </div>
                          {paiement.reference && (
                            <small>Réf. : {paiement.reference}</small>
                          )}
                        </div>
                        <button
                          type="button"
                          style={styles.mutedButton}
                          onClick={() => imprimerRecuPaiement(paiement)}
                        >
                          Reçu
                        </button>
                      </div>
                    ))}
                    {paiements.length === 0 && (
                      <p style={{ color: "#71717a" }}>
                        Aucun paiement enregistré pour ce compte.
                      </p>
                    )}
                  </div>

                  {soldeCompte > 0 &&
                    compteSelectionne.statut !== "annulee" && (
                      <form
                        onSubmit={enregistrerPaiement}
                        style={{
                          borderTop: "1px solid #e5e7eb",
                          marginTop: 18,
                          paddingTop: 16,
                          display: "grid",
                          gap: 12,
                        }}
                      >
                        <h4 style={{ margin: 0 }}>Enregistrer un paiement</h4>
                        <div>
                          <label style={styles.label}>
                            Montant reçu ({compteSelectionne.devise})
                          </label>
                          <input
                            style={styles.input}
                            type="number"
                            min="0.01"
                            max={soldeCompte}
                            step="0.01"
                            required
                            value={montant}
                            onChange={(e) => setMontant(e.target.value)}
                            placeholder={`Maximum : ${soldeCompte}`}
                          />
                        </div>
                        <div>
                          <label style={styles.label}>Mode de paiement</label>
                          <select
                            style={styles.input}
                            value={modePaiement}
                            onChange={(e) => setModePaiement(e.target.value)}
                          >
                            <option value="especes">Espèces</option>
                            <option value="mpesa">M-Pesa</option>
                            <option value="airtel_money">Airtel Money</option>
                            <option value="orange_money">Orange Money</option>
                            <option value="mobile_money">Autre Mobile Money</option>
                            <option value="carte">Carte</option>
                            <option value="virement">Virement</option>
                            <option value="autre">Autre</option>
                          </select>
                        </div>
                        <div>
                          <label style={styles.label}>
                            Référence du paiement (facultatif)
                          </label>
                          <input
                            style={styles.input}
                            value={reference}
                            onChange={(e) => setReference(e.target.value)}
                            placeholder="Numéro de transaction ou référence"
                          />
                        </div>
                        <div>
                          <label style={styles.label}>Observation (facultatif)</label>
                          <textarea
                            style={{ ...styles.input, minHeight: 70, resize: "vertical" }}
                            value={observation}
                            onChange={(e) => setObservation(e.target.value)}
                            placeholder="Note sur cet encaissement…"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={enregistrement}
                          style={{
                            ...styles.button,
                            opacity: enregistrement ? 0.65 : 1,
                          }}
                        >
                          {enregistrement
                            ? "Enregistrement…"
                            : "Valider le paiement"}
                        </button>
                        <small style={{ color: "#71717a" }}>
                          Le compte sera clôturé automatiquement lorsque le
                          solde sera entièrement réglé.
                        </small>
                      </form>
                    )}

                  {compteSelectionne.statut === "payee" && (
                    <p
                      style={{
                        background: "#f0fdf4",
                        color: "#166534",
                        borderRadius: 8,
                        padding: 10,
                        fontSize: 13,
                      }}
                    >
                      Ce compte est entièrement réglé et clôturé.
                      {compteSelectionne.date_cloture
                        ? ` Clôture : ${new Date(
                            compteSelectionne.date_cloture,
                          ).toLocaleString("fr-FR")}.`
                        : ""}
                    </p>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>
      <ApercuImpressionTerrasse
        open={!!recuPaiement && !!compteSelectionne}
        title="Reçu de paiement · JM TERRASSE"
        onClose={() => setRecuPaiement(null)}
      >
        {recuPaiement && compteSelectionne && (
          <div style={{ color: "#111827", fontFamily: "Arial, sans-serif", padding: 16, maxWidth: 760, margin: "0 auto" }}>
            <div style={{ textAlign: "center", marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: 20 }}>REÇU DE PAIEMENT</h2>
              <p style={{ margin: "5px 0", fontSize: 12 }}>JM GESTION · TERRASSE</p>
            </div>
            <hr />
            <p><strong>Compte :</strong> {compteSelectionne.numero_compte}</p>
            <p><strong>Table :</strong> {compteSelectionne.terrasse_tables?.nom || "—"}</p>
            <p><strong>Client :</strong> {compteSelectionne.nom_client || "—"}</p>
            <p><strong>Date du paiement :</strong> {new Date(recuPaiement.paiement.date_paiement).toLocaleString("fr-FR")}</p>
            <hr />
            <h3 style={{ fontSize: 14, marginBottom: 8 }}>Détail des consommations</h3>
            {recuPaiement.lignes.length > 0 ? (
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead><tr>
                  <th style={{ textAlign: "left", borderBottom: "1px solid #999", padding: "6px 3px" }}>Article</th>
                  <th style={{ textAlign: "right", borderBottom: "1px solid #999", padding: "6px 3px" }}>Qté</th>
                  <th style={{ textAlign: "right", borderBottom: "1px solid #999", padding: "6px 3px" }}>Prix</th>
                  <th style={{ textAlign: "right", borderBottom: "1px solid #999", padding: "6px 3px" }}>Total</th>
                </tr></thead>
                <tbody>{recuPaiement.lignes.map((ligne) => (
                  <tr key={ligne.id}>
                    <td style={{ borderBottom: "1px solid #ddd", padding: "6px 3px" }}>{ligne.nom_produit}</td>
                    <td style={{ textAlign: "right", borderBottom: "1px solid #ddd", padding: "6px 3px" }}>{ligne.quantite}</td>
                    <td style={{ textAlign: "right", borderBottom: "1px solid #ddd", padding: "6px 3px" }}>{formatMoney(ligne.prix_unitaire, ligne.devise)}</td>
                    <td style={{ textAlign: "right", borderBottom: "1px solid #ddd", padding: "6px 3px" }}>{formatMoney(ligne.montant_ligne, ligne.devise)}</td>
                  </tr>
                ))}</tbody>
              </table>
            ) : <p style={{ fontSize: 12 }}>Aucune ligne de consommation trouvée pour ce compte.</p>}
            <hr />
            <p><strong>Total du compte :</strong> {formatMoney(Number(compteSelectionne.montant_total), compteSelectionne.devise)}</p>
            <p><strong>Total payé à ce jour :</strong> {formatMoney(Number(compteSelectionne.montant_paye), compteSelectionne.devise)}</p>
            <p><strong>Solde restant :</strong> {formatMoney(Math.max(0, Number(compteSelectionne.montant_total) - Number(compteSelectionne.montant_paye)), compteSelectionne.devise)}</p>
            <hr />
            <p><strong>Montant de ce paiement :</strong> {formatMoney(Number(recuPaiement.paiement.montant), recuPaiement.paiement.devise)}</p>
            <p><strong>Mode :</strong> {recuPaiement.paiement.mode_paiement}</p>
            <p><strong>Référence :</strong> {recuPaiement.paiement.reference || "—"}</p>
            {recuPaiement.paiement.observation && <p><strong>Observation :</strong> {recuPaiement.paiement.observation}</p>}
            <p style={{ textAlign: "center", marginTop: 20, fontWeight: 700 }}>Merci de votre visite !</p>
          </div>
        )}
      </ApercuImpressionTerrasse>
      {chargementRecu && <div role="status" style={{ color: "#71717a", fontSize: 13 }}>Chargement du reçu…</div>}
    </div>
  );
}
