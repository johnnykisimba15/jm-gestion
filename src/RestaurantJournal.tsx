
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

interface RestaurantJournalProps {
  establishmentId: string;
  onBack: () => void;
}

interface JournalActivite {
  id: string;
  etablissement_id: string;
  utilisateur_id: string | null;
  module: string;
  action: string;
  description: string;
  reference_id: string | null;
  created_at: string;
}

export default function RestaurantJournal({
  establishmentId,
  onBack,
}: RestaurantJournalProps) {
  const [activites, setActivites] = useState<JournalActivite[]>([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtreAction, setFiltreAction] = useState("TOUTES");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");

  const chargerActivites = useCallback(async () => {
    if (!establishmentId) {
      setActivites([]);
      setErreur("Aucun établissement sélectionné.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const { data, error } = await supabase
        .from("journal_activites")
        .select(
          "id, etablissement_id, utilisateur_id, module, action, description, reference_id, created_at"
        )
        .eq("etablissement_id", establishmentId)
        .ilike("module", "RESTAURANT%")
        .order("created_at", { ascending: false })
        .limit(500);

      if (error) {
        throw error;
      }

      setActivites((data ?? []) as JournalActivite[]);
    } catch (err) {
      console.error("Erreur de chargement du journal restaurant :", err);
      setErreur(
        "Impossible de charger le journal. Vérifie tes droits d'accès et la configuration Supabase."
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerActivites();
  }, [chargerActivites]);

  const actionsDisponibles = useMemo(() => {
    return Array.from(new Set(activites.map((item) => item.action))).sort();
  }, [activites]);

  const activitesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase();

    return activites.filter((item) => {
      const correspondRecherche =
        !terme ||
        [
          item.module,
          item.action,
          item.description,
          item.utilisateur_id ?? "",
          item.reference_id ?? "",
        ].some((valeur) => valeur.toLocaleLowerCase().includes(terme));

      const correspondAction =
        filtreAction === "TOUTES" || item.action === filtreAction;

      const dateActivite = new Date(item.created_at);
      const jourActivite = [
        dateActivite.getFullYear(),
        String(dateActivite.getMonth() + 1).padStart(2, "0"),
        String(dateActivite.getDate()).padStart(2, "0"),
      ].join("-");

      const correspondDateDebut =
        !dateDebut || jourActivite >= dateDebut;

      const correspondDateFin = !dateFin || jourActivite <= dateFin;

      return (
        correspondRecherche &&
        correspondAction &&
        correspondDateDebut &&
        correspondDateFin
      );
    });
  }, [activites, recherche, filtreAction, dateDebut, dateFin]);

  const formaterDate = (date: string) => {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(date));
  };

  const formaterHeure = (date: string) => {
    return new Intl.DateTimeFormat("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).format(new Date(date));
  };

  const viderFiltres = () => {
    setRecherche("");
    setFiltreAction("TOUTES");
    setDateDebut("");
    setDateFin("");
  };

  const imprimer = () => {
    window.print();
  };

  return (
    <div className="rj-page">
      <style>{`
        .rj-page {
          min-height: 100%;
          padding: 24px;
          background: #f5f5f5;
          color: #202020;
          font-family: Arial, Helvetica, sans-serif;
        }

        .rj-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 16px;
          margin-bottom: 24px;
        }

        .rj-heading {
          display: flex;
          align-items: center;
          gap: 14px;
        }

        .rj-icon {
          width: 52px;
          height: 52px;
          border-radius: 12px;
          background: #b91c1c;
          color: white;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 25px;
          font-weight: bold;
          flex-shrink: 0;
        }

        .rj-title {
          margin: 0 0 6px;
          font-size: 25px;
          font-weight: 800;
          color: #171717;
        }

        .rj-subtitle {
          margin: 0;
          color: #666;
          font-size: 14px;
        }

        .rj-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 9px;
        }

        .rj-button {
          border: 0;
          border-radius: 8px;
          padding: 11px 15px;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }

        .rj-button-back {
          color: #222;
          background: #e5e5e5;
        }

        .rj-button-refresh {
          color: white;
          background: #262626;
        }

        .rj-button-print {
          color: white;
          background: #b91c1c;
        }

        .rj-button:hover {
          opacity: .86;
        }

        .rj-stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin-bottom: 22px;
        }

        .rj-stat {
          padding: 19px;
          border: 1px solid #e6e6e6;
          border-radius: 12px;
          background: white;
        }

        .rj-stat-label {
          color: #666;
          font-size: 13px;
          margin-bottom: 10px;
        }

        .rj-stat-value {
          font-size: 27px;
          font-weight: 800;
          color: #171717;
        }

        .rj-stat-value.red {
          color: #b91c1c;
        }

        .rj-panel {
          background: white;
          border: 1px solid #e5e5e5;
          border-radius: 12px;
          overflow: hidden;
          margin-bottom: 18px;
        }

        .rj-panel-title {
          padding: 17px 20px;
          border-bottom: 1px solid #eee;
          font-size: 16px;
          font-weight: 800;
        }

        .rj-filters {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr 1fr;
          gap: 12px;
          padding: 18px;
        }

        .rj-field label {
          display: block;
          margin-bottom: 7px;
          color: #555;
          font-size: 12px;
          font-weight: 700;
        }

        .rj-field input,
        .rj-field select {
          width: 100%;
          min-width: 0;
          box-sizing: border-box;
          border: 1px solid #d6d6d6;
          border-radius: 8px;
          background: white;
          padding: 11px 10px;
          color: #222;
          font-size: 13px;
          outline: none;
        }

        .rj-field input:focus,
        .rj-field select:focus {
          border-color: #b91c1c;
          box-shadow: 0 0 0 2px #fee2e2;
        }

        .rj-table-wrap {
          width: 100%;
          overflow-x: auto;
        }

        .rj-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
        }

        .rj-table th {
          padding: 13px 15px;
          background: #262626;
          color: white;
          text-align: left;
          white-space: nowrap;
        }

        .rj-table td {
          padding: 14px 15px;
          border-bottom: 1px solid #eee;
          vertical-align: top;
        }

        .rj-table tbody tr:hover {
          background: #fff7f7;
        }

        .rj-badge {
          display: inline-block;
          padding: 5px 9px;
          border-radius: 6px;
          background: #fee2e2;
          color: #991b1b;
          font-size: 11px;
          font-weight: 800;
          white-space: nowrap;
        }

        .rj-module {
          font-weight: 800;
          color: #262626;
        }

        .rj-description {
          min-width: 220px;
          max-width: 430px;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
          line-height: 1.5;
        }

        .rj-muted {
          color: #777;
          font-size: 12px;
        }

        .rj-empty {
          padding: 40px 18px;
          text-align: center;
          color: #666;
        }

        .rj-error {
          padding: 15px;
          margin-bottom: 16px;
          background: #fee2e2;
          border: 1px solid #fecaca;
          border-radius: 9px;
          color: #991b1b;
          font-size: 14px;
        }

        .rj-footer {
          padding: 14px 18px;
          color: #666;
          font-size: 12px;
          border-top: 1px solid #eee;
        }

        @media (max-width: 800px) {
          .rj-page {
            padding: 14px;
          }

          .rj-stats {
            grid-template-columns: 1fr;
            gap: 10px;
          }

          .rj-filters {
            grid-template-columns: 1fr 1fr;
          }

          .rj-title {
            font-size: 21px;
          }
        }

        @media (max-width: 480px) {
          .rj-filters {
            grid-template-columns: 1fr;
          }

          .rj-header {
            align-items: flex-start;
          }

          .rj-actions {
            width: 100%;
          }

          .rj-button {
            flex: 1;
          }
        }

        @media print {
          @page {
            size: landscape;
            margin: 12mm;
          }

          body {
            background: white !important;
          }

          .rj-page {
            padding: 0;
            background: white !important;
          }

          .rj-actions,
          .rj-filters,
          .rj-no-print {
            display: none !important;
          }

          .rj-panel,
          .rj-stat {
            border: 1px solid #ccc;
            break-inside: avoid;
          }

          .rj-stats {
            grid-template-columns: repeat(3, 1fr);
          }

          .rj-table th {
            background: #333 !important;
            color: white !important;
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
          }

          .rj-table td {
            font-size: 10px;
          }

          .rj-description {
            min-width: 0;
          }
        }
      `}</style>

      <header className="rj-header">
        <div className="rj-heading">
          <div className="rj-icon">↻</div>
          <div>
            <h1 className="rj-title">Journal du restaurant</h1>
            <p className="rj-subtitle">
              Historique des opérations et activités du restaurant
            </p>
          </div>
        </div>

        <div className="rj-actions">
          <button className="rj-button rj-button-back" onClick={onBack}>
            ← Retour
          </button>

          <button
            className="rj-button rj-button-refresh"
            onClick={() => void chargerActivites()}
            disabled={chargement}
          >
            ↻ Actualiser
          </button>

          <button
            className="rj-button rj-button-print"
            onClick={imprimer}
          >
            Imprimer
          </button>
        </div>
      </header>

      {erreur && <div className="rj-error">{erreur}</div>}

      <section className="rj-stats">
        <div className="rj-stat">
          <div className="rj-stat-label">Activités chargées</div>
          <div className="rj-stat-value">{activites.length}</div>
        </div>

        <div className="rj-stat">
          <div className="rj-stat-label">Résultats affichés</div>
          <div className="rj-stat-value red">
            {activitesFiltrees.length}
          </div>
        </div>

        <div className="rj-stat">
          <div className="rj-stat-label">Actions différentes</div>
          <div className="rj-stat-value">
            {actionsDisponibles.length}
          </div>
        </div>
      </section>

      <section className="rj-panel">
        <div className="rj-panel-title">Recherche et filtres</div>

        <div className="rj-filters">
          <div className="rj-field">
            <label htmlFor="rj-recherche">Recherche</label>
            <input
              id="rj-recherche"
              type="search"
              placeholder="Description, utilisateur, référence..."
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
            />
          </div>

          <div className="rj-field">
            <label htmlFor="rj-action">Type d'action</label>
            <select
              id="rj-action"
              value={filtreAction}
              onChange={(e) => setFiltreAction(e.target.value)}
            >
              <option value="TOUTES">Toutes les actions</option>
              {actionsDisponibles.map((action) => (
                <option key={action} value={action}>
                  {action}
                </option>
              ))}
            </select>
          </div>

          <div className="rj-field">
            <label htmlFor="rj-debut">Date de début</label>
            <input
              id="rj-debut"
              type="date"
              value={dateDebut}
              max={dateFin || undefined}
              onChange={(e) => setDateDebut(e.target.value)}
            />
          </div>

          <div className="rj-field">
            <label htmlFor="rj-fin">Date de fin</label>
            <input
              id="rj-fin"
              type="date"
              value={dateFin}
              min={dateDebut || undefined}
              onChange={(e) => setDateFin(e.target.value)}
            />
          </div>

          <button
            className="rj-button rj-button-back rj-no-print"
            onClick={viderFiltres}
          >
            Effacer les filtres
          </button>
        </div>
      </section>

      <section className="rj-panel">
        <div className="rj-panel-title">
          Historique des activités
        </div>

        {chargement ? (
          <div className="rj-empty">
            Chargement du journal en cours...
          </div>
        ) : erreur ? (
          <div className="rj-empty">
            Les activités ne peuvent pas être affichées.
          </div>
        ) : activitesFiltrees.length === 0 ? (
          <div className="rj-empty">
            <div style={{ fontSize: 35, marginBottom: 12 }}>▤</div>
            <strong>Aucune activité trouvée</strong>
            <p>
              {activites.length === 0
                ? "Aucune activité du module RESTAURANT n'a été enregistrée pour cet établissement."
                : "Aucune activité ne correspond aux filtres sélectionnés."}
            </p>
            {activites.length === 0 && (
              <p className="rj-muted">
                Les opérations doivent être enregistrées dans
                journal_activites par les différents modules du restaurant.
              </p>
            )}
          </div>
        ) : (
          <div className="rj-table-wrap">
            <table className="rj-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Heure</th>
                  <th>Module</th>
                  <th>Action</th>
                  <th>Description</th>
                  <th>Utilisateur</th>
                  <th>Référence</th>
                </tr>
              </thead>

              <tbody>
                {activitesFiltrees.map((item) => (
                  <tr key={item.id}>
                    <td>{formaterDate(item.created_at)}</td>
                    <td>{formaterHeure(item.created_at)}</td>
                    <td>
                      <span className="rj-module">{item.module}</span>
                    </td>
                    <td>
                      <span className="rj-badge">{item.action}</span>
                    </td>
                    <td className="rj-description">
                      {item.description}
                    </td>
                    <td>
                      {item.utilisateur_id ? (
                        <span title={item.utilisateur_id}>
                          {item.utilisateur_id.slice(0, 8)}…
                        </span>
                      ) : (
                        <span className="rj-muted">Non renseigné</span>
                      )}
                    </td>
                    <td>
                      {item.reference_id ? (
                        <span title={item.reference_id}>
                          {item.reference_id.slice(0, 8)}…
                        </span>
                      ) : (
                        <span className="rj-muted">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="rj-footer">
          Affichage limité aux 500 dernières activités récupérées. Les
          résultats dépendent des données enregistrées et des droits
          d'accès de l'utilisateur.
        </div>
      </section>
    </div>
  );
}