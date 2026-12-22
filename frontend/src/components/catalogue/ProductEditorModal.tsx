import {
  ImagePlus,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { ApiError, resolveApiAssetUrl } from '../../services/api';
import { catalogueApi } from '../../services/catalogueApi';
import type {
  CreateProductPayload,
  ManagedProduct,
  PublicCategory,
  UpdateProductPayload,
  UpsertVariantPayload,
} from '../../types/catalogue';

interface ProductEditorModalProps {
  mode: 'seller' | 'admin';
  accessToken: string;
  categories: PublicCategory[];
  product: ManagedProduct | null;
  onClose: () => void;
  onSaved: (saved: ManagedProduct) => void;
}

interface VariantDraft {
  id?: string;
  sku: string;
  title: string;
  size: string;
  color: string;
  priceRwf: string;
  compareAtPriceRwf: string;
  isActive: boolean;
  isAvailable: boolean;
}

const EMPTY_VARIANT = (): VariantDraft => ({
  sku: '',
  title: '',
  size: '',
  color: '',
  priceRwf: '',
  compareAtPriceRwf: '',
  isActive: true,
  isAvailable: true,
});

export function ProductEditorModal({
  mode,
  accessToken,
  categories,
  product: initialProduct,
  onClose,
  onSaved,
}: ProductEditorModalProps) {
  const [product, setProduct] = useState<ManagedProduct | null>(initialProduct);
  const [categoryId, setCategoryId] = useState(initialProduct?.categoryId ?? '');
  const [name, setName] = useState(initialProduct?.name ?? '');
  const [brand, setBrand] = useState(initialProduct?.brand ?? '');
  const [shortDescription, setShortDescription] = useState(
    initialProduct?.shortDescription ?? '',
  );
  const [description, setDescription] = useState(initialProduct?.description ?? '');
  const [basePriceRwf, setBasePriceRwf] = useState(
    initialProduct ? String(initialProduct.basePriceRwf) : '',
  );
  const [compareAtPriceRwf, setCompareAtPriceRwf] = useState(
    initialProduct?.compareAtPriceRwf ? String(initialProduct.compareAtPriceRwf) : '',
  );
  const [isAvailable, setIsAvailable] = useState(initialProduct?.isAvailable ?? true);
  const [isFeatured, setIsFeatured] = useState(initialProduct?.isFeatured ?? false);
  const [publishImmediately, setPublishImmediately] = useState(mode === 'admin');
  const [seoTitle, setSeoTitle] = useState(initialProduct?.seoTitle ?? '');
  const [seoDescription, setSeoDescription] = useState(initialProduct?.seoDescription ?? '');
  const [hasVariants, setHasVariants] = useState(initialProduct?.hasVariants ?? false);
  const [variants, setVariants] = useState<VariantDraft[]>(() =>
    initialProduct?.variants.length
      ? initialProduct.variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          title: v.title,
          size: v.size ?? '',
          color: v.color ?? '',
          priceRwf: String(v.priceRwf),
          compareAtPriceRwf: v.compareAtPriceRwf ? String(v.compareAtPriceRwf) : '',
          isActive: v.isActive,
          isAvailable: v.isAvailable,
        }))
      : [],
  );

  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageBusyId, setImageBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!categoryId && categories.length > 0) {
      const firstChild = categories[0].children[0];
      setCategoryId(firstChild ? firstChild.id : categories[0].id);
    }
  }, [categories, categoryId]);

  const handleAddVariant = () => {
    setHasVariants(true);
    setVariants((prev) => [...prev, EMPTY_VARIANT()]);
  };

  const handleRemoveVariant = (index: number) => {
    setVariants((prev) => {
      const next = prev.filter((_, idx) => idx !== index);
      if (next.length === 0) setHasVariants(false);
      return next;
    });
  };

  const handleVariantChange = (
    index: number,
    field: keyof VariantDraft,
    value: string | boolean,
  ) => {
    setVariants((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)),
    );
  };

  const buildVariantPayloads = (): UpsertVariantPayload[] | undefined => {
    if (!hasVariants) return [];
    return variants.map((v, idx) => {
      const price = Number(v.priceRwf);
      const compareAt = v.compareAtPriceRwf.trim() ? Number(v.compareAtPriceRwf) : null;
      if (!Number.isInteger(price) || price < 100) {
        throw new Error(`Variant #${idx + 1}: Price must be at least 100 RWF.`);
      }
      if (compareAt !== null && (!Number.isInteger(compareAt) || compareAt < 100)) {
        throw new Error(`Variant #${idx + 1}: Compare-at price must be at least 100 RWF.`);
      }
      if (!v.sku.trim() || !v.title.trim()) {
        throw new Error(`Variant #${idx + 1}: SKU and title are required.`);
      }
      return {
        ...(v.id ? { id: v.id } : {}),
        sku: v.sku.trim(),
        title: v.title.trim(),
        ...(v.size.trim() ? { size: v.size.trim() } : {}),
        ...(v.color.trim() ? { color: v.color.trim() } : {}),
        priceRwf: price,
        compareAtPriceRwf: compareAt,
        isActive: v.isActive,
        isAvailable: v.isAvailable,
        sortOrder: idx,
      };
    });
  };

  const handleSubmit = async (e: FormEvent, keepOpenForImages = false) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const parsedBasePrice = Number(basePriceRwf);
    const parsedCompareAt = compareAtPriceRwf.trim() ? Number(compareAtPriceRwf) : null;

    if (!categoryId) {
      setError('Please select a product category.');
      return;
    }
    if (!Number.isInteger(parsedBasePrice) || parsedBasePrice < 100) {
      setError('Base price must be a whole number of at least 100 RWF.');
      return;
    }
    if (
      parsedCompareAt !== null &&
      (!Number.isInteger(parsedCompareAt) || parsedCompareAt < 100)
    ) {
      setError('Compare-at price must be at least 100 RWF.');
      return;
    }

    let variantPayloads: UpsertVariantPayload[] | undefined;
    try {
      variantPayloads = buildVariantPayloads();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid variant details.');
      return;
    }

    setSaving(true);
    try {
      let saved: ManagedProduct;
      if (!product) {
        const createPayload: CreateProductPayload = {
          categoryId,
          name: name.trim(),
          shortDescription: shortDescription.trim() || undefined,
          description: description.trim(),
          brand: brand.trim() || undefined,
          basePriceRwf: parsedBasePrice,
          compareAtPriceRwf: parsedCompareAt,
          hasVariants,
          isAvailable,
          ...(mode === 'admin' ? { isFeatured, publishImmediately } : {}),
          seoTitle: seoTitle.trim() || undefined,
          seoDescription: seoDescription.trim() || undefined,
          variants: variantPayloads,
        };

        saved =
          mode === 'admin'
            ? await catalogueApi.createPlatformProduct(accessToken, createPayload)
            : await catalogueApi.createSellerProduct(accessToken, createPayload);
      } else {
        const updatePayload: UpdateProductPayload = {
          categoryId,
          name: name.trim(),
          shortDescription: shortDescription.trim() || null,
          description: description.trim(),
          brand: brand.trim() || null,
          basePriceRwf: parsedBasePrice,
          compareAtPriceRwf: parsedCompareAt,
          hasVariants,
          isAvailable,
          ...(mode === 'admin' ? { isFeatured } : {}),
          seoTitle: seoTitle.trim() || null,
          seoDescription: seoDescription.trim() || null,
          variants: variantPayloads,
        };

        saved =
          mode === 'admin'
            ? await catalogueApi.updatePlatformProduct(accessToken, product.id, updatePayload)
            : await catalogueApi.updateSellerProduct(accessToken, product.id, updatePayload);
      }

      setProduct(saved);
      onSaved(saved);

      if (keepOpenForImages) {
        setNotice('Product saved. You can now upload and manage product images below.');
      } else {
        onClose();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !product) return;

    setUploadingImage(true);
    setError(null);
    setNotice(null);
    try {
      const updated =
        mode === 'admin'
          ? await catalogueApi.uploadAdminProductImage(accessToken, product.id, file)
          : await catalogueApi.uploadSellerProductImage(accessToken, product.id, file);
      setProduct(updated);
      onSaved(updated);
      setNotice('Image uploaded.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to upload image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSetPrimary = async (imageId: string) => {
    if (!product) return;
    setImageBusyId(imageId);
    setError(null);
    try {
      const updated =
        mode === 'admin'
          ? await catalogueApi.setPrimaryAdminProductImage(accessToken, product.id, imageId)
          : await catalogueApi.setPrimarySellerProductImage(accessToken, product.id, imageId);
      setProduct(updated);
      onSaved(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to update primary image.');
    } finally {
      setImageBusyId(null);
    }
  };

  const handleDeleteImage = async (imageId: string) => {
    if (!product) return;
    setImageBusyId(imageId);
    setError(null);
    try {
      const updated =
        mode === 'admin'
          ? await catalogueApi.deleteAdminProductImage(accessToken, product.id, imageId)
          : await catalogueApi.deleteSellerProductImage(accessToken, product.id, imageId);
      setProduct(updated);
      onSaved(updated);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to remove image.');
    } finally {
      setImageBusyId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-editor-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-[#e4d5dc] bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#ebdfe5] px-6 py-4">
          <div>
            <h2 id="product-editor-title" className="text-base font-bold text-[#1f1218]">
              {product
                ? `Edit ${mode === 'admin' ? 'TRENDY Official' : ''} Product`
                : mode === 'admin'
                  ? 'New TRENDY Official Product'
                  : 'Create New Product Draft'}
            </h2>
            <p className="text-xs text-[#705561]">
              {mode === 'seller'
                ? 'Save as a draft, attach images and variants, then submit for moderation.'
                : 'Managed under TRENDY Official (PLATFORM) ownership.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded p-1.5 text-[#705561] hover:bg-[#f7f2f4] hover:text-[#1f1218]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form
          onSubmit={(e) => handleSubmit(e, false)}
          className="flex-1 space-y-6 overflow-y-auto px-6 py-5"
        >
          {error && (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              {notice}
            </div>
          )}

          {/* Core Details */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#3f2a34]">
                Product Name <span className="text-[#b52e65]">*</span>
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={200}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Velvet Silk Massage Oil"
                className="w-full rounded-md border border-[#e0cfd7] px-3 py-2 text-sm text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3f2a34]">
                Category <span className="text-[#b52e65]">*</span>
              </label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-md border border-[#e0cfd7] bg-white px-3 py-2 text-sm text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
              >
                <option value="">Select category...</option>
                {categories.map((parent) => (
                  <optgroup key={parent.id} label={parent.name}>
                    <option value={parent.id}>{parent.name} (General)</option>
                    {parent.children.map((child) => (
                      <option key={child.id} value={child.id}>
                        {parent.name} — {child.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3f2a34]">
                Brand (optional)
              </label>
              <input
                type="text"
                maxLength={120}
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. TRENDY Essentials"
                className="w-full rounded-md border border-[#e0cfd7] px-3 py-2 text-sm text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3f2a34]">
                Base Price (RWF) <span className="text-[#b52e65]">*</span>
              </label>
              <input
                type="number"
                required
                min={100}
                step={1}
                value={basePriceRwf}
                onChange={(e) => setBasePriceRwf(e.target.value)}
                placeholder="25000"
                className="w-full rounded-md border border-[#e0cfd7] px-3 py-2 text-sm text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#3f2a34]">
                Compare-at Price (RWF, optional)
              </label>
              <input
                type="number"
                min={100}
                step={1}
                value={compareAtPriceRwf}
                onChange={(e) => setCompareAtPriceRwf(e.target.value)}
                placeholder="32000"
                className="w-full rounded-md border border-[#e0cfd7] px-3 py-2 text-sm text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#3f2a34]">
                Short Description (optional)
              </label>
              <input
                type="text"
                maxLength={320}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="Brief one-line summary shown in product listings"
                className="w-full rounded-md border border-[#e0cfd7] px-3 py-2 text-sm text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[#3f2a34]">
                Full Description <span className="text-[#b52e65]">*</span>
              </label>
              <textarea
                required
                minLength={10}
                maxLength={5000}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe materials, sizing, care instructions, and discreet packaging details..."
                className="w-full rounded-md border border-[#e0cfd7] px-3 py-2 text-sm text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
              />
            </div>
          </div>

          {/* Availability & Admin Flags */}
          <div className="flex flex-wrap items-center gap-6 rounded-md border border-[#ebdfe5] bg-[#fcfafa] px-4 py-3">
            <label className="flex items-center gap-2 text-xs font-medium text-[#1f1218]">
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                className="h-4 w-4 accent-[#b52e65]"
              />
              In Stock / Available
            </label>

            {mode === 'admin' && (
              <>
                <label className="flex items-center gap-2 text-xs font-medium text-[#1f1218]">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="h-4 w-4 accent-[#b52e65]"
                  />
                  Featured on Storefront
                </label>

                {!product && (
                  <label className="flex items-center gap-2 text-xs font-medium text-[#1f1218]">
                    <input
                      type="checkbox"
                      checked={publishImmediately}
                      onChange={(e) => setPublishImmediately(e.target.checked)}
                      className="h-4 w-4 accent-[#b52e65]"
                    />
                    Publish Immediately
                  </label>
                )}
              </>
            )}
          </div>

          {/* Variants Section */}
          <div className="space-y-3 rounded-md border border-[#ebdfe5] p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#3f2a34]">
                  Product Variants
                </h3>
                <p className="text-[11px] text-[#705561]">
                  Optional sizes, colors, or editions. Each variant requires a unique seller SKU.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddVariant}
                className="inline-flex items-center gap-1 rounded-md border border-[#d6c2cc] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#49152d] hover:bg-[#fcf6f9]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Variant
              </button>
            </div>

            {variants.length > 0 && (
              <div className="space-y-3">
                {variants.map((v, idx) => (
                  <div
                    key={v.id ?? `new-${idx}`}
                    className="rounded-md border border-[#ebdfe5] bg-[#fcfafa] p-3"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-[#5e4450]">
                        Variant #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveVariant(idx)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 hover:text-rose-900"
                      >
                        <Trash2 className="h-3 w-3" />
                        Remove
                      </button>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        placeholder="SKU (e.g. TR-BLK-M)"
                        value={v.sku}
                        onChange={(e) => handleVariantChange(idx, 'sku', e.target.value)}
                        className="rounded border border-[#e0cfd7] bg-white px-2.5 py-1.5 text-xs text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Title (e.g. Black / Medium)"
                        value={v.title}
                        onChange={(e) => handleVariantChange(idx, 'title', e.target.value)}
                        className="rounded border border-[#e0cfd7] bg-white px-2.5 py-1.5 text-xs text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                      />
                      <input
                        type="number"
                        required
                        min={100}
                        placeholder="Price (RWF)"
                        value={v.priceRwf}
                        onChange={(e) => handleVariantChange(idx, 'priceRwf', e.target.value)}
                        className="rounded border border-[#e0cfd7] bg-white px-2.5 py-1.5 text-xs text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Size (optional)"
                        value={v.size}
                        onChange={(e) => handleVariantChange(idx, 'size', e.target.value)}
                        className="rounded border border-[#e0cfd7] bg-white px-2.5 py-1.5 text-xs text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="Color (optional)"
                        value={v.color}
                        onChange={(e) => handleVariantChange(idx, 'color', e.target.value)}
                        className="rounded border border-[#e0cfd7] bg-white px-2.5 py-1.5 text-xs text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                      />
                      <input
                        type="number"
                        min={100}
                        placeholder="Compare-at RWF (opt.)"
                        value={v.compareAtPriceRwf}
                        onChange={(e) =>
                          handleVariantChange(idx, 'compareAtPriceRwf', e.target.value)
                        }
                        className="rounded border border-[#e0cfd7] bg-white px-2.5 py-1.5 text-xs text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                      />
                    </div>

                    <div className="mt-2 flex items-center gap-4 text-[11px] text-[#3f2a34]">
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={v.isActive}
                          onChange={(e) =>
                            handleVariantChange(idx, 'isActive', e.target.checked)
                          }
                          className="accent-[#b52e65]"
                        />
                        Active
                      </label>
                      <label className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={v.isAvailable}
                          onChange={(e) =>
                            handleVariantChange(idx, 'isAvailable', e.target.checked)
                          }
                          className="accent-[#b52e65]"
                        />
                        Available
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Product Images Section */}
          <div className="space-y-3 rounded-md border border-[#ebdfe5] p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#3f2a34]">
                  Product Images ({product?.images.length ?? 0}/8)
                </h3>
                <p className="text-[11px] text-[#705561]">
                  JPEG, PNG, or WebP up to 5 MB.
                </p>
              </div>

              {product ? (
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#49152d] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5e1b3a]">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingImage ? 'Uploading...' : 'Upload Image'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingImage || product.images.length >= 8}
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={(e) => handleSubmit(e, true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#b52e65] px-3 py-1.5 text-xs font-semibold text-[#b52e65] hover:bg-[#fcf2f6]"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  Save &amp; Add Images
                </button>
              )}
            </div>

            {product && product.images.length === 0 && (
              <p className="rounded border border-dashed border-[#e0cfd7] py-6 text-center text-xs text-[#8a707c]">
                No images uploaded yet. Upload a primary product image above.
              </p>
            )}

            {product && product.images.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {product.images.map((img) => {
                  const assetUrl = resolveApiAssetUrl(img.url) ?? img.url;
                  const busy = imageBusyId === img.id;
                  return (
                    <div
                      key={img.id}
                      className="overflow-hidden rounded-md border border-[#e4d5dc] bg-[#fcfafa]"
                    >
                      <div className="relative aspect-square bg-[#f4eef1]">
                        <img
                          src={assetUrl}
                          alt={img.altText || product.name}
                          className="h-full w-full object-cover"
                        />
                        {img.isPrimary && (
                          <span className="absolute top-1.5 left-1.5 rounded bg-[#b52e65] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            Primary
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between px-2 py-1.5 text-[11px]">
                        <button
                          type="button"
                          disabled={busy || img.isPrimary}
                          onClick={() => handleSetPrimary(img.id)}
                          className="inline-flex items-center gap-1 font-medium text-[#49152d] disabled:opacity-40"
                        >
                          <Star className="h-3 w-3" />
                          {img.isPrimary ? 'Main' : 'Set Main'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteImage(img.id)}
                          aria-label="Delete image"
                          className="text-rose-700 hover:text-rose-900 disabled:opacity-40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Optional SEO */}
          <details className="rounded-md border border-[#ebdfe5] px-4 py-3">
            <summary className="cursor-pointer text-xs font-semibold text-[#3f2a34]">
              SEO Metadata (Optional)
            </summary>
            <div className="mt-3 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#5e4450]">
                  SEO Title
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  className="w-full rounded-md border border-[#e0cfd7] px-3 py-1.5 text-xs text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#5e4450]">
                  SEO Description
                </label>
                <textarea
                  rows={2}
                  maxLength={320}
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  className="w-full rounded-md border border-[#e0cfd7] px-3 py-1.5 text-xs text-[#1f1218] focus:border-[#b52e65] focus:outline-none"
                />
              </div>
            </div>
          </details>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-[#ebdfe5] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-[#e0cfd7] px-4 py-2 text-xs font-semibold text-[#5e4450] hover:bg-[#f7f2f4]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-[#b52e65] px-5 py-2 text-xs font-semibold text-white hover:bg-[#9b2454] disabled:opacity-60"
            >
              {saving ? 'Saving...' : product ? 'Save Changes' : 'Save Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
