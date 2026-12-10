
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, CSSProperties } from "react";
import {
  Html5Qrcode,
  Html5QrcodeSupportedFormats,
} from "html5-qrcode";
import { supabase } from "./lib/supabaseClient";

type Props = {
  establishmentId: string;
};

type Fournisseur = {
  id: string;
  nom: string;
  actif: boolean;
};

type Medicament = {
  id: string;
  nom: string;
  code: string | null;
  prix_achat: number;
  stock_actuel: number;
  actif: boolean;
};

type Achat = {
  id: string;
  numero_achat: string;
  numero_facture_fournisseur: string | null;
  date_achat: string;
  devise: string;
  montant_total: number;
  montant_paye: number;
  statut: string;
  pharmacie_fournisseurs?: { nom: string } | null;
};

type LigneForm = {
  medicament_id: string;
  numero_lot: string;
  quantite: string;
  prix_achat_unitaire: string;
  date_fabrication: string;
  date_peremption: string;
};

type CameraOption = {
  id: string;
  label: string;
};

const aujourdHui = () => new Date().toISOString().slice(0, 10);

const nouvelleLigne = (): LigneForm => ({
  medicament_id: "",
  numero_lot: "",
  quantite: "1",
  prix_achat_unitaire: "",
  date_fabrication: "",
  date_peremption: "",
});

const montant = (valeur: number, devise: string) =>
  `${new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(Number(valeur || 0))} ${devise}`;

const styles: Record<string, CSSProperties> = {
  page: {
    display: "grid",
    gap: 18,
    color: "#18181b",
    fontFamily: "Arial, sans-serif",
  },
  carte: {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 12,
    padding: 16,
    boxShadow: "0 2px 8px rgba(0,0,0,.04)",
    minWidth: 0,
  },
  champ: {
    width: "100%",
    boxSizing: "border-box",
    border: "1px solid #d1d5db",
    borderRadius: 8,
    padding: "10px 11px",
    background: "#fff",
    color: "#111827",
  },
  etiquette: {
    display: "block",
    fontSize: 13,
    fontWeight: 600,
    marginBottom: 5,
    color: "#374151",
  },
  bouton: {
    border: 0,
    background: "#8f1d1d",
    color: "#fff",
    borderRadius: 8,
    padding: "10px 14px",
    fontWeight: 700,
    cursor: "pointer",
  },
};

const FORMATS_CODES_BARRES = [
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.DATA_MATRIX,
  Html5QrcodeSupportedFormats.QR_CODE,
];

