import { useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  Search,
  Printer,
  RefreshCw,
  CheckSquare,
  Square,
  Tag,
} from "lucide-react";

type ProduitCosmetique = {
  id: string;
  nom: string;
  reference: string | null;
  code_barres: string | null;
  marque: string | null;
  categorie: string | null;
  unite: string;
  prix_vente: number;
  devise: "CDF" | "USD";
  actif: boolean;
};

type Props = {
  etablissementId: string;
  supabase: SupabaseClient;
};

const rouge = "#c62828";

export default function EtiquettesProduitsCosmetique({
  etablissementId,
  supabase,
}: Props) {
  const [produits, setProduits] = useState<ProduitCosmetique[]>([]);
  const [selection, setSelection] = useState<string[]>([]);
  const [recherche, setRecherche] = useState("");
  const [categorie, setCategorie] = useState("Toutes");
  const [copies, setCopies] = useState<Record<string, number>>({});
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const chargerProduits = async () => {
    if (!etablissementId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    setChargement(true);
    setErreur("");
    setMessage("");

    try {
      const { data, error } = await supabase
        .from("cosmetique_produits")
        .select(
          "id, nom, reference, code_barres, marque, categorie, unite, prix_vente, devise, actif"
        )
        .eq("etablissement_id", etablissementId)
        .eq("actif", true)
        .order("nom", { ascending: true });

      if (error) throw error;

      setProduits((data ?? []) as ProduitCosmetique[]);
    } catch (e) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les produits."
      );
    } finally {
      setChargement(false);
    }
  };

  useEffect(() => {
    void chargerProduits();
    // Le chargement est déclenché lorsque l'établissement change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etablissementId, supabase]);

  const categories = useMemo(
    () => [
      "Toutes",
      ...Array.from(
        new Set(
          produits
            .map((p) => p.categorie?.trim())
            .filter((c): c is string => Boolean(c))
        )
      ).sort((a, b) => a.localeCompare(b, "fr")),
    ],
    [produits]
  );

  const produitsFiltres = useMemo(() => {
    const terme = recherche.trim().toLocaleLowerCase("fr");

    return produits.filter((p) => {
      const correspondCategorie =
        categorie === "Toutes" || p.categorie === categorie;

      const texte = [
        p.nom,
        p.reference ?? "",
        p.code_barres ?? "",
        p.marque ?? "",
        p.categorie ?? "",
      ]
        .join(" ")
        .toLocaleLowerCase("fr");

      return correspondCategorie && texte.includes(terme);
    });
  }, [produits, recherche, categorie]);

  const produitsSelectionnes = useMemo(
    () => produits.filter((p) => selection.includes(p.id)),
    [produits, selection]
  );

  const changerSelection = (id: string) => {
    setSelection((ancienne) =>
      ancienne.includes(id)
        ? ancienne.filter((x) => x !== id)
        : [...ancienne, id]
    );
  };

  const toutSelectionner = () => {
    const ids = produitsFiltres.map((p) => p.id);
    const tousDejaSelectionnes =
      ids.length > 0 && ids.every((id) => selection.includes(id));

    setSelection((ancienne) =>
      tousDejaSelectionnes
        ? ancienne.filter((id) => !ids.includes(id))
        : Array.from(new Set([...ancienne, ...ids]))
    );
  };

  const changerCopies = (id: string, valeur: number) => {
    const nombre = Math.max(1, Math.min(100, Math.floor(valeur || 1)));

    setCopies((ancienne) => ({
      ...ancienne,
      [id]: nombre,
    }));
  };

  const imprimerEtiquettes = () => {
    if (produitsSelectionnes.length === 0) {
      setErreur("Sélectionnez au moins un produit avant l'impression.");
      return;
    }

    setErreur("");
    setMessage("");
    window.print();
  };

  const monnaie = (montant: number, devise: string) =>
    new Intl.NumberFormat("fr-FR", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(Number(montant) || 0) +
    " " +
    devise;

  const styleBouton: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: "10px 14px",
    borderRadius: 8,
    border: "1px solid #ddd",
    background: "#fff",
    color: "#222",
    cursor: "pointer",
    fontWeight: 600,
  };

  return (
    <div
      className="etiquettes-cosmetique"
      style={{
        padding: 20,
        color: "#222",
        background: "#fff",
        minHeight: "100%",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <style>{`
        .etiquettes-cosmetique * {
          box-sizing: border-box;
        }

        .etiquettes-cosmetique .etiquette {
          border: 1px dashed #777;
          border-radius: 6px;
          padding: 12px;
          min-height: 112px;
          background: white;
          overflow-wrap: anywhere;
          break-inside: avoid;
        }

        .etiquettes-cosmetique .grille-etiquettes {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
          gap: 12px;
        }

        .etiquettes-cosmetique .champ {
          width: 100%;
          padding: 10px 12px;
          border: 1px solid #d1d5db;
          border-radius: 8px;
          background: white;
          color: #222;
        }

        .etiquettes-cosmetique .ligne-produit {
          display: grid;
          grid-template-columns: 35px minmax(0, 1fr) 100px;
          align-items: center;
          gap: 10px;
          padding: 12px;
          border-bottom: 1px solid #eee;
        }

        @media (max-width: 600px) {
          .etiquettes-cosmetique .ligne-produit {
            grid-template-columns: 30px minmax(0, 1fr);
          }

          .etiquettes-cosmetique .champ-copies {
            grid-column: 2;
          }
        }

        @media print {
          @page {
            size: A4;
            margin: 8mm;
          }

          body {
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
          }

          body * {
            visibility: hidden !important;
          }

          .etiquettes-cosmetique,
          .etiquettes-cosmetique .zone-impression,
          .etiquettes-cosmetique .zone-impression * {
            visibility: visible !important;
          }

          .etiquettes-cosmetique {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 100% !important;
            padding: 0 !important;
            margin: 0 !important;
          }

          .etiquettes-cosmetique .zone-interface {
            display: none !important;
          }

          .etiquettes-cosmetique .grille-etiquettes {
            display: grid !important;
            grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
            gap: 4mm !important;
          }

          .etiquettes-cosmetique .etiquette {
            border: 1px solid #777 !important;
            border-radius: 0 !important;
            padding: 4mm !important;
            min-height: 30mm !important;
            color: black !important;
            background: white !important;
          }

          .etiquettes-cosmetique .nom-etiquette {
            font-size: 11pt !important;
          }

          .etiquettes-cosmetique .prix-etiquette {
            font-size: 12pt !important;
          }
        }
      `}</style>

      <div
        className="zone-interface"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 22,
        }}
      >
        <div>
          <h1
            style={{
              fontSize: 24,
              fontWeight: 800,
              margin: "0 0 6px",
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <Tag color={rouge} size={26} />
            Étiquettes des produits
          </h1>
          <p style={{ margin: 0, color: "#666" }}>
            Préparez et imprimez les étiquettes de vos produits cosmétiques.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            style={styleBouton}
            onClick={() => void chargerProduits()}
            disabled={chargement}
          >
            <RefreshCw size={17} />
            Actualiser
          </button>

          <button
            type="button"
            onClick={imprimerEtiquettes}
            style={{
              ...styleBouton,
              background: rouge,
              color: "#fff",
              borderColor: rouge,
            }}
          >
            <Printer size={17} />
            Imprimer les étiquettes
          </button>
        </div>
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
            padding: 12,
            marginBottom: 14,
            background: "#f5f5f5",
            borderRadius: 8,
          }}
        >
          {message}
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
        <div
          style={{
            padding: 16,
            border: "1px solid #eee",
            borderRadius: 10,
          }}
        >
          <div style={{ color: "#666", fontSize: 13 }}>Produits disponibles</div>
          <div style={{ fontSize: 26, fontWeight: 800, marginTop: 6 }}>
            {produits.length}
          </div>
        </div>

        <div
          style={{
            padding: 16,
            border: "1px solid #eee",
            borderRadius: 10,
          }}
        >
          <div style={{ color: "#666", fontSize: 13 }}>Produits sélectionnés</div>
          <div style={{ fontSize: 26, fontWeight: 800, marginTop: 6 }}>
            {produitsSelectionnes.length}
          </div>
        </div>

        <div
          style={{
            padding: 16,
            border: "1px solid #eee",
            borderRadius: 10,
          }}
        >
          <div style={{ color: "#666", fontSize: 13 }}>Étiquettes à imprimer</div>
          <div style={{ fontSize: 26, fontWeight: 800, marginTop: 6 }}>
            {produitsSelectionnes.reduce(
              (total, p) => total + (copies[p.id] || 1),
              0
            )}
          </div>
        </div>
      </div>

      <div
        className="zone-interface"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div style={{ position: "relative" }}>
          <Search
            size={18}
            style={{
              position: "absolute",
              left: 12,
              top: 12,
              color: "#888",
            }}
          />
          <input
            className="champ"
            style={{ paddingLeft: 38 }}
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher un nom, une référence..."
          />
        </div>

        <select
          className="champ"
          value={categorie}
          onChange={(e) => setCategorie(e.target.value)}
        >
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <button
          type="button"
          style={styleBouton}
          onClick={toutSelectionner}
          disabled={produitsFiltres.length === 0}
        >
          {produitsFiltres.length > 0 &&
          produitsFiltres.every((p) => selection.includes(p.id)) ? (
            <CheckSquare size={17} />
          ) : (
            <Square size={17} />
          )}
          Sélectionner les résultats
        </button>
      </div>

      <div
        className="zone-interface"
        style={{
          border: "1px solid #eee",
          borderRadius: 10,
          overflow: "hidden",
          marginBottom: 24,
        }}
      >
        {chargement ? (
          <p style={{ padding: 20 }}>Chargement des produits...</p>
        ) : produitsFiltres.length === 0 ? (
          <p style={{ padding: 20, color: "#666" }}>
            Aucun produit trouvé. Vérifiez votre recherche ou ajoutez d'abord
            des produits dans le module Produits cosmétiques.
          </p>
        ) : (
          produitsFiltres.map((p) => (
            <div key={p.id} className="ligne-produit">
              <input
                type="checkbox"
                checked={selection.includes(p.id)}
                onChange={() => changerSelection(p.id)}
                aria-label={`Sélectionner ${p.nom}`}
                style={{ width: 18, height: 18, accentColor: rouge }}
              />

              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700 }}>{p.nom}</div>
                <div style={{ fontSize: 12, color: "#666", marginTop: 4 }}>
                  Réf. : {p.reference || "Non renseignée"} · Code-barres :{" "}
                  {p.code_barres || "Non renseigné"}
                </div>
                <div style={{ fontSize: 13, marginTop: 5 }}>
                  {monnaie(p.prix_vente, p.devise)}
                </div>
              </div>

              <div className="champ-copies">
                <label
                  htmlFor={`copies-${p.id}`}
                  style={{
                    display: "block",
                    fontSize: 12,
                    color: "#666",
                    marginBottom: 5,
                  }}
                >
                  Nombre de copies
                </label>
                <input
                  id={`copies-${p.id}`}
                  type="number"
                  min={1}
                  max={100}
                  value={copies[p.id] ?? 1}
                  onChange={(e) =>
                    changerCopies(p.id, Number(e.target.value))
                  }
                  className="champ"
                />
              </div>
            </div>
          ))
        )}
      </div>

      <div className="zone-impression">
        {produitsSelectionnes.length > 0 && (
          <div className="grille-etiquettes">
            {produitsSelectionnes.flatMap((p) =>
              Array.from({ length: copies[p.id] || 1 }, (_, index) => (
                <div
                  className="etiquette"
                  key={`${p.id}-${index}`}
                  style={{ textAlign: "center" }}
                >
                  <div
                    style={{
                      fontSize: 9,
                      fontWeight: 800,
                      letterSpacing: 1.2,
                      color: rouge,
                      marginBottom: 5,
                    }}
                  >
                    MAISON COSMÉTIQUE
                  </div>

                  <div
                    className="nom-etiquette"
                    style={{
                      fontSize: 14,
                      fontWeight: 800,
                      marginBottom: 4,
                    }}
                  >
                    {p.nom}
                  </div>

                  {p.marque && (
                    <div style={{ fontSize: 10, marginBottom: 4 }}>
                      {p.marque}
                    </div>
                  )}

                  <div
                    className="prix-etiquette"
                    style={{
                      fontSize: 16,
                      fontWeight: 900,
                      margin: "6px 0",
                    }}
                  >
                    {monnaie(p.prix_vente, p.devise)}
                  </div>

                  {p.reference && (
                    <div style={{ fontSize: 9 }}>
                      Réf. : {p.reference}
                    </div>
                  )}

                  {p.code_barres && (
                    <div
                      style={{
                        fontSize: 10,
                        letterSpacing: 1,
                        marginTop: 4,
                        overflowWrap: "anywhere",
                      }}
                    >
                      {p.code_barres}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {produitsSelectionnes.length === 0 && (
          <div
            style={{
              textAlign: "center",
              padding: 35,
              border: "1px dashed #ccc",
              borderRadius: 10,
              color: "#777",
            }}
          >
            <Tag size={32} style={{ marginBottom: 10 }} />
            <p style={{ margin: 0 }}>
              Sélectionnez des produits pour afficher leurs étiquettes ici.
            </p>
          </div>
        )}
      </div>

      <div
        className="zone-interface"
        style={{
          marginTop: 18,
          padding: 12,
          background: "#f7f7f7",
          borderRadius: 8,
          fontSize: 13,
          color: "#555",
        }}
      >
        <strong>Conseil :</strong> choisissez le papier A4 dans les paramètres
        d'impression. Vérifiez l'aperçu avant de lancer l'impression. Les
        étiquettes sont préparées à partir des prix enregistrés dans le stock.
      </div>
    </div>
  );
}