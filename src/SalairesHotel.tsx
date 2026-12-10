
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Personnel = {
  id: string;
  nom: string;
  postnom: string | null;
  prenom: string | null;
  poste: string;
  salaire_base: number;
  devise: string;
  statut: string;
};

type Salaire = {
  id: string;
  establishment_id: string;
  personnel_id: string | null;
  mois: string;
  date_paiement: string | null;
  salaire_base: number;
  primes: number;
  heures_supplementaires: number;
  allocations: number;
  retenues: number;
  avances: number;
  devise: string;
  statut: string;
  observation: string | null;
  created_at: string;
  updated_at: string;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

type Formulaire = {
  personnel_id: string;
  mois: string;
  salaire_base: string;
  primes: string;
  heures_supplementaires: string;
  allocations: string;
  retenues: string;
  avances: string;
  devise: string;
  statut: string;
  date_paiement: string;
  observation: string;
};

const moisActuel = () => {
  const maintenant = new Date();
  return `${maintenant.getFullYear()}-${String(
    maintenant.getMonth() + 1
  ).padStart(2, "0")}`;
};

const formulaireVide = (): Formulaire => ({
  personnel_id: "",
  mois: moisActuel(),
  salaire_base: "0",
  primes: "0",
  heures_supplementaires: "0",
  allocations: "0",
  retenues: "0",
  avances: "0",
  devise: "CDF",
  statut: "EN_ATTENTE",
  date_paiement: "",
  observation: "",
});

const montant = (valeur: number | string | null | undefined) =>
  Number(valeur ?? 0) || 0;

const formatMontant = (valeur: number) =>
  new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valeur);

const nomComplet = (p: Personnel) =>
  [p.nom, p.postnom, p.prenom].filter(Boolean).join(" ");

const netSalaire = (s: Partial<Salaire> | Formulaire) =>
  montant(s.salaire_base) +
  montant(s.primes) +
  montant(s.heures_supplementaires) +
  montant(s.allocations) -
  montant(s.retenues) -
  montant(s.avances);

const styles: Record<string, React.CSSProperties> = {
  page: {
    padding: 24,
    color: "#18181b",
    background: "#f7f7f8",
    minHeight: "100%",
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
  titre: { margin: 0, fontSize: 25, fontWeight: 800 },
  sousTitre: { color: "#71717a", marginTop: 6, fontSize: 13 },
  bouton: {
    padding: "10px 14px",
    border: "1px solid #e4e4e7",
    borderRadius: 8,
    cursor: "pointer",
    fontWeight: 700,
    background: "#fff",
    color: "#18181b",
  },
  rouge: {
    background: "#b91c1c",
    borderColor: "#b91c1c",
    color: "#fff",
  },
  cartes: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 14,
    marginBottom: 20,
  },
  carte: {
    background: "#fff",
    border: "1px solid #e4e4e7",
    borderRadius: 12,
    padding: 18,
  },
  etiquette: {
    display: "block",
    color: "#71717a",
    fontSize: 12,
    marginBottom: 8,
  },
  valeur: { fontSize: 22, fontWeight: 800 },
  panneau: {
    background: "#fff",
    border: "1px solid #e4e4e7",
    borderRadius: 12,
    padding: 18,
    marginBottom: 20,
  },
  grille: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 14,
  },
  champ: {
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 11px",
    border: "1px solid #d4d4d8",
    borderRadius: 8,
    background: "#fff",
    color: "#18181b",
    marginTop: 6,
    fontSize: 14,
  },
  label: { fontSize: 13, fontWeight: 700 },
  tableauConteneur: { overflowX: "auto", width: "100%" },
  tableau: {
    borderCollapse: "collapse",
    width: "100%",
    minWidth: 1050,
    fontSize: 13,
  },
  cellule: {
    borderBottom: "1px solid #e4e4e7",
    padding: "12px 10px",
    textAlign: "left",
    verticalAlign: "middle",
  },
  alerte: {
    padding: 12,
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#991b1b",
    borderRadius: 8,
    marginBottom: 16,
  },
  succes: {
    padding: 12,
    background: "#f0fdf4",
    border: "1px solid #bbf7d0",
    color: "#166534",
    borderRadius: 8,
    marginBottom: 16,
  },
};

