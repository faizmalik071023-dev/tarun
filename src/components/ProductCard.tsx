import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ShoppingCart, Wrench } from 'lucide-react';
import { Product } from '../types/index.ts';
import { formatInr, useCart } from '../context/CartContext.tsx';

interface ProductCardProps {
  product: Product;
}

const AVAILABILITY_LABELS: Record<string, { label: string; colorClass: string }> = {
  in_stock: { label: 'In Stock', colorClass: 'text-emerald-700' },
  on_order: { label: 'Available on Order', colorClass: 'text-amber-700' },
  out_of_stock: { label: 'Currently Out of Stock', colorClass: 'text-red-700' },
};

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { addItem } = useCart();
  const [imgFailed, setImgFailed] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  const primaryImage = product.images[0];
  const availability = AVAILABILITY_LABELS[product.availability] || AVAILABILITY_LABELS.in_stock;
  const canPurchase = product.availability !== 'out_of_stock' && product.unitPriceInr > 0;

  const vehicleSummary =
    product.compatibilities.length > 0
      ? product.compatibilities
          .slice(0, 2)
          .map((vc) => `${vc.make.replace(' (Sample)', '')} ${vc.model}`)
          .join(' · ')
      : 'Confirm vehicle compatibility on enquiry';

  const handleAddToCart = () => {
    if (!canPurchase) return;
    addItem(product, 1);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  };

  return (
    <article className="group bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:border-slate-300">
      {/* Uniform 4:3 Studio Product Image Frame */}
      <Link
        to={`/products/${product.slug}`}
        className="relative block aspect-[4/3] bg-slate-100 overflow-hidden border-b border-slate-200"
      >
        {primaryImage && !imgFailed ? (
          <img
            src={primaryImage.imageUrl}
            alt={primaryImage.altText || product.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-500">
            <Wrench className="w-8 h-8 mb-2 text-slate-400" />
            <span className="text-xs font-mono">{product.sku}</span>
          </div>
        )}
      </Link>

      {/* Clean Unboxed Metadata & Content */}
      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-slate-500 mb-2">
          <span>{product.categoryName}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-600">{product.sku}</span>
          {product.isSampleData && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-700 font-medium">Sample Data</span>
            </>
          )}
        </div>

        <Link to={`/products/${product.slug}`} className="block">
          <h3 className="text-base font-semibold text-[#0B1F3A] leading-snug group-hover:text-[#C8102E] transition-colors line-clamp-2">
            {product.name}
          </h3>
        </Link>

        <p className="mt-2 text-sm text-slate-600 line-clamp-2 leading-relaxed">
          {product.shortDescription}
        </p>

        {/* Unit Price Row */}
        <div className="mt-3.5 flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono text-lg font-bold text-[#0B1F3A] tabular-nums">
              {product.unitPriceInr > 0 ? formatInr(product.unitPriceInr) : 'On Quote'}
            </span>
            {product.unitPriceInr > 0 && (
              <span className="text-[11px] text-slate-500">+ 18% GST</span>
            )}
          </div>
          {product.isSampleData && product.unitPriceInr > 0 && (
            <span className="text-[11px] font-medium text-amber-700">Sample Price</span>
          )}
        </div>

        <div className="mt-3.5 pt-3 border-t border-slate-100 space-y-1.5 text-xs">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-slate-500 shrink-0">Brand</span>
            <span className="font-medium text-slate-800 truncate">{product.brand}</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-slate-500 shrink-0">Fits</span>
            <span className="text-slate-700 truncate text-right">{vehicleSummary}</span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-slate-500 shrink-0">Status</span>
            <span className={`font-medium ${availability.colorClass}`}>{availability.label}</span>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
          <Link
            to={`/products/${product.slug}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1F3A] hover:text-[#C8102E] transition-colors whitespace-nowrap"
          >
            <span>Specs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              to={`/enquiry?product=${encodeURIComponent(product.name)}&sku=${encodeURIComponent(
                product.sku
              )}&productId=${product.id}`}
              className="inline-flex items-center justify-center px-2.5 py-1.5 text-xs font-semibold text-[#0B1F3A] border border-slate-300 hover:bg-slate-50 rounded transition-colors whitespace-nowrap"
            >
              Enquire
            </Link>
            <button
              type="button"
              disabled={!canPurchase}
              onClick={handleAddToCart}
              className={`inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-white rounded transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
                justAdded
                  ? 'bg-emerald-700 hover:bg-emerald-700'
                  : 'bg-[#C8102E] hover:bg-[#A60D25]'
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Added</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>Add to Cart</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

