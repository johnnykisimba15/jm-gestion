
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Vente = {
  id: string;
  numero_vente: string;
  client_nom: string | null;
  client_telephone: string | null;
  devise: string;
  total: number;
  montant_paye: number;
  created_at: string;
};

type LigneVente = {
  id: string;
  produit_id: string;
  nom_produit: string;
  unite: string;
  quantite: number;
  prix_unitaire: number;
  total_ligne: number;
  devise: string;
};

type Produit = {
  id: string;
  nom: string;
  reference: string | null;
  unite: string;
  quantite: number;
  prix_vente: number;
  devise: string;
  actif: boolean;
};

type LigneRetour = {
  produit_id: string;
  nom_produit: string;
  quantite: number;
  prix_unitaire: number;
  total_ligne: number;
  type_ligne: "retour" | "remplacement";
};

type Retour = {
  id: string;
  numero_retour: string;
  vente_id: string;
  type_operation: string;
  motif: string;
  montant_rembourse: number;
  devise: string;
  mode_remboursement: string | null;
  statut: string;
  notes: string | null;
  created_at: string;
};

type Remplacement = {
  produit_id: string;
  quantite: string;
};

type Props = {
  establishmentId: string;
  onBack: () => void;
};

const css: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#f5f5f5",
    color: "#222",
    padding: 20,
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 20,
  },
  title: { color: "#b91c1c", margin: 0, fontSize: 25 },
  card: {
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: 10,
    padding: 18,
    marginBottom: 18,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))",
    gap: 14,
  },
  label: {
    display: "block",
    fontSize: 13,
    fontWeight: 600,
    marginBottom: 6,
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: 10,
    border: "1px solid #ccc",
    borderRadius: 6,
    background: "#fff",
    color: "#222",
  },
  button: {
    padding: "10px 15px",
    borderRadius: 7,
    border: "none",
    background: "#b91c1c",
    color: "#fff",
    cursor: "pointer",
    fontWeight: 600,
  },
  secondary: {
    padding: "10px 15px",
    borderRadius: 7,
    border: "1px solid #ccc",
    background: "#fff",
    color: "#222",
    cursor: "pointer",
    fontWeight: 600,
  },
  tableWrap: {
    overflowX: "auto",
    border: "1px solid #e5e5e5",
    borderRadius: 8,
    background: "#fff",
  },
  table: { width: "100%", borderCollapse: "collapse", minWidth: 750 },
  th: {
    background: "#222",
    color: "#fff",
    textAlign: "left",
    padding: 11,
    whiteSpace: "nowrap",
    fontSize: 13,
  },
  td: {
    padding: 11,
    borderBottom: "1px solid #eee",
    fontSize: 13,
    verticalAlign: "middle",
  },
};

const montant = (n: number, devise: string) =>
  `${Number(n || 0).toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  })} ${devise}`;

