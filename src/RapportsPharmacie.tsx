import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Medicament = {
  id: string;
  establishment_id: string;
  code: string | null;
  nom: string;
  principe_actif: string | null;
  dosage: string | null;
  forme: string | null;
  categorie: string | null;
  laboratoire: string | null;
  prix_achat: number;
  prix_vente: number;
  stock_actuel: number;
  stock_minimum: number;
  actif: boolean;
  created_at: string;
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
  utilisateur_id: string | null;
  created_at: string;
};

type Props = {
  establishmentId: string;
};

type Periode = "TOUT" | "JOUR" | "MOIS" | "ANNEE";

const style: Record<string, React.CSSProperties> = {
  page: {
    padding: 20,
    background: "#f7f7f8",
    color: "#222",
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
  title: {
    margin: 0,
    color: "#181818",
    fontSize: 25,
  },
  subtitle: {
    margin: "7px 0 0",
    color: "#666",
    fontSize: 14,
  },
  cards: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
    gap: 12,
    marginBottom: 20,
  },
  card: {
    background: "#fff",
    border: "1px solid #e6e6e6",
    borderRadius: 12,
    padding: 16,
  },
  cardLabel: {
    color: "#666",
    fontSize: 13,
    marginBottom: 8,
  },
  cardValue: {
    color: "#222",
    fontSize: 23,
    fontWeight: 700,
  },
  panel: {
    background: "#fff",
    border: "1px solid #e6e6e6",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  filters: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 16,
  },
  input: {
    padding: "10px 12px",
    border: "1px solid #ddd",
    borderRadius: 8,
    background: "#fff",
    color: "#222",
    fontSize: 14,
    minWidth: 160,
    flex: "1 1 180px",
    boxSizing: "border-box",
  },
  button: {
    padding: "10px 14px",
    borderRadius: 8,
    border: 0,
    background: "#c62828",
    color: "#fff",
    fontWeight: 600,
    cursor: "pointer",
  },
  secondary: {
    padding: "10px 14px",
    borderRadius: 8,
    border: "1px solid #ddd",
    background: "#fff",
    color: "#222",
    fontWeight: 600,
    cursor: "pointer",
  },
  tableWrap: {
    overflowX: "auto",
    width: "100%",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: 13,
  },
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
    verticalAlign: "top",
  },
  error: {
    background: "#fff0f0",
    color: "#a61b1b",
    border: "1px solid #f0cccc",
    borderRadius: 8,
    padding: 12,
    marginBottom: 14,
  },
  note: {
    background: "#fff8e8",
    color: "#745000",
    border: "1px solid #f0dfb2",
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    fontSize: 13,
  },
};

function formatNombre(value: number) {
  return Number(value || 0).toLocaleString("fr-FR");
}

