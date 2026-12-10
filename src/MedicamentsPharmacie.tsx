
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Html5Qrcode } from "html5-qrcode";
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
};

type FormulaireMedicament = {
  code: string;
  nom: string;
  principe_actif: string;
  dosage: string;
  forme: string;
  categorie: string;
  laboratoire: string;
  prix_achat: string;
  prix_vente: string;
  stock_minimum: string;
};

const formulaireVide: FormulaireMedicament = {
  code: "",
  nom: "",
  principe_actif: "",
  dosage: "",
  forme: "",
  categorie: "",
  laboratoire: "",
  prix_achat: "0",
  prix_vente: "0",
  stock_minimum: "5",
};

const champsTexte = [
  { key: "code", label: "Code / code-barres", placeholder: "Scanner ou saisir le code" },
  { key: "nom", label: "Nom du médicament", placeholder: "Paracétamol" },
  {
    key: "principe_actif",
    label: "Principe actif",
    placeholder: "Paracétamol",
  },
  { key: "dosage", label: "Dosage", placeholder: "500 mg" },
  {
    key: "forme",
    label: "Forme pharmaceutique",
    placeholder: "Comprimé, sirop, gélule...",
  },
  {
    key: "categorie",
    label: "Catégorie",
    placeholder: "Antalgique, antibiotique...",
  },
  {
    key: "laboratoire",
    label: "Laboratoire",
    placeholder: "Nom du fabricant",
  },
] as const;

const styles = {
  page: {
    padding: 20,
    color: "#191919",
    background: "#f7f7f8",
    minHeight: "100%",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap" as const,
    gap: 12,
    marginBottom: 20,
  },
  title: { margin: 0, fontSize: 25, fontWeight: 800 },
  subtitle: { margin: "6px 0 0", color: "#666", fontSize: 14 },
  button: {
    background: "#8f1d1d",
    color: "#fff",
    border: 0,
    borderRadius: 8,
    padding: "11px 16px",
    fontWeight: 700,
    cursor: "pointer",
  },
  card: {
    background: "#fff",
    border: "1px solid #e6e6e6",
    borderRadius: 12,
    padding: 18,
    marginBottom: 18,
  },
  field: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 6,
    minWidth: 0,
  },
  label: { fontSize: 13, fontWeight: 700, color: "#333" },
  input: {
    width: "100%",
    boxSizing: "border-box" as const,
    border: "1px solid #d8d8d8",
    borderRadius: 7,
    padding: "10px 11px",
    fontSize: 14,
    background: "#fff",
    color: "#191919",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 14,
  },
  tableWrap: { width: "100%", overflowX: "auto" as const },
  table: {
    width: "100%",
    borderCollapse: "collapse" as const,
    fontSize: 13,
    minWidth: 900,
  },
  th: {
    textAlign: "left" as const,
    padding: 12,
    background: "#191919",
    color: "#fff",
    whiteSpace: "nowrap" as const,
  },
  td: {
    textAlign: "left" as const,
    padding: 12,
    borderBottom: "1px solid #eee",
    verticalAlign: "middle" as const,
  },
};

function nombre(valeur: number | string | null | undefined): string {
  return Number(valeur ?? 0).toLocaleString("fr-FR");
}

