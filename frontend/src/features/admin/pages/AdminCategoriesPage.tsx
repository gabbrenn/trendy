import { Edit3, FolderTree, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError, resolveApiAssetUrl } from '../../../services/api';
import { catalogueApi } from '../../../services/catalogueApi';
import type { AdminCategory } from '../../../types/catalogue';

export function AdminCategoriesPage() {
  const { accessToken } = useAuth();
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [parentId, setParentId] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchCategories = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const list = await catalogueApi.listAdminCategories(accessToken);
      setCategories(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load categories.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void fetchCategories();
  }, [fetchCategories]);

  const resetImageState = (existingUrl: string | null) => {
    setImageFile(null);
    setImagePreviewUrl(existingUrl);
    setRemoveExistingImage(false);
  };

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSlug('');
    setDescription('');
    setParentId('');
    setSortOrder('0');
    setIsActive(true);
    resetImageState(null);
    setModalOpen(true);
  };

  const openEdit = (cat: AdminCategory) => {
    setEditing(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description ?? '');
    setParentId(cat.parentId ?? '');
    setSortOrder(String(cat.sortOrder));
    setIsActive(cat.isActive);
    resetImageState(resolveApiAssetUrl(cat.imageUrl) ?? null);
    setModalOpen(true);
  };

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) return;
    setImageFile(file);
    setRemoveExistingImage(false);
    setImagePreviewUrl(URL.createObjectURL(file));
  };

  const handleClearImage = () => {
    setImageFile(null);
    setImagePreviewUrl(null);
    if (editing?.imageUrl) {
      setRemoveExistingImage(true);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      let savedCategory: AdminCategory;
      if (editing) {
        savedCategory = await catalogueApi.updateCategory(accessToken, editing.id, {
          name: name.trim(),
          description: description.trim() || null,
          parentId: parentId || null,
          sortOrder: Number(sortOrder) || 0,
          isActive,
        });
      } else {
        savedCategory = await catalogueApi.createCategory(accessToken, {
          name: name.trim(),
          ...(slug.trim() ? { slug: slug.trim() } : {}),
          ...(description.trim() ? { description: description.trim() } : {}),
          ...(parentId ? { parentId } : {}),
          sortOrder: Number(sortOrder) || 0,
          isActive,
        });
      }

      if (imageFile) {
        await catalogueApi.uploadCategoryImage(accessToken, savedCategory.id, imageFile);
      } else if (editing && removeExistingImage) {
        await catalogueApi.deleteCategoryImage(accessToken, savedCategory.id);
      }

      setNotice(
        editing
          ? `Category "${name.trim()}" updated.`
          : `Category "${name.trim()}" created.`,
      );
      setModalOpen(false);
      await fetchCategories();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save category.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: AdminCategory) => {
    if (!accessToken) return;
    setError(null);
    setNotice(null);
    try {
      await catalogueApi.deleteCategory(accessToken, cat.id);
      setNotice(`Deleted category "${cat.name}".`);
      await fetchCategories();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to delete category.');
    }
  };

  const parentCategories = categories.filter((c) => !c.parentId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#1f1218]">Category Management</h1>
          <p className="mt-1 text-xs text-[#705561]">
            Organize TRENDY&apos;s adult-wellness and intimate apparel category hierarchy.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-md bg-[#b52e65] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9b2454]"
        >
          <Plus className="h-4 w-4" />
          New Category
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          {notice}
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-[#ebdfe5] bg-white">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#705561]">Loading categories...</div>
        ) : categories.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <FolderTree className="h-9 w-9 text-[#c4aeb8]" />
            <p className="mt-3 text-sm font-semibold text-[#1f1218]">No categories yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#ebdfe5] bg-[#fcfafa] text-[11px] font-semibold uppercase tracking-wider text-[#705561]">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Parent</th>
                  <th className="px-4 py-3">Products</th>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1e7ec]">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-[#fcf9fa]">
                    <td className="px-4 py-3 font-semibold text-[#1f1218]">
                      <div className="flex items-center gap-2.5">
                        {resolveApiAssetUrl(cat.imageUrl) ? (
                          <img
                            src={resolveApiAssetUrl(cat.imageUrl) ?? undefined}
                            alt={cat.name}
                            className="h-8 w-10 shrink-0 rounded object-cover border border-[#ebdfe5]"
                          />
                        ) : (
                          <span className="inline-flex h-8 w-10 shrink-0 items-center justify-center rounded border border-[#ebdfe5] bg-[#faf5f7] text-[#a08491]">
                            <FolderTree className="h-3.5 w-3.5" />
                          </span>
                        )}
                        <span>{cat.parentId ? `↳ ${cat.name}` : cat.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#705561]">
                      {cat.slug}
                    </td>
                    <td className="px-4 py-3 text-[#4d3540]">
                      {cat.parent?.name ?? 'Top Level'}
                    </td>
                    <td className="px-4 py-3 text-[#4d3540]">
                      {cat._count?.products ?? 0}
                    </td>
                    <td className="px-4 py-3 text-[#4d3540]">{cat.sortOrder}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          cat.isActive
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {cat.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          className="inline-flex items-center gap-1 rounded border border-[#e0cfd7] px-2.5 py-1 text-[11px] font-semibold text-[#3f2a34] hover:bg-[#f7f2f4]"
                        >
                          <Edit3 className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(cat)}
                          className="inline-flex items-center gap-1 rounded border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          Delete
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

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md overflow-hidden rounded-lg border border-[#e4d5dc] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#ebdfe5] px-5 py-4">
              <h2 className="text-sm font-bold text-[#1f1218]">
                {editing ? 'Edit Category' : 'Create Category'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded p-1 text-[#705561] hover:bg-[#f7f2f4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-[#3f2a34]">Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded border border-[#e0cfd7] px-3 py-2 text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                />
              </div>

              {!editing && (
                <div>
                  <label className="mb-1 block font-semibold text-[#3f2a34]">
                    Slug (optional)
                  </label>
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="Auto-generated if left blank"
                    className="w-full rounded border border-[#e0cfd7] px-3 py-2 text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block font-semibold text-[#3f2a34]">
                  Parent Category
                </label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className="w-full rounded border border-[#e0cfd7] bg-white px-3 py-2 text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                >
                  <option value="">None (Top-Level Category)</option>
                  {parentCategories
                    .filter((p) => p.id !== editing?.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#3f2a34]">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded border border-[#e0cfd7] px-3 py-2 text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-[#3f2a34]">
                  Category Image
                </label>
                <div className="flex items-center gap-3">
                  {imagePreviewUrl ? (
                    <img
                      src={imagePreviewUrl}
                      alt="Category preview"
                      className="h-16 w-24 rounded border border-[#e0cfd7] object-cover"
                    />
                  ) : (
                    <div className="flex h-16 w-24 items-center justify-center rounded border border-dashed border-[#d8c4ce] bg-[#faf5f7] text-[#8d727f]">
                      <ImagePlus className="h-5 w-5" />
                    </div>
                  )}
                  <div className="flex flex-col gap-1.5">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#e0cfd7] bg-white px-3 py-1.5 font-semibold text-[#3f2a34] hover:bg-[#f7f2f4]">
                      <ImagePlus className="h-3.5 w-3.5" />
                      {imagePreviewUrl ? 'Change Image' : 'Upload Image'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={handleImageChange}
                        className="hidden"
                      />
                    </label>
                    {imagePreviewUrl && (
                      <button
                        type="button"
                        onClick={handleClearImage}
                        className="text-left text-[11px] font-medium text-rose-700 hover:underline"
                      >
                        Remove image
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex-1">
                  <label className="mb-1 block font-semibold text-[#3f2a34]">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="w-full rounded border border-[#e0cfd7] px-3 py-1.5 text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                  />
                </div>
                <label className="mt-4 flex items-center gap-2 font-medium text-[#1f1218]">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="accent-[#b52e65]"
                  />
                  Active
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#ebdfe5] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded border border-[#e0cfd7] px-4 py-2 font-semibold text-[#5e4450]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded bg-[#b52e65] px-4 py-2 font-semibold text-white hover:bg-[#9b2454]"
                >
                  {saving ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
