import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Medicament = {
  id: string;
  establishment_id: string;
  code: string | null;
  nom: string;
  dosage: string | null;
  forme: string | null;
  stock_actuel: number;
  stock_minimum: number;
  prix_achat: number;
  prix_vente: number;
  actif: boolean;
};

type Lot = {
  id: string;
  medicament_id: string;
  numero_lot: string;
  date_peremption: string;
  quantite_initiale: number;
  quantite_restante: number;
  prix_achat_unitaire: number;
};

type Mouvement = {
  id: string;
  medicament_id: string;
  lot_id: string | null;
  type_mouvement: string;
  quantite: number;
  motif: string | null;
  reference_document: string | null;
  created_at: string;
};

type Onglet = "inventaire" | "pertes" | "historique";

type Props = {
  establishmentId: string;
};

const styles: Record<string, React.CSSProperties> = {
  page: {
    padding: 20,
    color: "#222",
    background: "#f7f7f8",
    minHeight: "100%",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 20,
  },
  title: { margin: 0, color: "#181818", fontSize: 25 },
  subtitle: { margin: "7px 0 0", color: "#666", fontSize: 14 },
  stats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: 12,
    marginBottom: 20,
  },
  stat: {
    padding: 16,
    background: "#fff",
    border: "1px solid #e7e7e7",
    borderRadius: 12,
  },
  statLabel: { color: "#666", fontSize: 13, marginBottom: 8 },
  statValue: { fontSize: 23, fontWeight: 700, color: "#222" },
  panel: {
    background: "#fff",
    border: "1px solid #e7e7e7",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  tabs: { display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  input: {
    padding: "10px 12px",
    border: "1px solid #d8d8d8",
    borderRadius: 8,
    width: "100%",
    boxSizing: "border-box",
    fontSize: 14,
    background: "#fff",
    color: "#222",
  },
  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 600,
    marginBottom: 6,
    color: "#444",
  },
  button: {
    border: 0,
    borderRadius: 8,
    padding: "10px 14px",
    cursor: "pointer",
    background: "#c62828",
    color: "#fff",
    fontWeight: 600,
  },
  secondaryButton: {
    border: "1px solid #ddd",
    borderRadius: 8,
    padding: "10px 14px",
    cursor: "pointer",
    background: "#fff",
    color: "#222",
    fontWeight: 600,
  },
  tableWrap: { overflowX: "auto", width: "100%" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: 13 },
  th: {
    textAlign: "left",
    padding: "12px 10px",
    background: "#f5f5f5",
    borderBottom: "1px solid #e5e5e5",
    whiteSpace: "nowrap",
  },
  td: {
    padding: "12px 10px",
    borderBottom: "1px solid #eee",
    verticalAlign: "middle",
  },
  badge: {
    display: "inline-block",
    borderRadius: 20,
    padding: "4px 8px",
    fontSize: 11,
    fontWeight: 700,
  },
  message: {
    padding: 12,
    borderRadius: 8,
    background: "#fff5f5",
    border: "1px solid #f0caca",
    color: "#8e2020",
    marginBottom: 14,
  },
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("fr-FR");
}

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("fr-FR");
}

function formatNumber(value: number | null | undefined) {
  return Number(value || 0).toLocaleString("fr-FR");
}

