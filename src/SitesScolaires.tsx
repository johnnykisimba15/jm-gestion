
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "./lib/supabaseClient";

type SiteScolaire = {
  id: string;
  establishment_id: string;
  nom: string;
  code: string;
  prefixe_matricule: string;
  adresse: string | null;
  telephone: string | null;
  est_principal: boolean;
  actif: boolean;
  created_at: string;
};

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

const initialForm = {
  nom: "",
  code: "",
  prefixe_matricule: "",
  adresse: "",
  telephone: "",
  est_principal: false,
};

export default function SitesScolaires({
  establishmentId,
  onBack,
}: Props) {
  const [sites, setSites] = useState<SiteScolaire[]>([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadSites = async () => {
    if (!establishmentId) return;

    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("sites_scolaires")
      .select("*")
      .eq("establishment_id", establishmentId)
      .order("est_principal", { ascending: false })
      .order("nom");

    if (error) {
      setError(error.message);
    } else {
      setSites((data || []) as SiteScolaire[]);
    }

    setLoading(false);
  };

  useEffect(() => {
    loadSites();
  }, [establishmentId]);

  const openNewForm = () => {
    setEditingId(null);
    setForm(initialForm);
    setMessage("");
    setError("");
    setShowForm(true);
  };

  const openEditForm = (site: SiteScolaire) => {
    setEditingId(site.id);
    setForm({
      nom: site.nom,
      code: site.code,
      prefixe_matricule: site.prefixe_matricule,
      adresse: site.adresse || "",
      telephone: site.telephone || "",
      est_principal: site.est_principal,
    });
    setMessage("");
    setError("");
    setShowForm(true);
  };

  const handleSave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!form.nom.trim() || !form.code.trim() ||
        !form.prefixe_matricule.trim()) {
      setError("Le nom, le code et le préfixe sont obligatoires.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    const payload = {
      nom: form.nom.trim(),
      code: form.code.trim().toUpperCase(),
      prefixe_matricule: form.prefixe_matricule.trim().toUpperCase(),
      adresse: form.adresse.trim() || null,
      telephone: form.telephone.trim() || null,
      updated_at: new Date().toISOString(),
    };

    try {
      if (editingId) {
        const { error: updateError } = await supabase
          .from("sites_scolaires")
          .update(payload)
          .eq("id", editingId)
          .eq("establishment_id", establishmentId);

        if (updateError) throw updateError;

        if (form.est_principal) {
          const { error: otherError } = await supabase
            .from("sites_scolaires")
            .update({ est_principal: false })
            .eq("establishment_id", establishmentId)
            .neq("id", editingId);

          if (otherError) throw otherError;

          const { error: principalError } = await supabase
            .from("sites_scolaires")
            .update({ est_principal: true })
            .eq("id", editingId)
            .eq("establishment_id", establishmentId);

          if (principalError) throw principalError;
        }
      } else {
        const { data, error: insertError } = await supabase
          .from("sites_scolaires")
          .insert({
            establishment_id: establishmentId,
            ...payload,
            est_principal: false,
            actif: true,
          })
          .select("id")
          .single();

        if (insertError) throw insertError;

        if (form.est_principal && data) {
          const { error: otherError } = await supabase
            .from("sites_scolaires")
            .update({ est_principal: false })
            .eq("establishment_id", establishmentId)
            .neq("id", data.id);

          if (otherError) throw otherError;

          const { error: principalError } = await supabase
            .from("sites_scolaires")
            .update({ est_principal: true })
            .eq("id", data.id)
            .eq("establishment_id", establishmentId);

          if (principalError) throw principalError;
        }
      }

      setShowForm(false);
      setForm(initialForm);
      setEditingId(null);
      setMessage("Site enregistré avec succès.");
      await loadSites();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Une erreur est survenue pendant l'enregistrement."
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (site: SiteScolaire) => {
    const nouveauStatut = !site.actif;

    const { error } = await supabase
      .from("sites_scolaires")
      .update({
        actif: nouveauStatut,
        updated_at: new Date().toISOString(),
      })
      .eq("id", site.id)
      .eq("establishment_id", establishmentId);

    if (error) {
      setError(error.message);
      return;
    }

    setMessage(
      nouveauStatut
        ? "Site réactivé."
        : "Site désactivé. Ses anciennes inscriptions sont conservées."
    );

    await loadSites();
  };

  const principal = sites.find((site) => site.est_principal);

  return (
    <div className="sites-scolaires">
      <style>{`
        .sites-scolaires {
          color: #202124;
          padding: 24px;
          background: #f7f7f8;
          min-height: 100%;
        }
        .sites-scolaires * { box-sizing: border-box; }
        .sites-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          flex-wrap: wrap;
          margin-bottom: 24px;
        }
        .sites-header h2 { margin: 0 0 6px; font-size: 24px; }
        .sites-header p { margin: 0; color: #777; }
        .sites-btn {
          border: 0;
          border-radius: 8px;
          padding: 11px 16px;
          cursor: pointer;
          font-weight: 600;
        }
        .sites-primary { background: #8f1d1d; color: white; }
        .sites-secondary { background: #eee; color: #333; }
        .sites-card {
          background: white;
          border: 1px solid #eee;
          border-radius: 12px;
          padding: 20px;
          margin-bottom: 18px;
        }
        .sites-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
          gap: 16px;
        }
        .sites-field { display: flex; flex-direction: column; gap: 7px; }
        .sites-field label { font-size: 13px; font-weight: 600; }
        .sites-field input {
          width: 100%;
          border: 1px solid #ddd;
          border-radius: 8px;
          padding: 11px;
          font: inherit;
        }
        .sites-table-wrap { overflow-x: auto; }
        .sites-table { width: 100%; border-collapse: collapse; min-width: 700px; }
        .sites-table th, .sites-table td {
          text-align: left;
          padding: 13px 10px;
          border-bottom: 1px solid #eee;
          font-size: 13px;
        }
        .sites-table th { background: #fafafa; color: #666; }
        .sites-tag {
          display: inline-block;
          padding: 5px 9px;
          border-radius: 20px;
          background: #f4e2e2;
          color: #8f1d1d;
          font-size: 11px;
          font-weight: 700;
        }
        .sites-success { color: #167344; margin: 12px 0; }
        .sites-error { color: #b42318; margin: 12px 0; }
        .sites-actions { display: flex; gap: 8px; flex-wrap: wrap; }
        @media(max-width: 600px) {
          .sites-scolaires { padding: 14px; }
        }
      `}</style>

      <div className="sites-header">
        <div>
          <h2>Gestion des sites scolaires</h2>
          <p>Gérez le siège principal et les annexes de votre établissement.</p>
        </div>
        <div className="sites-actions">
          {onBack && (
            <button className="sites-btn sites-secondary" onClick={onBack}>
              Retour
            </button>
          )}
          <button className="sites-btn sites-primary" onClick={openNewForm}>
            + Nouveau site
          </button>
        </div>
      </div>

      {message && <p className="sites-success">{message}</p>}
      {error && <p className="sites-error">{error}</p>}

      <div className="sites-card">
        <strong>Siège principal</strong>
        <p>
          {principal
            ? `${principal.nom} — ${principal.prefixe_matricule}`
            : "Aucun siège principal n'a encore été défini."}
        </p>
      </div>

      {showForm && (
        <form className="sites-card" onSubmit={handleSave}>
          <h3>{editingId ? "Modifier le site" : "Créer un site scolaire"}</h3>

          <div className="sites-grid">
            <div className="sites-field">
              <label>Nom du site *</label>
              <input
                value={form.nom}
                onChange={(e) => setForm({ ...form, nom: e.target.value })}
                placeholder="Ex. Siège principal"
                required
              />
            </div>

            <div className="sites-field">
              <label>Code du site *</label>
              <input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="Ex. PRI196"
                required
              />
            </div>

            <div className="sites-field">
              <label>Préfixe du matricule *</label>
              <input
                value={form.prefixe_matricule}
                onChange={(e) =>
                  setForm({ ...form, prefixe_matricule: e.target.value })
                }
                placeholder="Ex. ECOLE-PRI196"
                required
              />
            </div>

            <div className="sites-field">
              <label>Téléphone</label>
              <input
                value={form.telephone}
                onChange={(e) =>
                  setForm({ ...form, telephone: e.target.value })
                }
              />
            </div>

            <div className="sites-field">
              <label>Adresse</label>
              <input
                value={form.adresse}
                onChange={(e) =>
                  setForm({ ...form, adresse: e.target.value })
                }
              />
            </div>
          </div>

          <p>
            <label>
              <input
                type="checkbox"
                checked={form.est_principal}
                onChange={(e) =>
                  setForm({ ...form, est_principal: e.target.checked })
                }
              />{" "}
              Définir comme siège principal
            </label>
          </p>

          <div className="sites-actions">
            <button
              className="sites-btn sites-primary"
              type="submit"
              disabled={saving}
            >
              {saving ? "Enregistrement..." : "Enregistrer le site"}
            </button>
            <button
              className="sites-btn sites-secondary"
              type="button"
              onClick={() => setShowForm(false)}
            >
              Annuler
            </button>
          </div>
        </form>
      )}

      <div className="sites-card">
        <h3>Liste des sites ({sites.length})</h3>

        {loading ? (
          <p>Chargement des sites...</p>
        ) : sites.length === 0 ? (
          <p>Aucun site créé pour le moment. Cliquez sur « Nouveau site ».</p>
        ) : (
          <div className="sites-table-wrap">
            <table className="sites-table">
              <thead>
                <tr>
                  <th>Site</th>
                  <th>Code</th>
                  <th>Préfixe</th>
                  <th>Rôle</th>
                  <th>Statut</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sites.map((site) => (
                  <tr key={site.id}>
                    <td>{site.nom}</td>
                    <td>{site.code}</td>
                    <td>{site.prefixe_matricule}</td>
                    <td>
                      {site.est_principal ? (
                        <span className="sites-tag">Siège principal</span>
                      ) : (
                        "Annexe"
                      )}
                    </td>
                    <td>{site.actif ? "Actif" : "Inactif"}</td>
                    <td>
                      <div className="sites-actions">
                        <button
                          className="sites-btn sites-secondary"
                          onClick={() => openEditForm(site)}
                        >
                          Modifier
                        </button>
                        <button
                          className="sites-btn sites-secondary"
                          onClick={() => toggleActive(site)}
                        >
                          {site.actif ? "Désactiver" : "Réactiver"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
