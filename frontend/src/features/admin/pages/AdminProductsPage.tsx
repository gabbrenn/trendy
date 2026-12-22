import {
  Archive,
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Image as ImageIcon,
  Plus,
  Search,
  ShoppingBag,
  Store,
  X,
  XCircle,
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
  SellerType,
} from '../../../types/catalogue';
import { formatRwf } from '../../../utils/format';

type QueueTab = 'all' | 'moderation' | 'platform' | 'independent';

const STATUS_OPTIONS: Array<{ value: ProductStatus | ''; label: string }> = [
  { value: '', label: 'All Statuses' },
  { value: 'PENDING_REVIEW', label: 'Pending Review' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'ARCHIVED', label: 'Archived' },
];

export function AdminProductsPage() {
  const { accessToken } = useAuth();

  const [tab, setTab] = useState<QueueTab>('all');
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

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ManagedProduct | null>(null);

  const [selected, setSelected] = useState<ManagedProduct | null>(null);
  const [rejectMode, setRejectMode] = useState(false);
  const [suspendMode, setSuspendMode] = useState(false);
  const [reasonInput, setReasonInput] = useState('');
  const [deciding, setDeciding] = useState(false);

  const fetchProducts = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    try {
      const effectiveStatus: ProductStatus | '' =
        tab === 'moderation' ? 'PENDING_REVIEW' : statusFilter;
      const effectiveSellerType: SellerType | '' =
        tab === 'platform' ? 'PLATFORM' : tab === 'independent' ? 'INDEPENDENT' : '';

      const res = await catalogueApi.listAdminProducts(accessToken, {
        search: appliedSearch,
        status: effectiveStatus,
        sellerType: effectiveSellerType,
        categoryId: categoryFilter || undefined,
        page,
        limit: 15,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, tab, appliedSearch, statusFilter, categoryFilter, page]);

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

  const openDetails = async (productId: string) => {
    if (!accessToken) return;
    setRejectMode(false);
    setSuspendMode(false);
    setReasonInput('');
    setError(null);
    try {
      const detail = await catalogueApi.getAdminProduct(accessToken, productId);
      setSelected(detail);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load product details.');
    }
  };

  const handleApprove = async (product: ManagedProduct) => {
    if (!accessToken) return;
    setDeciding(true);
    setError(null);
    setNotice(null);
    try {
      await catalogueApi.approveProduct(accessToken, product.id);
      setNotice(`Approved and published "${product.name}".`);
      setSelected(null);
      await fetchProducts();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to approve product.');
    } finally {
      setDeciding(false);
    }
  };

  const handleReject = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !selected) return;
    if (reasonInput.trim().length < 5) {
      setError('Please enter a rejection reason of at least 5 characters.');
      return;
    }
    setDeciding(true);
    setError(null);
    setNotice(null);
    try {
      await catalogueApi.rejectProduct(accessToken, selected.id, reasonInput.trim());
      setNotice(`Rejected "${selected.name}".`);
      setSelected(null);
      await fetchProducts();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reject product.');
    } finally {
      setDeciding(false);
    }
  };

  const handleSuspend = async (e: FormEvent) => {
    e.preventDefault();
    if (!accessToken || !selected) return;
    setDeciding(true);
    setError(null);
    setNotice(null);
    try {
      await catalogueApi.suspendProduct(
        accessToken,
        selected.id,
        reasonInput.trim() || undefined,
      );
      setNotice(`Suspended "${selected.name}".`);
      setSelected(null);
      await fetchProducts();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to suspend product.');
    } finally {
      setDeciding(false);
    }
  };

  const handleArchive = async (product: ManagedProduct) => {
    if (!accessToken) return;
    setDeciding(true);
    setError(null);
    setNotice(null);
    try {
      await catalogueApi.archiveAdminProduct(accessToken, product.id);
      setNotice(`Archived "${product.name}".`);
      setSelected(null);
      await fetchProducts();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to archive product.');
    } finally {
      setDeciding(false);
    }
  };

  const items = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#1f1218]">Products &amp; Moderation</h1>
          <p className="mt-1 text-xs text-[#705561]">
            Manage TRENDY Official products and moderate listings submitted by Independent Sellers.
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
          New TRENDY Product
        </button>
      </div>

      {/* Queue Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#ebdfe5] pb-3">
        {(
          [
            { key: 'all', label: 'All Marketplace' },
            { key: 'moderation', label: 'Moderation Queue' },
            { key: 'platform', label: 'TRENDY Official' },
            { key: 'independent', label: 'Independent Sellers' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setTab(item.key);
              setPage(1);
            }}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              tab === item.key
                ? 'bg-[#49152d] text-white'
                : 'border border-[#e0cfd7] bg-white text-[#5e4450] hover:bg-[#fcf6f9]'
            }`}
          >
            {item.label}
          </button>
        ))}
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

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#ebdfe5] bg-white p-4">
        <form onSubmit={handleSearch} className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8a707c]" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search products by name, slug, or brand..."
            className="w-full rounded-md border border-[#e0cfd7] py-1.5 pr-3 pl-8 text-xs text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
          />
        </form>

        {tab !== 'moderation' && (
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as ProductStatus | '');
              setPage(1);
            }}
            className="rounded-md border border-[#e0cfd7] bg-white px-3 py-1.5 text-xs text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}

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

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-[#ebdfe5] bg-white">
        {loading ? (
          <div className="p-8 text-center text-xs text-[#705561]">Loading products...</div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <ShoppingBag className="h-9 w-9 text-[#c4aeb8]" />
            <p className="mt-3 text-sm font-semibold text-[#1f1218]">No products found</p>
            <p className="mt-1 text-xs text-[#705561]">
              {tab === 'moderation'
                ? 'No seller listings are currently awaiting moderation.'
                : 'Try adjusting your filters or create a new TRENDY Official product.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#ebdfe5] bg-[#fcfafa] text-[11px] font-semibold uppercase tracking-wider text-[#705561]">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Seller / Ownership</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1e7ec]">
                {items.map((product) => {
                  const thumb = resolveApiAssetUrl(product.primaryImageUrl);
                  const isPlatform = product.seller.type === 'PLATFORM';

                  return (
                    <tr key={product.id} className="hover:bg-[#fcf9fa]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded border border-[#ebdfe5] bg-[#f7f2f4]">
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
                              {product.hasVariants
                                ? `${product.variants.length} variants`
                                : 'Single item'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                            isPlatform
                              ? 'bg-[#49152d] text-white'
                              : 'bg-[#f4eef1] text-[#49152d]'
                          }`}
                        >
                          <Store className="h-3 w-3" />
                          {product.seller.storeName}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#4d3540]">{product.category.name}</td>
                      <td className="px-4 py-3 font-semibold text-[#1f1218]">
                        {formatRwf(product.basePriceRwf)}
                      </td>
                      <td className="px-4 py-3">
                        <ProductStatusBadge status={product.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openDetails(product.id)}
                            className="inline-flex items-center gap-1 rounded border border-[#e0cfd7] px-2.5 py-1 text-[11px] font-semibold text-[#3f2a34] hover:bg-[#f7f2f4]"
                          >
                            <Eye className="h-3 w-3" />
                            Review
                          </button>

                          {isPlatform && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(product);
                                setEditorOpen(true);
                              }}
                              className="inline-flex items-center gap-1 rounded border border-[#e0cfd7] px-2.5 py-1 text-[11px] font-semibold text-[#49152d] hover:bg-[#fcf2f6]"
                            >
                              <Edit3 className="h-3 w-3" />
                              Edit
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

      {/* Product Moderation / Detail Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-[#e4d5dc] bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-[#ebdfe5] px-6 py-4">
              <div>
                <h2 className="text-base font-bold text-[#1f1218]">{selected.name}</h2>
                <p className="text-xs text-[#705561]">
                  Seller: {selected.seller.storeName} ({selected.seller.type}) ·{' '}
                  {selected.category.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded p-1.5 text-[#705561] hover:bg-[#f7f2f4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <ProductStatusBadge status={selected.status} />
                <span className="text-sm font-bold text-[#1f1218]">
                  {formatRwf(selected.basePriceRwf)}
                </span>
              </div>

              {selected.rejectionReason && (
                <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800">
                  <strong>Moderation Note:</strong> {selected.rejectionReason}
                </div>
              )}

              <div>
                <h3 className="mb-1 font-semibold text-[#3f2a34]">Description</h3>
                <p className="whitespace-pre-line text-[#4d3540]">{selected.description}</p>
              </div>

              {selected.images.length > 0 && (
                <div>
                  <h3 className="mb-2 font-semibold text-[#3f2a34]">Images</h3>
                  <div className="grid grid-cols-4 gap-2">
                    {selected.images.map((img) => (
                      <img
                        key={img.id}
                        src={resolveApiAssetUrl(img.url) ?? img.url}
                        alt={img.altText || selected.name}
                        className="aspect-square w-full rounded border border-[#e4d5dc] object-cover"
                      />
                    ))}
                  </div>
                </div>
              )}

              {selected.variants.length > 0 && (
                <div>
                  <h3 className="mb-2 font-semibold text-[#3f2a34]">
                    Variants ({selected.variants.length})
                  </h3>
                  <div className="divide-y divide-[#f1e7ec] rounded border border-[#ebdfe5]">
                    {selected.variants.map((v) => (
                      <div key={v.id} className="flex items-center justify-between px-3 py-2">
                        <div>
                          <p className="font-semibold text-[#1f1218]">{v.title}</p>
                          <p className="text-[11px] text-[#705561]">
                            SKU: {v.sku}
                            {v.size ? ` · Size: ${v.size}` : ''}
                            {v.color ? ` · Color: ${v.color}` : ''}
                          </p>
                        </div>
                        <span className="font-semibold text-[#1f1218]">
                          {formatRwf(v.priceRwf)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {rejectMode && (
                <form onSubmit={handleReject} className="space-y-2 rounded-md border border-rose-200 bg-rose-50/50 p-3">
                  <label className="block font-semibold text-rose-900">
                    Rejection Reason (sent to seller)
                  </label>
                  <textarea
                    required
                    minLength={5}
                    rows={3}
                    value={reasonInput}
                    onChange={(e) => setReasonInput(e.target.value)}
                    placeholder="Explain what needs to be corrected before resubmission..."
                    className="w-full rounded border border-rose-200 bg-white px-3 py-2 text-xs focus:border-rose-500 focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setRejectMode(false)}
                      className="rounded border border-[#e0cfd7] bg-white px-3 py-1.5 font-semibold text-[#5e4450]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={deciding}
                      className="rounded bg-rose-700 px-3 py-1.5 font-semibold text-white hover:bg-rose-800"
                    >
                      Confirm Reject
                    </button>
                  </div>
                </form>
              )}

              {suspendMode && (
                <form onSubmit={handleSuspend} className="space-y-2 rounded-md border border-amber-200 bg-amber-50/50 p-3">
                  <label className="block font-semibold text-amber-900">
                    Suspension Reason (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={reasonInput}
                    onChange={(e) => setReasonInput(e.target.value)}
                    placeholder="Reason for suspending this listing..."
                    className="w-full rounded border border-amber-200 bg-white px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setSuspendMode(false)}
                      className="rounded border border-[#e0cfd7] bg-white px-3 py-1.5 font-semibold text-[#5e4450]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={deciding}
                      className="rounded bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
                    >
                      Confirm Suspend
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#ebdfe5] px-6 py-4 text-xs">
              {selected.status !== 'PUBLISHED' && (
                <button
                  type="button"
                  disabled={deciding}
                  onClick={() => handleApprove(selected)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3.5 py-2 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve &amp; Publish
                </button>
              )}

              {selected.status !== 'REJECTED' && (
                <button
                  type="button"
                  disabled={deciding}
                  onClick={() => {
                    setSuspendMode(false);
                    setRejectMode(true);
                    setReasonInput('');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 px-3.5 py-2 font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </button>
              )}

              {selected.status !== 'SUSPENDED' && (
                <button
                  type="button"
                  disabled={deciding}
                  onClick={() => {
                    setRejectMode(false);
                    setSuspendMode(true);
                    setReasonInput('');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 px-3.5 py-2 font-semibold text-amber-800 hover:bg-amber-50 disabled:opacity-50"
                >
                  <Ban className="h-3.5 w-3.5" />
                  Suspend
                </button>
              )}

              {selected.status !== 'ARCHIVED' && (
                <button
                  type="button"
                  disabled={deciding}
                  onClick={() => handleArchive(selected)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#e0cfd7] px-3.5 py-2 font-semibold text-[#5e4450] hover:bg-[#f7f2f4] disabled:opacity-50"
                >
                  <Archive className="h-3.5 w-3.5" />
                  Archive
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {editorOpen && accessToken && (
        <ProductEditorModal
          mode="admin"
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
