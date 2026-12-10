
import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

type Props = {
  etablissementId: string;
  supabase: SupabaseClient;
};

type Vente = {
  id: string;
  numero_vente: string | null;
  client_nom: string | null;
  client_telephone: string | null;
  devise: "CDF" | "USD";
  sous_total: number | string;
  remise: number | string;
  total: number | string;
  montant_paye: number | string;
  reste_a_payer: number | string;
  statut: string;
  created_at: string;
};

type LigneVente = {
  id: string;
  vente_id: string;
  nom_produit: string;
  unite: string | null;
  quantite: number | string;
  prix_unitaire: number | string;
  total_ligne: number | string;
};

type DocumentVente = {
  id: string;
  etablissement_id: string;
  vente_id: string;
  numero_document: string;
  type_document: "facture" | "recu";
  notes: string | null;
  emis_le: string;
  created_at: string;
};

const style = {
  input: {
    width: "100%",
    boxSizing: "border-box" as const,
    border: "1px solid #d4d4d4",
    borderRadius: "7px",
    padding: "10px",
    fontSize: "14px",
    color: "#171717",
    background: "#fff",
  },
  label: {
    display: "block",
    marginBottom: "6px",
    fontWeight: 600,
    fontSize: "13px",
  },
  card: {
    background: "#fff",
    border: "1px solid #e5e5e5",
    borderRadius: "10px",
    padding: "16px",
    minWidth: 0,
  },
  button: {
    background: "#b91c1c",
    color: "#fff",
    border: "none",
    borderRadius: "7px",
    padding: "10px 14px",
    fontWeight: 600,
    cursor: "pointer",
  },
  buttonDark: {
    background: "#171717",
    color: "#fff",
    border: "none",
    borderRadius: "7px",
    padding: "10px 14px",
    fontWeight: 600,
    cursor: "pointer",
  },
};

function montant(value: number | string, devise: "CDF" | "USD") {
  const nombre = Number(value ?? 0);
  return `${new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(nombre) ? nombre : 0)} ${devise}`;
}

function dateTexte(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("fr-FR");
}

