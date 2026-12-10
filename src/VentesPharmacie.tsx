import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { supabase } from './lib/supabaseClient';

type Medicament = {
  id: string;
  code: string | null;
  nom: string;
  principe_actif?: string | null;
  dosage: string | null;
  forme: string | null;
  prix_vente: number;
  stock_actuel: number;
  actif: boolean;
};

type Vente = {
  id: string;
  numero_facture: string;
  client_nom: string | null;
  client_telephone?: string | null;
  mode_paiement: string;
  devise: string;
  sous_total: number;
  remise: number;
  total: number;
  montant_paye: number;
  montant_restant: number;
  statut_paiement: string;
  notes?: string | null;
  created_at: string;
};

type LigneFacture = {
  id: string;
  medicament_nom: string;
  numero_lot: string | null;
  quantite: number;
  prix_unitaire: number;
  remise: number;
  total_ligne: number;
};

type LignePanier = {
  medicament_id: string;
  nom: string;
  code: string;
  quantite: number;
  prix_unitaire: number;
};

type EtablissementFacture = {
  id: string;
  nom: string;
  type_activite?: string | null;
  adresse: string | null;
  ville: string | null;
  telephone: string | null;
  email: string | null;
  email_facture: string | null;
  logo_url: string | null;
  pied_facture: string | null;
  devise_principale: string | null;
  couleur_primaire: string | null;
  couleur_secondaire: string | null;
  couleur_texte: string | null;
  rccm: string | null;
  nif: string | null;
};

type Props = { establishmentId: string };

const money = (n: number, devise: string) =>
  `${new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(n || 0))} ${devise}`;

const styles: Record<string, CSSProperties> = {
  page: { color: '#202020', display: 'grid', gap: 18 },
  heading: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  title: { margin: 0, fontSize: 24, fontWeight: 800, color: '#8f1d1d' },
  muted: { color: '#666', fontSize: 13 },
  panel: { border: '1px solid #e5e5e5', borderRadius: 12, padding: 16, background: '#fff' },
  fields: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 12 },
  label: { display: 'grid', gap: 6, fontSize: 13, fontWeight: 650 },
  input: { width: '100%', boxSizing: 'border-box', padding: '10px 11px', border: '1px solid #d5d5d5', borderRadius: 8, background: '#fff', color: '#202020', font: 'inherit' },
  button: { border: 0, borderRadius: 8, padding: '10px 14px', background: '#8f1d1d', color: '#fff', fontWeight: 750, cursor: 'pointer' },
  secondary: { border: '1px solid #d5d5d5', borderRadius: 8, padding: '9px 12px', background: '#fff', color: '#222', fontWeight: 650, cursor: 'pointer' },
  tableWrap: { overflowX: 'auto' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th: { textAlign: 'left', padding: 10, background: '#f7f7f7', borderBottom: '1px solid #e5e5e5', whiteSpace: 'nowrap' },
  td: { padding: 10, borderBottom: '1px solid #eee', verticalAlign: 'middle' },
};

