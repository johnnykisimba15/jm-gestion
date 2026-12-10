import { useCallback, useEffect, useMemo, useState } from "react";

type Devise = "CDF" | "USD";

type LigneMontant = {
  total?: number | string | null;
  montant?: number | string | null;
  devise?: string | null;
  statut?: string | null;
};

type Mouvement = {
  id: string;
  type_mouvement: string;
  quantite: number | string;
  motif?: string | null;
  created_at: string;
};

type Props = {
  etablissementId: string;
  supabase: any;
};

const aujourdhui = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(date.getDate()).padStart(2, "0")}`;
};

const premierJourMois = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0"
  )}-01`;
};

const nombre = (valeur: unknown): number => {
  const resultat = Number(valeur ?? 0);
  return Number.isFinite(resultat) ? resultat : 0;
};

const formaterMontant = (valeur: number, devise: Devise) =>
  new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valeur) + (devise === "CDF" ? " FC" : " $");

const dateLisible = (date: string) => {
  if (!date) return "—";
  const [annee, mois, jour] = date.split("-");
  return `${jour}/${mois}/${annee}`;
};

export default function RapportsCosmetique({
  etablissementId,
  supabase,
}: Props) {
  const [dateDebut, setDateDebut] = useState(premierJourMois);
  const [dateFin, setDateFin] = useState(aujourdhui);
  const [ventes, setVentes] = useState<LigneMontant[]>([]);
  const [achats, setAchats] = useState<LigneMontant[]>([]);
  const [depenses, setDepenses] = useState<LigneMontant[]>([]);
  const [mouvements, setMouvements] = useState<Mouvement[]>([]);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const chargerRapport = useCallback(async () => {
    if (!etablissementId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    if (!dateDebut || !dateFin || dateDebut > dateFin) {
      setErreur("La date de début doit être antérieure ou égale à la date de fin.");
      return;
    }

    setChargement(true);
    setErreur("");
    setMessage("");

    try {
      const lendemain = new Date(`${dateFin}T00:00:00`);
      lendemain.setDate(lendemain.getDate() + 1);
      const dateFinExclusive = [
        lendemain.getFullYear(),
        String(lendemain.getMonth() + 1).padStart(2, "0"),
        String(lendemain.getDate()).padStart(2, "0"),
      ].join("-");

      const [ventesResultat, achatsResultat, depensesResultat, mouvementsResultat] =
        await Promise.all([
          supabase
            .from("cosmetique_ventes")
            .select("id, total, devise, statut, created_at")
            .eq("etablissement_id", etablissementId)
            .gte("created_at", `${dateDebut}T00:00:00`)
            .lt("created_at", `${dateFinExclusive}T00:00:00`)
            .order("created_at", { ascending: false }),

          supabase
            .from("cosmetique_achats")
            .select("id, total, devise, statut, created_at")
            .eq("etablissement_id", etablissementId)
            .gte("created_at", `${dateDebut}T00:00:00`)
            .lt("created_at", `${dateFinExclusive}T00:00:00`)
            .order("created_at", { ascending: false }),

          supabase
            .from("cosmetique_depenses")
            .select("id, montant, devise, statut, date_depense")
            .eq("etablissement_id", etablissementId)
            .gte("date_depense", dateDebut)
            .lt("date_depense", dateFinExclusive)
            .order("date_depense", { ascending: false }),

          supabase
            .from("cosmetique_mouvements_stock")
            .select("id, type_mouvement, quantite, motif, created_at")
            .eq("etablissement_id", etablissementId)
            .gte("created_at", `${dateDebut}T00:00:00`)
            .lt("created_at", `${dateFinExclusive}T00:00:00`)
            .order("created_at", { ascending: false }),
        ]);

      const resultats = [
        ventesResultat,
        achatsResultat,
        depensesResultat,
        mouvementsResultat,
      ];

      const resultatErreur = resultats.find((resultat) => resultat.error);
      if (resultatErreur?.error) {
        throw new Error(resultatErreur.error.message);
      }

      setVentes(ventesResultat.data ?? []);
      setAchats(achatsResultat.data ?? []);
      setDepenses(depensesResultat.data ?? []);
      setMouvements(mouvementsResultat.data ?? []);
      setMessage("Rapport actualisé avec succès.");
    } catch (e: any) {
      setErreur(
        e?.message ||
          "Impossible de charger le rapport. Vérifiez les tables et les droits Supabase."
      );
      setVentes([]);
      setAchats([]);
      setDepenses([]);
      setMouvements([]);
    } finally {
      setChargement(false);
    }
  }, [etablissementId, supabase, dateDebut, dateFin]);

  useEffect(() => {
    void chargerRapport();
  }, [chargerRapport]);

  const calculerTotaux = (lignes: LigneMontant[], champ: "total" | "montant") => {
    return lignes.reduce(
      (totaux, ligne) => {
        if (ligne.statut === "annulee") return totaux;

        const devise = ligne.devise?.toUpperCase();
        if (devise === "CDF" || devise === "USD") {
          totaux[devise] += nombre(ligne[champ]);
        }
        return totaux;
      },
      { CDF: 0, USD: 0 }
    );
  };

  const resume = useMemo(() => {
    const totalVentes = calculerTotaux(ventes, "total");
    const totalAchats = calculerTotaux(achats, "total");
    const totalDepenses = calculerTotaux(depenses, "montant");

    return {
      ventes: totalVentes,
      achats: totalAchats,
      depenses: totalDepenses,
      solde: {
        CDF: totalVentes.CDF - totalAchats.CDF - totalDepenses.CDF,
        USD: totalVentes.USD - totalAchats.USD - totalDepenses.USD,
      },
    };
  }, [ventes, achats, depenses]);

  const quantitesMouvements = useMemo(
    () =>
      mouvements.reduce(
        (totaux, mouvement) => {
          const quantite = nombre(mouvement.quantite);

          if (mouvement.type_mouvement === "entree") {
            totaux.entrees += quantite;
          } else if (mouvement.type_mouvement === "sortie") {
            totaux.sorties += quantite;
          } else if (mouvement.type_mouvement === "ajustement") {
            totaux.ajustements += 1;
          }

          return totaux;
        },
        { entrees: 0, sorties: 0, ajustements: 0 }
      ),
    [mouvements]
  );

  const imprimer = () => {
    window.print();
  };

  const carteStyle: React.CSSProperties = {
    background: "#ffffff",
    border: "1px solid #e5e7eb",
    borderRadius: 14,
    padding: 18,
    boxShadow: "0 2px 8px rgba(0,0,0,0.035)",
    minWidth: 0,
  };

  const titreStyle: React.CSSProperties = {
    fontSize: 13,
    color: "#64748b",
    marginBottom: 9,
  };

  const montantStyle: React.CSSProperties = {
    fontSize: 21,
    fontWeight: 800,
    color: "#111827",
    overflowWrap: "anywhere",
  };

  const sectionStyle: React.CSSProperties = {
    marginTop: 24,
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 14,
    padding: 18,
    overflowX: "auto",
  };

  const tableauStyle: React.CSSProperties = {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: 13,
    textAlign: "left",
  };

  const celluleStyle: React.CSSProperties = {
    padding: "11px 10px",
    borderBottom: "1px solid #eef0f3",
    whiteSpace: "nowrap",
  };

  return (
    <div
      className="rapports-cosmetique"
      style={{
        padding: 20,
        background: "#f8fafc",
        minHeight: "100%",
        color: "#111827",
      }}
    >
      <style>{`
        @media print {
          body { background: white !important; }
          body * { visibility: hidden; }
          .rapports-cosmetique,
          .rapports-cosmetique * { visibility: visible; }
          .rapports-cosmetique {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 0 !important;
            background: white !important;
          }
          .rapport-commandes { display: none !important; }
          .rapports-cosmetique section {
            break-inside: avoid;
          }
          .rapports-cosmetique table {
            font-size: 10px !important;
          }
        }
      `}</style>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          flexWrap: "wrap",
          marginBottom: 22,
        }}
      >
        <div>
          <div
            style={{
              color: "#dc2626",
              fontWeight: 800,
              fontSize: 12,
              textTransform: "uppercase",
              letterSpacing: 1,
            }}
          >
            MAISON COSMÉTIQUE
          </div>
          <h1 style={{ margin: "6px 0", fontSize: 26, fontWeight: 800 }}>
            Rapports et statistiques
          </h1>
          <p style={{ margin: 0, color: "#64748b", fontSize: 14 }}>
            Consultez les activités de votre établissement sur une période.
          </p>
        </div>

        <div className="rapport-commandes" style={{ display: "flex", gap: 9 }}>
          <button
            onClick={() => void chargerRapport()}
            disabled={chargement}
            style={{
              padding: "11px 15px",
              borderRadius: 9,
              border: "none",
              background: "#dc2626",
              color: "#fff",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {chargement ? "Chargement..." : "Actualiser"}
          </button>
          <button
            onClick={imprimer}
            style={{
              padding: "11px 15px",
              borderRadius: 9,
              border: "1px solid #d1d5db",
              background: "#fff",
              color: "#111827",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Imprimer
          </button>
        </div>
      </div>

      <section
        className="rapport-commandes"
        style={{
          ...carteStyle,
          display: "flex",
          flexWrap: "wrap",
          gap: 16,
          alignItems: "end",
        }}
      >
        <div style={{ flex: "1 1 180px" }}>
          <label
            htmlFor="cosmetique-date-debut"
            style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 7 }}
          >
            Date de début
          </label>
          <input
            id="cosmetique-date-debut"
            type="date"
            value={dateDebut}
            max={dateFin}
            onChange={(e) => setDateDebut(e.target.value)}
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: 11,
              border: "1px solid #d1d5db",
              borderRadius: 8,
              background: "#fff",
            }}
          />
        </div>

        <div style={{ flex: "1 1 180px" }}>
          <label
            htmlFor="cosmetique-date-fin"
            style={{ display: "block", fontSize: 13, fontWeight: 700, marginBottom: 7 }}
          >
            Date de fin
          </label>
          <input
            id="cosmetique-date-fin"
            type="date"
            value={dateFin}
            min={dateDebut}
            max={aujourdhui()}
            onChange={(e) => setDateFin(e.target.value)}
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: 11,
              border: "1px solid #d1d5db",
              borderRadius: 8,
              background: "#fff",
            }}
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setDateDebut(premierJourMois());
            setDateFin(aujourdhui());
          }}
          style={{
            padding: 11,
            border: "1px solid #d1d5db",
            borderRadius: 8,
            background: "#fff",
            cursor: "pointer",
          }}
        >
          Ce mois
        </button>
      </section>

      {erreur && (
        <div
          role="alert"
          style={{
            marginTop: 16,
            padding: 13,
            borderRadius: 9,
            color: "#991b1b",
            background: "#fee2e2",
            border: "1px solid #fecaca",
          }}
        >
          {erreur}
        </div>
      )}

      {!erreur && message && !chargement && (
        <p style={{ color: "#166534", fontSize: 13, marginTop: 12 }}>{message}</p>
      )}

      <div
        style={{
          marginTop: 22,
          marginBottom: 12,
          fontSize: 13,
          color: "#64748b",
        }}
      >
        Période du <strong>{dateLisible(dateDebut)}</strong> au{" "}
        <strong>{dateLisible(dateFin)}</strong>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: 14,
        }}
      >
        <div style={{ ...carteStyle, borderTop: "4px solid #16a34a" }}>
          <div style={titreStyle}>Total des ventes</div>
          <div style={montantStyle}>{formaterMontant(resume.ventes.CDF, "CDF")}</div>
          <div style={{ marginTop: 7, color: "#64748b", fontSize: 13 }}>
            {formaterMontant(resume.ventes.USD, "USD")}
          </div>
          <div style={{ marginTop: 10, fontSize: 12, color: "#64748b" }}>
            {ventes.filter((v) => v.statut !== "annulee").length} vente(s)
          </div>
        </div>

        <div style={{ ...carteStyle, borderTop: "4px solid #2563eb" }}>
          <div style={titreStyle}>Total des achats</div>
          <div style={montantStyle}>{formaterMontant(resume.achats.CDF, "CDF")}</div>
          <div style={{ marginTop: 7, color: "#64748b", fontSize: 13 }}>
            {formaterMontant(resume.achats.USD, "USD")}
          </div>
          <div style={{ marginTop: 10, fontSize: 12, color: "#64748b" }}>
            {achats.length} achat(s)
          </div>
        </div>

        <div style={{ ...carteStyle, borderTop: "4px solid #ea580c" }}>
          <div style={titreStyle}>Total des dépenses</div>
          <div style={montantStyle}>{formaterMontant(resume.depenses.CDF, "CDF")}</div>
          <div style={{ marginTop: 7, color: "#64748b", fontSize: 13 }}>
            {formaterMontant(resume.depenses.USD, "USD")}
          </div>
          <div style={{ marginTop: 10, fontSize: 12, color: "#64748b" }}>
            {depenses.filter((d) => d.statut !== "annulee").length} dépense(s)
          </div>
        </div>

        <div style={{ ...carteStyle, borderTop: "4px solid #7c3aed" }}>
          <div style={titreStyle}>Solde indicatif</div>
          <div
            style={{
              ...montantStyle,
              color: resume.solde.CDF >= 0 ? "#15803d" : "#dc2626",
            }}
          >
            {formaterMontant(resume.solde.CDF, "CDF")}
          </div>
          <div style={{ marginTop: 7, color: "#64748b", fontSize: 13 }}>
            {formaterMontant(resume.solde.USD, "USD")}
          </div>
          <div style={{ marginTop: 10, fontSize: 11, color: "#64748b" }}>
            Ventes − achats − dépenses
          </div>
        </div>
      </div>

      <section style={sectionStyle}>
        <h2 style={{ fontSize: 18, margin: "0 0 16px", fontWeight: 800 }}>
          Résumé des mouvements de stock
        </h2>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
            gap: 12,
          }}
        >
          {[
            { titre: "Quantité entrée", valeur: quantitesMouvements.entrees },
            { titre: "Quantité sortie", valeur: quantitesMouvements.sorties },
            { titre: "Ajustements", valeur: quantitesMouvements.ajustements },
            { titre: "Mouvements enregistrés", valeur: mouvements.length },
          ].map((item) => (
            <div
              key={item.titre}
              style={{
                padding: 14,
                background: "#f8fafc",
                borderRadius: 10,
                border: "1px solid #e5e7eb",
              }}
            >
              <div style={titreStyle}>{item.titre}</div>
              <div style={{ fontSize: 23, fontWeight: 800 }}>{item.valeur}</div>
            </div>
          ))}
        </div>

        <p style={{ color: "#64748b", fontSize: 12, margin: "14px 0 0" }}>
          Les quantités concernent les unités enregistrées dans les mouvements.
          Les ajustements sont comptés séparément, sans être ajoutés aux entrées
          ni soustraits des sorties.
        </p>
      </section>

      <section style={sectionStyle}>
        <h2 style={{ fontSize: 18, margin: "0 0 14px", fontWeight: 800 }}>
          Détail des ventes
        </h2>
        {ventes.length === 0 ? (
          <p style={{ color: "#64748b" }}>Aucune vente sur cette période.</p>
        ) : (
          <table style={tableauStyle}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                {["Date", "Référence", "Devise", "Montant", "Statut"].map((titre) => (
                  <th key={titre} style={celluleStyle}>{titre}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ventes.map((vente: any) => (
                <tr key={vente.id}>
                  <td style={celluleStyle}>
                    {new Date(vente.created_at).toLocaleDateString("fr-FR")}
                  </td>
                  <td style={celluleStyle}>{vente.numero_vente || vente.id.slice(0, 8)}</td>
                  <td style={celluleStyle}>{vente.devise}</td>
                  <td style={celluleStyle}>
                    {formaterMontant(nombre(vente.total), vente.devise === "USD" ? "USD" : "CDF")}
                  </td>
                  <td style={celluleStyle}>{vente.statut || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section style={sectionStyle}>
        <h2 style={{ fontSize: 18, margin: "0 0 14px", fontWeight: 800 }}>
          Détail des achats
        </h2>
        {achats.length === 0 ? (
          <p style={{ color: "#64748b" }}>Aucun achat sur cette période.</p>
        ) : (
          <table style={tableauStyle}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                {["Date", "Référence", "Devise", "Montant", "Statut"].map((titre) => (
                  <th key={titre} style={celluleStyle}>{titre}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {achats.map((achat: any) => (
                <tr key={achat.id}>
                  <td style={celluleStyle}>
                    {new Date(achat.created_at).toLocaleDateString("fr-FR")}
                  </td>
                  <td style={celluleStyle}>{achat.numero_achat || achat.id.slice(0, 8)}</td>
                  <td style={celluleStyle}>{achat.devise}</td>
                  <td style={celluleStyle}>
                    {formaterMontant(nombre(achat.total), achat.devise === "USD" ? "USD" : "CDF")}
                  </td>
                  <td style={celluleStyle}>{achat.statut || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section style={sectionStyle}>
        <h2 style={{ fontSize: 18, margin: "0 0 14px", fontWeight: 800 }}>
          Détail des dépenses
        </h2>
        {depenses.length === 0 ? (
          <p style={{ color: "#64748b" }}>Aucune dépense sur cette période.</p>
        ) : (
          <table style={tableauStyle}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                {["Date", "Catégorie", "Description", "Devise", "Montant", "Statut"].map((titre) => (
                  <th key={titre} style={celluleStyle}>{titre}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {depenses.map((depense: any) => (
                <tr key={depense.id}>
                  <td style={celluleStyle}>{dateLisible(depense.date_depense)}</td>
                  <td style={celluleStyle}>{depense.categorie}</td>
                  <td style={{ ...celluleStyle, whiteSpace: "normal", minWidth: 180 }}>
                    {depense.description}
                  </td>
                  <td style={celluleStyle}>{depense.devise}</td>
                  <td style={celluleStyle}>
                    {formaterMontant(nombre(depense.montant), depense.devise === "USD" ? "USD" : "CDF")}
                  </td>
                  <td style={celluleStyle}>{depense.statut || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section style={sectionStyle}>
        <h2 style={{ fontSize: 18, margin: "0 0 14px", fontWeight: 800 }}>
          Historique des mouvements de stock
        </h2>
        {mouvements.length === 0 ? (
          <p style={{ color: "#64748b" }}>Aucun mouvement de stock sur cette période.</p>
        ) : (
          <table style={tableauStyle}>
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                {["Date", "Type", "Quantité", "Motif"].map((titre) => (
                  <th key={titre} style={celluleStyle}>{titre}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {mouvements.map((mouvement) => (
                <tr key={mouvement.id}>
                  <td style={celluleStyle}>
                    {new Date(mouvement.created_at).toLocaleString("fr-FR")}
                  </td>
                  <td style={celluleStyle}>{mouvement.type_mouvement}</td>
                  <td style={celluleStyle}>{nombre(mouvement.quantite)}</td>
                  <td style={{ ...celluleStyle, whiteSpace: "normal", minWidth: 160 }}>
                    {mouvement.motif || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <p style={{ marginTop: 20, fontSize: 12, color: "#64748b", lineHeight: 1.6 }}>
        Note : le solde présenté est indicatif. Il ne constitue pas un bénéfice
        comptable certifié, notamment parce que les achats sont comptabilisés à
        leur date d'enregistrement et non selon le coût exact des articles vendus.
        Les montants en CDF et USD restent séparés, sans conversion entre devises.
      </p>
    </div>
  );
}