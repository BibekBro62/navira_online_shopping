import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ImagePlus, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';

import { TextAreaField, TextField } from '@/components/forms/fields';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { getApiErrorMessage } from '@/lib/axios';
import { cn } from '@/lib/cn';
import { adminGetProduct, createProduct, updateProduct } from '@/services/admin.service';
import type { ProductImage } from '@/types/api';
import { GENDERS, PRODUCT_CATEGORIES, SIZES } from '@/utils/constants';

interface VariantDraft {
  sku: string;
  size: string;
  colorName: string;
  colorHex: string;
  stock: string;
  isActive: boolean;
}

const emptyVariant = (): VariantDraft => ({
  sku: '',
  size: 'M',
  colorName: '',
  colorHex: '#000000',
  stock: '0',
  isActive: true,
});

const variantSchema = z.object({
  sku: z.string().trim().toUpperCase().max(40).regex(/^[A-Z0-9][A-Z0-9-_]*$/, 'Invalid SKU characters'),
  size: z.enum(SIZES),
  colorName: z.string().trim().min(1, 'Color name is required').max(50),
  colorHex: z.string().trim().regex(/^#([0-9a-fA-F]{6})$/, 'Use a #RRGGBB hex color'),
  stock: z.number().int().min(0),
  isActive: z.boolean(),
});

const payloadSchema = z
  .object({
    name: z.string().trim().min(3).max(160),
    slug: z.string().trim().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Invalid slug').optional(),
    description: z.string().trim().min(10).max(10_000),
    brand: z.string().trim().max(80).optional(),
    fabricComposition: z.string().trim().min(1, 'Fabric composition is required').max(500),
    careInstructions: z.string().trim().min(1, 'Care instructions are required').max(2000),
    category: z.enum(PRODUCT_CATEGORIES),
    gender: z.enum(['men', 'women', 'unisex', 'kids']),
    price: z.number().int().min(0),
    compareAtPrice: z.number().int().min(0).nullable().optional(),
    variants: z.array(variantSchema).min(1, 'At least one variant is required'),
    tags: z.array(z.string().trim().min(1).max(30)).max(20).optional(),
    isFeatured: z.boolean(),
    isActive: z.boolean(),
  })
  .refine((value) => new Set(value.variants.map((variant) => variant.sku)).size === value.variants.length, {
    message: 'Variant SKUs must be unique',
  })
  .refine(
    (value) => value.compareAtPrice == null || value.compareAtPrice >= value.price,
    { message: 'Compare-at price must be ≥ price' },
  );

interface NewImageFile {
  file: File;
  previewUrl: string;
}

export function AdminProductFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const populatedForId = useRef<string | null>(null);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<string>('Shirts');
  const [gender, setGender] = useState<string>('men');
  const [priceNpr, setPriceNpr] = useState('');
  const [compareAtPriceNpr, setCompareAtPriceNpr] = useState('');
  const [description, setDescription] = useState('');
  const [fabricComposition, setFabricComposition] = useState('');
  const [careInstructions, setCareInstructions] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [variants, setVariants] = useState<VariantDraft[]>([emptyVariant()]);
  // Bulk generator: pick sizes × colors once, every SKU row is built for you.
  const [bulkSizes, setBulkSizes] = useState<string[]>(['M', 'L']);
  const [bulkColors, setBulkColors] = useState<{ name: string; hex: string }[]>([
    { name: 'Black', hex: '#111111' },
  ]);
  const [bulkSkuPrefix, setBulkSkuPrefix] = useState('');
  const [bulkStock, setBulkStock] = useState('10');
  const [existingImages, setExistingImages] = useState<ProductImage[]>([]);
  const [removedPublicIds, setRemovedPublicIds] = useState<string[]>([]);
  const [newImages, setNewImages] = useState<NewImageFile[]>([]);

  const productQuery = useQuery({
    queryKey: ['admin', 'product', id],
    queryFn: () => adminGetProduct(id!),
    enabled: isEdit,
  });

  useEffect(() => {
    const product = productQuery.data;
    if (!product || populatedForId.current === product._id) return;
    populatedForId.current = product._id;
    setName(product.name);
    setSlug(product.slug);
    setBrand(product.brand);
    setCategory(product.category);
    setGender(product.gender);
    setPriceNpr(String(product.price / 100));
    setCompareAtPriceNpr(product.compareAtPrice ? String(product.compareAtPrice / 100) : '');
    setDescription(product.description);
    setFabricComposition(product.fabricComposition);
    setCareInstructions(product.careInstructions);
    setTagsInput(product.tags.join(', '));
    setIsFeatured(product.isFeatured);
    setIsActive(product.isActive);
    setVariants(
      product.variants.map((variant) => ({
        sku: variant.sku,
        size: variant.size,
        colorName: variant.colorName,
        colorHex: variant.colorHex,
        stock: String(variant.stock),
        isActive: variant.isActive,
      })),
    );
    setExistingImages(product.images);
  }, [productQuery.data]);

  // Revoke object URLs for discarded previews.
  useEffect(() => {
    return () => {
      if (populatedForId.current) newImages.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mutation = useMutation({
    mutationFn: async (formData: FormData) =>
      isEdit ? updateProduct(id!, formData) : createProduct(formData),
    onSuccess: () => {
      toast.success(isEdit ? 'Product updated' : 'Product created');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      navigate('/admin/products');
    },
    onError: (error) => toast.error(getApiErrorMessage(error)),
  });

  const updateVariant = (index: number, patch: Partial<VariantDraft>) => {
    setVariants((current) =>
      current.map((variant, position) => (position === index ? { ...variant, ...patch } : variant)),
    );
  };

  const generateBulkVariants = () => {
    const colors = bulkColors.filter((color) => color.name.trim());
    const sizes = SIZES.filter((size) => bulkSizes.includes(size));
    if (sizes.length === 0 || colors.length === 0) {
      toast.error('Pick at least one size and one color first');
      return;
    }
    const prefix = (
      bulkSkuPrefix.trim() ||
      name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 14) ||
      'item'
    ).toUpperCase();
    const parsedStock = Number.parseInt(bulkStock, 10);
    const stock = Number.isFinite(parsedStock) && parsedStock >= 0 ? parsedStock : 0;

    const isBlankSingleRow =
      variants.length === 1 && !variants[0].sku.trim() && !variants[0].colorName.trim();
    const base = isBlankSingleRow ? [] : variants;
    const existingKeys = new Set(
      base.map((variant) => `${variant.sku}|${variant.size}|${variant.colorName.trim().toLowerCase()}`),
    );

    const created: VariantDraft[] = [];
    for (const size of sizes) {
      for (const color of colors) {
        const colorCode =
          color.name.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'COL';
        const sku = `${prefix}-${size}-${colorCode}`;
        const key = `${sku}|${size}|${color.name.trim().toLowerCase()}`;
        if (existingKeys.has(key)) continue;
        created.push({
          sku,
          size,
          colorName: color.name.trim(),
          colorHex: /^#[0-9a-fA-F]{6}$/.test(color.hex) ? color.hex : '#000000',
          stock: String(stock),
          isActive: true,
        });
      }
    }

    if (created.length === 0) {
      toast.info('Those combinations already exist below');
      return;
    }
    setVariants([...base, ...created]);
    toast.success(
      `Added ${created.length} variant${created.length === 1 ? '' : 's'} — edit any SKU or stock row anytime`,
    );
  };

  const onFilesSelected = (files: FileList | null) => {
    if (!files?.length) return;
    const room = 8 - (existingImages.length - removedPublicIds.length) - newImages.length;
    const accepted = [...files].slice(0, Math.max(0, room));
    if (accepted.length < files.length) {
      toast.info('A product can have at most 8 images');
    }
    setNewImages((current) => [
      ...current,
      ...accepted.map((file) => ({ file, previewUrl: URL.createObjectURL(file) })),
    ]);
  };

  const removeExistingImage = (publicId: string) => {
    setRemovedPublicIds((current) => [...current, publicId]);
    setExistingImages((current) => current.filter((image) => image.publicId !== publicId));
  };

  const removeNewImage = (previewUrl: string) => {
    URL.revokeObjectURL(previewUrl);
    setNewImages((current) => current.filter((item) => item.previewUrl !== previewUrl));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();

    const totalImages = existingImages.length + newImages.length;
    if (!isEdit && totalImages === 0) {
      toast.error('Add at least one product image');
      return;
    }
    if (isEdit && totalImages === 0) {
      toast.error('A product must keep at least one image');
      return;
    }

    const price = Math.round(Number.parseFloat(priceNpr) * 100);
    const comparePrice = compareAtPriceNpr.trim()
      ? Math.round(Number.parseFloat(compareAtPriceNpr) * 100)
      : null;

    const payload = {
      name,
      slug: slug.trim() || undefined,
      brand: brand.trim() || undefined,
      category,
      gender,
      description,
      fabricComposition,
      careInstructions,
      price,
      compareAtPrice: comparePrice,
      variants: variants.map((variant) => ({
        ...variant,
        sku: variant.sku.trim().toUpperCase(),
        stock: Number.parseInt(variant.stock, 10),
      })),
      tags: tagsInput.split(',').map((tag) => tag.trim()).filter(Boolean),
      isFeatured,
      isActive,
    };

    const parsed = payloadSchema.safeParse(payload);
    if (!parsed.success) {
      const messages = parsed.error.issues.map((issue) => issue.message);
      toast.error(messages[0] ?? 'Please fix the form errors', {
        description: messages.length > 1 ? messages.slice(1).join(' · ') : undefined,
      });
      return;
    }

    const formData = new FormData();
    formData.append('payload', JSON.stringify(parsed.data));
    if (isEdit && removedPublicIds.length > 0) {
      formData.append('removedImages', JSON.stringify(removedPublicIds));
    }
    for (const item of newImages) formData.append('images', item.file);
    mutation.mutate(formData);
  };

  if (isEdit && productQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (isEdit && productQuery.isError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 px-6 py-12 text-center text-sm text-rose-700">
        This product could not be loaded. It may have been archived in another tab — head back to the catalog list.
        <div className="mt-4">
          <Link to="/admin/products" className="font-bold underline">Back to products</Link>
        </div>
      </div>
    );
  }

  const selectClasses =
    'w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm outline-none focus:border-admin-indigo';
  const checkboxRow = (
    label: string,
    checked: boolean,
    onChange: (value: boolean) => void,
  ) => (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-charcoal">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4.5 w-4.5 accent-admin-indigo"
      />
      {label}
    </label>
  );

  return (
    <div>
      <Link to="/admin/products" className="flex items-center gap-1.5 text-sm font-bold text-slate-500 transition hover:text-admin-indigo">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to products
      </Link>
      <h1 className="mt-3 font-display text-4xl font-semibold text-slate-900">
        {isEdit ? 'Edit Product' : 'New Product'}
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Prices are entered in Rs. and stored as paisa. Each size × color row is its own SKU with its own stock.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-6" noValidate>
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-label="Product details">
          <h2 className="font-display text-xl font-semibold text-slate-900">Details</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <TextField label="Name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Oxford Cotton Shirt" />
            <TextField label="Slug (optional)" value={slug} onChange={(event) => setSlug(event.target.value)} placeholder="auto-generated from name" />
            <div className="space-y-1.5">
              <label htmlFor="product-category" className="block text-xs font-semibold tracking-wide text-charcoal uppercase">Category</label>
              <select id="product-category" value={category} onChange={(event) => setCategory(event.target.value)} className={selectClasses}>
                {PRODUCT_CATEGORIES.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="product-gender" className="block text-xs font-semibold tracking-wide text-charcoal uppercase">Gender</label>
              <select id="product-gender" value={gender} onChange={(event) => setGender(event.target.value)} className={selectClasses}>
                {GENDERS.map((item) => (
                  <option key={item.value} value={item.value}>{item.label}</option>
                ))}
              </select>
            </div>
            <TextField label="Brand (optional)" value={brand} onChange={(event) => setBrand(event.target.value)} placeholder="Navira" optional />
            <TextField label="Tags (comma separated)" value={tagsInput} onChange={(event) => setTagsInput(event.target.value)} placeholder="oxford, office, summer" optional />
            <TextField label="Price (Rs.)" inputMode="decimal" value={priceNpr} onChange={(event) => setPriceNpr(event.target.value)} placeholder="1499" />
            <TextField label="Compare-at price (Rs., optional)" inputMode="decimal" value={compareAtPriceNpr} onChange={(event) => setCompareAtPriceNpr(event.target.value)} placeholder="1999 — shown struck-through" optional />
            <TextField label="Fabric composition" value={fabricComposition} onChange={(event) => setFabricComposition(event.target.value)} placeholder="100% cotton" />
            <TextField label="Care instructions" value={careInstructions} onChange={(event) => setCareInstructions(event.target.value)} placeholder="Machine wash cold…" />
            <div className="sm:col-span-2">
              <TextAreaField label="Description" value={description} onChange={(event) => setDescription(event.target.value)} rows={4} placeholder="Tell the story of this piece…" />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-6">
            {checkboxRow('Featured on the storefront', isFeatured, setIsFeatured)}
            {checkboxRow('Active (visible in store)', isActive, setIsActive)}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-label="Images">
          <h2 className="font-display text-xl font-semibold text-slate-900">Images</h2>
          <p className="mt-1 text-sm text-slate-400">Up to 8 images (JPEG, PNG, WebP, AVIF · max 5 MB each). First image is the cover.</p>
          <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {existingImages.map((image) => (
              <figure key={image.publicId} className="group relative overflow-hidden rounded-xl">
                <img src={image.url} alt={image.alt || 'Product'} className="aspect-[3/4] w-full object-cover" />
                <button
                  type="button"
                  onClick={() => removeExistingImage(image.publicId)}
                  aria-label="Remove image"
                  className="absolute top-1.5 right-1.5 rounded-full bg-obsidian/70 p-1.5 text-white opacity-0 transition group-hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
                {image.isPrimary && (
                  <span className="absolute bottom-1.5 left-1.5 rounded-md bg-obsidian/70 px-1.5 py-0.5 text-[9px] font-bold tracking-widest text-white uppercase">Cover</span>
                )}
              </figure>
            ))}
            {newImages.map((item) => (
              <figure key={item.previewUrl} className="group relative overflow-hidden rounded-xl ring-2 ring-admin-indigo/60">
                <img src={item.previewUrl} alt={item.file.name} className="aspect-[3/4] w-full object-cover" />
                <button
                  type="button"
                  onClick={() => removeNewImage(item.previewUrl)}
                  aria-label={`Remove ${item.file.name}`}
                  className="absolute top-1.5 right-1.5 rounded-full bg-obsidian/70 p-1.5 text-white opacity-0 transition group-hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" aria-hidden />
                </button>
                <span className="absolute bottom-1.5 left-1.5 rounded-md bg-admin-indigo px-1.5 py-0.5 text-[9px] font-bold tracking-widest text-white uppercase">New</span>
              </figure>
            ))}
            <label className="flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-admin-canvas text-slate-400 transition hover:border-admin-indigo hover:text-admin-indigo">
              <ImagePlus className="h-6 w-6" aria-hidden />
              <span className="text-xs font-bold">Add images</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                multiple
                className="sr-only"
                onChange={(event) => onFilesSelected(event.target.files)}
              />
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" aria-label="Variants and stock">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-slate-900">Variants &amp; Stock</h2>
              <p className="text-sm text-slate-400">Every row is a purchasable SKU. Stock is reserved atomically at checkout.</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setVariants((current) => [...current, emptyVariant()])}
            >
              <Plus className="h-4 w-4" aria-hidden /> Add Variant
            </Button>
          </div>

          {/* Bulk sizes × colors generator */}
          <div className="mt-5 rounded-2xl border border-dashed border-admin-indigo/40 bg-indigo-50/40 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                Quick-generate sizes × colors
              </h3>
              <span className="text-[11px] font-bold tracking-wider text-admin-indigo uppercase">
                Fastest way to add a full size run
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Tick the available sizes, list the colors, set a starting stock — every SKU row
              is built for you. Tweak any row afterwards.
            </p>

            <div className="mt-4">
              <span className="block text-xs font-semibold tracking-wide text-charcoal uppercase">
                Available sizes
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {SIZES.map((size) => {
                  const active = bulkSizes.includes(size);
                  return (
                    <button
                      key={size}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setBulkSizes((current) =>
                          active ? current.filter((item) => item !== size) : [...current, size],
                        )
                      }
                      className={cn(
                        'min-w-11 rounded-xl border px-2 py-2 text-sm font-bold transition',
                        active
                          ? 'border-admin-indigo bg-admin-indigo text-white shadow-sm'
                          : 'border-slate-200 bg-white hover:border-admin-indigo',
                      )}
                    >
                      {size === 'FREE' ? 'One' : size}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_260px]">
              <div>
                <span className="block text-xs font-semibold tracking-wide text-charcoal uppercase">
                  Colors
                </span>
                <div className="mt-2 space-y-2">
                  {bulkColors.map((color, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <input
                        type="color"
                        value={/^#[0-9a-fA-F]{6}$/.test(color.hex) ? color.hex : '#000000'}
                        onChange={(event) =>
                          setBulkColors((current) =>
                            current.map((item, position) =>
                              position === index ? { ...item, hex: event.target.value } : item,
                            ),
                          )
                        }
                        aria-label={`Pick a hex color${color.name ? ` for ${color.name}` : ''}`}
                        className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-white p-1"
                      />
                      <input
                        value={color.name}
                        onChange={(event) =>
                          setBulkColors((current) =>
                            current.map((item, position) =>
                              position === index ? { ...item, name: event.target.value } : item,
                            ),
                          )
                        }
                        placeholder="Color name — e.g. Navy"
                        aria-label="Color name"
                        className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm shadow-sm outline-none placeholder:text-slate-400 focus:border-admin-indigo"
                      />
                      <input
                        value={color.hex}
                        onChange={(event) =>
                          setBulkColors((current) =>
                            current.map((item, position) =>
                              position === index ? { ...item, hex: event.target.value } : item,
                            ),
                          )
                        }
                        placeholder="#000080"
                        aria-label="Color hex value"
                        className="w-24 shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2.5 font-mono text-sm shadow-sm outline-none focus:border-admin-indigo"
                      />
                      <button
                        type="button"
                        disabled={bulkColors.length <= 1}
                        onClick={() =>
                          setBulkColors((current) => current.filter((_, position) => position !== index))
                        }
                        aria-label="Remove color"
                        className="shrink-0 rounded-full p-2 text-slate-400 transition hover:bg-rose-50 hover:text-sale disabled:opacity-25"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setBulkColors((current) => [...current, { name: '', hex: '#000000' }])}
                  className="mt-2 flex items-center gap-1 text-sm font-bold text-admin-indigo hover:underline"
                >
                  <Plus className="h-4 w-4" aria-hidden /> Add color
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  label="SKU prefix"
                  value={bulkSkuPrefix}
                  onChange={(event) => setBulkSkuPrefix(event.target.value.toUpperCase())}
                  placeholder="Auto from name"
                  className="font-mono uppercase"
                />
                <TextField
                  label="Stock each"
                  inputMode="numeric"
                  value={bulkStock}
                  onChange={(event) => setBulkStock(event.target.value)}
                  placeholder="10"
                />
              </div>
            </div>

            <Button
              type="button"
              onClick={generateBulkVariants}
              className="mt-5 bg-admin-indigo hover:bg-admin-indigo-deep"
            >
              <Sparkles className="h-4 w-4" aria-hidden />
              Generate {bulkSizes.length} × {bulkColors.filter((c) => c.name.trim()).length} variants
            </Button>
          </div>

          <div className="mt-5 space-y-3">
            {variants.map((variant, index) => (
              <div key={index} className="grid items-end gap-3 rounded-xl border border-slate-100 bg-admin-canvas p-4 sm:grid-cols-[1.2fr_0.7fr_1fr_1fr_0.7fr_auto_auto]">
                <TextField
                  label="SKU"
                  value={variant.sku}
                  onChange={(event) => updateVariant(index, { sku: event.target.value.toUpperCase() })}
                  placeholder="SHIRT-M-BLK"
                  className="font-mono uppercase"
                />
                <div className="space-y-1.5">
                  <label htmlFor={`variant-size-${index}`} className="block text-xs font-semibold tracking-wide text-charcoal uppercase">Size</label>
                  <select
                    id={`variant-size-${index}`}
                    value={variant.size}
                    onChange={(event) => updateVariant(index, { size: event.target.value })}
                    className={selectClasses}
                  >
                    {SIZES.map((size) => (
                      <option key={size} value={size}>{size === 'FREE' ? 'One Size' : size}</option>
                    ))}
                  </select>
                </div>
                <TextField
                  label="Color name"
                  value={variant.colorName}
                  onChange={(event) => updateVariant(index, { colorName: event.target.value })}
                  placeholder="Black"
                />
                <TextField
                  label="Hex"
                  value={variant.colorHex}
                  onChange={(event) => updateVariant(index, { colorHex: event.target.value })}
                  placeholder="#000000"
                  className="font-mono"
                />
                <TextField
                  label="Stock"
                  inputMode="numeric"
                  value={variant.stock}
                  onChange={(event) => updateVariant(index, { stock: event.target.value })}
                  placeholder="0"
                />
                <label className="flex items-center gap-2 pb-3 text-sm font-semibold text-charcoal">
                  <input
                    type="checkbox"
                    checked={variant.isActive}
                    onChange={(event) => updateVariant(index, { isActive: event.target.checked })}
                    className="h-4 w-4 accent-admin-indigo"
                  />
                  Active
                </label>
                <button
                  type="button"
                  disabled={variants.length <= 1}
                  onClick={() => setVariants((current) => current.filter((_, position) => position !== index))}
                  aria-label={`Remove variant ${index + 1}`}
                  className="mb-1.5 rounded-full p-2.5 text-slate-400 transition hover:bg-rose-50 hover:text-sale disabled:opacity-25"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </div>
            ))}
          </div>
          {variants.length === 0 && (
            <p className="mt-3 text-sm text-sale">A product needs at least one variant.</p>
          )}
        </section>

        <div className={cn('flex flex-wrap gap-3')}>
          <Button type="submit" size="lg" loading={mutation.isPending} className="bg-admin-indigo hover:bg-admin-indigo-deep">
            {isEdit ? 'Save Changes' : 'Create Product'}
          </Button>
          <Link to="/admin/products">
            <Button type="button" variant="ghost" size="lg">Cancel</Button>
          </Link>
        </div>
      </form>
    </div>
  );
}

export default AdminProductFormPage;
