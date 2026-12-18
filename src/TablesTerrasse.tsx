
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type StatutTable = "libre" | "occupee" | "reservee";

type TableTerrasse = {
  id: string;
  etablissement_id: string;
  nom: string;
  capacite: number;
  statut: StatutTable;
  description: string | null;
  actif: boolean;
  created_at: string;
  updated_at: string;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

type FormulaireTable = {
  nom: string;
  capacite: string;
  statut: StatutTable;
  description: string;
};

const formulaireVide: FormulaireTable = {
  nom: "",
  capacite: "4",
  statut: "libre",
  description: "",
};

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100%",
    padding: 24,
    background: "#f5f5f5",
    color: "#202020",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  title: { margin: 0, fontSize: 25, fontWeight: 800 },
  subtitle: { color: "#666", fontSize: 13, marginTop: 6 },
  button: {
    border: 0,
    borderRadius: 8,
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
    background: "#b91c1c",
    color: "#fff",
  },
  secondary: {
    border: "1px solid #ddd",
    borderRadius: 8,
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: 700,
    background: "#fff",
    color: "#222",
  },
  card: {
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: 12,
    padding: 18,
    marginBottom: 20,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 14,
    marginBottom: 20,
  },
  stat: {
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: 12,
    padding: 18,
  },
  label: {
    display: "block",
    fontSize: 13,
    color: "#666",
    marginBottom: 8,
  },
  value: { fontSize: 27, fontWeight: 800 },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 14,
  },
  field: { display: "flex", flexDirection: "column", gap: 6 },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: 11,
    border: "1px solid #d4d4d4",
    borderRadius: 8,
    background: "#fff",
    color: "#222",
    fontSize: 14,
  },
  tableWrap: { overflowX: "auto" },
  table: {
    width: "100%",
    minWidth: 780,
    borderCollapse: "collapse",
    fontSize: 13,
  },
  th: {
    textAlign: "left",
    padding: 12,
    background: "#f5f5f5",
    borderBottom: "1px solid #ddd",
    whiteSpace: "nowrap",
  },
  td: { padding: 12, borderBottom: "1px solid #eee" },
  error: {
    padding: 12,
    background: "#fee2e2",
    color: "#991b1b",
    borderRadius: 8,
    marginBottom: 16,
  },
  success: {
    padding: 12,
    background: "#dcfce7",
    color: "#166534",
    borderRadius: 8,
    marginBottom: 16,
  },
  badge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 700,
  },
};

function badgeStyle(statut: StatutTable): React.CSSProperties {
  if (statut === "occupee") {
    return { background: "#fee2e2", color: "#991b1b" };
  }

  if (statut === "reservee") {
    return { background: "#fef3c7", color: "#92400e" };
  }

  return { background: "#dcfce7", color: "#166534" };
}

function libelleStatut(statut: StatutTable) {
  if (statut === "occupee") return "Occupée";
  if (statut === "reservee") return "Réservée";
  return "Libre";
}

