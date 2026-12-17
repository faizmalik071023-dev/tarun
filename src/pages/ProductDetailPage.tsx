import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CreditCard,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Wrench,
} from 'lucide-react';
import { Product } from '../types/index.ts';
import { ProductCard } from '../components/ProductCard.tsx';
import { useSettings } from '../context/SettingsContext.tsx';
import { formatInr, useCart } from '../context/CartContext.tsx';
import { useSeo } from '../hooks/useSeo.ts';
import { loadStaticCatalogSnapshot } from '../lib/catalogFallback.ts';

const AVAILABILITY_TEXT: Record<string, { label: string; color: string }> = {
  in_stock: { label: 'Available for Enquiry', color: 'text-emerald-700' },
  on_order: { label: 'Available on Order', color: 'text-amber-700' },
  out_of_stock: { label: 'Currently Out of Stock', color: 'text-red-700' },
};

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { settings, buildWhatsAppUrl } = useSettings();
  const { addItem, setDrawerOpen } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [compatSearch, setCompatSearch] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!slug) return;
      try {
        setLoading(true);
        const res = await fetch(`/api/products/${encodeURIComponent(slug)}`);
        if (res.status === 404) {
          const snap = await loadStaticCatalogSnapshot();
          const staticMatch = snap?.products?.find((p) => p.slug === slug);
          if (staticMatch && active) {
            setProduct(staticMatch);
            setRelated(
              (snap?.products || [])
                .filter((p) => p.categoryId === staticMatch.categoryId && p.id !== staticMatch.id)
                .slice(0, 4)
            );
            setActiveImageIdx(0);
            setError(null);
            return;
          }
          if (active) {
            setProduct(null);
            setError('The requested spare part could not be found.');
          }
          return;
        }
        if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
          const data = await res.json();
          if (active) {
            setProduct(data.product || null);
            setRelated(Array.isArray(data.related) ? data.related : []);
            setActiveImageIdx(0);
            setError(null);
          }
          return;
        }

        const snap = await loadStaticCatalogSnapshot();
        const staticMatch = snap?.products?.find((p) => p.slug === slug);
        if (!staticMatch) throw new Error('Unable to load product specifications.');
        if (active) {
          setProduct(staticMatch);
          setRelated(
            (snap?.products || [])
              .filter((p) => p.categoryId === staticMatch.categoryId && p.id !== staticMatch.id)
              .slice(0, 4)
          );
          setActiveImageIdx(0);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load product.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return () => {
      active = false;
    };
  }, [slug]);

  const jsonLd = useMemo(() => {
    if (!product) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      sku: product.sku,
      brand: {
        '@type': 'Brand',
        name: product.brand,
      },
      category: product.categoryName,
      description: product.description,
      image: product.images[0]?.imageUrl
        ? `${window.location.origin}${product.images[0].imageUrl}`
        : undefined,
    };
  }, [product]);

  useSeo({
    title: product
      ? `${product.name} (${product.sku}) | ${settings.businessName}`
      : `Product Specifications | ${settings.businessName}`,
    description: product
      ? `${product.shortDescription} Check technical specs and compatible vehicles at ${settings.businessName}.`
      : 'Inspect technical specifications and vehicle compatibility for Car AC spare parts.',
    canonicalPath: slug ? `/products/${slug}` : '/products',
    jsonLd,
  });

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6 h-[400px] bg-slate-100 rounded-lg animate-pulse" />
          <div className="lg:col-span-6 space-y-4">
            <div className="h-8 w-3/4 bg-slate-100 rounded animate-pulse" />
            <div className="h-24 w-full bg-slate-100 rounded animate-pulse" />
            <div className="h-12 w-1/2 bg-slate-100 rounded animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#0B1F3A]">Product Not Found</h1>
        <p className="mt-2 text-sm text-slate-600">{error || 'This listing is unavailable.'}</p>
        <Link
          to="/products"
          className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1F3A] rounded hover:bg-[#132F55]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to AC Parts Catalogue</span>
        </Link>
      </div>
    );
  }

  const activeImg = product.images[activeImageIdx] || product.images[0];
  const availability = AVAILABILITY_TEXT[product.availability] || AVAILABILITY_TEXT.in_stock;
  const specEntries = Object.entries(product.specifications || {});
  const filteredCompat = product.compatibilities.filter((vc) => {
    if (!compatSearch.trim()) return true;
    const q = compatSearch.trim().toLowerCase();
    return (
      vc.make.toLowerCase().includes(q) ||
      vc.model.toLowerCase().includes(q) ||
      vc.yearRange.toLowerCase().includes(q) ||
      (vc.engineOrVariant || '').toLowerCase().includes(q)
    );
  });

  const whatsappHref = buildWhatsAppUrl(
    `Hello ${settings.businessName}, I would like a quotation for:\nProduct: ${product.name}\nSKU: ${product.sku}\nCategory: ${product.categoryName}\nPlease share availability and pricing.`
  );

  return (
    <div className="bg-white">
      {/* Breadcrumbs */}
      <div className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
          <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs text-slate-500">
            <Link to="/" className="hover:text-[#0B1F3A]">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <Link to="/products" className="hover:text-[#0B1F3A]">
              Products
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <Link
              to={`/products?category=${encodeURIComponent(product.categorySlug)}`}
              className="hover:text-[#0B1F3A]"
            >
              {product.categoryName}
            </Link>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-[#0B1F3A] font-medium truncate max-w-[260px]">
              {product.name}
            </span>
          </nav>
        </div>
      </div>

      {/* Main Product Showcase & Contiguous Quotation Module */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left: Product Image Gallery */}
          <div className="lg:col-span-6 space-y-4">
            <div className="aspect-[4/3] w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-100 flex items-center justify-center">
              {activeImg ? (
                <img
                  src={activeImg.imageUrl}
                  alt={activeImg.altText || product.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-slate-400 p-8">
                  <Wrench className="w-12 h-12 mb-3" />
                  <span className="font-mono text-sm">{product.sku}</span>
                </div>
              )}
            </div>

            {product.images.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {product.images.map((img, idx) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`aspect-[4/3] rounded overflow-hidden border-2 transition-colors ${
                      idx === activeImageIdx
                        ? 'border-[#C8102E]'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <img
                      src={img.imageUrl}
                      alt={img.altText || `${product.name} view ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Contiguous Product Identity & Enquiry Module */}
          <div className="lg:col-span-6">
            <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1 text-xs text-slate-500 mb-3">
              <span>{product.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums font-medium text-slate-700">
                SKU: {product.sku}
              </span>
              {product.isSampleData && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 font-semibold">Sample Catalogue Data</span>
                </>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] leading-tight">
              {product.name}
            </h1>

            <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed">
              {product.shortDescription}
            </p>

            {/* Key Summary Grid */}
            <dl className="mt-6 grid grid-cols-2 gap-4 py-5 border-y border-slate-200 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Product Code (SKU)</dt>
                <dd className="mt-1 font-mono font-semibold text-[#0B1F3A] tabular-nums">
                  {product.sku}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Brand / Line</dt>
                <dd className="mt-1 font-semibold text-[#0B1F3A]">{product.brand}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Category</dt>
                <dd className="mt-1 font-medium text-slate-800">{product.categoryName}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Availability Status</dt>
                <dd className={`mt-1 font-semibold ${availability.color}`}>{availability.label}</dd>
              </div>
            </dl>

            {product.isSampleData && (
              <div className="mt-5 p-3.5 rounded border border-amber-200 bg-amber-50 text-xs text-amber-900 leading-relaxed">
                <strong>Sample Listing Notice:</strong> Specifications, brand label, and vehicle
                compatibility rows shown here are sample placeholders until verified inventory is
                entered by an administrator.
              </div>
            )}

            {/* Pricing & Direct Checkout Module */}
            <div className="mt-6 p-5 rounded-lg border border-slate-200 bg-slate-50 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="font-mono text-3xl font-bold text-[#0B1F3A] tabular-nums">
                    {product.unitPriceInr > 0 ? formatInr(product.unitPriceInr) : 'Price on Quote'}
                  </span>
                  {product.unitPriceInr > 0 && (
                    <span className="ml-2 text-xs text-slate-500">+ 18% GST · Free shipping ₹10,000+</span>
                  )}
                </div>
                {product.isSampleData && product.unitPriceInr > 0 && (
                  <span className="text-xs font-semibold text-amber-700">Sample Price</span>
                )}
              </div>

              {product.availability !== 'out_of_stock' && product.unitPriceInr > 0 && (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="inline-flex items-center justify-between sm:justify-start border border-slate-300 rounded bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="px-3 py-2.5 text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="px-4 text-sm font-mono font-semibold text-[#0B1F3A] tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(500, q + 1))}
                      aria-label="Increase quantity"
                      className="px-3 py-2.5 text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      addItem(product, quantity);
                      setAddedFeedback(true);
                      setDrawerOpen(true);
                      window.setTimeout(() => setAddedFeedback(false), 1600);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] rounded transition-colors whitespace-nowrap"
                  >
                    {addedFeedback ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Added to Cart</span>
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="w-4 h-4" />
                        <span>Add to Cart</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      addItem(product, quantity);
                      navigate('/checkout');
                    }}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#132F55] rounded transition-colors whitespace-nowrap"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Buy Now</span>
                  </button>
                </div>
              )}

              {/* Secondary Quotation & WhatsApp Actions */}
              <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row gap-3">
                <Link
                  to={`/enquiry?product=${encodeURIComponent(product.name)}&sku=${encodeURIComponent(
                    product.sku
                  )}&productId=${product.id}`}
                  className="flex-1 inline-flex items-center justify-center px-5 py-2.5 text-xs font-semibold text-[#0B1F3A] border border-slate-300 bg-white hover:bg-slate-100 rounded transition-colors whitespace-nowrap"
                >
                  Request Bulk Quotation
                </Link>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp Enquiry</span>
                </a>
              </div>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Supports online payment via Razorpay (UPI, Cards, NetBanking) and Cash on Delivery
              with GST invoice, plus bulk B2B quotations on enquiry.
            </p>
          </div>
        </div>

        {/* Full Description & Technical Specifications */}
        <div className="mt-14 pt-10 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6 space-y-4">
            <h2 className="text-xl font-bold text-[#0B1F3A]">Product Overview</h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">
              {product.description}
            </p>
          </div>

          <div className="lg:col-span-6">
            <h2 className="text-xl font-bold text-[#0B1F3A] mb-4">Technical Specifications</h2>
            {specEntries.length > 0 ? (
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-sm text-left">
                  <tbody className="divide-y divide-slate-200">
                    {specEntries.map(([key, val], i) => (
                      <tr key={key} className={i % 2 === 0 ? 'bg-slate-50/70' : 'bg-white'}>
                        <th className="py-3 px-4 font-medium text-slate-600 w-2/5">{key}</th>
                        <td className="py-3 px-4 font-medium text-[#0B1F3A] tabular-nums">{val}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                Contact our technical desk for complete dimensional drawings and part specifications.
              </p>
            )}
          </div>
        </div>

        {/* Vehicle Compatibility Matrix */}
        <div className="mt-14 pt-10 border-t border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-xl font-bold text-[#0B1F3A]">Vehicle Compatibility Matrix</h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                Verify make, model, production years, and fitment notes before submitting an order
                enquiry.
              </p>
            </div>
            {product.compatibilities.length > 1 && (
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={compatSearch}
                  onChange={(e) => setCompatSearch(e.target.value)}
                  placeholder="Filter vehicle model..."
                  aria-label="Filter compatible vehicles"
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded bg-white"
                />
              </div>
            )}
          </div>

          {filteredCompat.length > 0 ? (
            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Vehicle Make</th>
                    <th className="py-3 px-4">Model</th>
                    <th className="py-3 px-4">Year Range</th>
                    <th className="py-3 px-4">Engine / Variant</th>
                    <th className="py-3 px-4">Fitment Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredCompat.map((vc) => (
                    <tr key={vc.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-medium text-[#0B1F3A]">{vc.make}</td>
                      <td className="py-3 px-4 text-slate-800">{vc.model}</td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-700">
                        {vc.yearRange}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{vc.engineOrVariant || '—'}</td>
                      <td className="py-3 px-4 text-xs text-slate-500">{vc.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-4">
              No matching vehicle entries found. Please share your chassis / VIN or vehicle model
              in the enquiry form for manual verification.
            </p>
          )}
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <div className="mt-16 pt-10 border-t border-slate-200">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-[#0B1F3A]">Related AC Spare Parts</h2>
              <Link
                to={`/products?category=${encodeURIComponent(product.categorySlug)}`}
                className="text-sm font-semibold text-[#C8102E] hover:underline"
              >
                View category
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