export default function SalairesHotel({ establishmentId, onBack }: Props) {
  const [personnel, setPersonnel] = useState<Personnel[]>([]);
  const [salaires, setSalaires] = useState<Salaire[]>([]);
  const [form, setForm] = useState<Formulaire>(formulaireVide());
  const [editionId, setEditionId] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [filtreMois, setFiltreMois] = useState(moisActuel());
  const [filtreDevise, setFiltreDevise] = useState("TOUTES");
  const [filtreStatut, setFiltreStatut] = useState("TOUS");
  const [afficherFormulaire, setAfficherFormulaire] = useState(false);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Identifiant de l'établissement manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [personnelResultat, salairesResultat] = await Promise.all([
        supabase
          .from("personnel")
          .select(
            "id, nom, postnom, prenom, poste, salaire_base, devise, statut"
          )
          .eq("establishment_id", establishmentId)
          .order("nom", { ascending: true }),

        supabase
          .from("salaires")
          .select("*")
          .eq("establishment_id", establishmentId)
          .order("mois", { ascending: false })
          .order("created_at", { ascending: false }),
      ]);

      if (personnelResultat.error) throw personnelResultat.error;
      if (salairesResultat.error) throw salairesResultat.error;

      setPersonnel((personnelResultat.data ?? []) as Personnel[]);
      setSalaires((salairesResultat.data ?? []) as Salaire[]);
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les données de paie. Vérifiez vos droits Supabase."
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const personnelParId = useMemo(
    () => new Map(personnel.map((p) => [p.id, p])),
    [personnel]
  );

  const salairesFiltres = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");

    return salaires.filter((s) => {
      const p = s.personnel_id
        ? personnelParId.get(s.personnel_id)
        : undefined;
      const nom = p ? nomComplet(p).toLocaleLowerCase("fr") : "personnel non lié";
      const correspondRecherche =
        !terme ||
        nom.includes(terme) ||
        (p?.poste ?? "").toLocaleLowerCase("fr").includes(terme) ||
        (s.observation ?? "").toLocaleLowerCase("fr").includes(terme);

      return (
        correspondRecherche &&
        (!filtreMois || s.mois === filtreMois) &&
        (filtreDevise === "TOUTES" || s.devise === filtreDevise) &&
        (filtreStatut === "TOUS" || s.statut === filtreStatut)
      );
    });
  }, [
    salaires,
    personnelParId,
    recherche,
    filtreMois,
    filtreDevise,
    filtreStatut,
  ]);

  const totaux = useMemo(() => {
    const resultat = {
      CDF: { fiches: 0, net: 0, paye: 0, attente: 0 },
      USD: { fiches: 0, net: 0, paye: 0, attente: 0 },
    };

    for (const s of salairesFiltres) {
      if (s.devise !== "CDF" && s.devise !== "USD") continue;
      const groupe = resultat[s.devise];
      const net = netSalaire(s);

      groupe.fiches += 1;
      groupe.net += net;

      if (s.statut.toUpperCase() === "PAYE") {
        groupe.paye += net;
      } else {
        groupe.attente += net;
      }
    }

    return resultat;
  }, [salairesFiltres]);

  const modifierChamp = (champ: keyof Formulaire, valeur: string) => {
    setForm((ancien) => ({ ...ancien, [champ]: valeur }));
  };

  const ouvrirNouveau = () => {
    setEditionId(null);
    setForm(formulaireVide());
    setErreur("");
    setMessage("");
    setAfficherFormulaire(true);
  };

  const choisirPersonnel = (id: string) => {
    const p = personnel.find((item) => item.id === id);

    setForm((ancien) => ({
      ...ancien,
      personnel_id: id,
      salaire_base: p ? String(montant(p.salaire_base)) : ancien.salaire_base,
      devise: p && ["CDF", "USD"].includes(p.devise) ? p.devise : ancien.devise,
    }));
  };

  const ouvrirEdition = (s: Salaire) => {
    setEditionId(s.id);
    setForm({
      personnel_id: s.personnel_id ?? "",
      mois: s.mois,
      salaire_base: String(s.salaire_base),
      primes: String(s.primes),
      heures_supplementaires: String(s.heures_supplementaires),
      allocations: String(s.allocations),
      retenues: String(s.retenues),
      avances: String(s.avances),
      devise: s.devise,
      statut: s.statut,
      date_paiement: s.date_paiement ?? "",
      observation: s.observation ?? "",
    });
    setErreur("");
    setMessage("");
    setAfficherFormulaire(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const enregistrer = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErreur("");
    setMessage("");

    if (!establishmentId) {
      setErreur("Identifiant de l'établissement manquant.");
      return;
    }

    if (!form.mois || !/^\d{4}-\d{2}$/.test(form.mois)) {
      setErreur("Sélectionnez un mois valide.");
      return;
    }

    if (!["CDF", "USD"].includes(form.devise)) {
      setErreur("La devise doit être CDF ou USD.");
      return;
    }

    const champsNumeriques = [
      form.salaire_base,
      form.primes,
      form.heures_supplementaires,
      form.allocations,
      form.retenues,
      form.avances,
    ];

    if (
      champsNumeriques.some(
        (v) => v.trim() === "" || !Number.isFinite(Number(v)) || Number(v) < 0
      )
    ) {
      setErreur("Tous les montants doivent être des nombres positifs ou nuls.");
      return;
    }

    if (form.statut.toUpperCase() === "PAYE" && !form.date_paiement) {
      setErreur("Indiquez la date effective avant de marquer la paie comme payée.");
      return;
    }

    if (form.statut.toUpperCase() !== "PAYE" && form.date_paiement) {
      setErreur(
        "Pour éviter une date de paiement trompeuse, retirez la date ou choisissez le statut PAYE."
      );
      return;
    }

    const doublon = salaires.find(
      (s) =>
        s.id !== editionId &&
        s.personnel_id === (form.personnel_id || null) &&
        s.mois === form.mois &&
        s.devise === form.devise
    );

    if (doublon && form.personnel_id) {
      setErreur(
        "Une fiche de paie existe déjà pour cet employé, ce mois et cette devise. Ouvrez la fiche existante pour la modifier."
      );
      return;
    }

    const donnees = {
      establishment_id: establishmentId,
      personnel_id: form.personnel_id || null,
      mois: form.mois,
      salaire_base: Number(form.salaire_base),
      primes: Number(form.primes),
      heures_supplementaires: Number(form.heures_supplementaires),
      allocations: Number(form.allocations),
      retenues: Number(form.retenues),
      avances: Number(form.avances),
      devise: form.devise,
      statut: form.statut,
      date_paiement: form.statut === "PAYE" ? form.date_paiement : null,
      observation: form.observation.trim() || null,
      updated_at: new Date().toISOString(),
    };

    setEnregistrement(true);

    try {
      if (editionId) {
        const { error: erreurUpdate } = await supabase
          .from("salaires")
          .update(donnees)
          .eq("id", editionId)
          .eq("establishment_id", establishmentId);

        if (erreurUpdate) throw erreurUpdate;
        setMessage("Fiche de paie modifiée avec succès.");
      } else {
        const { error: erreurInsert } = await supabase
          .from("salaires")
          .insert(donnees);

        if (erreurInsert) throw erreurInsert;
        setMessage("Fiche de paie enregistrée avec succès.");
      }

      setAfficherFormulaire(false);
      setEditionId(null);
      setForm(formulaireVide());
      await chargerDonnees();
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Enregistrement impossible. Vérifiez les droits Supabase et la structure de la table."
      );
    } finally {
      setEnregistrement(false);
    }
  };

  const supprimer = async (s: Salaire) => {
    if (s.statut.toUpperCase() === "PAYE") {
      setErreur(
        "Cette fiche est marquée comme payée. Corrigez-la plutôt que de la supprimer."
      );
      return;
    }

    if (
      !window.confirm(
        "Voulez-vous vraiment supprimer cette fiche de paie en attente ?"
      )
    ) {
      return;
    }

    setErreur("");
    setMessage("");

    const { error: erreurSuppression } = await supabase
      .from("salaires")
      .delete()
      .eq("id", s.id)
      .eq("establishment_id", establishmentId);

    if (erreurSuppression) {
      setErreur(erreurSuppression.message);
      return;
    }

    setMessage("Fiche de paie supprimée.");
    await chargerDonnees();
  };

  const imprimer = () => {
    window.print();
  };

  const champMontant = (
    libelle: string,
    champ: keyof Formulaire
  ) => (
    <label style={styles.label} key={champ}>
      {libelle}
      <input
        style={styles.champ}
        type="number"
        min="0"
        step="0.01"
        required
        value={form[champ]}
        onChange={(e) => modifierChamp(champ, e.target.value)}
      />
    </label>
  );

  const netteFormulaire = netSalaire(form);

  return (
    <div style={styles.page}>
      <style>{`
        @media print {
          body { background: #fff !important; }
          .paie-no-print { display: none !important; }
          .paie-print { padding: 0 !important; background: #fff !important; }
          .paie-print table { min-width: 0 !important; font-size: 10px !important; }
          .paie-print th, .paie-print td { padding: 5px !important; }
          .paie-print section { break-inside: avoid; }
        }
      `}</style>

      <div className="paie-print">
        <header style={styles.header} className="paie-no-print">
          <div>
            <h1 style={styles.titre}>Gestion des salaires</h1>
            <div style={styles.sousTitre}>
              Paie du personnel · Calculs et historique
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button style={styles.bouton} onClick={onBack}>
              ← Retour
            </button>
            <button style={styles.bouton} onClick={imprimer}>
              Imprimer
            </button>
            <button
              style={{ ...styles.bouton, ...styles.rouge }}
              onClick={ouvrirNouveau}
            >
              + Nouvelle fiche
            </button>
          </div>
        </header>

        {erreur && (
          <div style={styles.alerte} role="alert">
            {erreur}
          </div>
        )}
        {message && <div style={styles.succes}>{message}</div>}

        <section style={styles.cartes}>
          {(["CDF", "USD"] as const).map((devise) => (
            <div style={styles.carte} key={devise}>
              <span style={styles.etiquette}>Net prévu · {devise}</span>
              <div style={styles.valeur}>
                {formatMontant(totaux[devise].net)}
              </div>
              <div style={styles.sousTitre}>
                {totaux[devise].fiches} fiche(s) affichée(s)
              </div>
            </div>
          ))}

          {(["CDF", "USD"] as const).map((devise) => (
            <div style={styles.carte} key={`paye-${devise}`}>
              <span style={styles.etiquette}>Déjà payé · {devise}</span>
              <div style={styles.valeur}>
                {formatMontant(totaux[devise].paye)}
              </div>
              <div style={styles.sousTitre}>
                En attente : {formatMontant(totaux[devise].attente)} {devise}
              </div>
            </div>
          ))}
        </section>

        {afficherFormulaire && (
          <section style={styles.panneau}>
            <h2 style={{ marginTop: 0 }}>
              {editionId ? "Modifier la fiche de paie" : "Nouvelle fiche de paie"}
            </h2>

            <form onSubmit={enregistrer}>
              <div style={styles.grille}>
                <label style={styles.label}>
                  Employé
                  <select
                    style={styles.champ}
                    value={form.personnel_id}
                    onChange={(e) => choisirPersonnel(e.target.value)}
                  >
                    <option value="">Sélectionner un employé</option>
                    {personnel.map((p) => (
                      <option key={p.id} value={p.id}>
                        {nomComplet(p)} — {p.poste}
                        {p.statut !== "actif" ? ` (${p.statut})` : ""}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={styles.label}>
                  Mois de paie
                  <input
                    style={styles.champ}
                    type="month"
                    required
                    value={form.mois}
                    onChange={(e) => modifierChamp("mois", e.target.value)}
                  />
                </label>

                <label style={styles.label}>
                  Devise
                  <select
                    style={styles.champ}
                    value={form.devise}
                    onChange={(e) => modifierChamp("devise", e.target.value)}
                  >
                    <option value="CDF">CDF — Franc congolais</option>
                    <option value="USD">USD — Dollar américain</option>
                  </select>
                </label>

                {champMontant("Salaire de base", "salaire_base")}
                {champMontant("Primes", "primes")}
                {champMontant(
                  "Montant des heures supplémentaires",
                  "heures_supplementaires"
                )}
                {champMontant("Allocations", "allocations")}
                {champMontant("Retenues", "retenues")}
                {champMontant("Avances à déduire", "avances")}

                <label style={styles.label}>
                  Statut de la paie
                  <select
                    style={styles.champ}
                    value={form.statut}
                    onChange={(e) => {
                      const statut = e.target.value;
                      setForm((ancien) => ({
                        ...ancien,
                        statut,
                        date_paiement:
                          statut === "PAYE" ? ancien.date_paiement : "",
                      }));
                    }}
                  >
                    <option value="EN_ATTENTE">En attente</option>
                    <option value="PAYE">Payé</option>
                  </select>
                </label>

                {form.statut === "PAYE" && (
                  <label style={styles.label}>
                    Date effective du paiement
                    <input
                      style={styles.champ}
                      type="date"
                      required
                      value={form.date_paiement}
                      onChange={(e) =>
                        modifierChamp("date_paiement", e.target.value)
                      }
                    />
                  </label>
                )}

                <label style={styles.label}>
                  Observation
                  <input
                    style={styles.champ}
                    value={form.observation}
                    maxLength={1000}
                    onChange={(e) =>
                      modifierChamp("observation", e.target.value)
                    }
                    placeholder="Ex. : salaire du mois..."
                  />
                </label>
              </div>

              <div
                style={{
                  ...styles.carte,
                  marginTop: 18,
                  background: "#fff7f7",
                  borderColor: "#fecaca",
                }}
              >
                <span style={styles.etiquette}>Salaire net calculé</span>
                <div style={{ ...styles.valeur, color: "#b91c1c" }}>
                  {formatMontant(netteFormulaire)} {form.devise}
                </div>
                <div style={styles.sousTitre}>
                  Base + primes + heures supplémentaires + allocations −
                  retenues − avances
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: 10,
                  marginTop: 18,
                  flexWrap: "wrap",
                }}
              >
                <button
                  type="submit"
                  disabled={enregistrement}
                  style={{
                    ...styles.bouton,
                    ...styles.rouge,
                    opacity: enregistrement ? 0.6 : 1,
                  }}
                >
                  {enregistrement
                    ? "Enregistrement..."
                    : editionId
                    ? "Enregistrer les modifications"
                    : "Enregistrer la fiche"}
                </button>
                <button
                  type="button"
                  style={styles.bouton}
                  onClick={() => {
                    setAfficherFormulaire(false);
                    setEditionId(null);
                    setErreur("");
                  }}
                >
                  Annuler
                </button>
              </div>
            </form>
          </section>
        )}

        <section style={styles.panneau}>
          <h2 style={{ marginTop: 0 }}>Historique des salaires</h2>

          <div
            className="paie-no-print"
            style={{ ...styles.grille, marginBottom: 18 }}
          >
            <label style={styles.label}>
              Recherche
              <input
                style={styles.champ}
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Nom, poste ou observation"
              />
            </label>

            <label style={styles.label}>
              Mois
              <input
                style={styles.champ}
                type="month"
                value={filtreMois}
                onChange={(e) => setFiltreMois(e.target.value)}
              />
            </label>

            <label style={styles.label}>
              Devise
              <select
                style={styles.champ}
                value={filtreDevise}
                onChange={(e) => setFiltreDevise(e.target.value)}
              >
                <option value="TOUTES">Toutes les devises</option>
                <option value="CDF">CDF</option>
                <option value="USD">USD</option>
              </select>
            </label>

            <label style={styles.label}>
              Statut
              <select
                style={styles.champ}
                value={filtreStatut}
                onChange={(e) => setFiltreStatut(e.target.value)}
              >
                <option value="TOUS">Tous les statuts</option>
                <option value="EN_ATTENTE">En attente</option>
                <option value="PAYE">Payé</option>
              </select>
            </label>

            <div style={{ alignSelf: "end" }}>
              <button
                style={styles.bouton}
                onClick={() => {
                  setRecherche("");
                  setFiltreMois("");
                  setFiltreDevise("TOUTES");
                  setFiltreStatut("TOUS");
                }}
              >
                Réinitialiser
              </button>
            </div>
          </div>

          {chargement ? (
            <p>Chargement des fiches de paie...</p>
          ) : salairesFiltres.length === 0 ? (
            <p style={{ color: "#71717a" }}>
              Aucune fiche de paie trouvée pour les filtres sélectionnés.
            </p>
          ) : (
            <div style={styles.tableauConteneur}>
              <table style={styles.tableau}>
                <thead>
                  <tr style={{ background: "#f4f4f5" }}>
                    {[
                      "Mois",
                      "Employé",
                      "Poste",
                      "Base",
                      "Primes",
                      "H. suppl.",
                      "Allocations",
                      "Retenues",
                      "Avances",
                      "Net",
                      "Devise",
                      "Statut",
                      "Date paiement",
                      "Actions",
                    ].map((titre) => (
                      <th key={titre} style={styles.cellule}>
                        {titre}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {salairesFiltres.map((s) => {
                    const p = s.personnel_id
                      ? personnelParId.get(s.personnel_id)
                      : undefined;
                    const paye = s.statut.toUpperCase() === "PAYE";

                    return (
                      <tr key={s.id}>
                        <td style={styles.cellule}>{s.mois}</td>
                        <td style={styles.cellule}>
                          {p ? nomComplet(p) : "Personnel non lié"}
                        </td>
                        <td style={styles.cellule}>{p?.poste ?? "—"}</td>
                        <td style={styles.cellule}>
                          {formatMontant(s.salaire_base)}
                        </td>
                        <td style={styles.cellule}>
                          {formatMontant(s.primes)}
                        </td>
                        <td style={styles.cellule}>
                          {formatMontant(s.heures_supplementaires)}
                        </td>
                        <td style={styles.cellule}>
                          {formatMontant(s.allocations)}
                        </td>
                        <td style={styles.cellule}>
                          {formatMontant(s.retenues)}
                        </td>
                        <td style={styles.cellule}>
                          {formatMontant(s.avances)}
                        </td>
                        <td style={{ ...styles.cellule, fontWeight: 800 }}>
                          {formatMontant(netSalaire(s))}
                        </td>
                        <td style={styles.cellule}>{s.devise}</td>
                        <td style={styles.cellule}>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "5px 8px",
                              borderRadius: 6,
                              fontWeight: 700,
                              color: paye ? "#166534" : "#92400e",
                              background: paye ? "#dcfce7" : "#fef3c7",
                            }}
                          >
                            {paye ? "Payé" : "En attente"}
                          </span>
                        </td>
                        <td style={styles.cellule}>
                          {s.date_paiement || "—"}
                        </td>
                        <td style={styles.cellule}>
                          <div
                            className="paie-no-print"
                            style={{
                              display: "flex",
                              gap: 6,
                              flexWrap: "wrap",
                            }}
                          >
                            <button
                              style={styles.bouton}
                              onClick={() => ouvrirEdition(s)}
                            >
                              Modifier
                            </button>
                            {!paye && (
                              <button
                                style={{
                                  ...styles.bouton,
                                  color: "#b91c1c",
                                }}
                                onClick={() => void supprimer(s)}
                              >
                                Supprimer
                              </button>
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
          <p style={styles.sousTitre}>
            {salairesFiltres.length} fiche(s) affichée(s). Les montants CDF et
            USD restent séparés et ne sont pas convertis entre eux.
          </p>
        </section>
      </div>
    </div>
  );
}