export default function InventairesPharmacie({
  establishmentId,
}: Props) {
  const [onglet, setOnglet] = useState<Onglet>("inventaire");
  const [medicaments, setMedicaments] = useState<Medicament[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);
  const [mouvements, setMouvements] = useState<Mouvement[]>([]);
  const [recherche, setRecherche] = useState("");
  const [chargement, setChargement] = useState(true);
  const [enregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");

  const [medicamentId, setMedicamentId] = useState("");
  const [lotId, setLotId] = useState("");
  const [quantitePhysique, setQuantitePhysique] = useState("");
  const [typePerte, setTypePerte] = useState("PERTE");
  const [quantitePerte, setQuantitePerte] = useState("");
  const [motif, setMotif] = useState("");
  const [reference, setReference] = useState("");

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("L'identifiant de l'établissement est manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [medicamentsResult, lotsResult, mouvementsResult] =
        await Promise.all([
          supabase
            .from("pharmacie_medicaments")
            .select(
              "id, establishment_id, code, nom, dosage, forme, stock_actuel, stock_minimum, prix_achat, prix_vente, actif",
            )
            .eq("establishment_id", establishmentId)
            .eq("actif", true)
            .order("nom"),
          supabase
            .from("pharmacie_lots")
            .select(
              "id, medicament_id, numero_lot, date_peremption, quantite_initiale, quantite_restante, prix_achat_unitaire",
            )
            .eq("establishment_id", establishmentId)
            .order("date_peremption"),
          supabase
            .from("pharmacie_mouvements_stock")
            .select(
              "id, medicament_id, lot_id, type_mouvement, quantite, motif, reference_document, created_at",
            )
            .eq("establishment_id", establishmentId)
            .order("created_at", { ascending: false })
            .limit(300),
        ]);

      if (medicamentsResult.error) throw medicamentsResult.error;
      if (lotsResult.error) throw lotsResult.error;
      if (mouvementsResult.error) throw mouvementsResult.error;

      const meds = (medicamentsResult.data || []) as Medicament[];
      setMedicaments(meds);
      setLots((lotsResult.data || []) as Lot[]);
      setMouvements((mouvementsResult.data || []) as Mouvement[]);

      if (!medicamentId && meds.length > 0) {
        setMedicamentId(meds[0].id);
      }
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les données de la pharmacie.",
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId, medicamentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const medicamentSelectionne = medicaments.find(
    (medicament) => medicament.id === medicamentId,
  );

  const lotsDuMedicament = useMemo(
    () => lots.filter((lot) => lot.medicament_id === medicamentId),
    [lots, medicamentId],
  );

  const lotsDisponibles = useMemo(
    () =>
      lotsDuMedicament.filter(
        (lot) => Number(lot.quantite_restante) > 0,
      ),
    [lotsDuMedicament],
  );

  const medicamentsFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();

    if (!terme) return medicaments;

    return medicaments.filter((medicament) =>
      [
        medicament.nom,
        medicament.code || "",
        medicament.dosage || "",
        medicament.forme || "",
      ].some((valeur) => valeur.toLowerCase().includes(terme)),
    );
  }, [medicaments, recherche]);

  const stockTotal = medicaments.reduce(
    (total, medicament) => total + Number(medicament.stock_actuel || 0),
    0,
  );

  const stockFaible = medicaments.filter(
    (medicament) =>
      Number(medicament.stock_actuel) <=
      Number(medicament.stock_minimum),
  ).length;

  const valeurAchatStock = medicaments.reduce(
    (total, medicament) =>
      total +
      Number(medicament.stock_actuel || 0) *
        Number(medicament.prix_achat || 0),
    0,
  );

  const lotsExpires = lots.filter(
    (lot) =>
      new Date(`${lot.date_peremption}T23:59:59`).getTime() <
      Date.now(),
  ).length;

  const lotsPeremptionProche = lots.filter((lot) => {
    const jours =
      (new Date(`${lot.date_peremption}T00:00:00`).getTime() -
        new Date().setHours(0, 0, 0, 0)) /
      86400000;

    return jours >= 0 && jours <= 90 && Number(lot.quantite_restante) > 0;
  }).length;

  function nettoyerMessages() {
    setErreur("");
    setSucces("");
  }

  async function enregistrerInventaire() {
    nettoyerMessages();

    if (!medicamentSelectionne) {
      setErreur("Sélectionnez un médicament.");
      return;
    }

    const physique = Number(quantitePhysique);

    if (
      quantitePhysique.trim() === "" ||
      !Number.isInteger(physique) ||
      physique < 0
    ) {
      setErreur("Entrez une quantité physique entière égale ou supérieure à zéro.");
      return;
    }

    const systeme = Number(medicamentSelectionne.stock_actuel);

    if (physique === systeme) {
      setSucces("Inventaire vérifié : aucune différence de stock.");
      return;
    }

    setErreur(
      "Aucun ajustement n'a été enregistré. Le stock doit être ajusté par une fonction SQL transactionnelle afin de garder les lots et le stock global cohérents. Installez d'abord la fonction SQL d'ajustement adaptée à votre base.",
    );
  }

  async function enregistrerPerte() {
    nettoyerMessages();

    if (!medicamentSelectionne) {
      setErreur("Sélectionnez un médicament.");
      return;
    }

    const quantite = Number(quantitePerte);

    if (
      quantitePerte.trim() === "" ||
      !Number.isInteger(quantite) ||
      quantite <= 0
    ) {
      setErreur("La quantité de perte doit être un entier supérieur à zéro.");
      return;
    }

    if (!motif.trim()) {
      setErreur("Précisez le motif de la perte ou de l'ajustement.");
      return;
    }

    if (quantite > Number(medicamentSelectionne.stock_actuel)) {
      setErreur("La quantité demandée dépasse le stock global disponible.");
      return;
    }

    if (!lotId) {
      setErreur(
        "Sélectionnez un lot précis pour éviter de diminuer le stock sans mettre à jour les lots.",
      );
      return;
    }

    const lot = lots.find((item) => item.id === lotId);

    if (!lot || lot.medicament_id !== medicamentId) {
      setErreur("Le lot sélectionné ne correspond pas au médicament.");
      return;
    }

    if (quantite > Number(lot.quantite_restante)) {
      setErreur("La quantité dépasse le stock disponible dans ce lot.");
      return;
    }

    setErreur(
      "La perte n'a pas été enregistrée. Installez d'abord la fonction SQL transactionnelle d'ajustement du stock pour modifier simultanément le lot, le stock global et le journal des mouvements.",
    );
  }

  const onglets: { id: Onglet; label: string }[] = [
    { id: "inventaire", label: "Inventaire physique" },
    { id: "pertes", label: "Pertes et ajustements" },
    { id: "historique", label: "Historique des mouvements" },
  ];

  if (chargement) {
    return (
      <div style={styles.page}>
        <p>Chargement des données de la pharmacie...</p>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Inventaire de la pharmacie</h1>
          <p style={styles.subtitle}>
            Contrôle des stocks, suivi des lots et traçabilité des mouvements.
          </p>
        </div>

        <button
          type="button"
          style={styles.secondaryButton}
          onClick={() => void chargerDonnees()}
        >
          Actualiser
        </button>
      </div>

      {erreur && (
        <div role="alert" style={styles.message}>
          {erreur}
        </div>
      )}

      {succes && (
        <div
          role="status"
          style={{
            ...styles.message,
            background: "#f0fff4",
            borderColor: "#b7e4c7",
            color: "#176b36",
          }}
        >
          {succes}
        </div>
      )}

      <div style={styles.stats}>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Médicaments actifs</div>
          <div style={styles.statValue}>{formatNumber(medicaments.length)}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Unités en stock</div>
          <div style={styles.statValue}>{formatNumber(stockTotal)}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Stocks faibles ou épuisés</div>
          <div style={styles.statValue}>{formatNumber(stockFaible)}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Lots périmés</div>
          <div style={styles.statValue}>{formatNumber(lotsExpires)}</div>
        </div>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Lots expirant sous 90 jours</div>
          <div style={styles.statValue}>
            {formatNumber(lotsPeremptionProche)}
          </div>
        </div>
        <div style={styles.stat}>
          <div style={styles.statLabel}>Valeur d'achat estimée du stock</div>
          <div style={styles.statValue}>
            {formatNumber(valeurAchatStock)}{" "}
            <span style={{ fontSize: 12 }}>devise de la base</span>
          </div>
        </div>
      </div>

      <div style={styles.tabs}>
        {onglets.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setOnglet(item.id);
              nettoyerMessages();
            }}
            style={
              onglet === item.id ? styles.button : styles.secondaryButton
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      {onglet === "inventaire" && (
        <>
          <section style={styles.panel}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>
              Enregistrer un inventaire physique
            </h2>

            <p style={{ color: "#666", fontSize: 13 }}>
              Comparez la quantité réellement comptée avec le stock enregistré.
              Cette version ne modifie pas le stock tant que la fonction SQL
              transactionnelle n'est pas installée.
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: 14,
              }}
            >
              <div>
                <label style={styles.label}>Médicament</label>
                <select
                  style={styles.input}
                  value={medicamentId}
                  onChange={(event) => {
                    setMedicamentId(event.target.value);
                    setLotId("");
                    setQuantitePhysique("");
                  }}
                >
                  <option value="">Sélectionner un médicament</option>
                  {medicaments.map((medicament) => (
                    <option key={medicament.id} value={medicament.id}>
                      {medicament.nom}
                      {medicament.dosage ? ` — ${medicament.dosage}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={styles.label}>Stock théorique</label>
                <input
                  style={styles.input}
                  value={
                    medicamentSelectionne
                      ? String(medicamentSelectionne.stock_actuel)
                      : ""
                  }
                  readOnly
                />
              </div>

              <div>
                <label style={styles.label}>Quantité physique comptée</label>
                <input
                  style={styles.input}
                  type="number"
                  min="0"
                  step="1"
                  value={quantitePhysique}
                  onChange={(event) =>
                    setQuantitePhysique(event.target.value)
                  }
                  placeholder="Ex. : 45"
                />
              </div>
            </div>

            {medicamentSelectionne && quantitePhysique !== "" && (
              <p style={{ marginTop: 14 }}>
                Écart constaté :{" "}
                <strong>
                  {formatNumber(
                    Number(quantitePhysique) -
                      Number(medicamentSelectionne.stock_actuel),
                  )}
                </strong>{" "}
                unité(s)
              </p>
            )}

            <button
              type="button"
              style={{ ...styles.button, marginTop: 12 }}
              disabled={enregistrement}
              onClick={() => void enregistrerInventaire()}
            >
              Enregistrer le contrôle
            </button>
          </section>

          <section style={styles.panel}>
            <h2 style={{ marginTop: 0, fontSize: 18 }}>
              État actuel du stock
            </h2>

            <div style={{ marginBottom: 14 }}>
              <input
                style={styles.input}
                value={recherche}
                onChange={(event) => setRecherche(event.target.value)}
                placeholder="Rechercher un médicament, code, dosage..."
              />
            </div>

            <div style={styles.tableWrap}>
              <table style={styles.table}>
                <thead>
                  <tr>
                    <th style={styles.th}>Code</th>
                    <th style={styles.th}>Médicament</th>
                    <th style={styles.th}>Dosage</th>
                    <th style={styles.th}>Stock actuel</th>
                    <th style={styles.th}>Stock minimum</th>
                    <th style={styles.th}>État</th>
                  </tr>
                </thead>
                <tbody>
                  {medicamentsFiltres.map((medicament) => {
                    const faible =
                      Number(medicament.stock_actuel) <=
                      Number(medicament.stock_minimum);

                    return (
                      <tr key={medicament.id}>
                        <td style={styles.td}>{medicament.code || "—"}</td>
                        <td style={styles.td}>{medicament.nom}</td>
                        <td style={styles.td}>{medicament.dosage || "—"}</td>
                        <td style={styles.td}>
                          {formatNumber(medicament.stock_actuel)}
                        </td>
                        <td style={styles.td}>
                          {formatNumber(medicament.stock_minimum)}
                        </td>
                        <td style={styles.td}>
                          <span
                            style={{
                              ...styles.badge,
                              background: faible ? "#fff0f0" : "#e9f8ee",
                              color: faible ? "#b42318" : "#18733a",
                            }}
                          >
                            {Number(medicament.stock_actuel) === 0
                              ? "ÉPUISÉ"
                              : faible
                                ? "STOCK FAIBLE"
                                : "NORMAL"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}

                  {medicamentsFiltres.length === 0 && (
                    <tr>
                      <td style={styles.td} colSpan={6}>
                        Aucun médicament trouvé.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {onglet === "pertes" && (
        <section style={styles.panel}>
          <h2 style={{ marginTop: 0, fontSize: 18 }}>
            Enregistrer une perte ou un ajustement
          </h2>

          <p style={{ color: "#666", fontSize: 13 }}>
            Exemples : médicament cassé, périmé, perdu ou retour fournisseur.
            L'enregistrement effectif nécessite la fonction SQL transactionnelle
            qui met à jour le lot, le stock global et le journal.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: 14,
            }}
          >
            <div>
              <label style={styles.label}>Médicament</label>
              <select
                style={styles.input}
                value={medicamentId}
                onChange={(event) => {
                  setMedicamentId(event.target.value);
                  setLotId("");
                }}
              >
                <option value="">Sélectionner un médicament</option>
                {medicaments.map((medicament) => (
                  <option key={medicament.id} value={medicament.id}>
                    {medicament.nom}
                    {medicament.dosage ? ` — ${medicament.dosage}` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={styles.label}>Type d'opération</label>
              <select
                style={styles.input}
                value={typePerte}
                onChange={(event) => setTypePerte(event.target.value)}
              >
                <option value="PERTE">Perte</option>
                <option value="CASSE">Casse</option>
                <option value="PEREMPTION">Périmé</option>
                <option value="RETOUR_FOURNISSEUR">Retour fournisseur</option>
                <option value="AJUSTEMENT_SORTIE">Ajustement négatif</option>
              </select>
            </div>

            <div>
              <label style={styles.label}>Lot concerné</label>
              <select
                style={styles.input}
                value={lotId}
                onChange={(event) => setLotId(event.target.value)}
              >
                <option value="">Sélectionner un lot</option>
                {lotsDisponibles.map((lot) => (
                  <option key={lot.id} value={lot.id}>
                    {lot.numero_lot} — reste {lot.quantite_restante} — péremption{" "}
                    {formatDate(lot.date_peremption)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={styles.label}>Quantité</label>
              <input
                style={styles.input}
                type="number"
                min="1"
                step="1"
                value={quantitePerte}
                onChange={(event) => setQuantitePerte(event.target.value)}
                placeholder="Ex. : 2"
              />
            </div>

            <div>
              <label style={styles.label}>Référence du document (facultatif)</label>
              <input
                style={styles.input}
                value={reference}
                onChange={(event) => setReference(event.target.value)}
                placeholder="Ex. : PV-2026-001"
              />
            </div>

            <div>
              <label style={styles.label}>Motif obligatoire</label>
              <input
                style={styles.input}
                value={motif}
                onChange={(event) => setMotif(event.target.value)}
                placeholder="Décrire la raison"
              />
            </div>
          </div>

          <button
            type="button"
            style={{ ...styles.button, marginTop: 16 }}
            disabled={enregistrement}
            onClick={() => void enregistrerPerte()}
          >
            Enregistrer la perte
          </button>
        </section>
      )}

      {onglet === "historique" && (
        <section style={styles.panel}>
          <h2 style={{ marginTop: 0, fontSize: 18 }}>
            Historique des mouvements de stock
          </h2>

          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Date</th>
                  <th style={styles.th}>Médicament</th>
                  <th style={styles.th}>Type</th>
                  <th style={styles.th}>Quantité</th>
                  <th style={styles.th}>Référence</th>
                  <th style={styles.th}>Motif</th>
                </tr>
              </thead>
              <tbody>
                {mouvements.map((mouvement) => {
                  const medicament = medicaments.find(
                    (item) => item.id === mouvement.medicament_id,
                  );

                  return (
                    <tr key={mouvement.id}>
                      <td style={styles.td}>
                        {formatDateTime(mouvement.created_at)}
                      </td>
                      <td style={styles.td}>
                        {medicament?.nom || "Médicament indisponible"}
                      </td>
                      <td style={styles.td}>{mouvement.type_mouvement}</td>
                      <td style={styles.td}>
                        {formatNumber(mouvement.quantite)}
                      </td>
                      <td style={styles.td}>
                        {mouvement.reference_document || "—"}
                      </td>
                      <td style={styles.td}>{mouvement.motif || "—"}</td>
                    </tr>
                  );
                })}

                {mouvements.length === 0 && (
                  <tr>
                    <td style={styles.td} colSpan={6}>
                      Aucun mouvement enregistré.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}