export default function Medicaments({
  establishmentId,
}: {
  establishmentId: string;
}) {
  const [medicaments, setMedicaments] = useState<Medicament[]>([]);
  const [formulaire, setFormulaire] =
    useState<FormulaireMedicament>(formulaireVide);
  const [editionId, setEditionId] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState<"tous" | "actifs" | "stock">("actifs");
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const [scannerOuvert, setScannerOuvert] = useState(false);
  const [scannerEtat, setScannerEtat] = useState("");
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const chargerMedicaments = useCallback(async () => {
    if (!establishmentId) {
      setMedicaments([]);
      setErreur("Aucun établissement sélectionné.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    const { data, error } = await supabase
      .from("pharmacie_medicaments")
      .select("*")
      .eq("establishment_id", establishmentId)
      .order("nom", { ascending: true });

    if (error) {
      setErreur(
        "Impossible de charger les médicaments. Vérifie les tables Supabase et les autorisations RLS."
      );
      console.error("Chargement médicaments :", error);
    } else {
      setMedicaments((data ?? []) as Medicament[]);
    }

    setChargement(false);
  }, [establishmentId]);

  useEffect(() => {
    void chargerMedicaments();
  }, [chargerMedicaments]);

  function changerChamp(
    champ: keyof FormulaireMedicament,
    valeur: string
  ) {
    setFormulaire((precedent) => ({
      ...precedent,
      [champ]: valeur,
    }));
  }

  // Scanner le code-barres avec la caméra de l'appareil.
  useEffect(() => {
    if (!scannerOuvert) return;

    let annule = false;
    let codeDetecte = false;
    let instance: Html5Qrcode | null = null;

    const demarrerScanner = async () => {
      try {
        setScannerEtat("Initialisation de la caméra...");

        instance = new Html5Qrcode("pharmacie-medicament-reader");
        scannerRef.current = instance;

        await instance.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 280, height: 150 },
            aspectRatio: 1.777778,
          },
          (texteScanne) => {
            if (annule || codeDetecte) return;

            const code = texteScanne.trim();
            if (!code) return;

            codeDetecte = true;

            setFormulaire((precedent) => ({
              ...precedent,
              code,
            }));

            const doublon = medicaments.some(
              (m) =>
                m.id !== editionId &&
                m.code?.trim().toLowerCase() === code.toLowerCase()
            );

            if (doublon) {
              setErreur(
                "Attention : ce code-barres existe déjà dans cette pharmacie. Vérifie le médicament correspondant."
              );
              setMessage("");
            } else {
              setErreur("");
              setMessage(`Code-barres scanné : ${code}`);
            }

            setScannerOuvert(false);
          },
          () => {
            // Une lecture manquée pendant le scan est normale.
          }
        );

        if (annule && instance.isScanning) {
          await instance.stop();
          instance.clear();
        } else {
          setScannerEtat(
            "Caméra active : présente le code-barres devant l'objectif."
          );
        }
      } catch (error) {
        console.error("Erreur du scanner :", error);

        setScannerEtat(
          "Impossible d'ouvrir la caméra. Vérifie les autorisations du navigateur et réessaie."
        );
        setScannerOuvert(false);

        if (instance) {
          try {
            if (instance.isScanning) await instance.stop();
          } catch {
            // La caméra est peut-être déjà arrêtée.
          }

          try {
            instance.clear();
          } catch {
            // Le lecteur est peut-être déjà nettoyé.
          }
        }
      }
    };

    void demarrerScanner();

    return () => {
      annule = true;

      const lecteur = instance;
      if (scannerRef.current === lecteur) {
        scannerRef.current = null;
      }

      if (lecteur) {
        void (async () => {
          try {
            if (lecteur.isScanning) await lecteur.stop();
          } catch {
            // La caméra est peut-être déjà arrêtée.
          }

          try {
            lecteur.clear();
          } catch {
            // Le lecteur est peut-être déjà nettoyé.
          }
        })();
      }
    };
  }, [scannerOuvert, medicaments, editionId]);

  function commencerModification(m: Medicament) {
    setScannerOuvert(false);
    setScannerEtat("");
    setEditionId(m.id);

    setFormulaire({
      code: m.code ?? "",
      nom: m.nom,
      principe_actif: m.principe_actif ?? "",
      dosage: m.dosage ?? "",
      forme: m.forme ?? "",
      categorie: m.categorie ?? "",
      laboratoire: m.laboratoire ?? "",
      prix_achat: String(m.prix_achat ?? 0),
      prix_vente: String(m.prix_vente ?? 0),
      stock_minimum: String(m.stock_minimum ?? 5),
    });

    setErreur("");
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function annulerEdition() {
    setScannerOuvert(false);
    setScannerEtat("");
    setEditionId(null);
    setFormulaire(formulaireVide);
    setErreur("");
    setMessage("");
  }

  async function enregistrer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setMessage("");

    if (enregistrement) return;

    if (!establishmentId) {
      setErreur("Aucun établissement sélectionné.");
      return;
    }

    if (!formulaire.nom.trim()) {
      setErreur("Le nom du médicament est obligatoire.");
      return;
    }

    const prixAchat = Number(formulaire.prix_achat);
    const prixVente = Number(formulaire.prix_vente);
    const stockMinimum = Number(formulaire.stock_minimum);

    if (
      !Number.isFinite(prixAchat) ||
      !Number.isFinite(prixVente) ||
      prixAchat < 0 ||
      prixVente < 0
    ) {
      setErreur("Les prix doivent être des nombres positifs ou nuls.");
      return;
    }

    if (!Number.isInteger(stockMinimum) || stockMinimum < 0) {
      setErreur(
        "Le seuil d'alerte doit être un nombre entier positif ou nul."
      );
      return;
    }

    const codeNormalise = formulaire.code.trim();

    if (
      codeNormalise &&
      medicaments.some(
        (m) =>
          m.id !== editionId &&
          (m.code ?? "").trim().toLowerCase() ===
            codeNormalise.toLowerCase()
      )
    ) {
      setErreur("Ce code existe déjà dans cet établissement.");
      return;
    }

    setEnregistrement(true);

    try {
      const donnees = {
        establishment_id: establishmentId,
        code: codeNormalise || null,
        nom: formulaire.nom.trim(),
        principe_actif: formulaire.principe_actif.trim() || null,
        dosage: formulaire.dosage.trim() || null,
        forme: formulaire.forme.trim() || null,
        categorie: formulaire.categorie.trim() || null,
        laboratoire: formulaire.laboratoire.trim() || null,
        prix_achat: prixAchat,
        prix_vente: prixVente,
        stock_minimum: stockMinimum,
      };

      /*
       * En modification, le stock actuel n'est jamais envoyé.
       * En création, le stock commence à zéro.
       * Les entrées de stock se font dans le module des lots.
       */
      const resultat = editionId
        ? await supabase
            .from("pharmacie_medicaments")
            .update(donnees)
            .eq("id", editionId)
            .eq("establishment_id", establishmentId)
        : await supabase
            .from("pharmacie_medicaments")
            .insert({
              ...donnees,
              stock_actuel: 0,
            });

      if (resultat.error) {
        if (resultat.error.code === "23505") {
          setErreur("Ce code existe déjà dans cet établissement.");
        } else {
          setErreur(
            "Enregistrement impossible. Vérifie les autorisations Supabase et réessaie."
          );
        }

        console.error("Enregistrement médicament :", resultat.error);
        return;
      }

      setMessage(
        editionId
          ? "Médicament modifié. Le stock existant a été conservé."
          : "Médicament ajouté avec un stock initial de zéro. Enregistre ensuite ses lots."
      );

      setFormulaire(formulaireVide);
      setEditionId(null);
      setScannerOuvert(false);
      setScannerEtat("");
      await chargerMedicaments();
    } catch (error) {
      console.error("Erreur inattendue :", error);
      setErreur("Une erreur inattendue est survenue pendant l'enregistrement.");
    } finally {
      setEnregistrement(false);
    }
  }

  async function changerStatut(m: Medicament) {
    const action = m.actif ? "désactiver" : "réactiver";

    if (!window.confirm(`Veux-tu ${action} « ${m.nom} » ?`)) return;

    setErreur("");
    setMessage("");

    const { error } = await supabase
      .from("pharmacie_medicaments")
      .update({ actif: !m.actif })
      .eq("id", m.id)
      .eq("establishment_id", establishmentId);

    if (error) {
      setErreur("Impossible de modifier le statut du médicament.");
      console.error("Statut médicament :", error);
      return;
    }

    setMessage(`Statut de « ${m.nom} » mis à jour.`);
    await chargerMedicaments();
  }

  const listeFiltree = medicaments.filter((m) => {
    const rechercheNormalisee = recherche.trim().toLocaleLowerCase();

    const correspond =
      !rechercheNormalisee ||
      [
        m.nom,
        m.code,
        m.principe_actif,
        m.dosage,
        m.forme,
        m.categorie,
        m.laboratoire,
      ]
        .filter(Boolean)
        .some((valeur) =>
          String(valeur).toLocaleLowerCase().includes(rechercheNormalisee)
        );

    const statutOK =
      filtre === "tous" ||
      (filtre === "actifs" && m.actif) ||
      (filtre === "stock" && m.actif && m.stock_actuel <= m.stock_minimum);

    return correspond && statutOK;
  });

  const actifs = medicaments.filter((m) => m.actif).length;

  const stockFaible = medicaments.filter(
    (m) => m.actif && m.stock_actuel <= m.stock_minimum
  ).length;

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <div>
          <h1 style={styles.title}>💊 Médicaments</h1>
          <p style={styles.subtitle}>
            Catalogue des produits pharmaceutiques
          </p>
        </div>

        <button
          type="button"
          style={styles.button}
          onClick={annulerEdition}
        >
          + Nouveau médicament
        </button>
      </header>

      <div
        style={{
          ...styles.grid,
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          marginBottom: 18,
        }}
      >
        {[
          { label: "Références", valeur: medicaments.length },
          { label: "Médicaments actifs", valeur: actifs },
          { label: "Stocks faibles", valeur: stockFaible },
        ].map((item) => (
          <div key={item.label} style={styles.card}>
            <div style={{ color: "#666", fontSize: 13 }}>{item.label}</div>
            <div style={{ fontSize: 27, fontWeight: 800, marginTop: 7 }}>
              {nombre(item.valeur)}
            </div>
          </div>
        ))}
      </div>

      <section style={styles.card}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>
          {editionId ? "Modifier le médicament" : "Ajouter un médicament"}
        </h2>

        <form onSubmit={enregistrer}>
          <div
            style={{
              marginBottom: 16,
              padding: 14,
              border: "1px solid #e6c5c9",
              borderRadius: 10,
              background: "#fff8f8",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <button
                type="button"
                style={{
                  ...styles.button,
                  opacity: scannerOuvert || enregistrement ? 0.6 : 1,
                  cursor:
                    scannerOuvert || enregistrement
                      ? "not-allowed"
                      : "pointer",
                }}
                disabled={scannerOuvert || enregistrement}
                onClick={() => {
                  setErreur("");
                  setMessage("");
                  setScannerEtat("");
                  setScannerOuvert(true);
                }}
              >
                📷 Scanner le code-barres
              </button>

              <span style={{ fontSize: 13, color: "#666" }}>
                Scanne le code imprimé sur la boîte du médicament.
              </span>
            </div>

            {scannerOuvert && (
              <div style={{ marginTop: 14 }}>
                <div
                  id="pharmacie-medicament-reader"
                  style={{
                    width: "100%",
                    maxWidth: 500,
                    overflow: "hidden",
                  }}
                />

                <button
                  type="button"
                  onClick={() => setScannerOuvert(false)}
                  style={{
                    ...styles.button,
                    background: "#444",
                    marginTop: 10,
                  }}
                >
                  Fermer le scanner
                </button>
              </div>
            )}

            {scannerEtat && (
              <p role="status" style={{ fontSize: 13, color: "#666" }}>
                {scannerEtat}
              </p>
            )}
          </div>

          <div style={styles.grid}>
            {champsTexte.map((champ) => (
              <label key={champ.key} style={styles.field}>
                <span style={styles.label}>
                  {champ.label}
                  {champ.key === "nom" ? " *" : ""}
                </span>

                <input
                  style={styles.input}
                  value={formulaire[champ.key]}
                  onChange={(e) =>
                    changerChamp(champ.key, e.target.value)
                  }
                  placeholder={champ.placeholder}
                  required={champ.key === "nom"}
                />
              </label>
            ))}

            {[
              { key: "prix_achat", label: "Prix d'achat (USD)" },
              { key: "prix_vente", label: "Prix de vente (USD)" },
              { key: "stock_minimum", label: "Seuil d'alerte du stock" },
            ].map((champ) => (
              <label key={champ.key} style={styles.field}>
                <span style={styles.label}>{champ.label}</span>

                <input
                  style={styles.input}
                  type="number"
                  min="0"
                  step={champ.key.startsWith("prix_") ? "0.01" : "1"}
                  value={
                    formulaire[
                      champ.key as keyof FormulaireMedicament
                    ]
                  }
                  onChange={(e) =>
                    changerChamp(
                      champ.key as keyof FormulaireMedicament,
                      e.target.value
                    )
                  }
                  required
                />
              </label>
            ))}
          </div>

          <div
            style={{
              marginTop: 14,
              padding: 12,
              borderRadius: 8,
              background: "#f4e2e2",
              border: "1px solid #e6c5c9",
              color: "#5f0f0f",
              fontSize: 13,
            }}
          >
            <strong>Gestion du stock et des péremptions</strong>
            <p style={{ margin: "6px 0 0" }}>
              Le stock ne se modifie pas depuis ce formulaire. Pour ajouter
              des quantités, utilise le module des lots et indique le numéro
              de lot, la quantité et les dates de fabrication et de péremption.
            </p>
            {editionId && (
              <p style={{ margin: "6px 0 0" }}>
                Le stock actuel du médicament sera conservé lors de cette
                modification.
              </p>
            )}
          </div>

          <p style={{ color: "#777", fontSize: 12, marginTop: 12 }}>
            Les prix sont affichés en USD pour cette version. La gestion des
            devises sera à harmoniser avec les paramètres de JM GESTION.
          </p>

          {erreur && (
            <p role="alert" style={{ color: "#b42332", fontSize: 14 }}>
              {erreur}
            </p>
          )}

          {message && (
            <p role="status" style={{ color: "#187747", fontSize: 14 }}>
              {message}
            </p>
          )}

          <div
            style={{
              display: "flex",
              gap: 10,
              marginTop: 16,
              flexWrap: "wrap",
            }}
          >
            <button
              type="submit"
              disabled={enregistrement}
              style={{
                ...styles.button,
                opacity: enregistrement ? 0.6 : 1,
                cursor: enregistrement ? "not-allowed" : "pointer",
              }}
            >
              {enregistrement
                ? "Enregistrement..."
                : editionId
                  ? "Enregistrer les modifications"
                  : "Ajouter le médicament"}
            </button>

            {editionId && (
              <button
                type="button"
                onClick={annulerEdition}
                style={{
                  ...styles.button,
                  background: "#444",
                }}
              >
                Annuler
              </button>
            )}
          </div>
        </form>
      </section>

      <section style={styles.card}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>
          Liste des médicaments
        </h2>

        <div
          style={{
            ...styles.grid,
            gridTemplateColumns: "minmax(220px, 2fr) minmax(170px, 1fr)",
            marginBottom: 16,
          }}
        >
          <input
            style={styles.input}
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Rechercher par nom, code, dosage..."
            aria-label="Rechercher un médicament"
          />

          <select
            style={styles.input}
            value={filtre}
            onChange={(e) =>
              setFiltre(e.target.value as "tous" | "actifs" | "stock")
            }
            aria-label="Filtrer les médicaments"
          >
            <option value="actifs">Médicaments actifs</option>
            <option value="tous">Tous les médicaments</option>
            <option value="stock">Stocks faibles</option>
          </select>
        </div>

        {chargement ? (
          <p>Chargement des médicaments...</p>
        ) : listeFiltree.length === 0 ? (
          <p style={{ color: "#666" }}>
            Aucun médicament trouvé. Ajoute ton premier médicament avec le
            formulaire ci-dessus.
          </p>
        ) : (
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {[
                    "Code",
                    "Médicament",
                    "Dosage / forme",
                    "Catégorie",
                    "Achat",
                    "Vente",
                    "Stock",
                    "Statut",
                    "Actions",
                  ].map((titre) => (
                    <th key={titre} style={styles.th}>
                      {titre}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {listeFiltree.map((m) => {
                  const faible = m.stock_actuel <= m.stock_minimum;

                  return (
                    <tr key={m.id}>
                      <td style={styles.td}>{m.code || "—"}</td>

                      <td style={styles.td}>
                        <strong>{m.nom}</strong>
                        {m.principe_actif && (
                          <div style={{ color: "#777", marginTop: 4 }}>
                            {m.principe_actif}
                          </div>
                        )}
                      </td>

                      <td style={styles.td}>
                        {[m.dosage, m.forme].filter(Boolean).join(" · ") || "—"}
                      </td>

                      <td style={styles.td}>{m.categorie || "—"}</td>
                      <td style={styles.td}>{nombre(m.prix_achat)} $</td>
                      <td style={styles.td}>{nombre(m.prix_vente)} $</td>

                      <td style={styles.td}>
                        <strong
                          style={{ color: faible ? "#b42332" : "#222" }}
                        >
                          {nombre(m.stock_actuel)}
                        </strong>

                        {faible && (
                          <div style={{ color: "#b42332", fontSize: 11 }}>
                            Stock faible
                          </div>
                        )}
                      </td>

                      <td style={styles.td}>
                        {m.actif ? "Actif" : "Désactivé"}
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
                            type="button"
                            onClick={() => commencerModification(m)}
                            style={{
                              ...styles.button,
                              padding: "7px 9px",
                              background: "#222",
                            }}
                          >
                            Modifier
                          </button>

                          <button
                            type="button"
                            onClick={() => void changerStatut(m)}
                            style={{
                              ...styles.button,
                              padding: "7px 9px",
                              background: m.actif ? "#666" : "#187747",
                            }}
                          >
                            {m.actif ? "Désactiver" : "Réactiver"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <button
          type="button"
          onClick={() => void chargerMedicaments()}
          style={{
            ...styles.button,
            marginTop: 16,
            background: "#222",
          }}
        >
          Actualiser la liste
        </button>
      </section>
    </div>
  );
}
