import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingCart, Trash2, Wrench, X } from 'lucide-react';
import { formatInr, useCart } from '../context/CartContext.tsx';

export const CartDrawer: React.FC = () => {
  const {
    items,
    drawerOpen,
    setDrawerOpen,
    updateQuantity,
    removeItem,
    itemCount,
    subtotalInr,
    gstInr,
    shippingInr,
    totalInr,
    gstRatePercent,
    freeShippingThresholdInr,
  } = useCart();

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, setDrawerOpen]);

  if (!drawerOpen) return null;

  const remainingForFreeShipping = Math.max(0, freeShippingThresholdInr - subtotalInr);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0B1F3A]/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Parts order cart"
      onClick={() => setDrawerOpen(false)}
    >
      <aside
        className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingCart className="w-5 h-5 text-[#0B1F3A]" />
            <h2 className="text-base font-bold text-[#0B1F3A]">
              Order Cart{' '}
              <span className="font-mono text-sm font-normal text-slate-500 tabular-nums">
                ({itemCount})
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close cart drawer"
            className="p-2 text-slate-500 hover:text-[#0B1F3A] hover:bg-slate-100 rounded transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Notice */}
        {items.length > 0 && (
          <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-200 text-xs text-slate-700">
            {remainingForFreeShipping === 0 ? (
              <span className="text-emerald-700 font-medium">
                Complimentary Pan-India dispatch unlocked on this order.
              </span>
            ) : (
              <span>
                Add{' '}
                <strong className="font-mono tabular-nums text-[#0B1F3A]">
                  {formatInr(remainingForFreeShipping)}
                </strong>{' '}
                more for free standard shipping (orders {formatInr(freeShippingThresholdInr)}+).
              </span>
            )}
          </div>
        )}

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-slate-200">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-4">
                <ShoppingCart className="w-6 h-6 text-slate-400" />
              </div>
              <p className="text-base font-semibold text-[#0B1F3A]">Your cart is empty</p>
              <p className="mt-1.5 text-sm text-slate-500 max-w-xs">
                Browse our Car AC compressors, condensers, evaporators, and blower motors to add
                parts for instant online payment or COD.
              </p>
              <Link
                to="/products"
                onClick={() => setDrawerOpen(false)}
                className="mt-6 inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] rounded transition-colors"
              >
                <span>Browse AC Parts</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div key={item.productId} className="py-4 first:pt-1 flex gap-4">
                <Link
                  to={`/products/${item.slug}`}
                  onClick={() => setDrawerOpen(false)}
                  className="w-20 h-16 rounded border border-slate-200 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center"
                >
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Wrench className="w-5 h-5 text-slate-400" />
                  )}
                </Link>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/products/${item.slug}`}
                      onClick={() => setDrawerOpen(false)}
                      className="text-sm font-semibold text-[#0B1F3A] hover:text-[#C8102E] line-clamp-2 leading-snug"
                    >
                      {item.name}
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeItem(item.productId)}
                      aria-label={`Remove ${item.name}`}
                      className="p-1 text-slate-400 hover:text-red-600 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                    {item.sku}
                    {item.isSampleData && (
                      <span className="font-sans text-amber-700 ml-1.5">· Sample Price</span>
                    )}
                  </p>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="inline-flex items-center border border-slate-300 rounded bg-white">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="px-2 py-1 text-slate-600 hover:bg-slate-100 transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-mono font-semibold text-[#0B1F3A] tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                        aria-label="Increase quantity"
                        className="px-2 py-1 text-slate-600 hover:bg-slate-100 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="font-mono text-sm font-bold text-[#0B1F3A] tabular-nums">
                      {formatInr(item.unitPriceInr * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Totals & Checkout Actions */}
        {items.length > 0 && (
          <div className="px-6 py-5 border-t border-slate-200 bg-slate-50 space-y-4">
            <dl className="space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <dt>Subtotal</dt>
                <dd className="font-mono font-medium text-slate-900 tabular-nums">
                  {formatInr(subtotalInr)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Estimated GST ({gstRatePercent}%)</dt>
                <dd className="font-mono font-medium text-slate-900 tabular-nums">
                  {formatInr(gstInr)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Shipping</dt>
                <dd className="font-mono font-medium text-slate-900 tabular-nums">
                  {shippingInr === 0 ? 'Free' : formatInr(shippingInr)}
                </dd>
              </div>
              <div className="pt-2.5 mt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-[#0B1F3A]">
                <dt>Total Payable</dt>
                <dd className="font-mono tabular-nums">{formatInr(totalInr)}</dd>
              </div>
            </dl>

            <div className="space-y-2">
              <Link
                to="/checkout"
                onClick={() => setDrawerOpen(false)}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] rounded transition-colors"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/enquiry"
                onClick={() => setDrawerOpen(false)}
                className="w-full inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-[#0B1F3A] border border-slate-300 bg-white hover:bg-slate-100 rounded transition-colors"
              >
                Request Wholesale / Bulk Quotation Instead
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
};