export default function FacturesCosmetique({
  etablissementId,
  supabase,
}: Props) {
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [documents, setDocuments] = useState<DocumentVente[]>([]);
  const [lignes, setLignes] = useState<LigneVente[]>([]);
  const [venteId, setVenteId] = useState("");
  const [typeDocument, setTypeDocument] =
    useState<"facture" | "recu">("facture");
  const [notes, setNotes] = useState("");
  const [documentActif, setDocumentActif] =
    useState<DocumentVente | null>(null);
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");
  const [recherche, setRecherche] = useState("");

  const charger = useCallback(async () => {
    setChargement(true);
    setErreur("");

    try {
      const [ventesRes, documentsRes, lignesRes] = await Promise.all([
        supabase
          .from("cosmetique_ventes")
          .select(
            "id,numero_vente,client_nom,client_telephone,devise,sous_total,remise,total,montant_paye,reste_a_payer,statut,created_at",
          )
          .eq("etablissement_id", etablissementId)
          .order("created_at", { ascending: false }),
        supabase
          .from("cosmetique_documents_vente")
          .select("*")
          .eq("etablissement_id", etablissementId)
          .order("emis_le", { ascending: false }),
        supabase
          .from("cosmetique_lignes_vente")
          .select(
            "id,vente_id,nom_produit,unite,quantite,prix_unitaire,total_ligne",
          )
          .eq("etablissement_id", etablissementId)
          .order("created_at", { ascending: true }),
      ]);

      if (ventesRes.error) throw ventesRes.error;
      if (documentsRes.error) throw documentsRes.error;
      if (lignesRes.error) throw lignesRes.error;

      setVentes((ventesRes.data ?? []) as Vente[]);
      setDocuments((documentsRes.data ?? []) as DocumentVente[]);
      setLignes((lignesRes.data ?? []) as LigneVente[]);
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les factures et les reçus.",
      );
    } finally {
      setChargement(false);
    }
  }, [etablissementId, supabase]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const venteSelectionnee = ventes.find((v) => v.id === venteId) ?? null;

  const lignesVente = venteSelectionnee
    ? lignes.filter((ligne) => ligne.vente_id === venteSelectionnee.id)
    : [];

  const documentsFiltres = documents.filter((document) => {
    const vente = ventes.find((v) => v.id === document.vente_id);
    const terme = recherche.trim().toLowerCase();

    if (!terme) return true;

    return [
      document.numero_document,
      document.type_document,
      vente?.numero_vente,
      vente?.client_nom,
      vente?.client_telephone,
    ]
      .filter(Boolean)
      .some((valeur) => String(valeur).toLowerCase().includes(terme));
  });

  async function creerDocument(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setMessage("");

    if (!venteSelectionnee) {
      setErreur("Sélectionne d'abord une vente.");
      return;
    }

    const existe = documents.some(
      (document) =>
        document.vente_id === venteSelectionnee.id &&
        document.type_document === typeDocument,
    );

    if (existe) {
      setErreur(
        `Un document de type ${typeDocument} existe déjà pour cette vente.`,
      );
      return;
    }

    setEnvoi(true);

    try {
      const { error: rpcError } = await supabase.rpc(
        "cosmetique_creer_document_vente",
        {
          p_vente_id: venteSelectionnee.id,
          p_type_document: typeDocument,
          p_notes: notes.trim() || null,
        },
      );

      if (rpcError) throw rpcError;

      setNotes("");
      setMessage(
        `${typeDocument === "facture" ? "Facture" : "Reçu"} créé avec succès.`,
      );
      await charger();
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de créer le document.",
      );
    } finally {
      setEnvoi(false);
    }
  }

  function imprimerDocument(document: DocumentVente) {
    setDocumentActif(document);

    window.setTimeout(() => {
      window.print();
    }, 150);
  }

  const venteDocument = documentActif
    ? ventes.find((vente) => vente.id === documentActif.vente_id) ?? null
    : null;

  const lignesDocument = venteDocument
    ? lignes.filter((ligne) => ligne.vente_id === venteDocument.id)
    : [];

  return (
    <div
      style={{
        background: "#fff",
        color: "#171717",
        padding: "20px",
        borderRadius: "12px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <style>{`
        .cosm-facture-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 16px;
        }
        .cosm-facture-table-wrap { width: 100%; overflow-x: auto; }
        .cosm-facture-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
        }
        .cosm-facture-table th, .cosm-facture-table td {
          border-bottom: 1px solid #e5e5e5;
          padding: 10px 8px;
          text-align: left;
        }
        .cosm-facture-table th { background: #f5f5f5; }
        @media(max-width:700px) {
          .cosm-facture-grid { grid-template-columns: 1fr; }
        }
        @media print {
          body * { visibility: hidden !important; }
          #cosm-document-impression,
          #cosm-document-impression * { visibility: visible !important; }
          #cosm-document-impression {
            display: block !important;
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            padding: 15px;
            background: white;
            color: black;
          }
          .cosm-no-print { display: none !important; }
        }
      `}</style>

      <div
        className="cosm-no-print"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "20px",
        }}
      >
        <div>
          <h2 style={{ margin: "0 0 6px", fontSize: "24px" }}>
            Factures et reçus
          </h2>
          <p style={{ margin: 0, color: "#737373", fontSize: "13px" }}>
            Crée et imprime les documents des ventes de la Maison cosmétique.
          </p>
        </div>
        <button
          type="button"
          style={style.buttonDark}
          onClick={() => void charger()}
          disabled={chargement || envoi}
        >
          Actualiser
        </button>
      </div>

      {erreur && (
        <div
          role="alert"
          style={{
            padding: "12px",
            marginBottom: "14px",
            background: "#fef2f2",
            color: "#991b1b",
            borderRadius: "8px",
            overflowWrap: "anywhere",
          }}
        >
          {erreur}
        </div>
      )}

      {message && (
        <div
          role="status"
          style={{
            padding: "12px",
            marginBottom: "14px",
            background: "#f0fdf4",
            color: "#166534",
            borderRadius: "8px",
          }}
        >
          {message}
        </div>
      )}

      {chargement ? (
        <p>Chargement des ventes...</p>
      ) : (
        <>
          <div className="cosm-facture-grid cosm-no-print">
            <section style={style.card}>
              <h3 style={{ marginTop: 0 }}>Créer un document</h3>
              <form onSubmit={creerDocument}>
                <div style={{ marginBottom: "12px" }}>
                  <label style={style.label}>Vente concernée</label>
                  <select
                    style={style.input}
                    required
                    value={venteId}
                    onChange={(e) => setVenteId(e.target.value)}
                  >
                    <option value="">Sélectionner une vente</option>
                    {ventes.map((vente) => (
                      <option key={vente.id} value={vente.id}>
                        {(vente.numero_vente || vente.id.slice(0, 8)) +
                          " — " +
                          (vente.client_nom || "Client comptoir") +
                          " — " +
                          montant(Number(vente.total), vente.devise)}
                      </option>
                    ))}
                  </select>
                </div>

                {venteSelectionnee && (
                  <div
                    style={{
                      padding: "12px",
                      marginBottom: "12px",
                      background: "#f5f5f5",
                      borderRadius: "8px",
                      fontSize: "13px",
                      lineHeight: 1.8,
                    }}
                  >
                    <strong>{venteSelectionnee.client_nom || "Client comptoir"}</strong>
                    <br />
                    Vente : {venteSelectionnee.numero_vente || "—"}
                    <br />
                    Téléphone : {venteSelectionnee.client_telephone || "—"}
                    <br />
                    Total :{" "}
                    <strong>
                      {montant(
                        Number(venteSelectionnee.total),
                        venteSelectionnee.devise,
                      )}
                    </strong>
                    <br />
                    Déjà payé :{" "}
                    {montant(
                      Number(venteSelectionnee.montant_paye),
                      venteSelectionnee.devise,
                    )}
                    <br />
                    Reste à payer :{" "}
                    {montant(
                      Number(venteSelectionnee.reste_a_payer),
                      venteSelectionnee.devise,
                    )}
                  </div>
                )}

                <div style={{ marginBottom: "12px" }}>
                  <label style={style.label}>Type de document</label>
                  <select
                    style={style.input}
                    value={typeDocument}
                    onChange={(e) =>
                      setTypeDocument(e.target.value as "facture" | "recu")
                    }
                  >
                    <option value="facture">Facture</option>
                    <option value="recu">Reçu de paiement</option>
                  </select>
                </div>

                <div style={{ marginBottom: "14px" }}>
                  <label style={style.label}>Notes (facultatif)</label>
                  <textarea
                    style={style.input}
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Remarque à afficher sur le document"
                  />
                </div>

                <button
                  type="submit"
                  style={style.button}
                  disabled={envoi || !venteSelectionnee}
                >
                  {envoi ? "Création..." : "Créer le document"}
                </button>
              </form>
            </section>

            <section style={style.card}>
              <h3 style={{ marginTop: 0 }}>Détails de la vente</h3>
              {!venteSelectionnee ? (
                <p style={{ color: "#737373", fontSize: "13px" }}>
                  Sélectionne une vente pour voir ses articles.
                </p>
              ) : lignesVente.length === 0 ? (
                <p style={{ color: "#737373", fontSize: "13px" }}>
                  Aucun article détaillé n'a été trouvé pour cette vente.
                </p>
              ) : (
                <div className="cosm-facture-table-wrap">
                  <table className="cosm-facture-table">
                    <thead>
                      <tr>
                        <th>Article</th>
                        <th>Qté</th>
                        <th>Prix unitaire</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lignesVente.map((ligne) => (
                        <tr key={ligne.id}>
                          <td>{ligne.nom_produit}</td>
                          <td>
                            {Number(ligne.quantite)} {ligne.unite || ""}
                          </td>
                          <td>
                            {montant(
                              Number(ligne.prix_unitaire),
                              venteSelectionnee.devise,
                            )}
                          </td>
                          <td>
                            {montant(
                              Number(ligne.total_ligne),
                              venteSelectionnee.devise,
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          <section
            className="cosm-no-print"
            style={{ ...style.card, marginTop: "16px" }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "12px",
                marginBottom: "12px",
              }}
            >
              <h3 style={{ margin: 0 }}>Historique des documents</h3>
              <input
                style={{ ...style.input, maxWidth: "300px" }}
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Rechercher un numéro ou un client..."
              />
            </div>

            <div className="cosm-facture-table-wrap">
              <table className="cosm-facture-table">
                <thead>
                  <tr>
                    <th>Numéro</th>
                    <th>Type</th>
                    <th>Vente</th>
                    <th>Client</th>
                    <th>Date</th>
                    <th>Montant</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {documentsFiltres.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: "center" }}>
                        Aucun document trouvé.
                      </td>
                    </tr>
                  ) : (
                    documentsFiltres.map((document) => {
                      const vente = ventes.find(
                        (v) => v.id === document.vente_id,
                      );

                      return (
                        <tr key={document.id}>
                          <td>{document.numero_document}</td>
                          <td>
                            {document.type_document === "facture"
                              ? "Facture"
                              : "Reçu"}
                          </td>
                          <td>{vente?.numero_vente || "—"}</td>
                          <td>{vente?.client_nom || "Client comptoir"}</td>
                          <td>{dateTexte(document.emis_le)}</td>
                          <td>
                            {vente
                              ? montant(Number(vente.total), vente.devise)
                              : "—"}
                          </td>
                          <td>
                            <button
                              type="button"
                              style={style.button}
                              onClick={() => imprimerDocument(document)}
                            >
                              Imprimer
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section
            id="cosm-document-impression"
            style={{
              display: documentActif ? "block" : "none",
              marginTop: "20px",
              padding: "22px",
              border: "1px solid #d4d4d4",
              borderRadius: "8px",
              background: "#fff",
              color: "#171717",
            }}
          >
            {documentActif && venteDocument && (
              <>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "15px",
                    borderBottom: "3px solid #b91c1c",
                    paddingBottom: "15px",
                  }}
                >
                  <div>
                    <h1 style={{ margin: "0 0 6px", fontSize: "23px" }}>
                      MAISON COSMÉTIQUE
                    </h1>
                    <p style={{ margin: 0, fontSize: "12px" }}>
                      Document commercial
                    </p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <h2 style={{ margin: 0, color: "#b91c1c" }}>
                      {documentActif.type_document === "facture"
                        ? "FACTURE"
                        : "REÇU"}
                    </h2>
                    <strong>{documentActif.numero_document}</strong>
                    <p style={{ margin: "5px 0 0", fontSize: "12px" }}>
                      Émis le : {dateTexte(documentActif.emis_le)}
                    </p>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "20px",
                    margin: "20px 0",
                    fontSize: "13px",
                    lineHeight: 1.8,
                  }}
                >
                  <div>
                    <strong>Facturé à / Client</strong>
                    <br />
                    {venteDocument.client_nom || "Client comptoir"}
                    <br />
                    Téléphone : {venteDocument.client_telephone || "—"}
                  </div>
                  <div>
                    <strong>Informations de vente</strong>
                    <br />
                    Référence : {venteDocument.numero_vente || "—"}
                    <br />
                    Date : {dateTexte(venteDocument.created_at)}
                  </div>
                </div>

                <table className="cosm-facture-table">
                  <thead>
                    <tr>
                      <th>Article</th>
                      <th>Quantité</th>
                      <th>Prix unitaire</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lignesDocument.map((ligne) => (
                      <tr key={ligne.id}>
                        <td>{ligne.nom_produit}</td>
                        <td>
                          {Number(ligne.quantite)} {ligne.unite || ""}
                        </td>
                        <td>
                          {montant(
                            Number(ligne.prix_unitaire),
                            venteDocument.devise,
                          )}
                        </td>
                        <td>
                          {montant(
                            Number(ligne.total_ligne),
                            venteDocument.devise,
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div
                  style={{
                    width: "min(100%, 340px)",
                    marginLeft: "auto",
                    marginTop: "18px",
                    fontSize: "13px",
                    lineHeight: 2,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
                    <span>Sous-total</span>
                    <strong>
                      {montant(
                        Number(venteDocument.sous_total),
                        venteDocument.devise,
                      )}
                    </strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
                    <span>Remise</span>
                    <strong>
                      {montant(
                        Number(venteDocument.remise),
                        venteDocument.devise,
                      )}
                    </strong>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "12px",
                      borderTop: "2px solid #171717",
                      paddingTop: "7px",
                      fontSize: "16px",
                    }}
                  >
                    <span>Total</span>
                    <strong>
                      {montant(
                        Number(venteDocument.total),
                        venteDocument.devise,
                      )}
                    </strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
                    <span>Montant payé</span>
                    <strong>
                      {montant(
                        Number(venteDocument.montant_paye),
                        venteDocument.devise,
                      )}
                    </strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "12px" }}>
                    <span>Reste à payer</span>
                    <strong>
                      {montant(
                        Number(venteDocument.reste_a_payer),
                        venteDocument.devise,
                      )}
                    </strong>
                  </div>
                </div>

                {documentActif.notes && (
                  <p style={{ marginTop: "20px", fontSize: "13px" }}>
                    <strong>Notes :</strong> {documentActif.notes}
                  </p>
                )}

                {documentActif.type_document === "recu" && (
                  <p style={{ marginTop: "12px", fontSize: "12px" }}>
                    Ce reçu indique le montant payé enregistré pour cette vente.
                    Il ne constitue pas une preuve de paiement supplémentaire.
                  </p>
                )}

                <div
                  style={{
                    marginTop: "35px",
                    paddingTop: "12px",
                    borderTop: "1px solid #d4d4d4",
                    textAlign: "center",
                    fontSize: "12px",
                  }}
                >
                  Merci pour votre confiance.
                </div>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
