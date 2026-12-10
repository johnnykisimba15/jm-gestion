
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Props = {
  establishmentId: string;
  onBack?: () => void;
};

type Personnel = {
  id: string;
  establishment_id: string;
  nom: string;
  postnom: string | null;
  prenom: string | null;
  sexe: string | null;
  telephone: string | null;
  email: string | null;
  adresse: string | null;
  poste: string;
  date_embauche: string | null;
  salaire_base: number;
  devise: "CDF" | "USD";
  statut: string;
  observation: string | null;
  matricule: string | null;
  date_naissance: string | null;
  departement: string | null;
  type_personnel: string | null;
  created_at: string;
  updated_at: string;
};

type FormState = {
  nom: string;
  postnom: string;
  prenom: string;
  sexe: string;
  telephone: string;
  email: string;
  adresse: string;
  poste: string;
  date_embauche: string;
  salaire_base: string;
  devise: "CDF" | "USD";
  matricule: string;
  date_naissance: string;
  departement: string;
  type_personnel: string;
  observation: string;
};

const EMPTY_FORM: FormState = {
  nom: "",
  postnom: "",
  prenom: "",
  sexe: "",
  telephone: "",
  email: "",
  adresse: "",
  poste: "",
  date_embauche: "",
  salaire_base: "0",
  devise: "CDF",
  matricule: "",
  date_naissance: "",
  departement: "",
  type_personnel: "",
  observation: "",
};

const inputClass =
  "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-red-500 focus:ring-4 focus:ring-red-100";

const primaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-700 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-red-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 active:scale-[0.98]";

const labelClass = "mb-1.5 block text-sm font-semibold text-slate-700";

const formatMoney = (value: number, currency: string) =>
  `${Number(value || 0).toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  })} ${currency}`;

const fullName = (p: Personnel) =>
  [p.nom, p.postnom, p.prenom].filter(Boolean).join(" ");

const getInitials = (p: Personnel) =>
  [p.nom, p.prenom]
    .filter(Boolean)
    .map((part) => part?.charAt(0).toUpperCase() ?? "")
    .join("")
    .slice(0, 2);

