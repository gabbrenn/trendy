import {
  AlertTriangle,
  Archive,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Image as ImageIcon,
  Plus,
  Search,
  Send,
  ShoppingBag,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ProductEditorModal } from '../../../components/catalogue/ProductEditorModal';
import { ProductStatusBadge } from '../../../components/catalogue/ProductStatusBadge';
import { useAuth } from '../../../hooks/useAuth';
import { ApiError, resolveApiAssetUrl } from '../../../services/api';
import { catalogueApi } from '../../../services/catalogueApi';
import type {
  ManagedProduct,
  PaginatedProductsResponse,
  ProductStatus,
  PublicCategory,
} from '../../../types/catalogue';
import { formatRwf } from '../../../utils/format';

const STATUS_FILTERS: Array<{ value: ProductStatus | ''; label: string }> = [
  { value: '', label: 'All Statuses' },
  { value: 'DRAFT', label: 'Drafts' },
  { value: 'PENDING_REVIEW', label: 'Pending Review' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'ARCHIVED', label: 'Archived' },
];

export function SellerProductsPage() {
  const { accessToken } = useAuth();

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProductStatus | ''>('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);

  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [data, setData] = useState<PaginatedProductsResponse<ManagedProduct> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ManagedProduct | null>(null);

  const fetchProducts = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const res = await catalogueApi.listSellerProducts(accessToken, {
        search: appliedSearch,
        status: statusFilter,
        categoryId: categoryFilter || undefined,
        page,
        limit: 15,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load your products.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, appliedSearch, statusFilter, categoryFilter, page]);

  useEffect(() => {
    catalogueApi
      .listPublicCategories()
      .then(setCategories)
      .catch(() => {
        // Ignore category preload errors
      });
  }, []);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  const handleSubmitForReview = async (product: ManagedProduct) => {
    if (!accessToken) return;
    setBusyId(product.id);
    setError(null);
    setNotice(null);
    try {
      await catalogueApi.submitSellerProduct(accessToken, product.id);
      setNotice(`"${product.name}" has been submitted for Platform Admin review.`);
      await fetchProducts();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to submit product.');
    } finally {
      setBusyId(null);
    }
  };

  const handleArchive = async (product: ManagedProduct) => {
    if (!accessToken) return;
    setBusyId(product.id);
    setError(null);
    setNotice(null);
    try {
      await catalogueApi.archiveSellerProduct(accessToken, product.id);
      setNotice(`"${product.name}" has been archived.`);
      await fetchProducts();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to archive product.');
    } finally {
      setBusyId(null);
    }
  };

  const items = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#1f1218]">Seller Product Catalogue</h1>
          <p className="mt-1 text-xs text-[#705561]">
            Create product drafts, manage variants and images, and submit listings for TRENDY moderation.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingProduct(null);
            setEditorOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-md bg-[#b52e65] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9b2454]"
        >
          <Plus className="h-4 w-4" />
          New Product
        </button>
      </div>

      {/* Policy Notice */}
      <div className="rounded-lg border border-[#e6d6de] bg-[#fcf8fa] px-4 py-3 text-xs text-[#5e4450]">
        <strong className="font-semibold text-[#49152d]">Publication Policy:</strong> New listings start as{' '}
        <span className="font-semibold">Drafts</span> and go live once approved by Platform Admin. Material edits to a{' '}
        <span className="font-semibold">Published</span> product (name, description, category, price, or variants) return it to{' '}
        <span className="font-semibold">Pending Review</span>.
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

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#ebdfe5] bg-white p-4">
        <form onSubmit={handleSearch} className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8a707c]" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search your products by name or brand..."
            className="w-full rounded-md border border-[#e0cfd7] py-1.5 pr-3 pl-8 text-xs text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
          />
        </form>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as ProductStatus | '');
            setPage(1);
          }}
          className="rounded-md border border-[#e0cfd7] bg-white px-3 py-1.5 text-xs text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
        >
          {STATUS_FILTERS.map((opt) => (
            <option key={opt.value || 'all'} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-[#e0cfd7] bg-white px-3 py-1.5 text-xs text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
        >
          <option value="">All Categories</option>
          {categories.map((parent) => (
            <optgroup key={parent.id} label={parent.name}>
              <option value={parent.id}>{parent.name}</option>
              {parent.children.map((child) => (
                <option key={child.id} value={child.id}>
                  {parent.name} — {child.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      {/* Products Table */}
      <div className="overflow-hidden rounded-lg border border-[#ebdfe5] bg-white">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#705561]">Loading your products...</div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <ShoppingBag className="h-9 w-9 text-[#c4aeb8]" />
            <p className="mt-3 text-sm font-semibold text-[#1f1218]">No products found</p>
            <p className="mt-1 max-w-sm text-xs text-[#705561]">
              {appliedSearch || statusFilter || categoryFilter
                ? 'Try adjusting your search or filter criteria.'
                : 'Create your first product listing to start selling on TRENDY.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#ebdfe5] bg-[#fcfafa] text-[11px] font-semibold uppercase tracking-wider text-[#705561]">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Variants</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1e7ec]">
                {items.map((product) => {
                  const thumb = resolveApiAssetUrl(product.primaryImageUrl);
                  const isBusy = busyId === product.id;
                  const canSubmit =
                    product.status === 'DRAFT' || product.status === 'REJECTED';
                  const canEdit = product.status !== 'SUSPENDED';
                  const canArchive =
                    product.status !== 'SUSPENDED' && product.status !== 'ARCHIVED';

                  return (
                    <tr key={product.id} className="hover:bg-[#fcf9fa]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded border border-[#ebdfe5] bg-[#f7f2f4]">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={product.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="h-4 w-4 text-[#b39aa6]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#1f1218]">
                              {product.name}
                            </p>
                            <p className="truncate text-[11px] text-[#705561]">
                              {product.brand ? `${product.brand} · ` : ''}
                              {product.images.length} image{product.images.length === 1 ? '' : 's'}
                            </p>
                            {(product.status === 'REJECTED' || product.status === 'SUSPENDED') &&
                              product.rejectionReason && (
                                <p className="mt-1 flex items-start gap-1 text-[11px] text-rose-700">
                                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                                  <span>{product.rejectionReason}</span>
                                </p>
                              )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#4d3540]">{product.category.name}</td>
                      <td className="px-4 py-3 font-semibold text-[#1f1218]">
                        {formatRwf(product.basePriceRwf)}
                      </td>
                      <td className="px-4 py-3 text-[#4d3540]">
                        {product.hasVariants ? `${product.variants.length} variants` : 'Single'}
                      </td>
                      <td className="px-4 py-3">
                        <ProductStatusBadge status={product.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {canEdit && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setEditingProduct(product);
                                setEditorOpen(true);
                              }}
                              className="inline-flex items-center gap-1 rounded border border-[#e0cfd7] px-2.5 py-1 text-[11px] font-semibold text-[#3f2a34] hover:bg-[#f7f2f4] disabled:opacity-50"
                            >
                              <Edit3 className="h-3 w-3" />
                              Edit
                            </button>
                          )}

                          {canSubmit && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleSubmitForReview(product)}
                              className="inline-flex items-center gap-1 rounded bg-[#49152d] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#5e1b3a] disabled:opacity-50"
                            >
                              <Send className="h-3 w-3" />
                              Submit
                            </button>
                          )}

                          {canArchive && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleArchive(product)}
                              className="inline-flex items-center gap-1 rounded border border-[#e0cfd7] px-2.5 py-1 text-[11px] font-semibold text-[#705561] hover:bg-[#f7f2f4] disabled:opacity-50"
                            >
                              <Archive className="h-3 w-3" />
                              Archive
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-[#ebdfe5] px-4 py-3 text-xs text-[#705561]">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="inline-flex items-center gap-1 rounded border border-[#e0cfd7] px-2.5 py-1 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded border border-[#e0cfd7] px-2.5 py-1 disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {editorOpen && accessToken && (
        <ProductEditorModal
          mode="seller"
          accessToken={accessToken}
          categories={categories}
          product={editingProduct}
          onClose={() => setEditorOpen(false)}
          onSaved={() => {
            void fetchProducts();
          }}
        />
      )}
    </div>
  );
}
