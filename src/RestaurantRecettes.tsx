
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabaseClient";

type Props = {
  establishmentId: string;
  onBack: () => void;
};

type MenuItem = {
  id: string;
  nom: string;
  type_article: string;
  disponible: boolean;
};

type StockItem = {
  id: string;
  nom: string;
  categorie: string | null;
  unite: string;
  quantite: number;
  seuil_alerte: number;
  actif: boolean;
};

type Recipe = {
  id: string;
  etablissement_id: string;
  menu_id: string;
  stock_id: string;
  quantite_necessaire: number;
  created_at: string;
  updated_at: string;
};

type RecipeRow = Recipe & {
  menu?: MenuItem | null;
  ingredient?: StockItem | null;
};

const articleTypeLabel = (value: string) => {
  const labels: Record<string, string> = {
    plat: "Plat",
    boisson: "Boisson",
    dessert: "Dessert",
    autre: "Autre",
  };
  return labels[value] ?? value;
};

export default function RestaurantRecettes({
  establishmentId,
  onBack,
}: Props) {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [stock, setStock] = useState<StockItem[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [selectedMenuId, setSelectedMenuId] = useState("");
  const [selectedStockId, setSelectedStockId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [search, setSearch] = useState("");
  const [menuFilter, setMenuFilter] = useState("tous");
  const [editingId, setEditingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!establishmentId) {
      setError("Aucun établissement sélectionné.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [menuResult, stockResult, recipeResult] = await Promise.all([
        supabase
          .from("restaurant_menu")
          .select("id,nom,type_article,disponible")
          .eq("etablissement_id", establishmentId)
          .order("nom"),

        supabase
          .from("stock")
          .select("id,nom,categorie,unite,quantite,seuil_alerte,actif")
          .eq("etablissement_id", establishmentId)
          .eq("actif", true)
          .order("nom"),

        supabase
          .from("restaurant_recette_ingredients")
          .select(
            "id,etablissement_id,menu_id,stock_id,quantite_necessaire,created_at,updated_at"
          )
          .eq("etablissement_id", establishmentId)
          .order("created_at", { ascending: false }),
      ]);

      if (menuResult.error) throw menuResult.error;
      if (stockResult.error) throw stockResult.error;
      if (recipeResult.error) throw recipeResult.error;

      setMenu((menuResult.data ?? []) as MenuItem[]);
      setStock((stockResult.data ?? []) as StockItem[]);
      setRecipes((recipeResult.data ?? []) as Recipe[]);
    } catch (e) {
      console.error(e);
      setError(
        "Impossible de charger les recettes. Vérifie les tables et les autorisations Supabase."
      );
    } finally {
      setLoading(false);
    }
  }, [establishmentId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const menuById = useMemo(
    () => new Map(menu.map((item) => [item.id, item])),
    [menu]
  );

  const stockById = useMemo(
    () => new Map(stock.map((item) => [item.id, item])),
    [stock]
  );

  const enrichedRecipes: RecipeRow[] = recipes.map((recipe) => ({
    ...recipe,
    menu: menuById.get(recipe.menu_id) ?? null,
    ingredient: stockById.get(recipe.stock_id) ?? null,
  }));

  const filteredRecipes = enrichedRecipes.filter((recipe) => {
    const text = search.trim().toLowerCase();
    const matchesSearch =
      !text ||
      (recipe.menu?.nom ?? "").toLowerCase().includes(text) ||
      (recipe.ingredient?.nom ?? "").toLowerCase().includes(text);

    const matchesMenu =
      menuFilter === "tous" || recipe.menu_id === menuFilter;

    return matchesSearch && matchesMenu;
  });

  const recipesCount = new Set(recipes.map((recipe) => recipe.menu_id)).size;

  const lowStockCount = stock.filter(
    (item) => Number(item.quantite) <= Number(item.seuil_alerte)
  ).length;

  function resetForm() {
    setSelectedMenuId("");
    setSelectedStockId("");
    setQuantity("1");
    setEditingId(null);
    setError("");
  }

  function startEdit(recipe: Recipe) {
    setEditingId(recipe.id);
    setSelectedMenuId(recipe.menu_id);
    setSelectedStockId(recipe.stock_id);
    setQuantity(String(recipe.quantite_necessaire));
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveRecipe(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const requiredQuantity = Number(quantity);

    if (!selectedMenuId) {
      setError("Sélectionne un plat ou un article du menu.");
      return;
    }

    if (!selectedStockId) {
      setError("Sélectionne un ingrédient dans le stock.");
      return;
    }

    if (!Number.isFinite(requiredQuantity) || requiredQuantity <= 0) {
      setError("La quantité nécessaire doit être supérieure à zéro.");
      return;
    }

    const duplicate = recipes.find(
      (recipe) =>
        recipe.menu_id === selectedMenuId &&
        recipe.stock_id === selectedStockId &&
        recipe.id !== editingId
    );

    if (duplicate) {
      setError(
        "Cet ingrédient existe déjà dans la recette. Modifie plutôt sa quantité."
      );
      return;
    }

    setSaving(true);

    try {
      if (editingId) {
        const { error: updateError } = await supabase
          .from("restaurant_recette_ingredients")
          .update({
            menu_id: selectedMenuId,
            stock_id: selectedStockId,
            quantite_necessaire: requiredQuantity,
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingId)
          .eq("etablissement_id", establishmentId);

        if (updateError) throw updateError;

        setSuccess("Recette mise à jour avec succès.");
      } else {
        const { error: insertError } = await supabase
          .from("restaurant_recette_ingredients")
          .insert({
            etablissement_id: establishmentId,
            menu_id: selectedMenuId,
            stock_id: selectedStockId,
            quantite_necessaire: requiredQuantity,
          });

        if (insertError) throw insertError;

        setSuccess("Ingrédient ajouté à la recette.");
      }

      resetForm();
      await loadData();
    } catch (e) {
      console.error(e);
      setError(
        "Impossible d'enregistrer cette recette. Vérifie les droits RLS et les contraintes SQL."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteRecipe(recipe: Recipe) {
    const menuName = menuById.get(recipe.menu_id)?.nom ?? "cet article";
    const ingredientName =
      stockById.get(recipe.stock_id)?.nom ?? "cet ingrédient";

    if (
      !window.confirm(
        `Retirer ${ingredientName} de la recette « ${menuName} » ?`
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    const { error: deleteError } = await supabase
      .from("restaurant_recette_ingredients")
      .delete()
      .eq("id", recipe.id)
      .eq("etablissement_id", establishmentId);

    if (deleteError) {
      console.error(deleteError);
      setError("Impossible de supprimer cet ingrédient de la recette.");
      return;
    }

    if (editingId === recipe.id) resetForm();

    setSuccess("Ingrédient retiré de la recette.");
    await loadData();
  }

  function getRecipeStockStatus(recipe: RecipeRow) {
    const available = Number(recipe.ingredient?.quantite ?? 0);
    const required = Number(recipe.quantite_necessaire);

    if (!recipe.ingredient) return "Ingrédient introuvable";
    if (available <= Number(recipe.ingredient.seuil_alerte)) {
      return "Stock bas";
    }
    if (available < required) return "Stock insuffisant";
    return "Stock disponible";
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 text-slate-900 md:p-7">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="mb-3 text-sm font-semibold text-red-700 hover:text-red-900"
            >
              ← Retour au restaurant
            </button>
            <h1 className="text-2xl font-bold md:text-3xl">
              Recettes et ingrédients
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Composition des plats et suivi des ingrédients en stock
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            className="rounded-xl border border-slate-300 bg-white px-4 py-3 font-semibold hover:bg-slate-100"
          >
            Actualiser
          </button>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            {error}
            <button
              type="button"
              onClick={() => setError("")}
              className="ml-3 font-bold"
            >
              ×
            </button>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
          >
            {success}
            <button
              type="button"
              onClick={() => setSuccess("")}
              className="ml-3 font-bold"
            >
              ×
            </button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Articles du menu</p>
            <p className="mt-2 text-3xl font-bold">{menu.length}</p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Articles avec recette</p>
            <p className="mt-2 text-3xl font-bold text-green-700">
              {recipesCount}
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Ingrédients configurés</p>
            <p className="mt-2 text-3xl font-bold">{recipes.length}</p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-slate-500">Stocks sous le seuil</p>
            <p className="mt-2 text-3xl font-bold text-red-700">
              {lowStockCount}
            </p>
          </section>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
          <h2 className="mb-5 text-xl font-bold">
            {editingId ? "Modifier un ingrédient" : "Composer une recette"}
          </h2>

          <form onSubmit={saveRecipe} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-2 text-sm font-medium">
                Plat ou article du menu
                <select
                  required
                  value={selectedMenuId}
                  onChange={(e) => setSelectedMenuId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white p-3"
                >
                  <option value="">Sélectionner un article</option>
                  {menu.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nom} — {articleTypeLabel(item.type_article)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-sm font-medium">
                Ingrédient du stock
                <select
                  required
                  value={selectedStockId}
                  onChange={(e) => setSelectedStockId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white p-3"
                >
                  <option value="">Sélectionner un ingrédient</option>
                  {stock.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.nom} — disponible : {item.quantite} {item.unite}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 text-sm font-medium">
                Quantité nécessaire pour une préparation
                <input
                  required
                  type="number"
                  min="0.0001"
                  step="any"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="Ex. 0,25"
                  className="w-full rounded-xl border border-slate-300 p-3"
                />
                <span className="block text-xs font-normal text-slate-500">
                  Utilise la même unité que celle enregistrée dans le stock.
                </span>
              </label>

              <div className="rounded-xl bg-slate-100 p-4 text-sm">
                <p className="font-semibold">Vérification du stock</p>
                {selectedStockId ? (
                  (() => {
                    const item = stockById.get(selectedStockId);
                    const required = Number(quantity);
                    const available = Number(item?.quantite ?? 0);

                    return (
                      <div className="mt-2 space-y-1">
                        <p>
                          Disponible :{" "}
                          <strong>
                            {available} {item?.unite}
                          </strong>
                        </p>
                        <p>
                          Nécessaire :{" "}
                          <strong>
                            {Number.isFinite(required) ? required : 0}{" "}
                            {item?.unite}
                          </strong>
                        </p>
                        <p
                          className={
                            available < required
                              ? "font-semibold text-red-700"
                              : "font-semibold text-green-700"
                          }
                        >
                          {available < required
                            ? "Stock insuffisant pour cette quantité."
                            : "Stock suffisant pour cette quantité."}
                        </p>
                      </div>
                    );
                  })()
                ) : (
                  <p className="mt-2 text-slate-500">
                    Choisis un ingrédient pour voir son stock.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-red-700 px-6 py-3 font-bold text-white hover:bg-red-800 disabled:opacity-50"
              >
                {saving
                  ? "Enregistrement..."
                  : editingId
                    ? "Enregistrer les modifications"
                    : "Ajouter à la recette"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-slate-300 px-6 py-3 font-semibold hover:bg-slate-50"
                >
                  Annuler la modification
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
          <h2 className="mb-5 text-xl font-bold">
            Liste des ingrédients par recette
          </h2>

          <div className="mb-5 grid gap-3 md:grid-cols-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un plat ou un ingrédient..."
              className="rounded-xl border border-slate-300 p-3"
            />

            <select
              value={menuFilter}
              onChange={(e) => setMenuFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white p-3"
            >
              <option value="tous">Tous les plats</option>
              {menu.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nom}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p className="py-10 text-center text-slate-500">
              Chargement des recettes...
            </p>
          ) : filteredRecipes.length === 0 ? (
            <p className="py-10 text-center text-slate-500">
              Aucune recette trouvée. Ajoute un ingrédient avec le formulaire.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="p-3">Plat / article</th>
                    <th className="p-3">Ingrédient</th>
                    <th className="p-3">Quantité nécessaire</th>
                    <th className="p-3">Stock disponible</th>
                    <th className="p-3">État du stock</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecipes.map((recipe) => {
                    const status = getRecipeStockStatus(recipe);
                    const item = recipe.ingredient;

                    return (
                      <tr key={recipe.id} className="border-t">
                        <td className="p-3 font-semibold">
                          {recipe.menu?.nom ?? "Article supprimé"}
                        </td>
                        <td className="p-3">
                          {item?.nom ?? "Ingrédient introuvable"}
                        </td>
                        <td className="p-3">
                          {recipe.quantite_necessaire} {item?.unite ?? ""}
                        </td>
                        <td className="p-3">
                          {item
                            ? `${item.quantite} ${item.unite}`
                            : "—"}
                        </td>
                        <td className="p-3">
                          <span
                            className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                              status === "Stock disponible"
                                ? "bg-green-100 text-green-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {status}
                          </span>
                        </td>
                        <td className="p-3">
                          <div className="flex gap-3">
                            <button
                              type="button"
                              onClick={() => startEdit(recipe)}
                              className="font-semibold text-slate-700 hover:text-black"
                            >
                              Modifier
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteRecipe(recipe)}
                              className="font-semibold text-red-700 hover:text-red-900"
                            >
                              Retirer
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
        </section>
      </div>
    </main>
  );
}