export default function TablesTerrasse({
  establishmentId,
  onBack,
}: Props) {
  const [tables, setTables] = useState<TableTerrasse[]>([]);
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState("toutes");
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [editionId, setEditionId] = useState<string | null>(null);
  const [form, setForm] = useState<FormulaireTable>({
    ...formulaireVide,
  });

  const chargerTables = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      setTables([]);
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    const { data, error } = await supabase
      .from("terrasse_tables")
      .select(
        "id, etablissement_id, nom, capacite, statut, description, actif, created_at, updated_at"
      )
      .eq("etablissement_id", establishmentId)
      .order("nom", { ascending: true });

    if (error) {
      setErreur("Impossible de charger les tables : " + error.message);
      setTables([]);
    } else {
      setTables((data ?? []) as TableTerrasse[]);
    }

    setChargement(false);
  }, [establishmentId]);

  useEffect(() => {
    void chargerTables();
  }, [chargerTables]);

  const tablesFiltrees = useMemo(() => {
    const texte = recherche.trim().toLocaleLowerCase("fr");

    return tables.filter((table) => {
      const correspondRecherche =
        !texte ||
        table.nom.toLocaleLowerCase("fr").includes(texte) ||
        (table.description ?? "").toLocaleLowerCase("fr").includes(texte);

      const correspondFiltre =
        filtre === "toutes" ||
        (filtre === "actives" && table.actif) ||
        (filtre === "inactives" && !table.actif) ||
        (filtre === "libres" && table.actif && table.statut === "libre") ||
        (filtre === "occupees" &&
          table.actif &&
          table.statut === "occupee") ||
        (filtre === "reservees" &&
          table.actif &&
          table.statut === "reservee");

      return correspondRecherche && correspondFiltre;
    });
  }, [tables, recherche, filtre]);

  const tablesActives = tables.filter((table) => table.actif);
  const tablesLibres = tablesActives.filter(
    (table) => table.statut === "libre"
  );
  const tablesOccupees = tablesActives.filter(
    (table) => table.statut === "occupee"
  );
  const tablesReservees = tablesActives.filter(
    (table) => table.statut === "reservee"
  );

  function ouvrirNouveau() {
    setEditionId(null);
    setForm({ ...formulaireVide });
    setErreur("");
    setMessage("");
    setFormulaireOuvert(true);
  }

  function ouvrirEdition(table: TableTerrasse) {
    setEditionId(table.id);
    setForm({
      nom: table.nom,
      capacite: String(table.capacite),
      statut: table.statut,
      description: table.description ?? "",
    });
    setErreur("");
    setMessage("");
    setFormulaireOuvert(true);
  }

  async function verifierComptesActifs(tableId: string) {
    const { data, error } = await supabase
      .from("terrasse_consommations")
      .select("id, numero_compte, nom_client, statut")
      .eq("etablissement_id", establishmentId)
      .eq("table_id", tableId)
      .in("statut", ["ouverte", "partiellement_payee"]);

    if (error) {
      throw new Error(
        "Impossible de vérifier les comptes de cette table : " +
          error.message
      );
    }

    return data ?? [];
  }

  async function enregistrerTable(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();
    setErreur("");
    setMessage("");

    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    const nom = form.nom.trim();
    const capacite = Number(form.capacite);

    if (!nom) {
      setErreur("Le nom de la table est obligatoire.");
      return;
    }

    if (
      !Number.isInteger(capacite) ||
      capacite < 1 ||
      capacite > 1000
    ) {
      setErreur("La capacité doit être un nombre entier entre 1 et 1000.");
      return;
    }

    setEnregistrement(true);

    try {
      // Lorsqu'on modifie une table, empêcher de la déclarer libre
      // si elle possède encore des comptes actifs.
      if (editionId && form.statut === "libre") {
        const comptesActifs = await verifierComptesActifs(editionId);

        if (comptesActifs.length > 0) {
          const details = comptesActifs
            .map(
              (compte) =>
                `${compte.numero_compte} (${compte.nom_client || "Client non renseigné"})`
            )
            .join(", ");

          throw new Error(
            `Impossible de libérer cette table. Comptes encore actifs : ${details}.`
          );
        }
      }

      const donnees = {
        etablissement_id: establishmentId,
        nom,
        capacite,
        statut: form.statut,
        description: form.description.trim() || null,
        updated_at: new Date().toISOString(),
      };

      const resultat = editionId
        ? await supabase
            .from("terrasse_tables")
            .update(donnees)
            .eq("id", editionId)
            .eq("etablissement_id", establishmentId)
            .select("id")
            .maybeSingle()
        : await supabase
            .from("terrasse_tables")
            .insert(donnees)
            .select("id")
            .single();

      if (resultat.error) {
        if (resultat.error.code === "23505") {
          throw new Error(
            "Une table porte déjà ce nom dans cet établissement."
          );
        }

        throw new Error(
          "Enregistrement impossible : " + resultat.error.message
        );
      }

      if (editionId && !resultat.data) {
        throw new Error(
          "Aucune table modifiée. Vérifie tes permissions et l'établissement sélectionné."
        );
      }

      setMessage(
        editionId
          ? "Table modifiée avec succès."
          : "Table ajoutée avec succès."
      );

      setFormulaireOuvert(false);
      setEditionId(null);
      setForm({ ...formulaireVide });

      await chargerTables();
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible d'enregistrer la table."
      );
    } finally {
      setEnregistrement(false);
    }
  }

  async function changerStatut(
    table: TableTerrasse,
    statut: StatutTable
  ) {
    if (table.statut === statut) return;

    setErreur("");
    setMessage("");

    try {
      if (statut === "libre") {
        const comptesActifs = await verifierComptesActifs(table.id);

        if (comptesActifs.length > 0) {
          const details = comptesActifs
            .map(
              (compte) =>
                `${compte.numero_compte} (${compte.nom_client || "Client non renseigné"})`
            )
            .join(", ");

          throw new Error(
            `Impossible de libérer cette table. Des comptes sont encore actifs : ${details}.`
          );
        }
      }

      const { data, error } = await supabase
        .from("terrasse_tables")
        .update({
          statut,
          updated_at: new Date().toISOString(),
        })
        .eq("id", table.id)
        .eq("etablissement_id", establishmentId)
        .select("id")
        .maybeSingle();

      if (error) {
        throw new Error(
          "Impossible de modifier le statut : " + error.message
        );
      }

      if (!data) {
        throw new Error(
          "Modification refusée. Vérifie les permissions d'accès."
        );
      }

      setMessage(
        `La table « ${table.nom} » est maintenant ${libelleStatut(statut).toLowerCase()}.`
      );

      await chargerTables();
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de modifier le statut."
      );
    }
  }

  async function changerActivation(table: TableTerrasse) {
    const action = table.actif ? "désactiver" : "réactiver";

    if (
      !window.confirm(
        `Voulez-vous ${action} la table « ${table.nom} » ?`
      )
    ) {
      return;
    }

    setErreur("");
    setMessage("");

    if (table.actif) {
      try {
        const comptesActifs = await verifierComptesActifs(table.id);

        if (comptesActifs.length > 0) {
          setErreur(
            "Impossible de désactiver cette table : elle possède encore des comptes actifs."
          );
          return;
        }
      } catch (e: unknown) {
        setErreur(
          e instanceof Error
            ? e.message
            : "Impossible de vérifier les comptes actifs."
        );
        return;
      }
    }

    const { data, error } = await supabase
      .from("terrasse_tables")
      .update({
        actif: !table.actif,
        updated_at: new Date().toISOString(),
      })
      .eq("id", table.id)
      .eq("etablissement_id", establishmentId)
      .select("id")
      .maybeSingle();

    if (error) {
      setErreur("Impossible de modifier la table : " + error.message);
      return;
    }

    if (!data) {
      setErreur("Aucune table modifiée. Vérifie tes permissions.");
      return;
    }

    setMessage(
      table.actif
        ? "Table désactivée. Son historique est conservé."
        : "Table réactivée."
    );

    await chargerTables();
  }

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>Tables de la terrasse</h1>
          <p style={styles.subtitle}>
            Gestion des tables, des capacités et de leur disponibilité.
          </p>
        </div>

        <div
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <button style={styles.secondary} onClick={onBack}>
            ← Retour
          </button>

          <button
            style={styles.secondary}
            onClick={() => void chargerTables()}
            disabled={chargement}
          >
            ↻ Actualiser
          </button>

          <button style={styles.button} onClick={ouvrirNouveau}>
            + Nouvelle table
          </button>
        </div>
      </header>

      {erreur && <div style={styles.error}>{erreur}</div>}
      {message && <div style={styles.success}>{message}</div>}

      <section style={styles.grid}>
        <div style={styles.stat}>
          <span style={styles.label}>Tables actives</span>
          <div style={styles.value}>{tablesActives.length}</div>
        </div>

        <div style={styles.stat}>
          <span style={styles.label}>Tables libres</span>
          <div style={{ ...styles.value, color: "#15803d" }}>
            {tablesLibres.length}
          </div>
        </div>

        <div style={styles.stat}>
          <span style={styles.label}>Tables occupées</span>
          <div style={{ ...styles.value, color: "#b91c1c" }}>
            {tablesOccupees.length}
          </div>
        </div>

        <div style={styles.stat}>
          <span style={styles.label}>Tables réservées</span>
          <div style={{ ...styles.value, color: "#b45309" }}>
            {tablesReservees.length}
          </div>
        </div>
      </section>

      {formulaireOuvert && (
        <section style={styles.card}>
          <h2 style={{ marginTop: 0, fontSize: 19 }}>
            {editionId ? "Modifier la table" : "Ajouter une table"}
          </h2>

          <form onSubmit={enregistrerTable}>
            <div style={styles.formGrid}>
              <label style={styles.field}>
                Nom de la table *
                <input
                  style={styles.input}
                  value={form.nom}
                  onChange={(e) =>
                    setForm({ ...form, nom: e.target.value })
                  }
                  placeholder="Ex. : Table 01 ou VIP 1"
                  maxLength={100}
                  required
                />
              </label>

              <label style={styles.field}>
                Capacité (personnes) *
                <input
                  style={styles.input}
                  type="number"
                  min="1"
                  max="1000"
                  step="1"
                  value={form.capacite}
                  onChange={(e) =>
                    setForm({ ...form, capacite: e.target.value })
                  }
                  required
                />
              </label>

              <label style={styles.field}>
                Statut
                <select
                  style={styles.input}
                  value={form.statut}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      statut: e.target.value as StatutTable,
                    })
                  }
                >
                  <option value="libre">Libre</option>
                  <option value="occupee">Occupée</option>
                  <option value="reservee">Réservée</option>
                </select>
              </label>

              <label style={styles.field}>
                Description
                <input
                  style={styles.input}
                  value={form.description}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      description: e.target.value,
                    })
                  }
                  placeholder="Ex. : Terrasse extérieure"
                  maxLength={500}
                />
              </label>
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
                style={styles.button}
                type="submit"
                disabled={enregistrement}
              >
                {enregistrement
                  ? "Enregistrement..."
                  : editionId
                    ? "Enregistrer les modifications"
                    : "Créer la table"}
              </button>

              <button
                style={styles.secondary}
                type="button"
                disabled={enregistrement}
                onClick={() => {
                  setFormulaireOuvert(false);
                  setEditionId(null);
                  setForm({ ...formulaireVide });
                  setErreur("");
                }}
              >
                Annuler
              </button>
            </div>
          </form>
        </section>
      )}

      <section style={styles.card}>
        <div style={styles.formGrid}>
          <label style={styles.field}>
            Rechercher une table
            <input
              style={styles.input}
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Nom ou description..."
            />
          </label>

          <label style={styles.field}>
            Filtrer par état
            <select
              style={styles.input}
              value={filtre}
              onChange={(e) => setFiltre(e.target.value)}
            >
              <option value="toutes">Toutes les tables</option>
              <option value="actives">Tables actives</option>
              <option value="inactives">Tables désactivées</option>
              <option value="libres">Tables libres</option>
              <option value="occupees">Tables occupées</option>
              <option value="reservees">Tables réservées</option>
            </select>
          </label>
        </div>
      </section>

      <section style={styles.card}>
        <h2 style={{ marginTop: 0, fontSize: 19 }}>
          Liste des tables
        </h2>

        {chargement ? (
          <p>Chargement des tables...</p>
        ) : tablesFiltrees.length === 0 ? (
          <p>Aucune table ne correspond à la recherche.</p>
        ) : (
          <div style={styles.tableWrap}>
            <table className="jm-tables-mobile-card" style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Table</th>
                  <th style={styles.th}>Capacité</th>
                  <th style={styles.th}>Statut</th>
                  <th style={styles.th}>Activation</th>
                  <th style={styles.th}>Changer le statut</th>
                  <th style={styles.th}>Actions</th>
                </tr>
              </thead>

              <tbody>
                {tablesFiltrees.map((table) => (
                  <tr key={table.id}>
                    <td style={styles.td}>
                      <strong>{table.nom}</strong>
                      {table.description && (
                        <div
                          style={{
                            color: "#777",
                            marginTop: 4,
                          }}
                        >
                          {table.description}
                        </div>
                      )}
                    </td>

                    <td style={styles.td}>
                      {table.capacite} personne
                      {table.capacite > 1 ? "s" : ""}
                    </td>

                    <td style={styles.td}>
                      <span
                        style={{
                          ...styles.badge,
                          ...badgeStyle(table.statut),
                        }}
                      >
                        {libelleStatut(table.statut)}
                      </span>
                    </td>

                    <td style={styles.td}>
                      {table.actif ? "Active" : "Désactivée"}
                    </td>

                    <td style={styles.td}>
                      <select
                        style={{
                          ...styles.input,
                          minWidth: 130,
                        }}
                        value={table.statut}
                        disabled={!table.actif}
                        aria-label={`Statut de ${table.nom}`}
                        onChange={(e) =>
                          void changerStatut(
                            table,
                            e.target.value as StatutTable
                          )
                        }
                      >
                        <option value="libre">Libre</option>
                        <option value="occupee">Occupée</option>
                        <option value="reservee">Réservée</option>
                      </select>
                    </td>

                    <td style={styles.td}>
                      <div
                        style={{
                          display: "flex",
                          gap: 6,
                          flexWrap: "wrap",
                        }}
                      >
                        <button
                          style={styles.secondary}
                          onClick={() => ouvrirEdition(table)}
                        >
                          Modifier
                        </button>

                        <button
                          style={{
                            ...styles.secondary,
                            color: table.actif ? "#b91c1c" : "#166534",
                          }}
                          onClick={() => void changerActivation(table)}
                        >
                          {table.actif ? "Désactiver" : "Réactiver"}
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

      <p style={{ color: "#777", fontSize: 12 }}>
        Les tables sont propres à l'établissement sélectionné. Une table
        possédant des comptes actifs ne peut pas être libérée ni désactivée.
        Sa libération automatique intervient lorsque son dernier compte actif
        est entièrement réglé.
      </p>
    </div>
  );
}