export default function AchatsPharmacie({
  establishmentId,
}: Props) {
  const [fournisseurs, setFournisseurs] = useState<Fournisseur[]>([]);
  const [medicaments, setMedicaments] = useState<Medicament[]>([]);
  const [achats, setAchats] = useState<Achat[]>([]);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState("");
  const [succes, setSucces] = useState("");
  const [recherche, setRecherche] = useState("");

  // Scanner et sélection de la caméra
  const [cameras, setCameras] = useState<CameraOption[]>([]);
  const [cameraId, setCameraId] = useState("");
  const [chargementCameras, setChargementCameras] = useState(false);
  const [scannerOuvert, setScannerOuvert] = useState(false);
  const [demarrageScanner, setDemarrageScanner] = useState(false);
  const [ligneScanner, setLigneScanner] = useState(0);
  const [codeManuel, setCodeManuel] = useState("");

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const traitementScanRef = useRef(false);

  const [achat, setAchat] = useState({
    fournisseur_id: "",
    numero_achat: "",
    numero_facture_fournisseur: "",
    date_achat: aujourdHui(),
    devise: "CDF",
    montant_paye: "0",
    notes: "",
  });

  const [lignes, setLignes] = useState<LigneForm[]>([nouvelleLigne()]);

  const total = useMemo(
    () =>
      lignes.reduce(
        (somme, ligne) =>
          somme +
          Math.max(0, Number(ligne.quantite || 0)) *
            Math.max(0, Number(ligne.prix_achat_unitaire || 0)),
        0,
      ),
    [lignes],
  );

  const chargerDonnees = useCallback(async () => {
    if (!establishmentId) {
      setErreur("L'identifiant de la pharmacie est manquant.");
      setChargement(false);
      return;
    }

    setChargement(true);
    setErreur("");

    try {
      const [resFournisseurs, resMedicaments, resAchats] =
        await Promise.all([
          supabase
            .from("pharmacie_fournisseurs")
            .select("id,nom,actif")
            .eq("establishment_id", establishmentId)
            .eq("actif", true)
            .order("nom"),

          supabase
            .from("pharmacie_medicaments")
            .select("id,nom,code,prix_achat,stock_actuel,actif")
            .eq("establishment_id", establishmentId)
            .eq("actif", true)
            .order("nom"),

          supabase
            .from("pharmacie_achats")
            .select(
              "id,numero_achat,numero_facture_fournisseur,date_achat,devise,montant_total,montant_paye,statut,pharmacie_fournisseurs(nom)",
            )
            .eq("establishment_id", establishmentId)
            .order("date_achat", { ascending: false })
            .limit(100),
        ]);

      if (resFournisseurs.error) throw resFournisseurs.error;
      if (resMedicaments.error) throw resMedicaments.error;
      if (resAchats.error) throw resAchats.error;

      setFournisseurs((resFournisseurs.data || []) as Fournisseur[]);
      setMedicaments((resMedicaments.data || []) as Medicament[]);
      setAchats((resAchats.data || []) as unknown as Achat[]);
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible de charger les données des achats.",
      );
    } finally {
      setChargement(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void chargerDonnees();
  }, [chargerDonnees]);

  // Arrête la caméra si l'utilisateur quitte le module.
  useEffect(() => {
    return () => {
      const scanner = scannerRef.current;

      if (scanner) {
        if (scanner.isScanning) {
          void scanner
            .stop()
            .then(() => scanner.clear())
            .catch(() => undefined);
        } else {
          try {
            scanner.clear();
          } catch {
            // Le lecteur peut déjà avoir été nettoyé.
          }
        }

        scannerRef.current = null;
      }
    };
  }, []);

  const chargerCameras = useCallback(async () => {
    setErreur("");
    setChargementCameras(true);

    try {
      const liste = await Html5Qrcode.getCameras();

      const options: CameraOption[] = liste.map((camera, index) => ({
        id: camera.id,
        label: camera.label || `Caméra ${index + 1}`,
      }));

      setCameras(options);

      if (options.length === 0) {
        setErreur(
          "Aucune caméra détectée. Vérifiez la connexion de la caméra et les autorisations du navigateur.",
        );
        setCameraId("");
        return;
      }

      setCameraId((ancienne) => {
        if (ancienne && options.some((camera) => camera.id === ancienne)) {
          return ancienne;
        }

        const integree = options.find((camera) =>
          /integrated|built-in|front|facetime|internal|int[eé]gr[eé]e/i.test(
            camera.label,
          ),
        );

        return integree?.id || options[0].id;
      });
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? `Impossible d'accéder aux caméras : ${e.message}`
          : "Impossible d'accéder aux caméras. Vérifiez les autorisations du navigateur.",
      );
    } finally {
      setChargementCameras(false);
    }
  }, []);

  useEffect(() => {
    void chargerCameras();
  }, [chargerCameras]);

  const lignesFiltrees = useMemo(() => {
    const terme = recherche.trim().toLowerCase();

    if (!terme) return achats;

    return achats.filter((a) =>
      `${a.numero_achat} ${a.numero_facture_fournisseur || ""} ${
        a.pharmacie_fournisseurs?.nom || ""
      }`
        .toLowerCase()
        .includes(terme),
    );
  }, [achats, recherche]);

  function modifierLigne(index: number, changements: Partial<LigneForm>) {
    setLignes((anciennes) =>
      anciennes.map((ligne, i) =>
        i === index ? { ...ligne, ...changements } : ligne,
      ),
    );
  }

  function selectionnerMedicament(index: number, medicamentId: string) {
    const medicament = medicaments.find((m) => m.id === medicamentId);

    modifierLigne(index, {
      medicament_id: medicamentId,
      prix_achat_unitaire: medicament
        ? String(medicament.prix_achat ?? "")
        : "",
    });
  }

  async function arreterScanner() {
    const scanner = scannerRef.current;

    if (scanner) {
      try {
        if (scanner.isScanning) {
          await scanner.stop();
        }

        scanner.clear();
      } catch (e: unknown) {
        console.warn("Arrêt du scanner :", e);
      }

      scannerRef.current = null;
    }

    setScannerOuvert(false);
    setDemarrageScanner(false);
    traitementScanRef.current = false;
  }

  async function traiterCodeScanne(codeBrut: string) {
    if (traitementScanRef.current) return;

    const code = codeBrut.trim();

    if (!code) return;

    traitementScanRef.current = true;

    try {
      const medicament = medicaments.find(
        (m) => (m.code || "").trim().toUpperCase() === code.toUpperCase(),
      );

      if (!medicament) {
        await arreterScanner();

        setCodeManuel(code);
        setErreur(
          `Le code « ${code} » ne correspond à aucun médicament actif. Vérifiez le code dans la fiche du médicament ou sélectionnez le médicament manuellement.`,
        );
        return;
      }

      const index = Math.min(
        Math.max(0, ligneScanner),
        Math.max(0, lignes.length - 1),
      );

      // Si la ligne ciblée contient déjà un autre médicament, on ne
      // l'écrase pas : on ajoute une ligne pour conserver les données.
      const ligneCible = lignes[index];

      let indexFinal = index;

      if (
        ligneCible?.medicament_id &&
        ligneCible.medicament_id !== medicament.id
      ) {
        indexFinal = lignes.length;
        setLignes((anciennes) => [...anciennes, nouvelleLigne()]);
      }

      modifierLigne(indexFinal, {
        medicament_id: medicament.id,
        prix_achat_unitaire: String(medicament.prix_achat ?? ""),
      });

      setLigneScanner(indexFinal);
      setCodeManuel(code);
      setErreur("");
      setSucces(
        `Médicament reconnu : ${medicament.nom}. Complétez les informations du lot et la quantité reçue.`,
      );

      await arreterScanner();
    } finally {
      traitementScanRef.current = false;
    }
  }

  async function demarrerScanner() {
    setErreur("");
    setSucces("");

    if (!cameraId) {
      setErreur("Choisissez une caméra avant de démarrer le scanner.");
      return;
    }

    if (scannerRef.current) {
      await arreterScanner();
    }

    setDemarrageScanner(true);

    try {
      const scanner = new Html5Qrcode("pharmacie-achats-reader", {
        formatsToSupport: FORMATS_CODES_BARRES,
        verbose: false,
      });

      scannerRef.current = scanner;
      setScannerOuvert(true);

      await scanner.start(
        cameraId,
        {
          fps: 10,
          qrbox: { width: 280, height: 140 },
          aspectRatio: 1.777,
        },
        (decodedText) => {
          void traiterCodeScanne(decodedText);
        },
        () => {
          // Les images sans code détecté sont normales pendant le scan.
        },
      );

      setSucces("Scanner actif. Présentez le code-barres devant la caméra.");
    } catch (e: unknown) {
      const scanner = scannerRef.current;

      if (scanner) {
        try {
          if (scanner.isScanning) await scanner.stop();
          scanner.clear();
        } catch {
          // Nettoyage de sécurité.
        }
      }

      scannerRef.current = null;
      setScannerOuvert(false);

      setErreur(
        e instanceof Error
          ? `Le scanner n'a pas pu démarrer : ${e.message}. Vérifiez que la caméra n'est pas utilisée par une autre application.`
          : "Le scanner n'a pas pu démarrer. Vérifiez les autorisations de la caméra.",
      );
    } finally {
      setDemarrageScanner(false);
    }
  }

  function rechercherCodeManuel() {
    setErreur("");
    setSucces("");

    const code = codeManuel.trim();

    if (!code) {
      setErreur("Saisissez ou scannez un code de médicament.");
      return;
    }

    const medicament = medicaments.find(
      (m) => (m.code || "").trim().toUpperCase() === code.toUpperCase(),
    );

    if (!medicament) {
      setErreur(
        `Aucun médicament actif ne possède le code « ${code} ». Vous pouvez choisir le médicament manuellement dans la liste.`,
      );
      return;
    }

    const index = Math.min(
      Math.max(0, ligneScanner),
      Math.max(0, lignes.length - 1),
    );

    const ligneCible = lignes[index];
    let indexFinal = index;

    if (
      ligneCible?.medicament_id &&
      ligneCible.medicament_id !== medicament.id
    ) {
      indexFinal = lignes.length;
      setLignes((anciennes) => [...anciennes, nouvelleLigne()]);
    }

    modifierLigne(indexFinal, {
      medicament_id: medicament.id,
      prix_achat_unitaire: String(medicament.prix_achat ?? ""),
    });

    setLigneScanner(indexFinal);
    setSucces(
      `Médicament reconnu : ${medicament.nom}. Vérifiez le lot, la quantité et les dates.`,
    );
  }

  async function enregistrerAchat(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErreur("");
    setSucces("");

    if (!establishmentId) {
      setErreur("Identifiant de la pharmacie manquant.");
      return;
    }

    if (!achat.fournisseur_id) {
      setErreur("Veuillez choisir un fournisseur.");
      return;
    }

    if (!achat.numero_achat.trim()) {
      setErreur("Le numéro d'achat est obligatoire.");
      return;
    }

    if (lignes.length === 0) {
      setErreur("Ajoutez au moins un médicament.");
      return;
    }

    for (const ligne of lignes) {
      if (
        !ligne.medicament_id ||
        !ligne.numero_lot.trim() ||
        !ligne.date_peremption ||
        !Number.isInteger(Number(ligne.quantite)) ||
        Number(ligne.quantite) <= 0 ||
        !Number.isFinite(Number(ligne.prix_achat_unitaire)) ||
        Number(ligne.prix_achat_unitaire) < 0
      ) {
        setErreur(
          "Chaque ligne doit avoir un médicament, un lot, une quantité entière positive, un prix valide et une date de péremption.",
        );
        return;
      }

      if (
        ligne.date_peremption < achat.date_achat ||
        (ligne.date_fabrication &&
          ligne.date_fabrication > ligne.date_peremption)
      ) {
        setErreur(
          "Vérifiez les dates : le lot ne peut pas être déjà périmé à la date d'achat et la fabrication doit précéder la péremption.",
        );
        return;
      }

      if (
        ligne.date_fabrication &&
        ligne.date_fabrication > achat.date_achat
      ) {
        setErreur(
          "La date de fabrication ne peut pas être postérieure à la date d'achat.",
        );
        return;
      }
    }

    if (!Number.isFinite(Number(achat.montant_paye))) {
      setErreur("Le montant payé doit être un nombre valide.");
      return;
    }

    if (Number(achat.montant_paye) < 0 || Number(achat.montant_paye) > total) {
      setErreur("Le montant payé doit être compris entre zéro et le total.");
      return;
    }

    setEnregistrement(true);

    try {
      const lignesPayload = lignes.map((ligne) => ({
        medicament_id: ligne.medicament_id,
        numero_lot: ligne.numero_lot.trim(),
        quantite: Number(ligne.quantite),
        prix_achat_unitaire: Number(ligne.prix_achat_unitaire),
        date_fabrication: ligne.date_fabrication || null,
        date_peremption: ligne.date_peremption,
      }));

      // RPC existante conservée : aucune modification de la fonction SQL.
      const { error: rpcError } = await supabase.rpc(
        "pharmacie_enregistrer_achat",
        {
          p_establishment_id: establishmentId,
          p_fournisseur_id: achat.fournisseur_id,
          p_numero_achat: achat.numero_achat.trim(),
          p_numero_facture_fournisseur:
            achat.numero_facture_fournisseur.trim() || null,
          p_date_achat: achat.date_achat,
          p_devise: achat.devise,
          p_montant_paye: Number(achat.montant_paye || 0),
          p_notes: achat.notes.trim() || null,
          p_lignes: lignesPayload,
        },
      );

      if (rpcError) throw rpcError;

      setSucces(
        "Achat enregistré. Vérifiez l'historique pour confirmer sa présence.",
      );

      setAchat({
        fournisseur_id: "",
        numero_achat: "",
        numero_facture_fournisseur: "",
        date_achat: aujourdHui(),
        devise: "CDF",
        montant_paye: "0",
        notes: "",
      });

      setLignes([nouvelleLigne()]);
      setLigneScanner(0);
      setCodeManuel("");

      await chargerDonnees();
    } catch (e: unknown) {
      setErreur(
        e instanceof Error
          ? e.message
          : "Impossible d'enregistrer l'achat.",
      );
    } finally {
      setEnregistrement(false);
    }
  }

  const champ = (
    label: string,
    valeur: string,
    modifier: (valeur: string) => void,
    type = "text",
    obligatoire = false,
  ) => (
    <label>
      <span style={styles.etiquette}>
        {label}
        {obligatoire ? " *" : ""}
      </span>
      <input
        style={styles.champ}
        type={type}
        value={valeur}
        required={obligatoire}
        min={type === "number" ? 0 : undefined}
        step={type === "number" ? "any" : undefined}
        onChange={(e) => modifier(e.target.value)}
      />
    </label>
  );

  return (
    <div style={styles.page}>
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <div
            style={{
              color: "#8f1d1d",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 1,
            }}
          >
            JM GESTION · PHARMACIE
          </div>

          <h2 style={{ margin: "5px 0" }}>Achats et approvisionnement</h2>

          <p style={{ margin: 0, color: "#6b7280", fontSize: 14 }}>
            Réception des médicaments, suivi des lots et dates de péremption.
          </p>
        </div>

        <button
          type="button"
          style={{ ...styles.bouton, background: "#27272a" }}
          onClick={() => void chargerDonnees()}
        >
          Actualiser
        </button>
      </header>

      {erreur && (
        <div
          role="alert"
          style={{
            background: "#fef2f2",
            color: "#991b1b",
            border: "1px solid #fecaca",
            padding: 12,
            borderRadius: 8,
            overflowWrap: "anywhere",
          }}
        >
          {erreur}
        </div>
      )}

      {succes && (
        <div
          role="status"
          style={{
            background: "#f0fdf4",
            color: "#166534",
            border: "1px solid #bbf7d0",
            padding: 12,
            borderRadius: 8,
          }}
        >
          {succes}
        </div>
      )}

      {chargement ? (
        <div style={styles.carte}>Chargement des données…</div>
      ) : (
        <>
          {/* Scanner des codes-barres */}
          <section style={{ ...styles.carte, display: "grid", gap: 12 }}>
            <div>
              <h3 style={{ margin: "0 0 5px" }}>
                Scanner un médicament
              </h3>
              <p style={{ margin: 0, color: "#6b7280", fontSize: 13 }}>
                Scannez le code imprimé sur la boîte ou saisissez un code
                interne existant. Le scanner sélectionne le médicament, mais
                ne modifie pas le stock.
              </p>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
                gap: 12,
              }}
            >
              <label>
                <span style={styles.etiquette}>Caméra à utiliser</span>
                <select
                  style={styles.champ}
                  value={cameraId}
                  disabled={scannerOuvert || chargementCameras}
                  onChange={(e) => setCameraId(e.target.value)}
                >
                  <option value="">Choisir une caméra</option>
                  {cameras.map((camera) => (
                    <option key={camera.id} value={camera.id}>
                      {camera.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span style={styles.etiquette}>
                  Ligne d'achat à remplir
                </span>
                <select
                  style={styles.champ}
                  value={String(ligneScanner)}
                  onChange={(e) => setLigneScanner(Number(e.target.value))}
                  disabled={scannerOuvert}
                >
                  {lignes.map((ligne, index) => (
                    <option key={index} value={String(index)}>
                      Ligne {index + 1}
                      {ligne.medicament_id
                        ? ` — ${
                            medicaments.find(
                              (m) => m.id === ligne.medicament_id,
                            )?.nom || "Médicament sélectionné"
                          }`
                        : " — vide"}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              <button
                type="button"
                style={{ ...styles.bouton, background: "#27272a" }}
                onClick={() => void chargerCameras()}
                disabled={chargementCameras || scannerOuvert}
              >
                {chargementCameras
                  ? "Recherche des caméras…"
                  : "Actualiser les caméras"}
              </button>

              {!scannerOuvert ? (
                <button
                  type="button"
                  style={styles.bouton}
                  onClick={() => void demarrerScanner()}
                  disabled={!cameraId || demarrageScanner}
                >
                  {demarrageScanner
                    ? "Démarrage…"
                    : "Ouvrir le scanner"}
                </button>
              ) : (
                <button
                  type="button"
                  style={{ ...styles.bouton, background: "#52525b" }}
                  onClick={() => void arreterScanner()}
                >
                  Fermer le scanner
                </button>
              )}
            </div>

            <div
              style={{
                width: "100%",
                maxWidth: 520,
                overflow: "hidden",
                border: "1px solid #e5e7eb",
                borderRadius: 10,
                padding: 8,
                boxSizing: "border-box",
              }}
            >
              <div
                id="pharmacie-achats-reader"
                style={{ width: "100%" }}
              />
              {!scannerOuvert && (
                <p
                  style={{
                    margin: "8px 0",
                    textAlign: "center",
                    color: "#6b7280",
                    fontSize: 13,
                  }}
                >
                  La caméra apparaîtra ici lorsque vous ouvrirez le scanner.
                </p>
              )}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(0,1fr) auto",
                gap: 8,
                alignItems: "end",
              }}
            >
              <label>
                <span style={styles.etiquette}>
                  Saisir un code manuellement
                </span>
                <input
                  style={styles.champ}
                  value={codeManuel}
                  onChange={(e) => setCodeManuel(e.target.value)}
                  placeholder="Code-barres ou code interne"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      rechercherCodeManuel();
                    }
                  }}
                />
              </label>

              <button
                type="button"
                style={styles.bouton}
                onClick={rechercherCodeManuel}
              >
                Rechercher
              </button>
            </div>
          </section>

          <form
            onSubmit={enregistrerAchat}
            style={{ ...styles.carte, display: "grid", gap: 14 }}
          >
            <h3 style={{ margin: 0 }}>Nouvel achat</h3>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
                gap: 12,
              }}
            >
              <label>
                <span style={styles.etiquette}>Fournisseur *</span>
                <select
                  style={styles.champ}
                  required
                  value={achat.fournisseur_id}
                  onChange={(e) =>
                    setAchat({
                      ...achat,
                      fournisseur_id: e.target.value,
                    })
                  }
                >
                  <option value="">Choisir un fournisseur</option>
                  {fournisseurs.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nom}
                    </option>
                  ))}
                </select>
              </label>

              {champ(
                "Numéro d'achat",
                achat.numero_achat,
                (v) => setAchat({ ...achat, numero_achat: v }),
                "text",
                true,
              )}

              {champ(
                "Facture fournisseur",
                achat.numero_facture_fournisseur,
                (v) =>
                  setAchat({
                    ...achat,
                    numero_facture_fournisseur: v,
                  }),
              )}

              {champ(
                "Date d'achat",
                achat.date_achat,
                (v) => setAchat({ ...achat, date_achat: v }),
                "date",
                true,
              )}

              <label>
                <span style={styles.etiquette}>Devise</span>
                <select
                  style={styles.champ}
                  value={achat.devise}
                  onChange={(e) =>
                    setAchat({ ...achat, devise: e.target.value })
                  }
                >
                  <option value="CDF">CDF</option>
                  <option value="USD">USD</option>
                </select>
              </label>
            </div>

            <h3 style={{ margin: "8px 0 0" }}>
              Médicaments réceptionnés
            </h3>

            {lignes.map((ligne, index) => (
              <section
                key={index}
                style={{
                  border: "1px solid #e5e7eb",
                  borderRadius: 10,
                  padding: 12,
                  display: "grid",
                  gap: 12,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <strong>Ligne {index + 1}</strong>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button
                      type="button"
                      style={{ ...styles.bouton, background: "#27272a" }}
                      onClick={() => {
                        setLigneScanner(index);
                        document
                          .getElementById("pharmacie-achats-reader")
                          ?.scrollIntoView({
                            behavior: "smooth",
                            block: "center",
                          });
                      }}
                    >
                      Scanner pour cette ligne
                    </button>

                    {lignes.length > 1 && (
                      <button
                        type="button"
                        style={{
                          ...styles.bouton,
                          background: "#52525b",
                        }}
                        onClick={() => {
                          setLignes((anciennes) =>
                            anciennes.filter((_, i) => i !== index),
                          );
                          setLigneScanner((ancienne) => {
                            if (ancienne === index) return 0;
                            if (ancienne > index) return ancienne - 1;
                            return ancienne;
                          });
                        }}
                      >
                        Retirer
                      </button>
                    )}
                  </div>
                </div>

                <label>
                  <span style={styles.etiquette}>Médicament *</span>
                  <select
                    style={styles.champ}
                    required
                    value={ligne.medicament_id}
                    onChange={(e) =>
                      selectionnerMedicament(index, e.target.value)
                    }
                  >
                    <option value="">Sélectionner un médicament</option>
                    {medicaments.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nom}
                        {m.code ? ` (${m.code})` : ""} — stock actuel :{" "}
                        {m.stock_actuel}
                      </option>
                    ))}
                  </select>
                </label>

                {ligne.medicament_id && (
                  <p style={{ margin: 0, color: "#52525b", fontSize: 13 }}>
                    Code enregistré :{" "}
                    {medicaments.find(
                      (m) => m.id === ligne.medicament_id,
                    )?.code || "Aucun code renseigné"}
                  </p>
                )}

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))",
                    gap: 10,
                  }}
                >
                  {champ(
                    "Numéro du lot",
                    ligne.numero_lot,
                    (v) => modifierLigne(index, { numero_lot: v }),
                    "text",
                    true,
                  )}

                  {champ(
                    "Quantité entière",
                    ligne.quantite,
                    (v) => modifierLigne(index, { quantite: v }),
                    "number",
                    true,
                  )}

                  {champ(
                    `Prix unitaire (${achat.devise})`,
                    ligne.prix_achat_unitaire,
                    (v) =>
                      modifierLigne(index, {
                        prix_achat_unitaire: v,
                      }),
                    "number",
                    true,
                  )}

                  {champ(
                    "Date de fabrication",
                    ligne.date_fabrication,
                    (v) => modifierLigne(index, { date_fabrication: v }),
                    "date",
                  )}

                  {champ(
                    "Date de péremption",
                    ligne.date_peremption,
                    (v) => modifierLigne(index, { date_peremption: v }),
                    "date",
                    true,
                  )}
                </div>

                <div style={{ textAlign: "right", fontWeight: 700 }}>
                  Sous-total :{" "}
                  {montant(
                    Number(ligne.quantite || 0) *
                      Number(ligne.prix_achat_unitaire || 0),
                    achat.devise,
                  )}
                </div>
              </section>
            ))}

            <div>
              <button
                type="button"
                style={{ ...styles.bouton, background: "#3f3f46" }}
                onClick={() => {
                  setLignes((anciennes) => [
                    ...anciennes,
                    nouvelleLigne(),
                  ]);
                  setLigneScanner(lignes.length);
                }}
              >
                + Ajouter un médicament
              </button>
            </div>

            <div
              style={{
                background: "#fafafa",
                borderRadius: 10,
                padding: 14,
                display: "grid",
                gap: 12,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <strong>Total de l'achat</strong>
                <strong style={{ color: "#8f1d1d", fontSize: 20 }}>
                  {montant(total, achat.devise)}
                </strong>
              </div>

              {champ(
                "Montant déjà payé",
                achat.montant_paye,
                (v) => setAchat({ ...achat, montant_paye: v }),
                "number",
                true,
              )}

              {champ("Notes", achat.notes, (v) =>
                setAchat({ ...achat, notes: v }),
              )}

              <div style={{ color: "#6b7280", fontSize: 13 }}>
                Solde restant :{" "}
                {montant(
                  Math.max(0, total - Number(achat.montant_paye || 0)),
                  achat.devise,
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={
                enregistrement ||
                fournisseurs.length === 0 ||
                medicaments.length === 0
              }
              style={{
                ...styles.bouton,
                opacity: enregistrement ? 0.65 : 1,
              }}
            >
              {enregistrement
                ? "Enregistrement en cours…"
                : "Enregistrer l'achat et réceptionner le stock"}
            </button>

            {fournisseurs.length === 0 && (
              <p style={{ color: "#991b1b", margin: 0 }}>
                Aucun fournisseur actif. Ajoutez d'abord un fournisseur dans
                le module Fournisseurs.
              </p>
            )}

            {medicaments.length === 0 && (
              <p style={{ color: "#991b1b", margin: 0 }}>
                Aucun médicament actif disponible pour cet établissement.
              </p>
            )}
          </form>

          <section style={styles.carte}>
            <h3 style={{ marginTop: 0 }}>Historique des achats</h3>

            <input
              style={{ ...styles.champ, marginBottom: 14 }}
              placeholder="Rechercher par numéro, facture ou fournisseur…"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
            />

            <div style={{ display: "grid", gap: 10 }}>
              {lignesFiltrees.map((a) => (
                <article
                  key={a.id}
                  style={{
                    border: "1px solid #e5e7eb",
                    borderRadius: 10,
                    padding: 12,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 10,
                      flexWrap: "wrap",
                    }}
                  >
                    <strong>{a.numero_achat}</strong>
                    <span
                      style={{
                        background: "#f4f4f5",
                        borderRadius: 20,
                        padding: "4px 8px",
                        fontSize: 12,
                      }}
                    >
                      {a.statut}
                    </span>
                  </div>

                  <p style={{ margin: "8px 0", color: "#52525b" }}>
                    Fournisseur :{" "}
                    {a.pharmacie_fournisseurs?.nom || "Non renseigné"}
                  </p>

                  <p style={{ margin: "5px 0", fontSize: 13 }}>
                    Date : {a.date_achat}
                    {a.numero_facture_fournisseur
                      ? ` · Facture : ${a.numero_facture_fournisseur}`
                      : ""}
                  </p>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 10,
                      flexWrap: "wrap",
                    }}
                  >
                    <strong>
                      {montant(Number(a.montant_total), a.devise)}
                    </strong>
                    <span style={{ color: "#52525b" }}>
                      Payé : {montant(Number(a.montant_paye), a.devise)}
                    </span>
                  </div>
                </article>
              ))}

              {lignesFiltrees.length === 0 && (
                <p style={{ color: "#6b7280" }}>
                  Aucun achat ne correspond à la recherche.
                </p>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
