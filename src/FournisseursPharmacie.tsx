import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { supabase } from './lib/supabaseClient';

type Fournisseur = { id: string; nom: string; contact_nom: string | null; telephone: string | null; email: string | null; adresse: string | null; numero_identification: string | null; actif: boolean };
type Medicament = { id: string; nom: string; code: string | null; prix_achat: number; prix_vente: number; stock_actuel: number; actif: boolean };
type Achat = { id: string; numero_achat: string; numero_facture_fournisseur: string | null; date_achat: string; devise: string; montant_total: number; montant_paye: number; statut: string; pharmacie_fournisseurs?: { nom: string } | null };
type LigneForm = { medicament_id: string; numero_lot: string; quantite: string; prix_achat_unitaire: string; date_fabrication: string; date_peremption: string };
const emptyLine = (): LigneForm => ({ medicament_id: '', numero_lot: '', quantite: '1', prix_achat_unitaire: '', date_fabrication: '', date_peremption: '' });
const money = (n: number, devise = 'CDF') => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: devise, maximumFractionDigits: 2 }).format(Number(n || 0));
const today = () => new Date().toISOString().slice(0, 10);

export default function FournisseursAchatsPharmacie({ establishmentId }: { establishmentId: string }) {
  const [tab, setTab] = useState<'fournisseurs' | 'achats'>('fournisseurs');
  const [fournisseurs, setFournisseurs] = useState<Fournisseur[]>([]);
  const [medicaments, setMedicaments] = useState<Medicament[]>([]);
  const [achats, setAchats] = useState<Achat[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [f, setF] = useState({ nom: '', contact_nom: '', telephone: '', email: '', adresse: '', numero_identification: '' });
  const [achat, setAchat] = useState({ fournisseur_id: '', numero_achat: '', numero_facture_fournisseur: '', date_achat: today(), devise: 'CDF', montant_paye: '0', notes: '' });
  const [lignes, setLignes] = useState<LigneForm[]>([emptyLine()]);

  const load = useCallback(async () => {
    if (!establishmentId) { setError("L'identifiant de l'établissement est manquant."); setLoading(false); return; }
    setLoading(true); setError('');
    try {
      const [fr, me, ac] = await Promise.all([
        supabase.from('pharmacie_fournisseurs').select('*').eq('establishment_id', establishmentId).order('nom'),
        supabase.from('pharmacie_medicaments').select('id,nom,code,prix_achat,prix_vente,stock_actuel,actif').eq('establishment_id', establishmentId).eq('actif', true).order('nom'),
        supabase.from('pharmacie_achats').select('id,numero_achat,numero_facture_fournisseur,date_achat,devise,montant_total,montant_paye,statut,pharmacie_fournisseurs(nom)').eq('establishment_id', establishmentId).order('date_achat', { ascending: false }).limit(100),
      ]);
      if (fr.error) throw fr.error; if (me.error) throw me.error; if (ac.error) throw ac.error;
      setFournisseurs((fr.data || []) as Fournisseur[]); setMedicaments((me.data || []) as Medicament[]); setAchats((ac.data || []) as unknown as Achat[]);
    } catch (e: any) { setError(e?.message || 'Impossible de charger les fournisseurs et achats.'); }
    finally { setLoading(false); }
  }, [establishmentId]);
  useEffect(() => { void load(); }, [load]);

  const filteredFournisseurs = useMemo(() => fournisseurs.filter(x => `${x.nom} ${x.contact_nom || ''} ${x.telephone || ''}`.toLowerCase().includes(search.toLowerCase())), [fournisseurs, search]);
  const totalAchat = useMemo(() => lignes.reduce((sum, l) => sum + Math.max(0, Number(l.quantite || 0)) * Math.max(0, Number(l.prix_achat_unitaire || 0)), 0), [lignes]);
  const updateLine = (index: number, patch: Partial<LigneForm>) => setLignes(prev => prev.map((l, i) => i === index ? { ...l, ...patch } : l));
  const resetF = () => { setF({ nom: '', contact_nom: '', telephone: '', email: '', adresse: '', numero_identification: '' }); setEditingId(null); };

  async function saveFournisseur(e: FormEvent) {
    e.preventDefault(); setError(''); setSuccess('');
    if (!f.nom.trim()) { setError('Le nom du fournisseur est obligatoire.'); return; }
    setSaving(true);
    try {
      const payload = { ...f, nom: f.nom.trim(), establishment_id: establishmentId, updated_at: new Date().toISOString() };
      const result = editingId
        ? await supabase.from('pharmacie_fournisseurs').update(payload).eq('id', editingId).eq('establishment_id', establishmentId)
        : await supabase.from('pharmacie_fournisseurs').insert(payload);
      if (result.error) throw result.error;
      setSuccess(editingId ? 'Fournisseur modifié.' : 'Fournisseur ajouté.'); resetF(); await load();
    } catch (e: any) { setError(e?.message || 'Enregistrement du fournisseur impossible.'); }
    finally { setSaving(false); }
  }

  async function toggleFournisseur(x: Fournisseur) {
    if (!window.confirm(`${x.actif ? 'Désactiver' : 'Réactiver'} le fournisseur « ${x.nom} » ?`)) return;
    setError(''); setSuccess('');
    const { error: err } = await supabase.from('pharmacie_fournisseurs').update({ actif: !x.actif, updated_at: new Date().toISOString() }).eq('id', x.id).eq('establishment_id', establishmentId);
    if (err) setError(err.message); else { setSuccess('Statut du fournisseur mis à jour.'); await load(); }
  }

  async function saveAchat(e: FormEvent) {
    e.preventDefault(); setError(''); setSuccess('');
    if (!achat.fournisseur_id) { setError('Choisissez un fournisseur.'); return; }
    if (!achat.numero_achat.trim()) { setError('Le numéro d’achat est obligatoire.'); return; }
    if (!lignes.length || lignes.some(l => !l.medicament_id || !l.numero_lot.trim() || Number(l.quantite) <= 0 || Number(l.prix_achat_unitaire) < 0 || !l.date_peremption)) { setError('Complétez chaque ligne : médicament, lot, quantité, prix et date de péremption.'); return; }
    if (lignes.some(l => l.date_peremption < achat.date_achat || (l.date_fabrication && l.date_fabrication > l.date_peremption))) { setError('Vérifiez les dates de fabrication et de péremption. Aucun lot déjà périmé ne peut être réceptionné.'); return; }
    setSaving(true);
    try {
      const payload = lignes.map(l => ({ medicament_id: l.medicament_id, numero_lot: l.numero_lot.trim(), quantite: Number(l.quantite), prix_achat_unitaire: Number(l.prix_achat_unitaire), date_fabrication: l.date_fabrication || null, date_peremption: l.date_peremption }));
      const { error: err } = await supabase.rpc('pharmacie_enregistrer_achat', { p_establishment_id: establishmentId, p_fournisseur_id: achat.fournisseur_id, p_numero_achat: achat.numero_achat.trim(), p_numero_facture_fournisseur: achat.numero_facture_fournisseur.trim() || null, p_date_achat: achat.date_achat, p_devise: achat.devise, p_montant_paye: Number(achat.montant_paye || 0), p_notes: achat.notes.trim() || null, p_lignes: payload });
      if (err) throw err;
      setSuccess('Achat enregistré : les lots, les quantités en stock et les mouvements ont été mis à jour.');
      setAchat({ fournisseur_id: '', numero_achat: '', numero_facture_fournisseur: '', date_achat: today(), devise: 'CDF', montant_paye: '0', notes: '' }); setLignes([emptyLine()]); await load();
    } catch (e: any) { setError(e?.message || 'Impossible d’enregistrer cet achat.'); }
    finally { setSaving(false); }
  }

  const inputStyle: React.CSSProperties = { width: '100%', border: '1px solid #d1d5db', borderRadius: 8, padding: '10px 11px', background: '#fff', color: '#111827', boxSizing: 'border-box' };
  const labelStyle: React.CSSProperties = { display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 5, color: '#374151' };
  const cardStyle: React.CSSProperties = { background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, padding: 16, boxShadow: '0 2px 8px rgba(0,0,0,.04)' };
  const btn = (background = '#b91c1c'): React.CSSProperties => ({ border: 0, background, color: '#fff', borderRadius: 8, padding: '10px 14px', fontWeight: 700, cursor: 'pointer' });
  const field = (label: string, value: string, onChange: (v: string) => void, type = 'text', required = false) => <label style={{ display: 'block' }}><span style={labelStyle}>{label}{required ? ' *' : ''}</span><input style={inputStyle} type={type} value={value} required={required} onChange={e => onChange(e.target.value)} /></label>;

  return <div style={{ color: '#111827', display: 'grid', gap: 18 }}>
    <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
      <div><div style={{ color: '#b91c1c', fontSize: 12, fontWeight: 800, letterSpacing: 1 }}>PHARMACIE · APPROVISIONNEMENT</div><h2 style={{ margin: '4px 0', fontSize: 24 }}>Fournisseurs et achats</h2><p style={{ margin: 0, color: '#6b7280', fontSize: 14 }}>Gérez vos fournisseurs, réceptions, lots et factures d’achat.</p></div>
      <button style={btn('#111827')} onClick={() => void load()} type="button">↻ Actualiser</button>
    </header>
    {error && <div role="alert" style={{ background: '#fef2f2', color: '#991b1b', padding: 12, borderRadius: 8, border: '1px solid #fecaca' }}>{error}</div>}
    {success && <div role="status" style={{ background: '#f0fdf4', color: '#166534', padding: 12, borderRadius: 8, border: '1px solid #bbf7d0' }}>{success}</div>}
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button type="button" style={btn(tab === 'fournisseurs' ? '#b91c1c' : '#374151')} onClick={() => setTab('fournisseurs')}>Fournisseurs ({fournisseurs.length})</button><button type="button" style={btn(tab === 'achats' ? '#b91c1c' : '#374151')} onClick={() => setTab('achats')}>Achats et réceptions</button></div>
    {loading ? <div style={cardStyle}>Chargement des données…</div> : tab === 'fournisseurs' ? <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,340px),1fr))', gap: 16, alignItems: 'start' }}>
      <form style={{ ...cardStyle, display: 'grid', gap: 12 }} onSubmit={saveFournisseur}><h3 style={{ margin: 0 }}>{editingId ? 'Modifier le fournisseur' : 'Nouveau fournisseur'}</h3>
        {field('Nom du fournisseur / société', f.nom, v => setF({ ...f, nom: v }), 'text', true)}{field('Nom du contact', f.contact_nom, v => setF({ ...f, contact_nom: v }))}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 10 }}>{field('Téléphone', f.telephone, v => setF({ ...f, telephone: v }), 'tel')}{field('E-mail', f.email, v => setF({ ...f, email: v }), 'email')}</div>
        {field('Adresse', f.adresse, v => setF({ ...f, adresse: v }))}{field('N° identification (optionnel)', f.numero_identification, v => setF({ ...f, numero_identification: v }))}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button style={btn()} disabled={saving}>{saving ? 'Enregistrement…' : editingId ? 'Enregistrer les modifications' : 'Ajouter le fournisseur'}</button>{editingId && <button type="button" style={btn('#4b5563')} onClick={resetF}>Annuler</button>}</div>
      </form>
      <section style={{ ...cardStyle, minWidth: 0 }}><h3 style={{ marginTop: 0 }}>Liste des fournisseurs</h3><input style={inputStyle} placeholder="Rechercher un fournisseur…" value={search} onChange={e => setSearch(e.target.value)} /><div style={{ display: 'grid', gap: 10, marginTop: 12 }}>{filteredFournisseurs.map(x => <article key={x.id} style={{ border: '1px solid #e5e7eb', borderRadius: 10, padding: 12, opacity: x.actif ? 1 : .65 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'start' }}><div><strong>{x.nom}</strong><div style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>{x.contact_nom || 'Contact non précisé'}{x.telephone ? ` · ${x.telephone}` : ''}</div>{x.email && <div style={{ fontSize: 13, color: '#6b7280' }}>{x.email}</div>}<div style={{ fontSize: 12, color: x.actif ? '#166534' : '#991b1b', marginTop: 5 }}>{x.actif ? 'Actif' : 'Désactivé'}</div></div><div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><button type="button" style={{ ...btn('#374151'), padding: '6px 9px', fontSize: 12 }} onClick={() => { setEditingId(x.id); setF({ nom: x.nom, contact_nom: x.contact_nom || '', telephone: x.telephone || '', email: x.email || '', adresse: x.adresse || '', numero_identification: x.numero_identification || '' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Modifier</button><button type="button" style={{ ...btn(x.actif ? '#6b7280' : '#15803d'), padding: '6px 9px', fontSize: 12 }} onClick={() => void toggleFournisseur(x)}>{x.actif ? 'Désactiver' : 'Réactiver'}</button></div></div></article>)}{filteredFournisseurs.length === 0 && <p style={{ color: '#6b7280' }}>Aucun fournisseur trouvé.</p>}</div></section>
    </div> : <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,360px),1fr))', gap: 16, alignItems: 'start' }}>
      <form style={{ ...cardStyle, display: 'grid', gap: 12 }} onSubmit={saveAchat}><h3 style={{ margin: 0 }}>Enregistrer une réception d’achat</h3><p style={{ margin: 0, color: '#6b7280', fontSize: 13 }}>À la validation, le stock augmente automatiquement et chaque ligne crée un lot traçable.</p>
        <label><span style={labelStyle}>Fournisseur *</span><select style={inputStyle} required value={achat.fournisseur_id} onChange={e => setAchat({ ...achat, fournisseur_id: e.target.value })}><option value="">Choisir un fournisseur actif</option>{fournisseurs.filter(x => x.actif).map(x => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 10 }}>{field('N° achat *', achat.numero_achat, v => setAchat({ ...achat, numero_achat: v }), 'text', true)}{field('N° facture fournisseur', achat.numero_facture_fournisseur, v => setAchat({ ...achat, numero_facture_fournisseur: v }))}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 10 }}>{field('Date achat', achat.date_achat, v => setAchat({ ...achat, date_achat: v }), 'date', true)}<label><span style={labelStyle}>Devise</span><select style={inputStyle} value={achat.devise} onChange={e => setAchat({ ...achat, devise: e.target.value })}><option value="CDF">CDF</option><option value="USD">USD</option></select></label></div>
        <div style={{ display: 'grid', gap: 12 }}>{lignes.map((l, i) => <div key={i} style={{ border: '1px solid #e5e7eb', borderRadius: 10, padding: 12, display: 'grid', gap: 10 }}><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><strong>Ligne {i + 1}</strong>{lignes.length > 1 && <button type="button" style={{ ...btn('#6b7280'), padding: '5px 8px' }} onClick={() => setLignes(prev => prev.filter((_, j) => i !== j))}>Retirer</button>}</div>
          <label><span style={labelStyle}>Médicament *</span><select required style={inputStyle} value={l.medicament_id} onChange={e => { const m = medicaments.find(m => m.id === e.target.value); updateLine(i, { medicament_id: e.target.value, prix_achat_unitaire: m ? String(m.prix_achat ?? '') : '' }); }}><option value="">Choisir un médicament</option>{medicaments.map(m => <option key={m.id} value={m.id}>{m.nom}{m.code ? ` (${m.code})` : ''} — stock: {m.stock_actuel}</option>)}</select></label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', gap: 8 }}>{field('Numéro du lot *', l.numero_lot, v => updateLine(i, { numero_lot: v }), 'text', true)}{field('Quantité *', l.quantite, v => updateLine(i, { quantite: v }), 'number', true)}{field(`Prix unitaire (${achat.devise}) *`, l.prix_achat_unitaire, v => updateLine(i, { prix_achat_unitaire: v }), 'number', true)}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 8 }}>{field('Fabrication', l.date_fabrication, v => updateLine(i, { date_fabrication: v }), 'date')}{field('Péremption *', l.date_peremption, v => updateLine(i, { date_peremption: v }), 'date', true)}</div>
          <div style={{ textAlign: 'right', fontWeight: 700, fontSize: 13 }}>Sous-total : {money(Number(l.quantite || 0) * Number(l.prix_achat_unitaire || 0), achat.devise)}</div>
        </div>)}</div>
        <button type="button" style={btn('#374151')} onClick={() => setLignes(prev => [...prev, emptyLine()])}>+ Ajouter une ligne</button>
        <div style={{ background: '#f9fafb', borderRadius: 10, padding: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><strong>Total de l’achat</strong><strong>{money(totalAchat, achat.devise)}</strong></div>{field('Montant déjà payé', achat.montant_paye, v => setAchat({ ...achat, montant_paye: v }), 'number')}{field('Notes', achat.notes, v => setAchat({ ...achat, notes: v }))}<p style={{ fontSize: 12, color: '#6b7280', marginBottom: 0 }}>Le montant payé ne peut pas dépasser le total de l’achat.</p></div>
        <button style={btn()} disabled={saving || !fournisseurs.some(x => x.id === achat.fournisseur_id && x.actif) || medicaments.length === 0}>{saving ? 'Réception en cours…' : 'Valider l’achat et mettre le stock à jour'}</button>
      </form>
      <section style={{ ...cardStyle, minWidth: 0 }}><h3 style={{ marginTop: 0 }}>Historique des achats</h3><div style={{ display: 'grid', gap: 10 }}>{achats.map(a => <article key={a.id} style={{ border: '1px solid #e5e7eb', borderRadius: 10, padding: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}><strong>{a.numero_achat}</strong><span style={{ fontSize: 12, padding: '4px 7px', background: a.statut === 'PAYÉ' ? '#dcfce7' : '#fef3c7', borderRadius: 20 }}>{a.statut}</span></div><div style={{ fontSize: 13, color: '#6b7280', marginTop: 5 }}>{a.pharmacie_fournisseurs?.nom || 'Fournisseur'} · {a.date_achat}{a.numero_facture_fournisseur ? ` · Facture ${a.numero_facture_fournisseur}` : ''}</div><div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, gap: 8 }}><strong>{money(Number(a.montant_total), a.devise)}</strong><span style={{ fontSize: 13, color: '#6b7280' }}>Payé : {money(Number(a.montant_paye), a.devise)}</span></div></article>)}{achats.length === 0 && <p style={{ color: '#6b7280' }}>Aucun achat enregistré pour le moment.</p>}</div></section>
    </div>}
    <div style={{ fontSize: 12, color: '#6b7280' }}>Important : chaque achat validé augmente le stock une seule fois. N’enregistrez pas une seconde fois un stock déjà comptabilisé. Les lots et les mouvements historiques ne doivent pas être supprimés manuellement.</div>
  </div>;
}
