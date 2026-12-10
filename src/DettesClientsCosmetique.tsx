import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Search, RefreshCw, Printer, Wallet, Users, AlertCircle } from "lucide-react";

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
  mode_paiement: string | null;
  created_at: string;
};

type Client = {
  id: string;
  nom: string;
  telephone: string | null;
};

type Props = {
  etablissementId: string;
  supabase: SupabaseClient;
};

const ROUGE = "#c62828";

export default function DettesClientsCosmetique({
  etablissementId,
  supabase,
}: Props) {
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [, setClients] = useState<Client[]>([]);
  const [recherche, setRecherche] = useState("");
  const [devise, setDevise] = useState("Toutes");
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");

  const chargerDonnees = useCallback(async () => {
    if (!etablissementId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      let requete = supabase
        .from("cosmetique_ventes")
        .select(
          "id, numero_vente, client_nom, client_telephone, devise, total, montant_paye, reste_a_payer, statut, mode_paiement, created_at"
        )
        .eq("etablissement_id", etablissementId)
        .gt("reste_a_payer", 0)
        .order("created_at", { ascending: false });

      if (dateDebut) {
        requete = requete.gte("created_at", `${dateDebut}T00:00:00`);
      }

      if (dateFin) {
        requete = requete.lt(
          "created_at",
          new Date(
            new Date(`${dateFin}T00:00:00`).getTime() +
              24 * 60 * 60 * 1000
          ).toISOString()
        );
      }

      const [ventesResultat, clientsResultat] = await Promise.all([
        requete,
        supabase
          .from("cosmetique_clients")
          .select("id, nom, telephone")
          .eq("etablissement_id", etablissementId)
          .eq("actif", true)
          .order("nom", { ascending: true }),
      ]);

      if (ventesResultat.error) throw ventesResultat.error;
      if (clientsResultat.error) throw clientsResultat.error;

      setVentes((ventesResultat.data ?? []) as Vente[]);
      setClients((clientsResultat.data ?? []) as Client[]);
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les dettes des clients."
      );
    } finally {
      setChargement(false);
    }
  }, [etablissementId, supabase, dateDebut, dateFin]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const ventesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");

    return ventes.filter((vente) => {
      const texte = [
        vente.numero_vente ?? "",
        vente.client_nom ?? "",
        vente.client_telephone ?? "",
        vente.statut,
      ]
        .join(" ")
        .toLocaleLowerCase("fr");

      const correspondRecherche = texte.includes(terme);
      const correspondDevise =
        devise === "Toutes" || vente.devise === devise;

      return correspondRecherche && correspondDevise;
    });
  }, [ventes, recherche, devise]);

  const totalParDevise = useMemo(() => {
    const resultats = {
      CDF: { total: 0, paye: 0, reste: 0, ventes: 0 },
      USD: { total: 0, paye: 0, reste: 0, ventes: 0 },
    };

    for (const vente of ventesFiltrees) {
      const deviseVente = vente.devise === "USD" ? "USD" : "CDF";
      resultats[deviseVente].total += Number(vente.total) || 0;
      resultats[deviseVente].paye += Number(vente.montant_paye) || 0;
      resultats[deviseVente].reste += Number(vente.reste_a_payer) || 0;
      resultats[deviseVente].ventes += 1;
    }

    return resultats;
  }, [ventesFiltrees]);

  const clientsDebiteurs = useMemo(() => {
    const noms = new Set(
      ventesFiltrees
        .map((v) => `${v.client_nom ?? ""}|${v.client_telephone ?? ""}`)
        .filter((v) => v !== "|")
    );

    return noms.size;
  }, [ventesFiltrees]);

  const formaterMontant = (montant: number, monnaie: string) =>
    `${new Intl.NumberFormat("fr-FR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(Number(montant) || 0)} ${monnaie}`;

  const formaterDate = (date: string) =>
    new Date(date).toLocaleDateString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });

  const statutLisible = (statut: string) => {
    if (statut === "credit") return "Crédit";
    if (statut === "partiellement_payee") return "Partiellement payée";
    return statut.replaceAll("_", " ");
  };

  const styleBouton: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    border: "1px solid #ddd",
    background: "#fff",
    color: "#222",
    padding: "10px 14px",
    borderRadius: 8,
    cursor: "pointer",
    fontWeight: 600,
  };

  return (
    <div
      className="dettes-cosmetique"
      style={{
        padding: 20,
        background: "#fff",
        color: "#222",
        minHeight: "100%",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <style>{`
        .dettes-cosmetique * { box-sizing: border-box; }
        .dettes-cosmetique .champ {
          width: 100%;
          padding: 10px 12px;
          border: 1px solid #ddd;
          border-radius: 8px;
          background: white;
          color: #222;
        }
        .dettes-cosmetique .table-wrapper {
          width: 100%;
          overflow-x: auto;
          border: 1px solid #eee;
          border-radius: 10px;
        }
        .dettes-cosmetique table {
          width: 100%;
          border-collapse: collapse;
          min-width: 950px;
        }
        .dettes-cosmetique th,
        .dettes-cosmetique td {
          padding: 12px;
          border-bottom: 1px solid #eee;
          text-align: left;
          font-size: 13px;
        }
        .dettes-cosmetique th {
          background: #f7f7f7;
          font-weight: 700;
        }
        @media print {
          @page { size: A4 landscape; margin: 10mm; }
          body * { visibility: hidden !important; }
          .dettes-cosmetique,
          .dettes-cosmetique .zone-impression,
          .dettes-cosmetique .zone-impression * {
            visibility: visible !important;
          }
          .dettes-cosmetique {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 100% !important;
            padding: 0 !important;
          }
          .dettes-cosmetique .zone-interface { display: none !important; }
          .dettes-cosmetique .table-wrapper {
            overflow: visible !important;
            border: none !important;
          }
          .dettes-cosmetique table { min-width: 0 !important; }
          .dettes-cosmetique th,
          .dettes-cosmetique td {
            padding: 6px !important;
            font-size: 9pt !important;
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
              fontSize: 24,
              margin: "0 0 6px",
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <Wallet color={ROUGE} size={27} />
            Dettes des clients
          </h1>
          <p style={{ margin: 0, color: "#666" }}>
            Suivez les ventes à crédit et les soldes restant à payer.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            style={styleBouton}
            onClick={() => void chargerDonnees()}
            disabled={chargement}
          >
            <RefreshCw size={17} />
            Actualiser
          </button>

          <button
            type="button"
            style={{
              ...styleBouton,
              background: ROUGE,
              color: "#fff",
              borderColor: ROUGE,
            }}
            onClick={() => window.print()}
          >
            <Printer size={17} />
            Imprimer
          </button>
        </div>
      </div>

      {erreur && (
        <div
          role="alert"
          style={{
            padding: 12,
            borderRadius: 8,
            marginBottom: 16,
            color: "#a31919",
            background: "#fff0f0",
            border: "1px solid #efb2b2",
          }}
        >
          {erreur}
        </div>
      )}

      <div
        className="zone-interface"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 12,
          marginBottom: 18,
        }}
      >
        <div style={{ border: "1px solid #eee", padding: 16, borderRadius: 10 }}>
          <div style={{ color: "#666", fontSize: 13 }}>Ventes avec un solde</div>
          <div style={{ fontSize: 26, fontWeight: 800, marginTop: 6 }}>
            {ventesFiltrees.length}
          </div>
        </div>

        <div style={{ border: "1px solid #eee", padding: 16, borderRadius: 10 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              color: "#666",
              fontSize: 13,
            }}
          >
            <Users size={16} />
            Clients débiteurs
          </div>
          <div style={{ fontSize: 26, fontWeight: 800, marginTop: 6 }}>
            {clientsDebiteurs}
          </div>
        </div>

        <div style={{ border: "1px solid #eee", padding: 16, borderRadius: 10 }}>
          <div style={{ color: "#666", fontSize: 13 }}>Total restant en CDF</div>
          <div style={{ fontSize: 23, fontWeight: 800, marginTop: 6 }}>
            {formaterMontant(totalParDevise.CDF.reste, "CDF")}
          </div>
        </div>

        <div style={{ border: "1px solid #eee", padding: 16, borderRadius: 10 }}>
          <div style={{ color: "#666", fontSize: 13 }}>Total restant en USD</div>
          <div style={{ fontSize: 23, fontWeight: 800, marginTop: 6 }}>
            {formaterMontant(totalParDevise.USD.reste, "USD")}
          </div>
        </div>
      </div>

      <div
        className="zone-interface"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 12,
          marginBottom: 18,
        }}
      >
        <div style={{ position: "relative" }}>
          <Search
            size={17}
            style={{
              position: "absolute",
              top: 12,
              left: 12,
              color: "#888",
            }}
          />
          <input
            className="champ"
            style={{ paddingLeft: 36 }}
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Nom, téléphone, numéro de vente..."
          />
        </div>

        <select
          className="champ"
          value={devise}
          onChange={(e) => setDevise(e.target.value)}
        >
          <option value="Toutes">Toutes les devises</option>
          <option value="CDF">CDF</option>
          <option value="USD">USD</option>
        </select>

        <input
          className="champ"
          type="date"
          value={dateDebut}
          onChange={(e) => setDateDebut(e.target.value)}
          aria-label="Date de début"
        />

        <input
          className="champ"
          type="date"
          value={dateFin}
          onChange={(e) => setDateFin(e.target.value)}
          aria-label="Date de fin"
        />
      </div>

      <div className="zone-impression">
        <div style={{ marginBottom: 14 }}>
          <h2 style={{ fontSize: 18, margin: "0 0 5px" }}>
            Liste des clients débiteurs
          </h2>
          <p style={{ fontSize: 12, color: "#666", margin: 0 }}>
            {dateDebut || dateFin
              ? `Période : ${dateDebut || "début non précisé"} au ${
                  dateFin || "aujourd'hui"
                }`
              : "Toutes les dates"}
          </p>
        </div>

        {chargement ? (
          <p>Chargement des dettes...</p>
        ) : ventesFiltrees.length === 0 ? (
          <div
            style={{
              padding: 30,
              textAlign: "center",
              border: "1px dashed #ddd",
              borderRadius: 10,
              color: "#666",
            }}
          >
            <AlertCircle size={28} style={{ marginBottom: 8 }} />
            <p style={{ margin: 0 }}>
              Aucune dette trouvée pour les filtres sélectionnés.
            </p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>N° vente</th>
                  <th>Client</th>
                  <th>Téléphone</th>
                  <th>Montant total</th>
                  <th>Déjà payé</th>
                  <th>Reste à payer</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {ventesFiltrees.map((vente) => (
                  <tr key={vente.id}>
                    <td>{formaterDate(vente.created_at)}</td>
                    <td>{vente.numero_vente || "—"}</td>
                    <td>{vente.client_nom || "Client non renseigné"}</td>
                    <td>{vente.client_telephone || "—"}</td>
                    <td>{formaterMontant(vente.total, vente.devise)}</td>
                    <td>{formaterMontant(vente.montant_paye, vente.devise)}</td>
                    <td style={{ color: ROUGE, fontWeight: 800 }}>
                      {formaterMontant(vente.reste_a_payer, vente.devise)}
                    </td>
                    <td>
                      <span
                        style={{
                          display: "inline-block",
                          padding: "5px 8px",
                          borderRadius: 6,
                          background: "#fff0f0",
                          color: ROUGE,
                          fontWeight: 700,
                          fontSize: 11,
                        }}
                      >
                        {statutLisible(vente.statut)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div
        className="zone-interface"
        style={{
          marginTop: 16,
          fontSize: 12,
          color: "#666",
        }}
      >
        <strong>Important :</strong> ce module affiche les dettes enregistrées
        lors des ventes. Il ne permet pas encore d'enregistrer un remboursement.
        Cette opération doit être ajoutée avec un historique de paiements afin
        de conserver une trace fiable de chaque règlement.
      </div>
    </div>
  );
}