const dateFr = (v: string) =>
  new Date(v).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export default function RetoursCosmetique({
  establishmentId,
  onBack,
}: Props) {
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [lignesVente, setLignesVente] = useState<LigneVente[]>([]);
  const [produits, setProduits] = useState<Produit[]>([]);
  const [retours, setRetours] = useState<Retour[]>([]);
  const [quantitesDejaRetournees, setQuantitesDejaRetournees] =
    useState<Record<string, number>>({});
  const [venteId, setVenteId] = useState("");
  const [quantites, setQuantites] = useState<Record<string, string>>({});
  const [remplacements, setRemplacements] = useState<Remplacement[]>([
    { produit_id: "", quantite: "1" },
  ]);
  const [motif, setMotif] = useState("Produit défectueux");
  const [typeOperation, setTypeOperation] = useState<"retour" | "echange">(
    "retour"
  );
  const [montantRembourse, setMontantRembourse] = useState("0");
  const [modeRemboursement, setModeRemboursement] = useState("especes");
  const [notes, setNotes] = useState("");
  const [recherche, setRecherche] = useState("");
  const [filtreStatut, setFiltreStatut] = useState("");
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [message, setMessage] = useState("");
  const [erreur, setErreur] = useState("");

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("Aucun établissement actif n'a été fourni.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [ventesRes, retoursRes, produitsRes] = await Promise.all([
        supabase
          .from("cosmetique_ventes")
          .select(
            "id, numero_vente, client_nom, client_telephone, devise, total, montant_paye, created_at"
          )
          .eq("etablissement_id", establishmentId)
          .order("created_at", { ascending: false })
          .limit(500),

        supabase
          .from("cosmetique_retours")
          .select(
            "id, numero_retour, vente_id, type_operation, motif, montant_rembourse, devise, mode_remboursement, statut, notes, created_at"
          )
          .eq("etablissement_id", establishmentId)
          .order("created_at", { ascending: false })
          .limit(500),

        supabase
          .from("cosmetique_produits")
          .select("id, nom, reference, unite, quantite, prix_vente, devise, actif")
          .eq("etablissement_id", establishmentId)
          .eq("actif", true)
          .order("nom"),
      ]);

      if (ventesRes.error) throw ventesRes.error;
      if (retoursRes.error) throw retoursRes.error;
      if (produitsRes.error) throw produitsRes.error;

      setVentes((ventesRes.data ?? []) as Vente[]);
      setRetours((retoursRes.data ?? []) as Retour[]);
      setProduits((produitsRes.data ?? []) as Produit[]);
    } catch (e) {
      console.error(e);
      setErreur(
        "Impossible de charger les ventes, les retours ou les produits. Vérifiez les autorisations Supabase."
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  const venteSelectionnee = useMemo(
    () => ventes.find((v) => v.id === venteId),
    [ventes, venteId]
  );

  const chargerLignesVente = useCallback(async () => {
    setLignesVente([]);
    setQuantites({});
    setQuantitesDejaRetournees({});
    setMontantRembourse("0");

    if (!venteId) return;

    try {
      const { data: lignes, error: lignesError } = await supabase
        .from("cosmetique_lignes_vente")
        .select(
          "id, produit_id, nom_produit, unite, quantite, prix_unitaire, total_ligne, devise"
        )
        .eq("vente_id", venteId)
        .eq("etablissement_id", establishmentId);

      if (lignesError) throw lignesError;

      setLignesVente((lignes ?? []) as LigneVente[]);

      const retoursValides = retours.filter(
        (r) => r.vente_id === venteId && r.statut === "valide"
      );

      if (retoursValides.length) {
        const ids = retoursValides.map((r) => r.id);

        const { data: lignesRetour, error: retourError } = await supabase
          .from("cosmetique_lignes_retour")
          .select("produit_id, quantite, retour_id, type_ligne")
          .in("retour_id", ids)
          .eq("type_ligne", "retour");

        if (retourError) throw retourError;

        const totalParProduit: Record<string, number> = {};

        for (const ligne of lignesRetour ?? []) {
          totalParProduit[ligne.produit_id] =
            (totalParProduit[ligne.produit_id] ?? 0) +
            Number(ligne.quantite);
        }

        setQuantitesDejaRetournees(totalParProduit);
      }
    } catch (e) {
      console.error(e);
      setErreur("Impossible de charger les produits de cette vente.");
    }
  }, [venteId, establishmentId, retours]);

  useEffect(() => {
    void chargerLignesVente();
  }, [chargerLignesVente]);

  const lignesRetour = useMemo<LigneRetour[]>(() => {
    const resultat: LigneRetour[] = [];

    for (const ligne of lignesVente) {
      const qte = Number(quantites[ligne.produit_id] ?? "0");
      if (!Number.isFinite(qte) || qte <= 0) continue;

      resultat.push({
        produit_id: ligne.produit_id,
        nom_produit: ligne.nom_produit,
        quantite: qte,
        prix_unitaire: Number(ligne.prix_unitaire),
        total_ligne:
          Math.round(qte * Number(ligne.prix_unitaire) * 100) / 100,
        type_ligne: "retour",
      });
    }

    return resultat;
  }, [lignesVente, quantites]);

  const lignesRemplacement = useMemo<LigneRetour[]>(() => {
    const resultat: LigneRetour[] = [];

    for (const remplacement of remplacements) {
      const produit = produits.find((p) => p.id === remplacement.produit_id);
      const qte = Number(remplacement.quantite);

      if (!produit || !Number.isFinite(qte) || qte <= 0) continue;

      resultat.push({
        produit_id: produit.id,
        nom_produit: produit.nom,
        quantite: qte,
        prix_unitaire: Number(produit.prix_vente),
        total_ligne:
          Math.round(qte * Number(produit.prix_vente) * 100) / 100,
        type_ligne: "remplacement",
      });
    }

    return resultat;
  }, [remplacements, produits]);

  const totalRetour = lignesRetour.reduce(
    (total, ligne) => total + ligne.total_ligne,
    0
  );

  const totalRemplacement = lignesRemplacement.reduce(
    (total, ligne) => total + ligne.total_ligne,
    0
  );

  const ecartEchange =
    Math.round((totalRemplacement - totalRetour) * 100) / 100;

  const remboursementsExistants = retours
    .filter(
      (r) =>
        r.vente_id === venteId &&
        r.statut === "valide" &&
        r.type_operation === "retour"
    )
    .reduce((total, r) => total + Number(r.montant_rembourse || 0), 0);

  const plafondRemboursement = Math.max(
    0,
    Number(venteSelectionnee?.montant_paye ?? 0) -
      remboursementsExistants
  );

  const retourFiltre = retours.filter((r) => {
    const terme = recherche.trim().toLocaleLowerCase("fr");
    const vente = ventes.find((v) => v.id === r.vente_id);
    const texte =
      `${r.numero_retour} ${r.motif} ${r.type_operation} ${vente?.numero_vente ?? ""} ${vente?.client_nom ?? ""}`.toLocaleLowerCase(
        "fr"
      );

    return (
      (!terme || texte.includes(terme)) &&
      (!filtreStatut || r.statut === filtreStatut)
    );
  });

  const modifierRemplacement = (
    index: number,
    champ: keyof Remplacement,
    valeur: string
  ) => {
    setRemplacements((ancien) =>
      ancien.map((ligne, i) =>
        i === index ? { ...ligne, [champ]: valeur } : ligne
      )
    );
  };

  const enregistrerRetour = async () => {
    setMessage("");
    setErreur("");

    if (!venteSelectionnee) {
      setErreur("Sélectionnez une vente.");
      return;
    }

    if (!motif.trim()) {
      setErreur("Indiquez le motif du retour.");
      return;
    }

    if (lignesRetour.length === 0) {
      setErreur("Indiquez une quantité à retourner pour au moins un produit.");
      return;
    }

    for (const ligne of lignesRetour) {
      const quantiteVendue = lignesVente
        .filter((l) => l.produit_id === ligne.produit_id)
        .reduce((s, l) => s + Number(l.quantite), 0);

      const dejaRetournee =
        quantitesDejaRetournees[ligne.produit_id] ?? 0;

      if (ligne.quantite > quantiteVendue - dejaRetournee) {
        setErreur(
          `La quantité demandée pour ${ligne.nom_produit} dépasse la quantité encore retournable.`
        );
        return;
      }
    }

    if (typeOperation === "echange") {
      if (!lignesRemplacement.length) {
        setErreur("Ajoutez au moins un produit de remplacement.");
        return;
      }

      for (const ligne of lignesRemplacement) {
        const produit = produits.find((p) => p.id === ligne.produit_id);

        if (!produit) {
          setErreur("Un produit de remplacement n'est plus disponible.");
          return;
        }

        const quantiteDemandee = lignesRemplacement
          .filter((l) => l.produit_id === ligne.produit_id)
          .reduce((s, l) => s + l.quantite, 0);

        if (quantiteDemandee > Number(produit.quantite)) {
          setErreur(
            `Stock insuffisant pour ${produit.nom}. Stock disponible : ${produit.quantite}.`
          );
          return;
        }

        if (produit.devise !== venteSelectionnee.devise) {
          setErreur(
            `La devise du produit ${produit.nom} est différente de celle de la vente.`
          );
          return;
        }
      }

      if (Math.abs(ecartEchange) > 0.01) {
        setErreur(
          `Les valeurs doivent être égales. Retour : ${montant(
            totalRetour,
            venteSelectionnee.devise
          )} ; remplacement : ${montant(
            totalRemplacement,
            venteSelectionnee.devise
          )}.`
        );
        return;
      }
    } else {
      const remboursement = Number(montantRembourse);

      if (
        !Number.isFinite(remboursement) ||
        remboursement < 0 ||
        remboursement > totalRetour ||
        remboursement > plafondRemboursement
      ) {
        setErreur(
          `Le remboursement doit être compris entre 0 et ${montant(
            Math.min(totalRetour, plafondRemboursement),
            venteSelectionnee.devise
          )}.`
        );
        return;
      }
    }

    const confirmation =
      typeOperation === "echange"
        ? `Confirmer cet échange ? ${montant(
            totalRetour,
            venteSelectionnee.devise
          )} de produits retournés contre ${montant(
            totalRemplacement,
            venteSelectionnee.devise
          )} de produits de remplacement. Le stock sera mis à jour.`
        : "Confirmer l'enregistrement de ce retour ? La validation ajoutera les quantités retournées au stock.";

    if (!window.confirm(confirmation)) return;

    setEnregistrement(true);
    let retourCreeId: string | null = null;

    try {
      const numero =
        `RET-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      const { data: retour, error: creationError } = await supabase
        .from("cosmetique_retours")
        .insert({
          etablissement_id: establishmentId,
          vente_id: venteSelectionnee.id,
          numero_retour: numero,
          type_operation: typeOperation,
          motif: motif.trim(),
          montant_rembourse:
            typeOperation === "echange" ? 0 : Number(montantRembourse),
          devise: venteSelectionnee.devise,
          mode_remboursement:
            typeOperation === "echange" ? null : modeRemboursement,
          statut: "brouillon",
          notes: notes.trim() || null,
        })
        .select("id")
        .single();

      if (creationError) throw creationError;

      retourCreeId = retour.id;

      const lignesAInserer =
        typeOperation === "echange"
          ? [...lignesRetour, ...lignesRemplacement]
          : lignesRetour;

      const lignesInsert = lignesAInserer.map((ligne) => ({
        retour_id: retour.id,
        etablissement_id: establishmentId,
        produit_id: ligne.produit_id,
        nom_produit: ligne.nom_produit,
        quantite: ligne.quantite,
        prix_unitaire: ligne.prix_unitaire,
        total_ligne: ligne.total_ligne,
        type_ligne: ligne.type_ligne,
      }));

      const { error: insertionLignesError } = await supabase
        .from("cosmetique_lignes_retour")
        .insert(lignesInsert);

      if (insertionLignesError) throw insertionLignesError;

      const nomProcedure =
        typeOperation === "echange"
          ? "cosmetique_valider_echange"
          : "cosmetique_valider_retour";

      const { error: validationError } = await supabase.rpc(nomProcedure, {
        p_retour_id: retour.id,
      });

      if (validationError) throw validationError;

      setMessage(
        typeOperation === "echange"
          ? `Échange ${numero} validé. Les stocks ont été mis à jour.`
          : `Retour ${numero} validé. Le stock a été mis à jour. Aucun transfert d'argent n'a été effectué automatiquement.`
      );

      setVenteId("");
      setMotif("Produit défectueux");
      setTypeOperation("retour");
      setMontantRembourse("0");
      setModeRemboursement("especes");
      setNotes("");
      setQuantites({});
      setRemplacements([{ produit_id: "", quantite: "1" }]);
      setLignesVente([]);
      await chargerDonnees();
    } catch (e) {
      console.error(e);

      const detail =
        e instanceof Error ? ` Détail : ${e.message}` : "";

      setErreur(
        retourCreeId
          ? `L'opération ${retourCreeId} existe peut-être en brouillon, mais sa validation a échoué.${detail} Ne créez pas un doublon. Vérifiez l'historique avant de réessayer.`
          : `Impossible de créer l'opération. Vérifiez les droits Supabase et les champs obligatoires.${detail}`
      );
    } finally {
      setEnregistrement(false);
    }
  };

  const imprimer = (retour: Retour) => {
    const vente = ventes.find((v) => v.id === retour.vente_id);
    const fenetre = window.open("", "_blank", "width=900,height=700");

    if (!fenetre) {
      setErreur("Autorisez les fenêtres pop-up pour imprimer le justificatif.");
      return;
    }

    const echappement = (valeur: string) =>
      valeur.replace(/[&<>"']/g, (caractere) => {
        const correspondances: Record<string, string> = {
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        };
        return correspondances[caractere];
      });

    fenetre.document.write(`
      <!doctype html>
      <html lang="fr">
      <head>
        <meta charset="utf-8" />
        <title>Justificatif ${echappement(retour.numero_retour)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 30px; color: #222; }
          h1 { color: #b91c1c; }
          .ligne { margin: 12px 0; }
          .cadre { border: 1px solid #ddd; padding: 16px; border-radius: 8px; }
        </style>
      </head>
      <body>
        <h1>MAISON COSMÉTIQUE</h1>
        <h2>${retour.type_operation === "echange" ? "Justificatif d'échange" : "Justificatif de retour"}</h2>
        <div class="cadre">
          <div class="ligne"><b>N° opération :</b> ${echappement(retour.numero_retour)}</div>
          <div class="ligne"><b>Vente :</b> ${echappement(vente?.numero_vente ?? "—")}</div>
          <div class="ligne"><b>Client :</b> ${echappement(vente?.client_nom ?? "—")}</div>
          <div class="ligne"><b>Date :</b> ${dateFr(retour.created_at)}</div>
          <div class="ligne"><b>Type :</b> ${echappement(retour.type_operation)}</div>
          <div class="ligne"><b>Motif :</b> ${echappement(retour.motif)}</div>
          <div class="ligne"><b>Montant remboursé enregistré :</b> ${montant(Number(retour.montant_rembourse), retour.devise)}</div>
          <div class="ligne"><b>Statut :</b> ${echappement(retour.statut)}</div>
          <div class="ligne"><b>Notes :</b> ${echappement(retour.notes ?? "—")}</div>
        </div>
        <p>Conservez ce document avec les justificatifs de l'opération.</p>
        <script>window.onload = () => window.print();<\/script>
      </body>
      </html>
    `);

    fenetre.document.close();
  };

  return (
    <div style={css.page}>
      <style>{`
        @media print {
          .retours-no-print { display: none !important; }
          .retours-page { padding: 0 !important; background: white !important; }
        }
      `}</style>

      <div className="retours-page">
        <header style={css.header}>
          <div>
            <h1 style={css.title}>Retours et échanges</h1>
            <p style={{ color: "#666", marginBottom: 0 }}>
              Maison cosmétique — Gestion des retours et remplacements
            </p>
          </div>

          <div
            className="retours-no-print"
            style={{ display: "flex", gap: 8, flexWrap: "wrap" }}
          >
            <button style={css.secondary} onClick={onBack}>
              ← Retour
            </button>
            <button
              style={css.secondary}
              onClick={() => void chargerDonnees()}
              disabled={chargement || enregistrement}
            >
              ↻ Actualiser
            </button>
          </div>
        </header>

        {message && (
          <div
            role="status"
            style={{ ...css.card, color: "#166534", borderColor: "#86efac" }}
          >
            {message}
          </div>
        )}

        {erreur && (
          <div
            role="alert"
            style={{ ...css.card, color: "#991b1b", borderColor: "#fecaca" }}
          >
            {erreur}
          </div>
        )}

        <section className="retours-no-print" style={css.card}>
          <h2 style={{ marginTop: 0, fontSize: 18 }}>
            Enregistrer un retour ou un échange
          </h2>

          <div style={css.grid}>
            <div>
              <label style={css.label}>Vente d'origine</label>
              <select
                style={css.input}
                value={venteId}
                onChange={(e) => setVenteId(e.target.value)}
                disabled={enregistrement}
              >
                <option value="">Sélectionner une vente</option>
                {ventes.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.numero_vente} — {v.client_nom || "Client non renseigné"} —{" "}
                    {montant(Number(v.total), v.devise)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label style={css.label}>Type d'opération</label>
              <select
                style={css.input}
                value={typeOperation}
                onChange={(e) =>
                  setTypeOperation(e.target.value as "retour" | "echange")
                }
                disabled={enregistrement}
              >
                <option value="retour">Retour simple</option>
                <option value="echange">Échange de produits</option>
              </select>
            </div>

            <div>
              <label style={css.label}>Motif</label>
              <select
                style={css.input}
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
                disabled={enregistrement}
              >
                <option>Produit défectueux</option>
                <option>Produit périmé</option>
                <option>Produit incorrect</option>
                <option>Erreur de vente</option>
                <option>Réclamation du client</option>
                <option>Changement de produit</option>
                <option>Autre</option>
              </select>
            </div>
          </div>

          {venteSelectionnee && (
            <div
              style={{
                marginTop: 15,
                padding: 14,
                background: "#fafafa",
                borderRadius: 8,
                border: "1px solid #eee",
              }}
            >
              <strong>Informations de la vente</strong>
              <p>
                Client : {venteSelectionnee.client_nom || "Non renseigné"}
                {" · "}
                Téléphone : {venteSelectionnee.client_telephone || "—"}
              </p>
              <p>
                Total : {montant(Number(venteSelectionnee.total), venteSelectionnee.devise)}
                {" · "}
                Payé : {montant(Number(venteSelectionnee.montant_paye), venteSelectionnee.devise)}
              </p>
            </div>
          )}

          {venteId && venteSelectionnee && (
            <>
              <h3 style={{ fontSize: 15, marginTop: 22 }}>
                1. Produits retournés par le client
              </h3>

              <div style={css.tableWrap}>
                <table style={css.table}>
                  <thead>
                    <tr>
                      <th style={css.th}>Produit</th>
                      <th style={css.th}>Quantité vendue</th>
                      <th style={css.th}>Déjà retournée</th>
                      <th style={css.th}>Prix unitaire</th>
                      <th style={css.th}>Quantité à retourner</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lignesVente.map((ligne) => {
                      const qteDeja =
                        quantitesDejaRetournees[ligne.produit_id] ?? 0;
                      const qteVendue = lignesVente
                        .filter((l) => l.produit_id === ligne.produit_id)
                        .reduce((s, l) => s + Number(l.quantite), 0);
                      const disponible = Math.max(0, qteVendue - qteDeja);

                      return (
                        <tr key={ligne.id}>
                          <td style={css.td}>{ligne.nom_produit}</td>
                          <td style={css.td}>{ligne.quantite} {ligne.unite}</td>
                          <td style={css.td}>{qteDeja}</td>
                          <td style={css.td}>
                            {montant(Number(ligne.prix_unitaire), ligne.devise)}
                          </td>
                          <td style={css.td}>
                            <input
                              style={{ ...css.input, minWidth: 100 }}
                              type="number"
                              min="0"
                              max={disponible}
                              step="any"
                              value={quantites[ligne.produit_id] ?? ""}
                              disabled={enregistrement || disponible <= 0}
                              onChange={(e) =>
                                setQuantites((ancien) => ({
                                  ...ancien,
                                  [ligne.produit_id]: e.target.value,
                                }))
                              }
                              placeholder={`Max. ${disponible}`}
                            />
                          </td>
                        </tr>
                      );
                    })}
                    {lignesVente.length === 0 && (
                      <tr>
                        <td style={css.td} colSpan={5}>
                          Aucun produit trouvé sur cette vente.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div style={{ ...css.card, marginTop: 15, background: "#fafafa" }}>
                <strong>Valeur des produits retournés :</strong>{" "}
                {montant(totalRetour, venteSelectionnee.devise)}
              </div>

              {typeOperation === "echange" ? (
                <>
                  <h3 style={{ fontSize: 15, marginTop: 22 }}>
                    2. Produits de remplacement remis au client
                  </h3>

                  {remplacements.map((ligne, index) => {
                    const produit = produits.find(
                      (p) => p.id === ligne.produit_id
                    );

                    return (
                      <div
                        key={index}
                        style={{
                          ...css.grid,
                          marginBottom: 12,
                          alignItems: "end",
                        }}
                      >
                        <div>
                          <label style={css.label}>Produit de remplacement</label>
                          <select
                            style={css.input}
                            value={ligne.produit_id}
                            disabled={enregistrement}
                            onChange={(e) =>
                              modifierRemplacement(index, "produit_id", e.target.value)
                            }
                          >
                            <option value="">Choisir un produit</option>
                            {produits
                              .filter(
                                (p) =>
                                  p.devise === venteSelectionnee.devise &&
                                  (p.id === ligne.produit_id ||
                                    Number(p.quantite) > 0)
                              )
                              .map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.nom}
                                  {p.reference ? ` (${p.reference})` : ""} — Stock :{" "}
                                  {p.quantite} — {montant(Number(p.prix_vente), p.devise)}
                                </option>
                              ))}
                          </select>
                        </div>

                        <div>
                          <label style={css.label}>Quantité</label>
                          <input
                            style={css.input}
                            type="number"
                            min="0"
                            step="any"
                            max={produit?.quantite ?? undefined}
                            value={ligne.quantite}
                            disabled={enregistrement}
                            onChange={(e) =>
                              modifierRemplacement(index, "quantite", e.target.value)
                            }
                          />
                          {produit && (
                            <small>
                              Stock disponible : {produit.quantite} {produit.unite}
                            </small>
                          )}
                        </div>

                        <div>
                          <label style={css.label}>Valeur de la ligne</label>
                          <div style={{ padding: 10, fontWeight: 700 }}>
                            {montant(
                              produit
                                ? Number(produit.prix_vente) * Number(ligne.quantite || 0)
                                : 0,
                              venteSelectionnee.devise
                            )}
                          </div>
                        </div>

                        <div>
                          <button
                            type="button"
                            style={css.secondary}
                            disabled={enregistrement || remplacements.length <= 1}
                            onClick={() =>
                              setRemplacements((ancien) =>
                                ancien.filter((_, i) => i !== index)
                              )
                            }
                          >
                            Supprimer
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    style={css.secondary}
                    disabled={enregistrement}
                    onClick={() =>
                      setRemplacements((ancien) => [
                        ...ancien,
                        { produit_id: "", quantite: "1" },
                      ])
                    }
                  >
                    + Ajouter un produit de remplacement
                  </button>

                  <div style={{ ...css.card, marginTop: 16 }}>
                    <p>
                      Valeur retournée :{" "}
                      <strong>{montant(totalRetour, venteSelectionnee.devise)}</strong>
                    </p>
                    <p>
                      Valeur de remplacement :{" "}
                      <strong>{montant(totalRemplacement, venteSelectionnee.devise)}</strong>
                    </p>
                    <p
                      style={{
                        color: Math.abs(ecartEchange) <= 0.01 ? "#166534" : "#991b1b",
                        fontWeight: 700,
                      }}
                    >
                      {Math.abs(ecartEchange) <= 0.01
                        ? "Les valeurs sont équilibrées."
                        : `Différence : ${montant(ecartEchange, venteSelectionnee.devise)}. Les valeurs doivent être égales.`}
                    </p>
                  </div>
                </>
              ) : (
                <div style={{ ...css.grid, marginTop: 18 }}>
                  <div>
                    <label style={css.label}>Remboursement demandé</label>
                    <input
                      style={css.input}
                      type="number"
                      min="0"
                      max={Math.min(totalRetour, plafondRemboursement)}
                      step="0.01"
                      value={montantRembourse}
                      onChange={(e) => setMontantRembourse(e.target.value)}
                      disabled={enregistrement}
                    />
                    <small>
                      Maximum :{" "}
                      {montant(
                        Math.min(totalRetour, plafondRemboursement),
                        venteSelectionnee.devise
                      )}
                    </small>
                  </div>

                  <div>
                    <label style={css.label}>Mode de remboursement prévu</label>
                    <select
                      style={css.input}
                      value={modeRemboursement}
                      onChange={(e) => setModeRemboursement(e.target.value)}
                      disabled={enregistrement}
                    >
                      <option value="especes">Espèces</option>
                      <option value="mobile_money">Mobile Money</option>
                      <option value="virement">Virement bancaire</option>
                      <option value="avoir">Avoir client</option>
                      <option value="autre">Autre</option>
                    </select>
                  </div>
                </div>
              )}

              <div style={{ marginTop: 16 }}>
                <label style={css.label}>Notes complémentaires</label>
                <input
                  style={css.input}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Précisions facultatives"
                  disabled={enregistrement}
                />
              </div>

              <p style={{ color: "#777", fontSize: 12 }}>
                {typeOperation === "echange"
                  ? "L'échange exige des valeurs égales. Il met à jour le stock, mais ne réalise aucun paiement."
                  : "Le montant est une demande de remboursement : aucun transfert d'argent n'est effectué automatiquement."}
              </p>

              <button
                style={css.button}
                onClick={() => void enregistrerRetour()}
                disabled={enregistrement || chargement}
              >
                {enregistrement
                  ? "Validation en cours..."
                  : typeOperation === "echange"
                    ? "Enregistrer et valider l'échange"
                    : "Enregistrer et valider le retour"}
              </button>
            </>
          )}
        </section>

        <section>
          <h2 style={{ fontSize: 19 }}>Historique des retours et échanges</h2>

          <div className="retours-no-print" style={{ ...css.card, ...css.grid }}>
            <div>
              <label style={css.label}>Recherche</label>
              <input
                style={css.input}
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="N° opération, vente ou client"
              />
            </div>

            <div>
              <label style={css.label}>Statut</label>
              <select
                style={css.input}
                value={filtreStatut}
                onChange={(e) => setFiltreStatut(e.target.value)}
              >
                <option value="">Tous les statuts</option>
                <option value="brouillon">Brouillon</option>
                <option value="valide">Validé</option>
                <option value="annule">Annulé</option>
              </select>
            </div>
          </div>

          {chargement ? (
            <div style={css.card}>Chargement des données...</div>
          ) : (
            <div style={css.tableWrap}>
              <table style={css.table}>
                <thead>
                  <tr>
                    <th style={css.th}>Date</th>
                    <th style={css.th}>N° opération</th>
                    <th style={css.th}>Vente</th>
                    <th style={css.th}>Type</th>
                    <th style={css.th}>Motif</th>
                    <th style={css.th}>Montant enregistré</th>
                    <th style={css.th}>Statut</th>
                    <th className="retours-no-print" style={css.th}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {retourFiltre.map((r) => (
                    <tr key={r.id}>
                      <td style={css.td}>{dateFr(r.created_at)}</td>
                      <td style={css.td}>{r.numero_retour}</td>
                      <td style={css.td}>
                        {ventes.find((v) => v.id === r.vente_id)?.numero_vente ?? "—"}
                      </td>
                      <td style={css.td}>
                        {r.type_operation === "echange" ? "Échange" : "Retour"}
                      </td>
                      <td style={css.td}>{r.motif}</td>
                      <td style={css.td}>
                        {montant(Number(r.montant_rembourse), r.devise)}
                      </td>
                      <td style={css.td}>{r.statut}</td>
                      <td className="retours-no-print" style={css.td}>
                        <button style={css.secondary} onClick={() => imprimer(r)}>
                          Imprimer
                        </button>
                      </td>
                    </tr>
                  ))}

                  {retourFiltre.length === 0 && (
                    <tr>
                      <td style={css.td} colSpan={8}>
                        Aucun retour ou échange trouvé.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}