function formatMontant(value: number) {
  return Number(value || 0).toLocaleString("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("fr-FR");
}

function formatDateHeure(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("fr-FR");
}

function dateDebut(periode: Periode): Date | null {
  const maintenant = new Date();

  if (periode === "TOUT") return null;

  if (periode === "JOUR") {
    maintenant.setHours(0, 0, 0, 0);
    return maintenant;
  }

  if (periode === "MOIS") {
    return new Date(
      maintenant.getFullYear(),
      maintenant.getMonth(),
      1,
    );
  }

  return new Date(maintenant.getFullYear(), 0, 1);
}

export default function RapportsPharmacie({
  establishmentId,
}: Props) {
  const [medicaments, setMedicaments] = useState<Medicament[]>([]);
  const [lots, setLots] = useState<Lot[]>([]);
  const [mouvements, setMouvements] = useState<Mouvement[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [recherche, setRecherche] = useState("");
  const [periode, setPeriode] = useState<Periode>("MOIS");
  const [rapport, setRapport] = useState<
    "STOCK" | "MOUVEMENTS" | "PEREMPTION"
  >("STOCK");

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
              "id, establishment_id, code, nom, principe_actif, dosage, forme, categorie, laboratoire, prix_achat, prix_vente, stock_actuel, stock_minimum, actif, created_at",
            )
            .eq("establishment_id", establishmentId)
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
              "id, medicament_id, lot_id, type_mouvement, quantite, motif, reference_document, utilisateur_id, created_at",
            )
            .eq("establishment_id", establishmentId)
            .order("created_at", { ascending: false })
            .limit(2000),
        ]);

      if (medicamentsResult.error) throw medicamentsResult.error;
      if (lotsResult.error) throw lotsResult.error;
      if (mouvementsResult.error) throw mouvementsResult.error;

      setMedicaments((medicamentsResult.data || []) as Medicament[]);
      setLots((lotsResult.data || []) as Lot[]);
      setMouvements((mouvementsResult.data || []) as Mouvement[]);
    } catch (error) {
      setErreur(
        error instanceof Error
          ? error.message
          : "Impossible de charger les rapports de la pharmacie.",
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const mouvementsPeriode = useMemo(() => {
    const debut = dateDebut(periode);

    return mouvements.filter((mouvement) => {
      if (!debut) return true;

      return new Date(mouvement.created_at).getTime() >= debut.getTime();
    });
  }, [mouvements, periode]);

  const medicamentsFiltres = useMemo(() => {
    const terme = recherche.trim().toLowerCase();

    if (!terme) return medicaments;

    return medicaments.filter((medicament) =>
      [
        medicament.code || "",
        medicament.nom,
        medicament.principe_actif || "",
        medicament.categorie || "",
        medicament.laboratoire || "",
      ].some((valeur) => valeur.toLowerCase().includes(terme)),
    );
  }, [medicaments, recherche]);

  const valeurAchat = medicaments.reduce(
    (total, medicament) =>
      total +
      Number(medicament.stock_actuel || 0) *
        Number(medicament.prix_achat || 0),
    0,
  );

  const valeurVenteTheorique = medicaments.reduce(
    (total, medicament) =>
      total +
      Number(medicament.stock_actuel || 0) *
        Number(medicament.prix_vente || 0),
    0,
  );

  const stockFaible = medicaments.filter(
    (medicament) =>
      Number(medicament.stock_actuel) <=
      Number(medicament.stock_minimum),
  ).length;

  const ruptures = medicaments.filter(
    (medicament) => Number(medicament.stock_actuel) <= 0,
  ).length;

  const stockPerime = lots.filter(
    (lot) =>
      lot.date_peremption < new Date().toISOString().slice(0, 10) &&
      Number(lot.quantite_restante) > 0,
  );

  const stockPeremptionProche = lots.filter((lot) => {
    const date = new Date(`${lot.date_peremption}T00:00:00`);
    const aujourdHui = new Date();

    aujourdHui.setHours(0, 0, 0, 0);

    const jours =
      (date.getTime() - aujourdHui.getTime()) / 86400000;

    return (
      jours >= 0 &&
      jours <= 90 &&
      Number(lot.quantite_restante) > 0
    );
  });

  const mouvementsEntree = mouvementsPeriode.filter((mouvement) =>
    ["ENTREE", "AJUSTEMENT_ENTREE", "RETOUR_CLIENT"].includes(
      mouvement.type_mouvement.toUpperCase(),
    ),
  );

  const mouvementsSortie = mouvementsPeriode.filter((mouvement) =>
    [
      "SORTIE",
      "VENTE",
      "PERTE",
      "CASSE",
      "PEREMPTION",
      "RETOUR_FOURNISSEUR",
      "AJUSTEMENT_SORTIE",
    ].includes(mouvement.type_mouvement.toUpperCase()),
  );

  const quantiteEntree = mouvementsEntree.reduce(
    (total, mouvement) => total + Number(mouvement.quantite || 0),
    0,
  );

  const quantiteSortie = mouvementsSortie.reduce(
    (total, mouvement) => total + Number(mouvement.quantite || 0),
    0,
  );

  function nomMedicament(id: string) {
    return (
      medicaments.find((medicament) => medicament.id === id)?.nom ||
      "Médicament supprimé ou inaccessible"
    );
  }

  function exporterCSV() {
    let lignes: string[][] = [];

    if (rapport === "STOCK") {
      lignes = [
        [
          "Code",
          "Médicament",
          "Principe actif",
          "Catégorie",
          "Stock actuel",
          "Stock minimum",
          "Prix achat unitaire",
          "Prix vente unitaire",
          "Valeur achat stock",
          "Valeur vente théorique",
        ],
        ...medicamentsFiltres.map((medicament) => [
          medicament.code || "",
          medicament.nom,
          medicament.principe_actif || "",
          medicament.categorie || "",
          String(medicament.stock_actuel),
          String(medicament.stock_minimum),
          String(medicament.prix_achat),
          String(medicament.prix_vente),
          String(
            Number(medicament.stock_actuel) *
              Number(medicament.prix_achat),
          ),
          String(
            Number(medicament.stock_actuel) *
              Number(medicament.prix_vente),
          ),
        ]),
      ];
    } else if (rapport === "MOUVEMENTS") {
      lignes = [
        [
          "Date",
          "Médicament",
          "Type",
          "Quantité",
          "Motif",
          "Référence",
          "Utilisateur",
        ],
        ...mouvementsPeriode.map((mouvement) => [
          mouvement.created_at,
          nomMedicament(mouvement.medicament_id),
          mouvement.type_mouvement,
          String(mouvement.quantite),
          mouvement.motif || "",
          mouvement.reference_document || "",
          mouvement.utilisateur_id || "",
        ]),
      ];
    } else {
      lignes = [
        [
          "Médicament",
          "Numéro de lot",
          "Date de péremption",
          "Quantité restante",
          "État",
        ],
        ...lots
          .filter((lot) => Number(lot.quantite_restante) > 0)
          .map((lot) => [
            nomMedicament(lot.medicament_id),
            lot.numero_lot,
            lot.date_peremption,
            String(lot.quantite_restante),
            lot.date_peremption <
            new Date().toISOString().slice(0, 10)
              ? "PÉRIMÉ"
              : lot.date_peremption <=
                  new Date(Date.now() + 90 * 86400000)
                    .toISOString()
                    .slice(0, 10)
                ? "PÉREMPTION PROCHE"
                : "VALIDE",
          ]),
      ];
    }

    const contenu = lignes
      .map((ligne) =>
        ligne
          .map(
            (cellule) =>
              `"${String(cellule).replace(/"/g, '""')}"`,
          )
          .join(";"),
      )
      .join("\r\n");

    const blob = new Blob(["\uFEFF", contenu], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const lien = document.createElement("a");

    lien.href = url;
    lien.download = `rapport-pharmacie-${rapport.toLowerCase()}.csv`;
    lien.click();

    URL.revokeObjectURL(url);
  }

  return (
    <div style={style.page}>
      <div style={style.header}>
        <div>
          <h1 style={style.title}>Rapports de la pharmacie</h1>
          <p style={style.subtitle}>
            Analyse des stocks, des mouvements et des dates de péremption.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            style={style.secondary}
            onClick={() => window.print()}
          >
            Imprimer
          </button>

          <button
            type="button"
            style={style.secondary}
            onClick={exporterCSV}
          >
            Exporter CSV
          </button>

          <button
            type="button"
            style={style.button}
            onClick={() => void chargerDonnees()}
          >
            Actualiser
          </button>
        </div>
      </div>

      {erreur && (
        <div role="alert" style={style.error}>
          {erreur}
        </div>
      )}

      <div style={style.note}>
        Les montants ci-dessous sont calculés dans la devise utilisée par les
        prix enregistrés. Vérifie que tous les prix sont dans la même devise
        avant d'interpréter les totaux. Ce rapport n'invente pas de chiffre
        d'affaires : les ventes et achats doivent être reliés à leurs tables
        réelles pour calculer les recettes et bénéfices.
      </div>

      <div style={style.cards}>
        <div style={style.card}>
          <div style={style.cardLabel}>Médicaments actifs</div>
          <div style={style.cardValue}>
            {formatNombre(medicaments.filter((m) => m.actif).length)}
          </div>
        </div>

        <div style={style.card}>
          <div style={style.cardLabel}>Unités en stock</div>
          <div style={style.cardValue}>
            {formatNombre(
              medicaments.reduce(
                (total, medicament) =>
                  total + Number(medicament.stock_actuel || 0),
                0,
              ),
            )}
          </div>
        </div>

        <div style={style.card}>
          <div style={style.cardLabel}>Stocks faibles ou épuisés</div>
          <div style={style.cardValue}>{formatNombre(stockFaible)}</div>
        </div>

        <div style={style.card}>
          <div style={style.cardLabel}>Ruptures de stock</div>
          <div style={style.cardValue}>{formatNombre(ruptures)}</div>
        </div>

        <div style={style.card}>
          <div style={style.cardLabel}>Valeur d'achat estimée</div>
          <div style={style.cardValue}>{formatMontant(valeurAchat)}</div>
        </div>

        <div style={style.card}>
          <div style={style.cardLabel}>Valeur de vente théorique</div>
          <div style={style.cardValue}>
            {formatMontant(valeurVenteTheorique)}
          </div>
        </div>

        <div style={style.card}>
          <div style={style.cardLabel}>Lots périmés avec stock</div>
          <div style={style.cardValue}>
            {formatNombre(stockPerime.length)}
          </div>
        </div>

        <div style={style.card}>
          <div style={style.cardLabel}>Lots expirant sous 90 jours</div>
          <div style={style.cardValue}>
            {formatNombre(stockPeremptionProche.length)}
          </div>
        </div>
      </div>

      <section style={style.panel}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>
          Rapports disponibles
        </h2>

        <div style={style.filters}>
          <select
            style={style.input}
            value={rapport}
            onChange={(event) =>
              setRapport(
                event.target.value as
                  | "STOCK"
                  | "MOUVEMENTS"
                  | "PEREMPTION",
              )
            }
          >
            <option value="STOCK">Rapport du stock</option>
            <option value="MOUVEMENTS">Rapport des mouvements</option>
            <option value="PEREMPTION">Rapport des péremptions</option>
          </select>

          <select
            style={style.input}
            value={periode}
            onChange={(event) =>
              setPeriode(event.target.value as Periode)
            }
          >
            <option value="JOUR">Mouvements du jour</option>
            <option value="MOIS">Mouvements du mois</option>
            <option value="ANNEE">Mouvements de l'année</option>
            <option value="TOUT">Toute la période disponible</option>
          </select>

          <input
            style={style.input}
            value={recherche}
            onChange={(event) => setRecherche(event.target.value)}
            placeholder="Rechercher un médicament..."
          />
        </div>

        {chargement ? (
          <p>Chargement des rapports...</p>
        ) : (
          <>
            {rapport === "STOCK" && (
              <div style={style.tableWrap}>
                <table style={style.table}>
                  <thead>
                    <tr>
                      <th style={style.th}>Code</th>
                      <th style={style.th}>Médicament</th>
                      <th style={style.th}>Catégorie</th>
                      <th style={style.th}>Stock</th>
                      <th style={style.th}>Minimum</th>
                      <th style={style.th}>Prix d'achat</th>
                      <th style={style.th}>Prix de vente</th>
                      <th style={style.th}>Valeur du stock</th>
                    </tr>
                  </thead>

                  <tbody>
                    {medicamentsFiltres.map((medicament) => (
                      <tr key={medicament.id}>
                        <td style={style.td}>{medicament.code || "—"}</td>
                        <td style={style.td}>
                          <strong>{medicament.nom}</strong>
                          <br />
                          <span style={{ color: "#666" }}>
                            {medicament.dosage || ""}
                          </span>
                        </td>
                        <td style={style.td}>
                          {medicament.categorie || "—"}
                        </td>
                        <td style={style.td}>
                          {formatNombre(medicament.stock_actuel)}
                        </td>
                        <td style={style.td}>
                          {formatNombre(medicament.stock_minimum)}
                        </td>
                        <td style={style.td}>
                          {formatMontant(medicament.prix_achat)}
                        </td>
                        <td style={style.td}>
                          {formatMontant(medicament.prix_vente)}
                        </td>
                        <td style={style.td}>
                          {formatMontant(
                            Number(medicament.stock_actuel) *
                              Number(medicament.prix_achat),
                          )}
                        </td>
                      </tr>
                    ))}

                    {medicamentsFiltres.length === 0 && (
                      <tr>
                        <td style={style.td} colSpan={8}>
                          Aucun médicament trouvé.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {rapport === "MOUVEMENTS" && (
              <>
                <div style={{ ...style.cards, marginTop: 12 }}>
                  <div style={style.card}>
                    <div style={style.cardLabel}>
                      Quantité totale entrée
                    </div>
                    <div style={style.cardValue}>
                      {formatNombre(quantiteEntree)}
                    </div>
                  </div>

                  <div style={style.card}>
                    <div style={style.cardLabel}>
                      Quantité totale sortie
                    </div>
                    <div style={style.cardValue}>
                      {formatNombre(quantiteSortie)}
                    </div>
                  </div>

                  <div style={style.card}>
                    <div style={style.cardLabel}>
                      Nombre de mouvements
                    </div>
                    <div style={style.cardValue}>
                      {formatNombre(mouvementsPeriode.length)}
                    </div>
                  </div>
                </div>

                <div style={style.tableWrap}>
                  <table style={style.table}>
                    <thead>
                      <tr>
                        <th style={style.th}>Date</th>
                        <th style={style.th}>Médicament</th>
                        <th style={style.th}>Type</th>
                        <th style={style.th}>Quantité</th>
                        <th style={style.th}>Motif</th>
                        <th style={style.th}>Référence</th>
                      </tr>
                    </thead>

                    <tbody>
                      {mouvementsPeriode
                        .filter((mouvement) =>
                          nomMedicament(mouvement.medicament_id)
                            .toLowerCase()
                            .includes(recherche.trim().toLowerCase()),
                        )
                        .map((mouvement) => (
                          <tr key={mouvement.id}>
                            <td style={style.td}>
                              {formatDateHeure(mouvement.created_at)}
                            </td>
                            <td style={style.td}>
                              {nomMedicament(mouvement.medicament_id)}
                            </td>
                            <td style={style.td}>
                              {mouvement.type_mouvement}
                            </td>
                            <td style={style.td}>
                              {formatNombre(mouvement.quantite)}
                            </td>
                            <td style={style.td}>
                              {mouvement.motif || "—"}
                            </td>
                            <td style={style.td}>
                              {mouvement.reference_document || "—"}
                            </td>
                          </tr>
                        ))}

                      {mouvementsPeriode.length === 0 && (
                        <tr>
                          <td style={style.td} colSpan={6}>
                            Aucun mouvement sur cette période.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {rapport === "PEREMPTION" && (
              <div style={style.tableWrap}>
                <table style={style.table}>
                  <thead>
                    <tr>
                      <th style={style.th}>Médicament</th>
                      <th style={style.th}>Lot</th>
                      <th style={style.th}>Date de péremption</th>
                      <th style={style.th}>Quantité restante</th>
                      <th style={style.th}>État</th>
                    </tr>
                  </thead>

                  <tbody>
                    {lots
                      .filter((lot) => {
                        if (Number(lot.quantite_restante) <= 0) {
                          return false;
                        }

                        return nomMedicament(lot.medicament_id)
                          .toLowerCase()
                          .includes(recherche.trim().toLowerCase());
                      })
                      .sort((a, b) =>
                        a.date_peremption.localeCompare(
                          b.date_peremption,
                        ),
                      )
                      .map((lot) => {
                        const aujourdhui = new Date()
                          .toISOString()
                          .slice(0, 10);

                        const limite = new Date(
                          Date.now() + 90 * 86400000,
                        )
                          .toISOString()
                          .slice(0, 10);

                        const etat =
                          lot.date_peremption < aujourdhui
                            ? "PÉRIMÉ"
                            : lot.date_peremption <= limite
                              ? "PÉREMPTION PROCHE"
                              : "VALIDE";

                        return (
                          <tr key={lot.id}>
                            <td style={style.td}>
                              {nomMedicament(lot.medicament_id)}
                            </td>
                            <td style={style.td}>{lot.numero_lot}</td>
                            <td style={style.td}>
                              {formatDate(lot.date_peremption)}
                            </td>
                            <td style={style.td}>
                              {formatNombre(lot.quantite_restante)}
                            </td>
                            <td style={style.td}>{etat}</td>
                          </tr>
                        );
                      })}

                    {lots.filter(
                      (lot) => Number(lot.quantite_restante) > 0,
                    ).length === 0 && (
                      <tr>
                        <td style={style.td} colSpan={5}>
                          Aucun lot avec quantité restante.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      <p style={{ color: "#666", fontSize: 12 }}>
        Les recettes, dépenses et bénéfices réels ne sont pas calculés ici,
        car les structures des tables de ventes, d'achats et de paiements
        doivent d'abord être vérifiées. La valeur de vente théorique du stock
        n'est pas un chiffre d'affaires.
      </p>
    </div>
  );
}