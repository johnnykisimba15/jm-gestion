import { useCallback, useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  Wallet,
  RefreshCw,
  Printer,
  Search,
  CheckCircle,
  Receipt,
} from "lucide-react";

type Vente = {
  id: string;
  numero_vente: string | null;
  client_nom: string | null;
  client_telephone: string | null;
  devise: "CDF" | "USD";
  total: number;
  montant_paye: number;
  reste_a_payer: number;
  statut: string;
  created_at: string;
};

type Paiement = {
  id: string;
  vente_id: string;
  montant: number;
  devise: "CDF" | "USD";
  mode_paiement: string;
  reference: string | null;
  notes: string | null;
  created_at: string;
};

type Props = {
  etablissementId: string;
  supabase: SupabaseClient;
};

const ROUGE = "#c62828";

export default function PaiementsDettesCosmetique({
  etablissementId,
  supabase,
}: Props) {
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [venteId, setVenteId] = useState("");
  const [montant, setMontant] = useState("");
  const [mode, setMode] = useState("especes");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [recherche, setRecherche] = useState("");
  const [chargement, setChargement] = useState(false);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [recu, setRecu] = useState<Paiement | null>(null);

  const chargerDonnees = useCallback(async () => {
    if (!etablissementId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [ventesResultat, paiementsResultat] = await Promise.all([
        supabase
          .from("cosmetique_ventes")
          .select(
            "id, numero_vente, client_nom, client_telephone, devise, total, montant_paye, reste_a_payer, statut, created_at"
          )
          .eq("etablissement_id", etablissementId)
          .order("created_at", { ascending: false }),

        supabase
          .from("cosmetique_paiements_clients")
          .select(
            "id, vente_id, montant, devise, mode_paiement, reference, notes, created_at"
          )
          .eq("etablissement_id", etablissementId)
          .order("created_at", { ascending: false }),
      ]);

      if (ventesResultat.error) throw ventesResultat.error;
      if (paiementsResultat.error) throw paiementsResultat.error;

      setVentes((ventesResultat.data ?? []) as Vente[]);
      setPaiements((paiementsResultat.data ?? []) as Paiement[]);
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les paiements."
      );
    } finally {
      setChargement(false);
    }
  }, [etablissementId, supabase]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const dettes = useMemo(
    () => ventes.filter((v) => Number(v.reste_a_payer) > 0),
    [ventes]
  );

  const venteSelectionnee = ventes.find((v) => v.id === venteId);

  const dettesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");

    return dettes.filter((v) =>
      [
        v.client_nom ?? "",
        v.client_telephone ?? "",
        v.numero_vente ?? "",
      ]
        .join(" ")
        .toLocaleLowerCase("fr")
        .includes(terme)
    );
  }, [dettes, recherche]);

  const totalCDF = dettes.reduce(
    (s, v) => s + (v.devise === "CDF" ? Number(v.reste_a_payer) || 0 : 0),
    0
  );

  const totalUSD = dettes.reduce(
    (s, v) => s + (v.devise === "USD" ? Number(v.reste_a_payer) || 0 : 0),
    0
  );

  const monnaie = (valeur: number, devise: string) =>
    `${new Intl.NumberFormat("fr-FR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(Number(valeur) || 0)} ${devise}`;

  const dateLisible = (valeur: string) =>
    new Date(valeur).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const enregistrerPaiement = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setErreur("");
    setMessage("");
    setRecu(null);

    if (!venteSelectionnee) {
      setErreur("Sélectionnez une vente avec un solde à payer.");
      return;
    }

    const valeur = Number(montant);

    if (!Number.isFinite(valeur) || valeur <= 0) {
      setErreur("Entrez un montant valide supérieur à zéro.");
      return;
    }

    if (valeur > Number(venteSelectionnee.reste_a_payer)) {
      setErreur(
        `Le montant dépasse le solde restant de ${monnaie(
          Number(venteSelectionnee.reste_a_payer),
          venteSelectionnee.devise
        )}.`
      );
      return;
    }

    setEnregistrement(true);

    try {
      const { data, error } = await supabase.rpc(
        "cosmetique_enregistrer_paiement_client",
        {
          p_vente_id: venteSelectionnee.id,
          p_montant: valeur,
          p_mode_paiement: mode,
          p_reference: reference.trim() || null,
          p_notes: notes.trim() || null,
        }
      );

      if (error) throw error;

      if (data && data.success === false) {
        throw new Error(data.message || "Le paiement n'a pas été enregistré.");
      }

      setMessage("Paiement enregistré avec succès.");

      await chargerDonnees();

      const { data: derniersPaiements, error: erreurPaiement } =
        await supabase
          .from("cosmetique_paiements_clients")
          .select(
            "id, vente_id, montant, devise, mode_paiement, reference, notes, created_at"
          )
          .eq("etablissement_id", etablissementId)
          .eq("vente_id", venteSelectionnee.id)
          .order("created_at", { ascending: false })
          .limit(1);

      if (!erreurPaiement && derniersPaiements?.[0]) {
        setRecu(derniersPaiements[0] as Paiement);
      }

      setMontant("");
      setReference("");
      setNotes("");
      setMode("especes");
      setVenteId("");
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Erreur lors de l'enregistrement du paiement."
      );
    } finally {
      setEnregistrement(false);
    }
  };

  const imprimerRecu = (paiement: Paiement) => {
    setRecu(paiement);

    // L'impression est déclenchée après le rendu du reçu.
    window.setTimeout(() => window.print(), 150);
  };

  const venteDuPaiement = recu
    ? ventes.find((v) => v.id === recu.vente_id)
    : undefined;

  return (
    <div
      className="paiements-dettes-cosmetique"
      style={{
        padding: 20,
        background: "#fff",
        color: "#222",
        minHeight: "100%",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <style>{`
        .paiements-dettes-cosmetique * { box-sizing: border-box; }
        .paiements-dettes-cosmetique .champ {
          width: 100%;
          padding: 11px 12px;
          border: 1px solid #ddd;
          border-radius: 8px;
          background: #fff;
          color: #222;
        }
        .paiements-dettes-cosmetique table {
          width: 100%;
          border-collapse: collapse;
          min-width: 700px;
        }
        .paiements-dettes-cosmetique th,
        .paiements-dettes-cosmetique td {
          text-align: left;
          padding: 11px;
          border-bottom: 1px solid #eee;
          font-size: 13px;
        }
        .paiements-dettes-cosmetique th {
          background: #f7f7f7;
        }
        .paiements-dettes-cosmetique .table-wrapper {
          overflow-x: auto;
          border: 1px solid #eee;
          border-radius: 10px;
        }
        @media print {
          @page { size: A4; margin: 12mm; }
          body * { visibility: hidden !important; }
          .paiements-dettes-cosmetique,
          .paiements-dettes-cosmetique .zone-recu,
          .paiements-dettes-cosmetique .zone-recu * {
            visibility: visible !important;
          }
          .paiements-dettes-cosmetique {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 100% !important;
            padding: 0 !important;
          }
          .paiements-dettes-cosmetique .zone-interface {
            display: none !important;
          }
          .paiements-dettes-cosmetique .zone-recu {
            display: block !important;
            max-width: 100% !important;
            border: 1px solid #777 !important;
            padding: 20px !important;
          }
        }
      `}</style>

      <div
        className="zone-interface"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 22,
        }}
      >
        <div>
          <h1
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontSize: 24,
              margin: "0 0 6px",
            }}
          >
            <Wallet size={27} color={ROUGE} />
            Paiements des dettes clients
          </h1>
          <p style={{ margin: 0, color: "#666" }}>
            Enregistrez les règlements et imprimez les reçus.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void chargerDonnees()}
          disabled={chargement}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "10px 14px",
            background: "#fff",
            border: "1px solid #ddd",
            borderRadius: 8,
            cursor: "pointer",
          }}
        >
          <RefreshCw size={17} />
          Actualiser
        </button>
      </div>

      {erreur && (
        <div
          role="alert"
          style={{
            background: "#fff0f0",
            border: "1px solid #efb2b2",
            color: "#a31919",
            padding: 12,
            borderRadius: 8,
            marginBottom: 14,
          }}
        >
          {erreur}
        </div>
      )}

      {message && (
        <div
          role="status"
          style={{
            background: "#f0fff4",
            border: "1px solid #b7e4c7",
            color: "#176534",
            padding: 12,
            borderRadius: 8,
            marginBottom: 14,
          }}
        >
          <CheckCircle size={17} style={{ verticalAlign: "middle" }} />{" "}
          {message}
        </div>
      )}

      <div
        className="zone-interface"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 12,
          marginBottom: 22,
        }}
      >
        <div style={{ padding: 16, border: "1px solid #eee", borderRadius: 10 }}>
          <div style={{ color: "#666", fontSize: 13 }}>Ventes avec une dette</div>
          <div style={{ fontSize: 26, fontWeight: 800, marginTop: 6 }}>
            {dettes.length}
          </div>
        </div>
        <div style={{ padding: 16, border: "1px solid #eee", borderRadius: 10 }}>
          <div style={{ color: "#666", fontSize: 13 }}>Dettes en CDF</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>
            {monnaie(totalCDF, "CDF")}
          </div>
        </div>
        <div style={{ padding: 16, border: "1px solid #eee", borderRadius: 10 }}>
          <div style={{ color: "#666", fontSize: 13 }}>Dettes en USD</div>
          <div style={{ fontSize: 22, fontWeight: 800, marginTop: 6 }}>
            {monnaie(totalUSD, "USD")}
          </div>
        </div>
      </div>

      <section
        className="zone-interface"
        style={{
          border: "1px solid #eee",
          borderRadius: 12,
          padding: 18,
          marginBottom: 24,
        }}
      >
        <h2 style={{ fontSize: 18, margin: "0 0 16px" }}>
          Enregistrer un règlement
        </h2>

        <form onSubmit={enregistrerPaiement}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 14,
            }}
          >
            <label>
              <span style={{ display: "block", marginBottom: 6, fontSize: 13 }}>
                Vente / client débiteur *
              </span>
              <select
                className="champ"
                value={venteId}
                onChange={(e) => setVenteId(e.target.value)}
                required
              >
                <option value="">Sélectionner une dette</option>
                {dettes.map((v) => (
                  <option key={v.id} value={v.id}>
                    {(v.numero_vente || v.id.slice(0, 8)) +
                      " — " +
                      (v.client_nom || "Client non renseigné") +
                      " — " +
                      monnaie(Number(v.reste_a_payer), v.devise)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span style={{ display: "block", marginBottom: 6, fontSize: 13 }}>
                Montant reçu *
              </span>
              <input
                className="champ"
                type="number"
                min="0.01"
                step="0.01"
                max={venteSelectionnee?.reste_a_payer}
                value={montant}
                onChange={(e) => setMontant(e.target.value)}
                placeholder="Montant du règlement"
                required
              />
              {venteSelectionnee && (
                <small style={{ display: "block", marginTop: 5, color: "#666" }}>
                  Solde :{" "}
                  {monnaie(
                    Number(venteSelectionnee.reste_a_payer),
                    venteSelectionnee.devise
                  )}
                </small>
              )}
            </label>

            <label>
              <span style={{ display: "block", marginBottom: 6, fontSize: 13 }}>
                Mode de paiement *
              </span>
              <select
                className="champ"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
              >
                <option value="especes">Espèces</option>
                <option value="mobile money">Mobile Money</option>
                <option value="banque">Banque / virement</option>
                <option value="carte">Carte bancaire</option>
                <option value="autre">Autre</option>
              </select>
            </label>

            <label>
              <span style={{ display: "block", marginBottom: 6, fontSize: 13 }}>
                Référence du paiement
              </span>
              <input
                className="champ"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Référence de transaction"
              />
            </label>

            <label style={{ gridColumn: "1 / -1" }}>
              <span style={{ display: "block", marginBottom: 6, fontSize: 13 }}>
                Notes
              </span>
              <textarea
                className="champ"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Observation facultative"
              />
            </label>
          </div>

          {venteSelectionnee && (
            <div
              style={{
                marginTop: 16,
                padding: 12,
                background: "#f8f8f8",
                borderRadius: 8,
                fontSize: 13,
              }}
            >
              <strong>Client :</strong>{" "}
              {venteSelectionnee.client_nom || "Non renseigné"}{" "}
              <span style={{ marginLeft: 12 }}>
                <strong>Devise :</strong> {venteSelectionnee.devise}
              </span>
              <div style={{ marginTop: 6 }}>
                <strong>Après paiement, solde estimé :</strong>{" "}
                {monnaie(
                  Math.max(
                    0,
                    Number(venteSelectionnee.reste_a_payer) -
                      (Number(montant) || 0)
                  ),
                  venteSelectionnee.devise
                )}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={enregistrement || !venteId}
            style={{
              marginTop: 16,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              background: ROUGE,
              color: "#fff",
              border: "none",
              borderRadius: 8,
              padding: "12px 18px",
              fontWeight: 700,
              cursor: enregistrement ? "wait" : "pointer",
              opacity: enregistrement ? 0.7 : 1,
            }}
          >
            <Wallet size={17} />
            {enregistrement ? "Enregistrement..." : "Enregistrer le paiement"}
          </button>
        </form>
      </section>

      <section className="zone-interface" style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 18, marginBottom: 12 }}>
          Historique des règlements
        </h2>

        <div style={{ position: "relative", marginBottom: 12 }}>
          <Search
            size={17}
            style={{ position: "absolute", left: 12, top: 12, color: "#888" }}
          />
          <input
            className="champ"
            style={{ paddingLeft: 38 }}
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Filtrer les dettes par client, téléphone ou vente..."
          />
        </div>

        {chargement ? (
          <p>Chargement...</p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>N° vente</th>
                  <th>Date de vente</th>
                  <th>Total</th>
                  <th>Déjà payé</th>
                  <th>Solde restant</th>
                </tr>
              </thead>
              <tbody>
                {dettesFiltrees.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <strong>{v.client_nom || "Client non renseigné"}</strong>
                      <div style={{ color: "#777", marginTop: 4 }}>
                        {v.client_telephone || ""}
                      </div>
                    </td>
                    <td>{v.numero_vente || v.id.slice(0, 8)}</td>
                    <td>{dateLisible(v.created_at)}</td>
                    <td>{monnaie(Number(v.total), v.devise)}</td>
                    <td>{monnaie(Number(v.montant_paye), v.devise)}</td>
                    <td style={{ color: ROUGE, fontWeight: 800 }}>
                      {monnaie(Number(v.reste_a_payer), v.devise)}
                    </td>
                  </tr>
                ))}
                {dettesFiltrees.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", padding: 25 }}>
                      Aucune dette restante trouvée.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="zone-interface">
        <h2 style={{ fontSize: 18, marginBottom: 12 }}>
          Derniers paiements enregistrés
        </h2>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Client</th>
                <th>Montant reçu</th>
                <th>Mode</th>
                <th>Référence</th>
                <th>Reçu</th>
              </tr>
            </thead>
            <tbody>
              {paiements.slice(0, 100).map((p) => {
                const vente = ventes.find((v) => v.id === p.vente_id);

                return (
                  <tr key={p.id}>
                    <td>{dateLisible(p.created_at)}</td>
                    <td>{vente?.client_nom || "Client non renseigné"}</td>
                    <td style={{ fontWeight: 700 }}>
                      {monnaie(Number(p.montant), p.devise)}
                    </td>
                    <td>{p.mode_paiement}</td>
                    <td>{p.reference || "—"}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => imprimerRecu(p)}
                        title="Imprimer le reçu"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 6,
                          padding: "7px 10px",
                          border: "1px solid #ddd",
                          background: "#fff",
                          borderRadius: 7,
                          cursor: "pointer",
                        }}
                      >
                        <Printer size={15} />
                        Reçu
                      </button>
                    </td>
                  </tr>
                );
              })}
              {paiements.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: 25 }}>
                    Aucun paiement enregistré pour le moment.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {recu && (
        <section
          className="zone-recu"
          style={{
            display: "none",
            maxWidth: 620,
            margin: "25px auto",
            padding: 24,
            border: "1px solid #ddd",
            borderRadius: 8,
            background: "#fff",
            color: "#222",
          }}
        >
          <div style={{ textAlign: "center", marginBottom: 24 }}>
            <Receipt size={34} color={ROUGE} />
            <h1 style={{ fontSize: 23, margin: "8px 0" }}>
              REÇU DE PAIEMENT
            </h1>
            <p style={{ margin: 0 }}>MAISON COSMÉTIQUE</p>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              borderBottom: "1px solid #ddd",
              paddingBottom: 12,
            }}
          >
            <span>Date du paiement</span>
            <strong>{dateLisible(recu.created_at)}</strong>
          </div>

          <div style={{ marginTop: 18, lineHeight: 2 }}>
            <div>
              <strong>Client :</strong>{" "}
              {venteDuPaiement?.client_nom || "Client non renseigné"}
            </div>
            <div>
              <strong>Téléphone :</strong>{" "}
              {venteDuPaiement?.client_telephone || "Non renseigné"}
            </div>
            <div>
              <strong>Numéro de vente :</strong>{" "}
              {venteDuPaiement?.numero_vente ||
                recu.vente_id.slice(0, 8)}
            </div>
            <div>
              <strong>Mode de paiement :</strong> {recu.mode_paiement}
            </div>
            <div>
              <strong>Référence :</strong> {recu.reference || "—"}
            </div>
            {recu.notes && (
              <div>
                <strong>Notes :</strong> {recu.notes}
              </div>
            )}
          </div>

          <div
            style={{
              marginTop: 24,
              padding: 18,
              background: "#f7f7f7",
              textAlign: "center",
            }}
          >
            <div>Montant reçu</div>
            <div style={{ fontSize: 28, fontWeight: 900, marginTop: 8 }}>
              {monnaie(Number(recu.montant), recu.devise)}
            </div>
          </div>

          <div style={{ marginTop: 18, lineHeight: 1.8 }}>
            <div>
              <strong>Total de la vente :</strong>{" "}
              {venteDuPaiement
                ? monnaie(Number(venteDuPaiement.total), recu.devise)
                : "—"}
            </div>
            <div>
              <strong>Total payé après ce règlement :</strong>{" "}
              {venteDuPaiement
                ? monnaie(
                    Number(venteDuPaiement.montant_paye),
                    recu.devise
                  )
                : "—"}
            </div>
            <div>
              <strong>Solde restant :</strong>{" "}
              {venteDuPaiement
                ? monnaie(
                    Number(venteDuPaiement.reste_a_payer),
                    recu.devise
                  )
                : "—"}
            </div>
          </div>

          <p
            style={{
              marginTop: 30,
              textAlign: "center",
              fontSize: 12,
              color: "#555",
            }}
          >
            Merci pour votre paiement.
          </p>
        </section>
      )}
    </div>
  );
}