export default function VentesPharmacie({ establishmentId }: Props) {
  const [medicaments, setMedicaments] = useState<Medicament[]>([]);
  const [ventes, setVentes] = useState<Vente[]>([]);
  const [panier, setPanier] = useState<LignePanier[]>([]);
  const [etablissement, setEtablissement] = useState<EtablissementFacture | null>(null);

  const [search, setSearch] = useState('');
  const [scanCode, setScanCode] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState('');
  const [client, setClient] = useState('');
  const [telephone, setTelephone] = useState('');
  const [devise, setDevise] = useState('CDF');
  const [mode, setMode] = useState('ESPECES');
  const [remise, setRemise] = useState('0');
  const [paye, setPaye] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [lastSale, setLastSale] = useState<Vente | null>(null);
  const [lastSaleLines, setLastSaleLines] = useState<LigneFacture[]>([]);
  const [printPending, setPrintPending] = useState(false);
  const [formatFacture, setFormatFacture] = useState('A4');
  const [largeurPersonnalisee, setLargeurPersonnalisee] = useState('80');
  const [hauteurPersonnalisee, setHauteurPersonnalisee] = useState('200');

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scanProcessingRef = useRef(false);
  const scanInputRef = useRef<HTMLInputElement | null>(null);

  const load = useCallback(async () => {
    if (!establishmentId) {
      setError('Identifiant de l’établissement manquant.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [m, v, e] = await Promise.all([
        supabase.from('pharmacie_medicaments')
          .select('id,code,nom,principe_actif,dosage,forme,prix_vente,stock_actuel,actif')
          .eq('establishment_id', establishmentId).eq('actif', true).order('nom'),
        supabase.from('pharmacie_ventes')
          .select('id,numero_facture,client_nom,client_telephone,mode_paiement,devise,sous_total,remise,total,montant_paye,montant_restant,statut_paiement,notes,created_at')
          .eq('establishment_id', establishmentId).order('created_at', { ascending: false }).limit(50),
        supabase.from('etablissements')
          .select('id,nom,type_activite,adresse,ville,telephone,email,email_facture,logo_url,pied_facture,devise_principale,couleur_primaire,couleur_secondaire,couleur_texte,rccm,nif')
          .eq('id', establishmentId).maybeSingle(),
      ]);
      if (m.error) setError(`Chargement des médicaments : ${m.error.message}`);
      else setMedicaments((m.data || []) as Medicament[]);
      if (v.error) setError((previous) => previous ? `${previous} | Chargement des ventes : ${v.error.message}` : `Chargement des ventes : ${v.error.message}`);
      else setVentes((v.data || []) as Vente[]);
      if (e.error) {
        // Les colonnes RCCM/NIF doivent être ajoutées par la migration SQL fournie avec ce fichier.
        setError((previous) => previous ? `${previous} | Coordonnées de l’établissement : ${e.error.message}` : `Coordonnées de l’établissement : ${e.error.message}`);
      } else {
        setEtablissement((e.data || null) as EtablissementFacture | null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue pendant le chargement.');
    } finally {
      setLoading(false);
    }
  }, [establishmentId]);

  useEffect(() => { void load(); }, [load]);

  const resultats = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('fr');
    return medicaments.filter((m) => !q || `${m.nom} ${m.code || ''} ${m.principe_actif || ''} ${m.dosage || ''} ${m.forme || ''}`.toLocaleLowerCase('fr').includes(q)).slice(0, 20);
  }, [medicaments, search]);

  const sousTotal = panier.reduce((s, l) => s + l.quantite * l.prix_unitaire, 0);
  const remiseNum = Math.max(0, Number(remise) || 0);
  const total = Math.max(0, sousTotal - remiseNum);
  const montantPaye = paye.trim() === '' ? (mode === 'CREDIT' ? 0 : total) : Math.max(0, Number(paye) || 0);

  const dimensionsFacture = useMemo(() => {
    switch (formatFacture) {
      case 'A5': return { largeur: 148, hauteur: 210 };
      case 'THERMIQUE_80': return { largeur: 80, hauteur: Math.max(180, 120 + lastSaleLines.length * 12) };
      case 'THERMIQUE_58': return { largeur: 58, hauteur: Math.max(180, 120 + lastSaleLines.length * 14) };
      case 'PERSONNALISE': return {
        largeur: Math.min(500, Math.max(40, Number(largeurPersonnalisee) || 80)),
        hauteur: Math.min(1000, Math.max(60, Number(hauteurPersonnalisee) || 200)),
      };
      default: return { largeur: 210, hauteur: 297 };
    }
  }, [formatFacture, hauteurPersonnalisee, largeurPersonnalisee, lastSaleLines.length]);

  function ajouter(m: Medicament) {
    setError(''); setSuccess('');
    if (m.stock_actuel < 1) { setError(`Stock insuffisant pour ${m.nom}.`); return; }
    setPanier((old) => {
      const found = old.find((l) => l.medicament_id === m.id);
      if (found) {
        if (found.quantite >= m.stock_actuel) { setError(`Stock maximum atteint pour ${m.nom}.`); return old; }
        return old.map((l) => l.medicament_id === m.id ? { ...l, quantite: Math.min(m.stock_actuel, l.quantite + 1) } : l);
      }
      return [...old, { medicament_id: m.id, nom: m.nom, code: m.code || '', quantite: 1, prix_unitaire: Number(m.prix_vente) || 0 }];
    });
  }

  function rechercherCodeBarres(codeBrut: string) {
    const code = codeBrut.trim();
    if (!code) { setError('Scanne ou saisis un code-barres.'); return; }
    setError(''); setSuccess('');
    const medicament = medicaments.find((m) => (m.code || '').trim() === code);
    if (!medicament) {
      setError(`Aucun médicament ne correspond au code-barres « ${code} ». Vérifie que le code est enregistré dans la fiche du médicament.`);
      setSearch(code); setScanCode(''); return;
    }
    if (!medicament.actif) { setError('Ce médicament est désactivé.'); return; }
    if (medicament.stock_actuel < 1) { setError(`Stock insuffisant pour ${medicament.nom}.`); return; }
    ajouter(medicament); setSearch(''); setScanCode('');
    setSuccess(`${medicament.nom} a été ajouté au panier par scan.`);
    window.setTimeout(() => scanInputRef.current?.focus(), 100);
  }

  function modifierQuantite(id: string, quantite: number) {
    const med = medicaments.find((m) => m.id === id);
    setPanier((old) => old.map((l) => l.medicament_id === id ? {
      ...l, quantite: Math.max(1, Math.min(med?.stock_actuel || 1, Math.floor(quantite) || 1)),
    } : l));
  }

  async function demarrerScanner() {
    if (scannerRef.current) return;
    setScannerError(''); setError(''); scanProcessingRef.current = false; setScannerOpen(true);
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 200));
      const scanner = new Html5Qrcode('pharmacie-barcode-reader', {
        formatsToSupport: [Html5QrcodeSupportedFormats.EAN_13, Html5QrcodeSupportedFormats.EAN_8, Html5QrcodeSupportedFormats.UPC_A, Html5QrcodeSupportedFormats.UPC_E, Html5QrcodeSupportedFormats.CODE_128, Html5QrcodeSupportedFormats.CODE_39, Html5QrcodeSupportedFormats.ITF, Html5QrcodeSupportedFormats.DATA_MATRIX],
        verbose: false,
      });
      scannerRef.current = scanner;
      await scanner.start({ facingMode: 'environment' }, { fps: 10, qrbox: { width: 250, height: 120 }, aspectRatio: 1.777778 }, async (codeLu) => {
        if (scanProcessingRef.current) return;
        scanProcessingRef.current = true;
        try { await scanner.stop(); } catch { /* caméra déjà arrêtée */ }
        try { await scanner.clear(); } catch { /* zone déjà nettoyée */ }
        scannerRef.current = null; setScannerOpen(false); rechercherCodeBarres(codeLu);
      }, () => { /* codes illisibles ignorés */ });
    } catch (err) {
      const scanner = scannerRef.current; scannerRef.current = null;
      if (scanner) { try { await scanner.clear(); } catch { /* nettoyage facultatif */ } }
      setScannerError(err instanceof Error ? `Impossible d’ouvrir la caméra : ${err.message}` : 'Impossible d’ouvrir la caméra. Vérifie les autorisations du navigateur.');
      setScannerOpen(false);
    }
  }

  async function arreterScanner() {
    const scanner = scannerRef.current; scannerRef.current = null; scanProcessingRef.current = false; setScannerOpen(false);
    if (scanner) {
      try { await scanner.stop(); } catch { /* caméra déjà arrêtée */ }
      try { await scanner.clear(); } catch { /* zone déjà nettoyée */ }
    }
  }

  useEffect(() => () => {
    const scanner = scannerRef.current;
    if (scanner?.isScanning) void scanner.stop().catch(() => undefined);
  }, []);

  async function chargerFacture(venteId: string, imprimer = false) {
    setError(''); setInvoiceLoading(true);
    try {
      const [venteResult, lignesResult] = await Promise.all([
        supabase.from('pharmacie_ventes')
          .select('id,numero_facture,client_nom,client_telephone,mode_paiement,devise,sous_total,remise,total,montant_paye,montant_restant,statut_paiement,notes,created_at')
          .eq('id', venteId).eq('establishment_id', establishmentId).single(),
        supabase.from('pharmacie_ventes_lignes')
          .select('id,medicament_nom,numero_lot,quantite,prix_unitaire,remise,total_ligne')
          .eq('vente_id', venteId).eq('establishment_id', establishmentId),
      ]);
      if (venteResult.error) throw new Error(`Impossible de charger la vente : ${venteResult.error.message}`);
      if (lignesResult.error) throw new Error(`Impossible de charger les médicaments de la facture : ${lignesResult.error.message}`);
      if (!lignesResult.data?.length) throw new Error('La vente existe, mais aucune ligne de médicament n’a été retrouvée.');
      setLastSale(venteResult.data as Vente);
      setLastSaleLines(lignesResult.data as LigneFacture[]);
      setPrintPending(imprimer);
    } catch (err) {
      setPrintPending(false);
      setError(err instanceof Error ? err.message : 'Impossible de préparer la facture.');
    } finally { setInvoiceLoading(false); }
  }

  useEffect(() => {
    if (!printPending || !lastSale || lastSaleLines.length === 0) return;
    const timer = window.setTimeout(() => { window.print(); setPrintPending(false); }, 500);
    return () => window.clearTimeout(timer);
  }, [printPending, lastSale, lastSaleLines]);

  async function enregistrer() {
    setError(''); setSuccess('');
    if (!panier.length) { setError('Ajoutez au moins un médicament.'); return; }
    if (!Number.isFinite(remiseNum) || remiseNum > sousTotal) { setError('La remise ne peut pas dépasser le sous-total.'); return; }
    if (!Number.isFinite(montantPaye) || montantPaye > total) { setError('Le montant payé dépasse le total.'); return; }
    for (const l of panier) {
      const m = medicaments.find((x) => x.id === l.medicament_id);
      if (!m || l.quantite > m.stock_actuel) { setError(`Stock insuffisant pour ${l.nom}. Actualisez les données.`); return; }
    }
    setSaving(true);
    try {
      const { data, error: rpcError } = await supabase.rpc('pharmacie_enregistrer_vente', {
        p_establishment_id: establishmentId,
        p_client_nom: client,
        p_client_telephone: telephone,
        p_mode_paiement: mode,
        p_devise: devise,
        p_remise: remiseNum,
        p_montant_paye: montantPaye,
        p_notes: notes,
        p_lignes: panier.map((l) => ({ medicament_id: l.medicament_id, quantite: l.quantite, prix_unitaire: l.prix_unitaire, remise: 0 })),
      });
      if (rpcError) { setError(`Vente non enregistrée : ${rpcError.message}`); return; }
      if (!data) { setError('La vente ne retourne aucun identifiant. Vérifie la fonction SQL.'); return; }
      const venteId = String(data);
      setPanier([]); setClient(''); setTelephone(''); setRemise('0'); setPaye(''); setNotes('');
      setSuccess('Vente enregistrée. Préparation de la facture pour impression…');
      await load();
      await chargerFacture(venteId, true);
    } catch (err) {
      setError(err instanceof Error ? `Erreur pendant l’enregistrement : ${err.message}` : 'Une erreur est survenue pendant l’enregistrement.');
    } finally { setSaving(false); }
  }

  function imprimerVente(v: Vente) { void chargerFacture(v.id, true); }

  const couleur = etablissement?.couleur_primaire || '#8f1d1d';
  const couleurTexte = etablissement?.couleur_texte || '#111111';
  const emailAffiche = etablissement?.email_facture || etablissement?.email;

  return (
    <div style={styles.page}>
      <div className="pharmacie-print-hide" style={styles.heading}>
        <div>
          <h2 style={styles.title}>Ventes et factures — Pharmacie</h2>
          <div style={styles.muted}>Scan de codes-barres • Vente multi-médicaments • Lots non périmés • Facturation et traçabilité du stock</div>
        </div>
        <button type="button" style={styles.secondary} onClick={() => void load()} disabled={loading}>↻ Actualiser</button>
      </div>

      {error && <div className="pharmacie-print-hide" role="alert" style={{ ...styles.panel, borderColor: '#fecaca', color: '#991b1b', background: '#fff7f7' }}>{error}</div>}
      {success && <div className="pharmacie-print-hide" role="status" style={{ ...styles.panel, borderColor: '#bbf7d0', color: '#166534', background: '#f0fdf4' }}>{success}</div>}
      {invoiceLoading && <div className="pharmacie-print-hide" style={styles.panel}>Préparation de la facture…</div>}

      <div className="pharmacie-print-hide" style={{ ...styles.panel }}>
        <div style={styles.fields}>
          <label style={styles.label}>Format de facture
            <select style={styles.input} value={formatFacture} onChange={(e) => setFormatFacture(e.target.value)}>
              <option value="A4">A4 — 210 × 297 mm</option>
              <option value="A5">A5 — 148 × 210 mm</option>
              <option value="THERMIQUE_80">Thermique — 80 mm</option>
              <option value="THERMIQUE_58">Thermique — 58 mm</option>
              <option value="PERSONNALISE">Personnalisé</option>
            </select>
          </label>
          {formatFacture === 'PERSONNALISE' && <>
            <label style={styles.label}>Largeur (mm)<input style={styles.input} type="number" min="40" max="500" value={largeurPersonnalisee} onChange={(e) => setLargeurPersonnalisee(e.target.value)} /></label>
            <label style={styles.label}>Hauteur (mm)<input style={styles.input} type="number" min="60" max="1000" value={hauteurPersonnalisee} onChange={(e) => setHauteurPersonnalisee(e.target.value)} /></label>
          </>}
          <div style={{ display: 'flex', alignItems: 'end' }}>
            <span style={styles.muted}>Le format sélectionné sera appliqué lors de l’impression.</span>
          </div>
        </div>
      </div>

      <div className="pharmacie-print-hide" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 16 }}>
        <section style={styles.panel}>
          <h3 style={{ marginTop: 0 }}>1. Rechercher ou scanner un médicament</h3>
          <div style={{ display: 'grid', gap: 10, marginBottom: 14 }}>
            <label style={styles.label}>Code-barres — lecteur USB ou saisie manuelle
              <input ref={scanInputRef} style={styles.input} value={scanCode} onChange={(e) => setScanCode(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); rechercherCodeBarres(scanCode); } }} placeholder="Scanner puis appuyer sur Entrée" autoComplete="off" />
            </label>
            <button type="button" style={styles.button} onClick={() => void demarrerScanner()} disabled={scannerOpen || loading}>Ouvrir la caméra et scanner</button>
            {scannerOpen && <div style={styles.panel}><p style={{ marginTop: 0 }}>Place le code-barres devant la caméra.</p><div id="pharmacie-barcode-reader" style={{ width: '100%' }} /><button type="button" style={{ ...styles.secondary, marginTop: 10 }} onClick={() => void arreterScanner()}>Arrêter le scanner</button></div>}
            {scannerError && <div role="alert" style={{ color: '#991b1b', fontSize: 13 }}>{scannerError}</div>}
          </div>
          <label style={styles.label}>Recherche par nom, code ou principe actif
            <input style={styles.input} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ex. paracétamol…" />
          </label>
          <div style={{ ...styles.tableWrap, marginTop: 12, maxHeight: 360, overflowY: 'auto' }}>
            <table style={styles.table}><thead><tr><th style={styles.th}>Médicament</th><th style={styles.th}>Stock</th><th style={styles.th}>Prix</th><th style={styles.th}>Action</th></tr></thead>
              <tbody>{resultats.map((m) => <tr key={m.id}>
                <td style={styles.td}><strong>{m.nom}</strong><div style={styles.muted}>{[m.code, m.dosage, m.forme].filter(Boolean).join(' • ')}</div></td>
                <td style={styles.td}>{m.stock_actuel}</td><td style={styles.td}>{money(Number(m.prix_vente), devise)}</td>
                <td style={styles.td}><button type="button" style={styles.secondary} disabled={m.stock_actuel < 1} onClick={() => ajouter(m)}>Ajouter</button></td>
              </tr>)}{!resultats.length && <tr><td style={styles.td} colSpan={4}>{loading ? 'Chargement…' : 'Aucun médicament trouvé.'}</td></tr>}</tbody>
            </table>
          </div>
        </section>

        <section style={styles.panel}>
          <h3 style={{ marginTop: 0 }}>2. Panier et paiement</h3>
          {!panier.length ? <p style={styles.muted}>Aucun médicament dans la vente.</p> : <div style={styles.tableWrap}>
            <table style={styles.table}><thead><tr><th style={styles.th}>Médicament</th><th style={styles.th}>Qté</th><th style={styles.th}>Prix</th><th style={styles.th}>Total</th><th style={styles.th}>Action</th></tr></thead>
              <tbody>{panier.map((l) => <tr key={l.medicament_id}>
                <td style={styles.td}>{l.nom}</td><td style={styles.td}><input aria-label={`Quantité ${l.nom}`} type="number" min={1} max={medicaments.find((m) => m.id === l.medicament_id)?.stock_actuel || 1} value={l.quantite} onChange={(e) => modifierQuantite(l.medicament_id, Number(e.target.value))} style={{ ...styles.input, width: 72 }} /></td>
                <td style={styles.td}>{money(l.prix_unitaire, devise)}</td><td style={styles.td}>{money(l.quantite * l.prix_unitaire, devise)}</td>
                <td style={styles.td}><button type="button" style={styles.secondary} onClick={() => setPanier((old) => old.filter((x) => x.medicament_id !== l.medicament_id))}>Retirer</button></td>
              </tr>)}</tbody>
            </table>
          </div>}
          <div style={{ ...styles.fields, marginTop: 14 }}>
            <label style={styles.label}>Nom du client<input style={styles.input} value={client} onChange={(e) => setClient(e.target.value)} placeholder="Client (facultatif)" /></label>
            <label style={styles.label}>Téléphone<input style={styles.input} value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="+243…" /></label>
            <label style={styles.label}>Devise<select style={styles.input} value={devise} onChange={(e) => setDevise(e.target.value)}><option value="CDF">CDF</option><option value="USD">USD</option></select></label>
            <label style={styles.label}>Mode de paiement<select style={styles.input} value={mode} onChange={(e) => { setMode(e.target.value); if (e.target.value === 'CREDIT') setPaye('0'); else if (paye === '0') setPaye(''); }}><option value="ESPECES">Espèces</option><option value="MOBILE_MONEY">Mobile Money</option><option value="BANQUE">Banque</option><option value="CREDIT">Crédit client</option><option value="AUTRE">Autre</option></select></label>
            <label style={styles.label}>Remise générale ({devise})<input style={styles.input} type="number" min="0" step="0.01" value={remise} onChange={(e) => setRemise(e.target.value)} /></label>
            <label style={styles.label}>Montant payé ({devise})<input style={styles.input} type="number" min="0" step="0.01" value={paye} onChange={(e) => setPaye(e.target.value)} placeholder={mode === 'CREDIT' ? '0' : String(total)} /></label>
            <label style={{ ...styles.label, gridColumn: '1 / -1' }}>Notes<textarea style={styles.input} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
          </div>
          <div style={{ display: 'grid', gap: 7, marginTop: 14, borderTop: '1px solid #eee', paddingTop: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Sous-total</span><strong>{money(sousTotal, devise)}</strong></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Remise</span><strong>− {money(remiseNum, devise)}</strong></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 19 }}><strong>Total à payer</strong><strong>{money(total, devise)}</strong></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Montant payé</span><strong>{money(montantPaye, devise)}</strong></div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Reste à payer</span><strong>{money(Math.max(0, total - montantPaye), devise)}</strong></div>
            <button type="button" style={{ ...styles.button, marginTop: 8 }} disabled={saving || loading || !panier.length} onClick={() => void enregistrer()}>{saving ? 'Enregistrement…' : 'Enregistrer la vente et imprimer'}</button>
          </div>
        </section>
      </div>

      <section className="pharmacie-print-hide" style={styles.panel}>
        <h3 style={{ marginTop: 0 }}>Dernières ventes</h3>
        <div style={styles.tableWrap}><table style={styles.table}><thead><tr><th style={styles.th}>Facture</th><th style={styles.th}>Date</th><th style={styles.th}>Client</th><th style={styles.th}>Total</th><th style={styles.th}>Payé</th><th style={styles.th}>Reste</th><th style={styles.th}>Statut</th><th style={styles.th}>Action</th></tr></thead>
          <tbody>{ventes.map((v) => <tr key={v.id}>
            <td style={styles.td}><strong>{v.numero_facture}</strong></td><td style={styles.td}>{new Date(v.created_at).toLocaleString('fr-FR')}</td><td style={styles.td}>{v.client_nom || 'Client comptant'}</td><td style={styles.td}>{money(Number(v.total), v.devise)}</td><td style={styles.td}>{money(Number(v.montant_paye), v.devise)}</td><td style={styles.td}>{money(Number(v.montant_restant), v.devise)}</td><td style={styles.td}>{v.statut_paiement}</td>
            <td style={styles.td}><button type="button" style={styles.secondary} disabled={invoiceLoading} onClick={() => imprimerVente(v)}>{invoiceLoading ? 'Chargement…' : 'Imprimer'}</button></td>
          </tr>)}{!ventes.length && <tr><td style={styles.td} colSpan={8}>{loading ? 'Chargement…' : 'Aucune vente enregistrée.'}</td></tr>}</tbody>
        </table></div>
      </section>

      {lastSale && <div className="pharmacie-print-only" style={{ color: couleurTexte }}>
        <header className="pharmacie-facture-entete">
          {etablissement?.logo_url && <img src={etablissement.logo_url} alt="Logo de la pharmacie" className="pharmacie-logo" />}
          <h1 style={{ color: couleur, margin: 0 }}>{etablissement?.nom || 'JM PHARMA'}</h1>
          <div>{etablissement?.type_activite || 'PHARMACIE'}</div>
          {etablissement?.adresse && <div>{etablissement.adresse}</div>}
          {etablissement?.ville && <div>{etablissement.ville}</div>}
          {etablissement?.telephone && <div>Tél. : {etablissement.telephone}</div>}
          {emailAffiche && <div>E-mail : {emailAffiche}</div>}
          {etablissement?.rccm && <div>RCCM : {etablissement.rccm}</div>}
          {etablissement?.nif && <div>NIF : {etablissement.nif}</div>}
          <h2>FACTURE DE VENTE</h2>
          <div className="pharmacie-numero">N° {lastSale.numero_facture}</div>
        </header>

        <div className="pharmacie-facture-infos">
          <div><p><strong>Date :</strong> {new Date(lastSale.created_at).toLocaleString('fr-FR')}</p><p><strong>Client :</strong> {lastSale.client_nom || 'Client comptant'}</p><p><strong>Téléphone :</strong> {lastSale.client_telephone || '—'}</p></div>
          <div><p><strong>Mode de paiement :</strong> {lastSale.mode_paiement}</p><p><strong>Devise :</strong> {lastSale.devise}</p><p><strong>Statut :</strong> {lastSale.statut_paiement}</p></div>
        </div>

        <table className="pharmacie-facture-table">
          <thead><tr><th>Médicament</th><th>Lot</th><th>Qté</th><th>Prix unit.</th><th>Remise</th><th>Total</th></tr></thead>
          <tbody>{lastSaleLines.map((ligne) => <tr key={ligne.id}><td>{ligne.medicament_nom}</td><td>{ligne.numero_lot || '—'}</td><td>{ligne.quantite}</td><td>{money(Number(ligne.prix_unitaire), lastSale.devise)}</td><td>{money(Number(ligne.remise), lastSale.devise)}</td><td>{money(Number(ligne.total_ligne), lastSale.devise)}</td></tr>)}</tbody>
        </table>

        <div className="pharmacie-facture-totaux">
          <p><span>Sous-total</span><strong>{money(Number(lastSale.sous_total), lastSale.devise)}</strong></p>
          <p><span>Remise générale</span><strong>{money(Number(lastSale.remise), lastSale.devise)}</strong></p>
          <p className="pharmacie-facture-total"><span>TOTAL À PAYER</span><strong>{money(Number(lastSale.total), lastSale.devise)}</strong></p>
          <p><span>Montant payé</span><strong>{money(Number(lastSale.montant_paye), lastSale.devise)}</strong></p>
          <p><span>Reste à payer</span><strong>{money(Number(lastSale.montant_restant), lastSale.devise)}</strong></p>
        </div>
        {lastSale.notes && <p className="pharmacie-notes"><strong>Notes :</strong> {lastSale.notes}</p>}
        <footer className="pharmacie-facture-footer">
          <p>{etablissement?.pied_facture || 'Merci pour votre confiance !'}</p>
          <p>Document généré par {etablissement?.nom || 'JM PHARMA'}</p>
          <p>Développé par JM DIGITAL</p>
        </footer>
      </div>}

      <style>{`
        .pharmacie-print-only { display: none; }
        @page { size: ${dimensionsFacture.largeur}mm ${dimensionsFacture.hauteur}mm; margin: 3mm; }
        @media print {
          html, body { margin: 0 !important; padding: 0 !important; }
          body * { visibility: hidden !important; }
          .pharmacie-print-only, .pharmacie-print-only * { visibility: visible !important; }
          .pharmacie-print-only {
            display: block !important; position: absolute; left: 0; top: 0;
            width: 100%; max-width: 100%; box-sizing: border-box; padding: 2mm;
            color: #111; background: #fff; font-family: Arial, sans-serif; font-size: 10px;
            overflow-wrap: anywhere;
          }
          .pharmacie-print-hide { display: none !important; }
          .pharmacie-facture-entete { text-align: center; margin-bottom: 5mm; }
          .pharmacie-facture-entete h1 { font-size: 20px; overflow-wrap: anywhere; }
          .pharmacie-facture-entete h2 { font-size: 14px; margin: 10px 0 3px; }
          .pharmacie-logo { display: block; max-width: 24mm; max-height: 18mm; object-fit: contain; margin: 0 auto 2mm; }
          .pharmacie-numero { font-weight: bold; }
          .pharmacie-facture-infos { display: flex; justify-content: space-between; gap: 4mm; flex-wrap: wrap; margin-bottom: 4mm; }
          .pharmacie-facture-infos > div { min-width: 0; flex: 1; }
          .pharmacie-facture-infos p { margin: 2px 0; }
          .pharmacie-facture-table { width: 100%; table-layout: fixed; border-collapse: collapse; font-size: ${formatFacture.startsWith('THERMIQUE') ? '7px' : '9px'}; }
          .pharmacie-facture-table th, .pharmacie-facture-table td { border: 1px solid #999; padding: 3px 2px; text-align: left; overflow-wrap: anywhere; word-break: break-word; }
          .pharmacie-facture-table th { background: #f3e6e6 !important; color: #111 !important; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          .pharmacie-facture-totaux { width: ${formatFacture.startsWith('THERMIQUE') ? '100%' : '60%'}; max-width: 100%; box-sizing: border-box; margin: 4mm 0 0 auto; }
          .pharmacie-facture-totaux p { display: flex; justify-content: space-between; gap: 3mm; margin: 2mm 0; }
          .pharmacie-facture-total { padding: 2mm 0; border-top: 2px solid ${couleur}; border-bottom: 2px solid ${couleur}; font-size: 13px; color: ${couleur} !important; }
          .pharmacie-notes { overflow-wrap: anywhere; }
          .pharmacie-facture-footer { margin-top: 8mm; padding-top: 3mm; border-top: 1px solid #ccc; text-align: center; }
          .pharmacie-facture-footer p { margin: 2px 0; }
          ${formatFacture.startsWith('THERMIQUE') ? '.pharmacie-facture-table th:nth-child(2), .pharmacie-facture-table td:nth-child(2) { display: none; } .pharmacie-facture-table th:nth-child(5), .pharmacie-facture-table td:nth-child(5) { display: none; }' : ''}
        }
      `}</style>
    </div>
  );
}