export default function PersonnelTerrasse({
  establishmentId,
  onBack,
}: Props) {
  const [personnel, setPersonnel] = useState<Personnel[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("tous");
  const [departmentFilter, setDepartmentFilter] = useState("tous");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);

  const loadPersonnel = useCallback(async () => {
    if (!establishmentId) {
      setPersonnel([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { data, error: queryError } = await supabase
        .from("personnel")
        .select(
          "id, establishment_id, nom, postnom, prenom, sexe, telephone, email, adresse, poste, date_embauche, salaire_base, devise, statut, observation, matricule, date_naissance, departement, type_personnel, created_at, updated_at"
        )
        .eq("establishment_id", establishmentId)
        .order("nom", { ascending: true });

      if (queryError) throw queryError;

      setPersonnel((data || []) as Personnel[]);
    } catch (e: any) {
      setError(e?.message || "Impossible de charger le personnel.");
    } finally {
      setLoading(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void loadPersonnel();
  }, [loadPersonnel]);

  const departments = useMemo(
    () =>
      Array.from(
        new Set(
          personnel
            .map((p) => p.departement?.trim())
            .filter(Boolean) as string[]
        )
      ).sort((a, b) => a.localeCompare(b, "fr")),
    [personnel]
  );

  const filteredPersonnel = useMemo(() => {
    const q = search.trim().toLowerCase();

    return personnel.filter((p) => {
      const searchable = [
        fullName(p),
        p.poste,
        p.telephone || "",
        p.email || "",
        p.matricule || "",
        p.departement || "",
        p.type_personnel || "",
      ]
        .join(" ")
        .toLowerCase();

      if (q && !searchable.includes(q)) return false;
      if (statusFilter !== "tous" && p.statut !== statusFilter) return false;
      if (
        departmentFilter !== "tous" &&
        p.departement !== departmentFilter
      )
        return false;

      return true;
    });
  }, [personnel, search, statusFilter, departmentFilter]);

  const activeCount = personnel.filter(
    (p) => p.statut === "actif"
  ).length;

  const inactiveCount = personnel.length - activeCount;

  const setField = <K extends keyof FormState>(
    key: K,
    value: FormState[K]
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const openEdit = (p: Personnel) => {
    setEditingId(p.id);

    setForm({
      nom: p.nom || "",
      postnom: p.postnom || "",
      prenom: p.prenom || "",
      sexe: p.sexe || "",
      telephone: p.telephone || "",
      email: p.email || "",
      adresse: p.adresse || "",
      poste: p.poste || "",
      date_embauche: p.date_embauche || "",
      salaire_base: String(p.salaire_base ?? 0),
      devise: p.devise || "CDF",
      matricule: p.matricule || "",
      date_naissance: p.date_naissance || "",
      departement: p.departement || "",
      type_personnel: p.type_personnel || "",
      observation: p.observation || "",
    });

    setError("");
    setSuccess("");
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const savePersonnel = async (event: React.FormEvent) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const nom = form.nom.trim();
    const poste = form.poste.trim();
    const salary = Number(form.salaire_base);

    if (!nom || !poste) {
      setError("Le nom et le poste sont obligatoires.");
      return;
    }

    if (!Number.isFinite(salary) || salary < 0) {
      setError(
        "Le salaire de base doit être un nombre positif ou égal à zéro."
      );
      return;
    }

    const payload = {
      establishment_id: establishmentId,
      nom,
      postnom: form.postnom.trim() || null,
      prenom: form.prenom.trim() || null,
      sexe: form.sexe || null,
      telephone: form.telephone.trim() || null,
      email: form.email.trim() || null,
      adresse: form.adresse.trim() || null,
      poste,
      date_embauche: form.date_embauche || null,
      salaire_base: salary,
      devise: form.devise,
      matricule: form.matricule.trim() || null,
      date_naissance: form.date_naissance || null,
      departement: form.departement.trim() || null,
      type_personnel: form.type_personnel.trim() || null,
      observation: form.observation.trim() || null,
    };

    setSaving(true);

    try {
      const result = editingId
        ? await supabase
            .from("personnel")
            .update(payload)
            .eq("id", editingId)
            .eq("establishment_id", establishmentId)
        : await supabase
            .from("personnel")
            .insert({ ...payload, statut: "actif" });

      if (result.error) throw result.error;

      setSuccess(
        editingId
          ? "Les informations du membre du personnel ont été mises à jour."
          : "Le membre du personnel a été ajouté."
      );

      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);

      await loadPersonnel();
    } catch (e: any) {
      setError(
        e?.message || "L'enregistrement du personnel a échoué."
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (p: Personnel) => {
    const nextStatus =
      p.statut === "actif" ? "inactif" : "actif";

    const confirmation =
      nextStatus === "inactif"
        ? `Désactiver ${fullName(p)} ? Cette personne ne sera plus proposée pour les nouvelles ventes.`
        : `Réactiver ${fullName(p)} ?`;

    if (!window.confirm(confirmation)) return;

    setError("");
    setSuccess("");

    try {
      const { error: updateError } = await supabase
        .from("personnel")
        .update({ statut: nextStatus })
        .eq("id", p.id)
        .eq("establishment_id", establishmentId);

      if (updateError) throw updateError;

      setSuccess(
        nextStatus === "actif"
          ? "Personnel réactivé."
          : "Personnel désactivé."
      );

      await loadPersonnel();
    } catch (e: any) {
      setError(e?.message || "Impossible de modifier le statut.");
    }
  };

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("tous");
    setDepartmentFilter("tous");
  };

  return (
    <div className="min-h-screen min-w-0 overflow-x-hidden bg-slate-50 p-3 sm:p-5 lg:p-7">
      <div className="mx-auto w-full max-w-7xl space-y-5 sm:space-y-6">

        {/* EN-TÊTE */}
        <header className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="h-1.5 bg-red-700" />

          <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              {onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-lg font-bold text-slate-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                  aria-label="Retour"
                >
                  ←
                </button>
              )}

              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-red-700">
                    JM GESTION
                  </span>
                  <span className="text-xs font-semibold text-slate-400">
                    / TERRASSE
                  </span>
                </div>

                <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                  👥 Gestion du personnel
                </h1>

                <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
                  Gérez les membres de votre équipe, leurs fonctions et leurs rémunérations.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:flex">
              <button
                type="button"
                onClick={() => void loadPersonnel()}
                disabled={loading}
                className={secondaryButton}
              >
                <span className={loading ? "animate-spin" : ""}>↻</span>
                Actualiser
              </button>

              <button
                type="button"
                onClick={openCreate}
                className={primaryButton}
              >
                <span className="text-lg leading-none">＋</span>
                Ajouter
              </button>
            </div>
          </div>
        </header>

        {/* MESSAGES */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <span className="text-lg">⚠️</span>
            <div className="min-w-0 flex-1">{error}</div>
            <button
              type="button"
              onClick={() => setError("")}
              className="font-bold text-red-700"
              aria-label="Fermer"
            >
              ✕
            </button>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          >
            <span className="text-lg">✓</span>
            <div className="min-w-0 flex-1">{success}</div>
            <button
              type="button"
              onClick={() => setSuccess("")}
              className="font-bold text-green-700"
              aria-label="Fermer"
            >
              ✕
            </button>
          </div>
        )}

        {/* STATISTIQUES */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Effectif total
                </p>
                <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900">
                  {personnel.length}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Membres enregistrés
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-2xl">
                👥
              </div>
            </div>
            <div className="absolute bottom-0 left-0 h-1 w-full bg-red-700" />
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Personnel actif
                </p>
                <p className="mt-2 text-3xl font-extrabold tabular-nums text-green-700">
                  {activeCount}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Membres disponibles
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-green-50 text-2xl">
                ✓
              </div>
            </div>
            <div className="absolute bottom-0 left-0 h-1 w-full bg-green-600" />
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Personnel inactif
                </p>
                <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-700">
                  {inactiveCount}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Membres désactivés
                </p>
              </div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-2xl">
                ◷
              </div>
            </div>
            <div className="absolute bottom-0 left-0 h-1 w-full bg-slate-400" />
          </div>
        </section>

        {/* RECHERCHE ET FILTRES */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-bold text-slate-900">
                Recherche et filtres
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Retrouvez rapidement un membre du personnel.
              </p>
            </div>

            <button
              type="button"
              onClick={clearFilters}
              className="shrink-0 text-xs font-bold text-red-700 hover:text-red-900"
            >
              Réinitialiser
            </button>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            <div className="min-w-0">
              <label className={labelClass}>Recherche</label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                  ⌕
                </span>
                <input
                  className={`${inputClass} pl-9`}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Nom, poste, téléphone..."
                />
              </div>
            </div>

            <div className="min-w-0">
              <label className={labelClass}>Statut</label>
              <select
                className={inputClass}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="tous">Tous les statuts</option>
                <option value="actif">Actifs</option>
                <option value="inactif">Inactifs</option>
              </select>
            </div>

            <div className="min-w-0">
              <label className={labelClass}>Département</label>
              <select
                className={inputClass}
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
              >
                <option value="tous">Tous les départements</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1.5">
              {filteredPersonnel.length} résultat(s)
            </span>
            {search && (
              <span className="rounded-lg bg-red-50 px-2.5 py-1.5 text-red-700">
                Recherche : {search}
              </span>
            )}
          </div>
        </section>

        {/* LISTE DU PERSONNEL */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-2 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <h2 className="font-bold text-slate-900">
                Liste du personnel
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Membres associés à votre terrasse.
              </p>
            </div>

            <span className="w-fit rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700">
              {filteredPersonnel.length} membre(s)
            </span>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
              <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-200 border-t-red-700" />
              <p className="text-sm font-medium text-slate-500">
                Chargement du personnel...
              </p>
            </div>
          ) : filteredPersonnel.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-3xl">
                👥
              </div>

              <h3 className="mt-4 font-bold text-slate-800">
                Aucun membre trouvé
              </h3>

              <p className="mt-1 max-w-md text-sm leading-relaxed text-slate-500">
                {personnel.length === 0
                  ? "Ajoutez le personnel de la terrasse pour pouvoir l'associer aux ventes et aux services."
                  : "Aucun membre ne correspond à votre recherche ou aux filtres sélectionnés."}
              </p>

              {personnel.length === 0 ? (
                <button
                  type="button"
                  onClick={openCreate}
                  className={`${primaryButton} mt-5`}
                >
                  ＋ Ajouter le premier membre
                </button>
              ) : (
                <button
                  type="button"
                  onClick={clearFilters}
                  className={`${secondaryButton} mt-5`}
                >
                  Effacer les filtres
                </button>
              )}
            </div>
          ) : (
            <>
              {/* VERSION ORDINATEUR */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-4 font-bold">Membre</th>
                      <th className="px-4 py-4 font-bold">Poste</th>
                      <th className="px-4 py-4 font-bold">Téléphone</th>
                      <th className="px-4 py-4 font-bold">Département</th>
                      <th className="px-4 py-4 font-bold">Salaire de base</th>
                      <th className="px-4 py-4 font-bold">Statut</th>
                      <th className="px-5 py-4 text-right font-bold">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredPersonnel.map((p) => (
                      <tr
                        key={p.id}
                        className="transition hover:bg-red-50/30"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-sm font-extrabold text-red-700">
                              {getInitials(p) || "👤"}
                            </div>

                            <div className="min-w-0">
                              <p className="font-bold text-slate-900">
                                {fullName(p)}
                              </p>
                              {p.matricule && (
                                <p className="mt-0.5 text-xs text-slate-400">
                                  Matricule : {p.matricule}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4 font-medium text-slate-700">
                          {p.poste}
                        </td>

                        <td className="px-4 py-4 text-slate-600">
                          {p.telephone || "—"}
                        </td>

                        <td className="px-4 py-4 text-slate-600">
                          {p.departement || "—"}
                        </td>

                        <td className="whitespace-nowrap px-4 py-4 font-semibold text-slate-800">
                          {formatMoney(Number(p.salaire_base), p.devise)}
                        </td>

                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${
                              p.statut === "actif"
                                ? "bg-green-100 text-green-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            <span className="mr-1.5">●</span>
                            {p.statut === "actif" ? "Actif" : "Inactif"}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                            >
                              ✎ Modifier
                            </button>

                            <button
                              type="button"
                              onClick={() => void toggleStatus(p)}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                            >
                              {p.statut === "actif"
                                ? "Désactiver"
                                : "Réactiver"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* VERSION TABLETTE ET TÉLÉPHONE */}
              <div className="grid grid-cols-1 gap-3 p-3 sm:p-4 lg:hidden">
                {filteredPersonnel.map((p) => (
                  <article
                    key={p.id}
                    className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-red-200"
                  >
                    <div className="flex min-w-0 items-start gap-3 p-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-base font-extrabold text-red-700">
                        {getInitials(p) || "👤"}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="break-words font-bold text-slate-900">
                              {fullName(p)}
                            </h3>
                            <p className="mt-0.5 text-sm font-medium text-slate-600">
                              {p.poste}
                            </p>
                          </div>

                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                              p.statut === "actif"
                                ? "bg-green-100 text-green-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            ● {p.statut === "actif" ? "Actif" : "Inactif"}
                          </span>
                        </div>

                        {p.matricule && (
                          <p className="mt-1 text-xs text-slate-400">
                            Matricule : {p.matricule}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="mx-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                          Téléphone
                        </p>
                        <p className="mt-1 break-words text-xs font-semibold text-slate-700">
                          {p.telephone || "Non renseigné"}
                        </p>
                      </div>

                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                          Département
                        </p>
                        <p className="mt-1 break-words text-xs font-semibold text-slate-700">
                          {p.departement || "Non renseigné"}
                        </p>
                      </div>

                      <div className="col-span-2 border-t border-slate-200 pt-2">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                          Salaire de base
                        </p>
                        <p className="mt-1 text-sm font-extrabold text-slate-900">
                          {formatMoney(Number(p.salaire_base), p.devise)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 p-4 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className={`${secondaryButton} flex-1`}
                      >
                        ✎ Modifier
                      </button>

                      <button
                        type="button"
                        onClick={() => void toggleStatus(p)}
                        className={`${secondaryButton} flex-1`}
                      >
                        {p.statut === "actif"
                          ? "Désactiver"
                          : "Réactiver"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>

        {/* FORMULAIRE */}
        {showForm && (
          <div
            className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) closeForm();
            }}
          >
            <div className="flex max-h-[96dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-[92vh] sm:rounded-2xl">
              {/* EN-TÊTE DU FORMULAIRE */}
              <div className="shrink-0 border-b border-slate-100">
                <div className="h-1.5 bg-red-700" />

                <div className="flex items-center justify-between gap-3 p-4 sm:p-5">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                      JM GESTION • TERRASSE
                    </span>

                    <h2 className="mt-1 text-lg font-extrabold text-slate-900 sm:text-xl">
                      {editingId
                        ? "Modifier le personnel"
                        : "Ajouter un membre"}
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Les champs marqués * sont obligatoires.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={closeForm}
                    disabled={saving}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-lg font-bold text-slate-600 transition hover:bg-red-50 hover:text-red-700"
                    aria-label="Fermer"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* CONTENU */}
              <form
                onSubmit={savePersonnel}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6"
              >
                <div className="space-y-6">

                  {/* IDENTITÉ */}
                  <section>
                    <div className="mb-3 flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-sm">
                        👤
                      </span>
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900">
                          Identité
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          Informations personnelles du membre.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      <div>
                        <label className={labelClass}>Nom *</label>
                        <input
                          className={inputClass}
                          value={form.nom}
                          onChange={(e) => setField("nom", e.target.value)}
                          required
                          autoComplete="family-name"
                          placeholder="Nom"
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Postnom</label>
                        <input
                          className={inputClass}
                          value={form.postnom}
                          onChange={(e) => setField("postnom", e.target.value)}
                          placeholder="Postnom"
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Prénom</label>
                        <input
                          className={inputClass}
                          value={form.prenom}
                          onChange={(e) => setField("prenom", e.target.value)}
                          autoComplete="given-name"
                          placeholder="Prénom"
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Sexe</label>
                        <select
                          className={inputClass}
                          value={form.sexe}
                          onChange={(e) => setField("sexe", e.target.value)}
                        >
                          <option value="">Non précisé</option>
                          <option value="M">Masculin</option>
                          <option value="F">Féminin</option>
                        </select>
                      </div>

                      <div>
                        <label className={labelClass}>Date de naissance</label>
                        <input
                          className={inputClass}
                          type="date"
                          value={form.date_naissance}
                          onChange={(e) =>
                            setField("date_naissance", e.target.value)
                          }
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Matricule</label>
                        <input
                          className={inputClass}
                          value={form.matricule}
                          onChange={(e) =>
                            setField("matricule", e.target.value)
                          }
                          placeholder="Ex. TERR-001"
                        />
                      </div>
                    </div>
                  </section>

                  <div className="border-t border-slate-100" />

                  {/* COORDONNÉES */}
                  <section>
                    <div className="mb-3 flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-sm">
                        ☎
                      </span>
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900">
                          Coordonnées
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          Moyens de contact et adresse.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className={labelClass}>Téléphone</label>
                        <input
                          className={inputClass}
                          type="tel"
                          value={form.telephone}
                          onChange={(e) =>
                            setField("telephone", e.target.value)
                          }
                          placeholder="+243..."
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Adresse e-mail</label>
                        <input
                          className={inputClass}
                          type="email"
                          value={form.email}
                          onChange={(e) => setField("email", e.target.value)}
                          placeholder="exemple@email.com"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className={labelClass}>Adresse physique</label>
                        <input
                          className={inputClass}
                          value={form.adresse}
                          onChange={(e) => setField("adresse", e.target.value)}
                          placeholder="Ville, commune, quartier..."
                        />
                      </div>
                    </div>
                  </section>

                  <div className="border-t border-slate-100" />

                  {/* FONCTION ET RÉMUNÉRATION */}
                  <section>
                    <div className="mb-3 flex items-center gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-sm">
                        💼
                      </span>
                      <div>
                        <h3 className="text-sm font-extrabold text-slate-900">
                          Fonction et rémunération
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          Poste occupé et informations salariales.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className={labelClass}>
                          Poste / Fonction *
                        </label>
                        <input
                          className={inputClass}
                          value={form.poste}
                          onChange={(e) => setField("poste", e.target.value)}
                          placeholder="Ex. Serveur, Barman, Gérant..."
                          required
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Département</label>
                        <input
                          className={inputClass}
                          value={form.departement}
                          onChange={(e) =>
                            setField("departement", e.target.value)
                          }
                          placeholder="Ex. Terrasse, Bar..."
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Type de personnel</label>
                        <input
                          className={inputClass}
                          value={form.type_personnel}
                          onChange={(e) =>
                            setField("type_personnel", e.target.value)
                          }
                          placeholder="Ex. Permanent, Temporaire..."
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Date d'embauche</label>
                        <input
                          className={inputClass}
                          type="date"
                          value={form.date_embauche}
                          onChange={(e) =>
                            setField("date_embauche", e.target.value)
                          }
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Salaire de base</label>
                        <input
                          className={inputClass}
                          type="number"
                          min="0"
                          step="0.01"
                          value={form.salaire_base}
                          onChange={(e) =>
                            setField("salaire_base", e.target.value)
                          }
                          placeholder="0"
                        />
                      </div>

                      <div>
                        <label className={labelClass}>Devise</label>
                        <select
                          className={inputClass}
                          value={form.devise}
                          onChange={(e) =>
                            setField(
                              "devise",
                              e.target.value as "CDF" | "USD"
                            )
                          }
                        >
                          <option value="CDF">CDF — Franc congolais</option>
                          <option value="USD">USD — Dollar américain</option>
                        </select>
                      </div>
                    </div>
                  </section>

                  <div className="border-t border-slate-100" />

                  {/* OBSERVATION */}
                  <section>
                    <label className={labelClass}>Observation</label>
                    <textarea
                      className={`${inputClass} resize-y`}
                      rows={3}
                      value={form.observation}
                      onChange={(e) =>
                        setField("observation", e.target.value)
                      }
                      placeholder="Informations complémentaires..."
                    />
                  </section>

                  {/* ERREUR DU FORMULAIRE */}
                  {error && (
                    <div
                      role="alert"
                      className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
                    >
                      ⚠️ {error}
                    </div>
                  )}
                </div>

                {/* ACTIONS */}
                <div className="mt-6 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closeForm}
                    disabled={saving}
                    className={secondaryButton}
                  >
                    Annuler
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className={primaryButton}
                  >
                    {saving ? (
                      <>
                        <span className="animate-spin">◌</span>
                        Enregistrement...
                      </>
                    ) : editingId ? (
                      "✓ Enregistrer les modifications"
                    ) : (
                      "＋ Ajouter le personnel"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
