
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Facture = {
  id: string;
  etablissement_id: string;
  sejour_id: string;
  client_id: string | null;
  numero_facture: string;
  date_facture: string;
  designation: string;
  quantite: number;
  prix_unitaire: number;
  sous_total: number;
  remise: number;
  total: number;
  montant_paye: number;
  reste_a_payer: number;
  devise: "CDF" | "USD";
  statut: "IMPAYEE" | "PARTIELLEMENT_PAYEE" | "PAYEE" | "ANNULEE";
  notes: string | null;
};

type Sejour = {
  id: string;
  chambre_id: string;
  client_id: string | null;
  date_arrivee: string;
  date_depart_prevue: string;
  nombre_nuits: number;
  prix_nuit: number;
  montant_total: number;
  montant_paye: number;
  devise: "CDF" | "USD";
  statut: string;
};

type Chambre = {
  id: string;
  numero: string;
  nom: string | null;
};

type Client = {
  id: string;
  nom: string;
  postnom: string | null;
  prenom: string | null;
  telephone: string | null;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

const formatMoney = (value: number, devise: string) =>
  `${Number(value || 0).toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  })} ${devise}`;

const formatDate = (value: string) => {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("fr-FR");
};

const clientName = (client?: Client | null) => {
  if (!client) return "Client non renseigné";
  return [client.nom, client.postnom, client.prenom]
    .filter(Boolean)
    .join(" ");
};

const statusLabel: Record<string, string> = {
  IMPAYEE: "Impayée",
  PARTIELLEMENT_PAYEE: "Partiellement payée",
  PAYEE: "Payée",
  ANNULEE: "Annulée",
};

export default function FacturesHotel({
  establishmentId,
  onBack,
}: Props) {
  const [factures, setFactures] = useState<Facture[]>([]);
  const [sejours, setSejours] = useState<Sejour[]>([]);
  const [chambres, setChambres] = useState<Chambre[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("TOUS");
  const [showForm, setShowForm] = useState(false);

  const [sejourId, setSejourId] = useState("");
  const [designation, setDesignation] = useState("Hébergement hôtelier");
  const [quantite, setQuantite] = useState(1);
  const [prixUnitaire, setPrixUnitaire] = useState(0);
  const [remise, setRemise] = useState(0);
  const [devise, setDevise] = useState<"CDF" | "USD">("CDF");
  const [notes, setNotes] = useState("");

  const selectedSejour = sejours.find((s) => s.id === sejourId);
  const sousTotal = Math.max(0, quantite) * Math.max(0, prixUnitaire);
  const total = Math.max(0, sousTotal - Math.max(0, remise));

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        facturesResult,
        sejoursResult,
        chambresResult,
        clientsResult,
      ] = await Promise.all([
        supabase
          .from("hotel_factures")
          .select("*")
          .eq("etablissement_id", establishmentId)
          .order("date_facture", { ascending: false }),
        supabase
          .from("hotel_sejours")
          .select(
            "id,chambre_id,client_id,date_arrivee,date_depart_prevue,nombre_nuits,prix_nuit,montant_total,montant_paye,devise,statut"
          )
          .eq("etablissement_id", establishmentId)
          .order("date_arrivee", { ascending: false }),
        supabase
          .from("chambres")
          .select("id,numero,nom")
          .eq("etablissement_id", establishmentId),
        supabase
          .from("clients")
          .select("id,nom,postnom,prenom,telephone")
          .eq("etablissement_id", establishmentId),
      ]);

      if (facturesResult.error) throw facturesResult.error;
      if (sejoursResult.error) throw sejoursResult.error;
      if (chambresResult.error) throw chambresResult.error;
      if (clientsResult.error) throw clientsResult.error;

      setFactures((facturesResult.data || []) as Facture[]);
      setSejours((sejoursResult.data || []) as Sejour[]);
      setChambres((chambresResult.data || []) as Chambre[]);
      setClients((clientsResult.data || []) as Client[]);
    } catch (err) {
      console.error("Erreur de chargement des factures hôtelières:", err);
      setError(
        "Impossible de charger les factures. Vérifiez les droits Supabase et la connexion."
      );
    } finally {
      setLoading(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const getChambre = (id: string) =>
    chambres.find((chambre) => chambre.id === id);

  const getClient = (id: string | null) =>
    clients.find((client) => client.id === id);

  const resetForm = () => {
    setSejourId("");
    setDesignation("Hébergement hôtelier");
    setQuantite(1);
    setPrixUnitaire(0);
    setRemise(0);
    setDevise("CDF");
    setNotes("");
    setShowForm(false);
  };

  const handleSejourChange = (id: string) => {
    setSejourId(id);
    const sejour = sejours.find((s) => s.id === id);
    if (!sejour) return;

    setQuantite(Math.max(1, sejour.nombre_nuits || 1));
    setPrixUnitaire(Number(sejour.prix_nuit || 0));
    setDevise(sejour.devise);
    setRemise(0);
  };

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!selectedSejour) {
      setError("Sélectionnez un séjour.");
      return;
    }

    if (!designation.trim()) {
      setError("La désignation est obligatoire.");
      return;
    }

    if (
      !Number.isFinite(quantite) ||
      quantite <= 0 ||
      !Number.isFinite(prixUnitaire) ||
      prixUnitaire < 0 ||
      !Number.isFinite(remise) ||
      remise < 0 ||
      remise > sousTotal
    ) {
      setError("Vérifiez la quantité, le prix et la remise.");
      return;
    }

    if (devise !== selectedSejour.devise) {
      setError("La devise doit être identique à celle du séjour.");
      return;
    }

    setSaving(true);

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      const userId = authData.user?.id || null;
      const now = new Date();
      const prefix = `HOT-${now.getFullYear()}${String(
        now.getMonth() + 1
      ).padStart(2, "0")}-`;

      // Numéro généré côté client pour l'affichage.
      // La contrainte UNIQUE en base empêche les doublons.
      const { data: lastInvoice, error: lastError } = await supabase
        .from("hotel_factures")
        .select("numero_facture")
        .eq("etablissement_id", establishmentId)
        .like("numero_facture", `${prefix}%`)
        .order("numero_facture", { ascending: false })
        .limit(1);

      if (lastError) throw lastError;

      const lastNumber = lastInvoice?.[0]?.numero_facture || "";
      const lastSequence = Number(lastNumber.split("-").pop() || 0);
      const numeroFacture = `${prefix}${String(
        (Number.isFinite(lastSequence) ? lastSequence : 0) + 1
      ).padStart(4, "0")}`;

      const montantPaye = 0;
      const reste = total - montantPaye;

      const payload = {
        etablissement_id: establishmentId,
        sejour_id: selectedSejour.id,
        client_id: selectedSejour.client_id,
        numero_facture: numeroFacture,
        date_facture: now.toISOString(),
        designation: designation.trim(),
        quantite,
        prix_unitaire: prixUnitaire,
        sous_total: sousTotal,
        remise,
        total,
        montant_paye: montantPaye,
        reste_a_payer: reste,
        devise,
        statut: "IMPAYEE",
        notes: notes.trim() || null,
        utilisateur_id: userId,
      };

      const { error: insertError } = await supabase
        .from("hotel_factures")
        .insert(payload);

      if (insertError) throw insertError;

      setSuccess(`Facture ${numeroFacture} créée avec succès.`);
      resetForm();
      await loadData();
    } catch (err) {
      console.error("Erreur de création de facture:", err);
      setError(
        "La facture n'a pas pu être créée. Vérifiez les droits d'accès et réessayez."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (facture: Facture) => {
    if (facture.statut === "ANNULEE") return;

    if (
      facture.montant_paye > 0 ||
      facture.statut === "PAYEE" ||
      facture.statut === "PARTIELLEMENT_PAYEE"
    ) {
      setError(
        "Cette facture possède déjà un paiement. Contactez un administrateur pour la régularisation."
      );
      return;
    }

    if (!window.confirm(`Annuler la facture ${facture.numero_facture} ?`)) {
      return;
    }

    setError("");
    setSuccess("");

    const { error: updateError } = await supabase
      .from("hotel_factures")
      .update({
        statut: "ANNULEE",
        updated_at: new Date().toISOString(),
      })
      .eq("id", facture.id)
      .eq("etablissement_id", establishmentId)
      .eq("statut", "IMPAYEE")
      .eq("montant_paye", 0);

    if (updateError) {
      setError("Impossible d'annuler cette facture.");
      return;
    }

    setSuccess(`Facture ${facture.numero_facture} annulée.`);
    await loadData();
  };

  const filteredFactures = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("fr-FR");

    return factures.filter((facture) => {
      const client = getClient(facture.client_id);
      const room = getChambre(
        sejours.find((s) => s.id === facture.sejour_id)?.chambre_id || ""
      );

      const matchesSearch =
        !query ||
        facture.numero_facture.toLocaleLowerCase("fr-FR").includes(query) ||
        clientName(client).toLocaleLowerCase("fr-FR").includes(query) ||
        (room?.numero || "").toLocaleLowerCase("fr-FR").includes(query);

      const matchesStatus =
        filterStatus === "TOUS" || facture.statut === filterStatus;

      return matchesSearch && matchesStatus;
    });
  }, [factures, search, filterStatus, clients, chambres, sejours]);

  const stats = useMemo(() => {
    const active = factures.filter((f) => f.statut !== "ANNULEE");
    const sum = (currency: "CDF" | "USD", field: "total" | "montant_paye" | "reste_a_payer") =>
      active
        .filter((f) => f.devise === currency)
        .reduce((acc, f) => acc + Number(f[field] || 0), 0);

    return {
      count: active.length,
      totalCDF: sum("CDF", "total"),
      paidCDF: sum("CDF", "montant_paye"),
      dueCDF: sum("CDF", "reste_a_payer"),
      totalUSD: sum("USD", "total"),
      paidUSD: sum("USD", "montant_paye"),
      dueUSD: sum("USD", "reste_a_payer"),
    };
  }, [factures]);

  const printInvoice = (facture: Facture) => {
    const client = getClient(facture.client_id);
    const sejour = sejours.find((s) => s.id === facture.sejour_id);
    const chambre = sejour ? getChambre(sejour.chambre_id) : undefined;

    const popup = window.open("", "_blank", "width=850,height=700");
    if (!popup) {
      setError("Autorisez les fenêtres contextuelles pour imprimer la facture.");
      return;
    }

    const safe = (value: unknown) =>
      String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

    popup.document.write(`
      <!doctype html>
      <html lang="fr">
      <head>
        <meta charset="utf-8">
        <title>Facture ${safe(facture.numero_facture)}</title>
        <style>
          body{font-family:Arial,sans-serif;color:#202020;padding:35px}
          header{display:flex;justify-content:space-between;border-bottom:3px solid #b91c1c;padding-bottom:18px}
          h1{color:#b91c1c;font-size:25px}
          .muted{color:#666;font-size:13px}
          .panel{margin:25px 0;padding:15px;background:#f7f7f7;border-radius:8px}
          table{width:100%;border-collapse:collapse;margin-top:25px}
          th,td{padding:12px;border-bottom:1px solid #ddd;text-align:left}
          th{background:#202020;color:white}
          .right{text-align:right}
          .total{margin:25px 0 0 auto;width:320px}
          .total div{display:flex;justify-content:space-between;padding:8px}
          .grand{font-size:20px;font-weight:bold;border-top:2px solid #b91c1c}
          footer{margin-top:55px;border-top:1px solid #ddd;padding-top:12px;font-size:12px}
          @media print{body{padding:0}}
        </style>
      </head>
      <body>
        <header>
          <div><h1>FACTURE HÔTELIÈRE</h1><div class="muted">JM GESTION</div></div>
          <div><strong>N° ${safe(facture.numero_facture)}</strong><br>
          Date : ${safe(formatDate(facture.date_facture))}<br>
          Statut : ${safe(statusLabel[facture.statut] || facture.statut)}</div>
        </header>
        <section class="panel">
          <strong>Client :</strong> ${safe(clientName(client))}<br>
          <strong>Téléphone :</strong> ${safe(client?.telephone || "—")}<br>
          <strong>Chambre :</strong> ${safe(chambre?.numero || "—")}<br>
          <strong>Arrivée :</strong> ${safe(sejour ? formatDate(sejour.date_arrivee) : "—")}<br>
          <strong>Départ prévu :</strong> ${safe(sejour ? formatDate(sejour.date_depart_prevue) : "—")}
        </section>
        <table>
          <thead><tr><th>Désignation</th><th class="right">Qté</th><th class="right">Prix unitaire</th><th class="right">Montant</th></tr></thead>
          <tbody><tr>
            <td>${safe(facture.designation)}</td>
            <td class="right">${safe(facture.quantite)}</td>
            <td class="right">${safe(formatMoney(facture.prix_unitaire, facture.devise))}</td>
            <td class="right">${safe(formatMoney(facture.sous_total, facture.devise))}</td>
          </tr></tbody>
        </table>
        <div class="total">
          <div><span>Sous-total</span><strong>${safe(formatMoney(facture.sous_total, facture.devise))}</strong></div>
          <div><span>Remise</span><strong>${safe(formatMoney(facture.remise, facture.devise))}</strong></div>
          <div class="grand"><span>Total</span><strong>${safe(formatMoney(facture.total, facture.devise))}</strong></div>
          <div><span>Montant payé</span><strong>${safe(formatMoney(facture.montant_paye, facture.devise))}</strong></div>
          <div><span>Reste à payer</span><strong>${safe(formatMoney(facture.reste_a_payer, facture.devise))}</strong></div>
        </div>
        ${facture.notes ? `<p><strong>Notes :</strong> ${safe(facture.notes)}</p>` : ""}
        <footer>Merci pour votre confiance.</footer>
        <script>window.onload=()=>window.print();</script>
      </body>
      </html>
    `);
    popup.document.close();
  };

  const styles: Record<string, React.CSSProperties> = {
    page: {
      minHeight: "100vh",
      background: "#f5f5f5",
      color: "#222",
      padding: 24,
      fontFamily: "Arial, sans-serif",
    },
    top: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 12,
      marginBottom: 24,
    },
    button: {
      border: 0,
      borderRadius: 8,
      padding: "10px 15px",
      cursor: "pointer",
      fontWeight: 600,
    },
    primary: { background: "#b91c1c", color: "#fff" },
    secondary: { background: "#222", color: "#fff" },
    card: {
      background: "#fff",
      border: "1px solid #e5e5e5",
      borderRadius: 12,
      padding: 18,
      boxShadow: "0 2px 8px rgba(0,0,0,.04)",
    },
    grid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
      gap: 14,
      marginBottom: 22,
    },
    input: {
      width: "100%",
      boxSizing: "border-box",
      border: "1px solid #ccc",
      borderRadius: 7,
      padding: 10,
      marginTop: 6,
      background: "#fff",
      color: "#222",
    },
    label: { display: "block", fontWeight: 600, marginBottom: 12 },
    tableWrap: { overflowX: "auto" },
    table: { width: "100%", borderCollapse: "collapse", minWidth: 900 },
    cell: {
      padding: 12,
      borderBottom: "1px solid #eee",
      textAlign: "left",
      verticalAlign: "top",
    },
    muted: { color: "#666", fontSize: 13 },
    alert: {
      padding: 12,
      borderRadius: 8,
      marginBottom: 14,
      background: "#fff1f2",
      color: "#991b1b",
    },
    success: {
      padding: 12,
      borderRadius: 8,
      marginBottom: 14,
      background: "#f0fdf4",
      color: "#166534",
    },
    badge: {
      display: "inline-block",
      padding: "5px 8px",
      borderRadius: 20,
      background: "#f3f4f6",
      fontSize: 12,
      fontWeight: 600,
    },
  };

  return (
    <div style={styles.page}>
      <div style={styles.top}>
        <div>
          <h1 style={{ margin: 0, color: "#b91c1c" }}>Facturation hôtelière</h1>
          <p style={styles.muted}>
            Création, suivi et impression des factures de séjour.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button style={{ ...styles.button, ...styles.secondary }} onClick={onBack}>
            Retour
          </button>
          <button
            style={{ ...styles.button, ...styles.primary }}
            onClick={() => {
              setError("");
              setSuccess("");
              setShowForm((current) => !current);
            }}
          >
            {showForm ? "Fermer le formulaire" : "+ Nouvelle facture"}
          </button>
        </div>
      </div>

      {error && <div style={styles.alert}>{error}</div>}
      {success && <div style={styles.success}>{success}</div>}

      <div style={styles.grid}>
        <div style={styles.card}>
          <div style={styles.muted}>Factures actives</div>
          <h2>{stats.count}</h2>
        </div>
        <div style={styles.card}>
          <div style={styles.muted}>Total facturé (CDF)</div>
          <h2>{formatMoney(stats.totalCDF, "CDF")}</h2>
          <div style={styles.muted}>Payé : {formatMoney(stats.paidCDF, "CDF")}</div>
          <div style={styles.muted}>À payer : {formatMoney(stats.dueCDF, "CDF")}</div>
        </div>
        <div style={styles.card}>
          <div style={styles.muted}>Total facturé (USD)</div>
          <h2>{formatMoney(stats.totalUSD, "USD")}</h2>
          <div style={styles.muted}>Payé : {formatMoney(stats.paidUSD, "USD")}</div>
          <div style={styles.muted}>À payer : {formatMoney(stats.dueUSD, "USD")}</div>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} style={{ ...styles.card, marginBottom: 22 }}>
          <h2 style={{ marginTop: 0 }}>Nouvelle facture</h2>

          <label style={styles.label}>
            Séjour à facturer
            <select
              required
              value={sejourId}
              onChange={(event) => handleSejourChange(event.target.value)}
              style={styles.input}
            >
              <option value="">Sélectionner un séjour</option>
              {sejours
                .filter(
                  (sejour) =>
                    sejour.statut !== "ANNULEE" &&
                    sejour.statut !== "annule" &&
                    !factures.some(
                      (facture) =>
                        facture.sejour_id === sejour.id &&
                        facture.statut !== "ANNULEE"
                    )
                )
                .map((sejour) => {
                  const chambre = getChambre(sejour.chambre_id);
                  const client = getClient(sejour.client_id);
                  return (
                    <option key={sejour.id} value={sejour.id}>
                      {chambre?.numero || "Chambre"} — {clientName(client)} —{" "}
                      {formatDate(sejour.date_arrivee)}
                    </option>
                  );
                })}
            </select>
          </label>

          {selectedSejour && (
            <div style={{ ...styles.alert, background: "#f9fafb", color: "#333" }}>
              <strong>Montant du séjour :</strong>{" "}
              {formatMoney(selectedSejour.montant_total, selectedSejour.devise)}
              <br />
              <strong>Déjà payé sur le séjour :</strong>{" "}
              {formatMoney(selectedSejour.montant_paye, selectedSejour.devise)}
              <br />
              <span style={styles.muted}>
                La création de cette facture ne transfère pas les paiements du séjour.
              </span>
            </div>
          )}

          <div style={styles.grid}>
            <label style={styles.label}>
              Désignation
              <input
                required
                value={designation}
                onChange={(event) => setDesignation(event.target.value)}
                style={styles.input}
              />
            </label>
            <label style={styles.label}>
              Nombre de nuits / quantité
              <input
                type="number"
                min="1"
                step="1"
                required
                value={quantite}
                onChange={(event) => setQuantite(Number(event.target.value))}
                style={styles.input}
              />
            </label>
            <label style={styles.label}>
              Prix unitaire
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={prixUnitaire}
                onChange={(event) => setPrixUnitaire(Number(event.target.value))}
                style={styles.input}
              />
            </label>
            <label style={styles.label}>
              Remise
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={remise}
                onChange={(event) => setRemise(Number(event.target.value))}
                style={styles.input}
              />
            </label>
            <label style={styles.label}>
              Devise
              <select
                value={devise}
                onChange={(event) => setDevise(event.target.value as "CDF" | "USD")}
                style={styles.input}
                disabled={Boolean(selectedSejour)}
              >
                <option value="CDF">CDF</option>
                <option value="USD">USD</option>
              </select>
            </label>
          </div>

          <label style={styles.label}>
            Notes (facultatif)
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              style={styles.input}
            />
          </label>

          <div style={{ ...styles.card, marginBottom: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", padding: 6 }}>
              <span>Sous-total</span><strong>{formatMoney(sousTotal, devise)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", padding: 6 }}>
              <span>Remise</span><strong>{formatMoney(remise, devise)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", padding: 6, borderTop: "2px solid #b91c1c" }}>
              <strong>Total à facturer</strong>
              <strong style={{ color: "#b91c1c" }}>{formatMoney(total, devise)}</strong>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            style={{
              ...styles.button,
              ...styles.primary,
              opacity: saving ? 0.6 : 1,
            }}
          >
            {saving ? "Enregistrement..." : "Créer la facture"}
          </button>
          <button
            type="button"
            onClick={resetForm}
            style={{ ...styles.button, ...styles.secondary, marginLeft: 8 }}
          >
            Annuler
          </button>
        </form>
      )}

      <div style={{ ...styles.card, marginBottom: 20 }}>
        <div style={styles.grid}>
          <label style={styles.label}>
            Rechercher
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="N° facture, client ou chambre..."
              style={styles.input}
            />
          </label>
          <label style={styles.label}>
            Statut
            <select
              value={filterStatus}
              onChange={(event) => setFilterStatus(event.target.value)}
              style={styles.input}
            >
              <option value="TOUS">Tous les statuts</option>
              <option value="IMPAYEE">Impayées</option>
              <option value="PARTIELLEMENT_PAYEE">Partiellement payées</option>
              <option value="PAYEE">Payées</option>
              <option value="ANNULEE">Annulées</option>
            </select>
          </label>
        </div>

        <button
          style={{ ...styles.button, ...styles.secondary }}
          onClick={() => void loadData()}
          disabled={loading}
        >
          Actualiser
        </button>
      </div>

      <div style={styles.card}>
        <h2 style={{ marginTop: 0 }}>Liste des factures</h2>
        {loading ? (
          <p>Chargement des factures...</p>
        ) : filteredFactures.length === 0 ? (
          <p style={styles.muted}>Aucune facture ne correspond à la recherche.</p>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr style={{ background: "#222", color: "#fff" }}>
                  {[
                    "N° facture",
                    "Date",
                    "Client",
                    "Chambre",
                    "Total",
                    "Payé",
                    "Reste",
                    "Statut",
                    "Actions",
                  ].map((heading) => (
                    <th key={heading} style={{ ...styles.cell, color: "#fff" }}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredFactures.map((facture) => {
                  const sejour = sejours.find((s) => s.id === facture.sejour_id);
                  const chambre = sejour ? getChambre(sejour.chambre_id) : undefined;
                  const client = getClient(facture.client_id);

                  return (
                    <tr key={facture.id}>
                      <td style={styles.cell}>
                        <strong>{facture.numero_facture}</strong>
                        <div style={styles.muted}>{facture.designation}</div>
                      </td>
                      <td style={styles.cell}>{formatDate(facture.date_facture)}</td>
                      <td style={styles.cell}>{clientName(client)}</td>
                      <td style={styles.cell}>{chambre?.numero || "—"}</td>
                      <td style={styles.cell}>
                        <strong>{formatMoney(facture.total, facture.devise)}</strong>
                      </td>
                      <td style={styles.cell}>
                        {formatMoney(facture.montant_paye, facture.devise)}
                      </td>
                      <td style={styles.cell}>
                        {formatMoney(facture.reste_a_payer, facture.devise)}
                      </td>
                      <td style={styles.cell}>
                        <span style={styles.badge}>
                          {statusLabel[facture.statut] || facture.statut}
                        </span>
                      </td>
                      <td style={styles.cell}>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <button
                            style={{ ...styles.button, ...styles.secondary }}
                            onClick={() => printInvoice(facture)}
                          >
                            Imprimer
                          </button>
                          {facture.statut === "IMPAYEE" &&
                            facture.montant_paye === 0 && (
                              <button
                                style={{
                                  ...styles.button,
                                  background: "#fee2e2",
                                  color: "#991b1b",
                                }}
                                onClick={() => void handleCancel(facture)}
                              >
                                Annuler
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
      </div>
    </div>
  );
}
