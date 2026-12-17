import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, MessageCircle, Plus, Trash2 } from 'lucide-react';
import { CustomerEnquiry, Product } from '../types/index.ts';
import { useSettings } from '../context/SettingsContext.tsx';
import { useSeo } from '../hooks/useSeo.ts';
import { loadStaticCatalogSnapshot } from '../lib/catalogFallback.ts';

interface EnquiryLineItem {
  productId: number | null;
  productNameSnapshot: string;
  skuSnapshot: string;
  quantity: number;
}

export const EnquiryPage: React.FC = () => {
  const { settings, buildWhatsAppUrl } = useSettings();
  const [searchParams] = useSearchParams();

  const prefilledProduct = searchParams.get('product') || '';
  const prefilledSku = searchParams.get('sku') || '';
  const prefilledProductId = searchParams.get('productId');

  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [additionalRequirements, setAdditionalRequirements] = useState('');

  const [items, setItems] = useState<EnquiryLineItem[]>([
    {
      productId: prefilledProductId ? Number(prefilledProductId) || null : null,
      productNameSnapshot: prefilledProduct,
      skuSnapshot: prefilledSku,
      quantity: 1,
    },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedEnquiry, setSubmittedEnquiry] = useState<CustomerEnquiry | null>(null);

  useSeo({
    title: `Request a Quotation & Product Enquiry | ${settings.businessName}`,
    description:
      'Submit a Car AC spare parts enquiry or bulk workshop quotation request to MH Motor Necessities with vehicle compatibility and quantity details.',
    canonicalPath: '/enquiry',
  });

  useEffect(() => {
    fetch('/api/products')
      .then(async (res) => {
        if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
          return res.json();
        }
        const snap = await loadStaticCatalogSnapshot();
        return { products: snap?.products || [] };
      })
      .then((data) => {
        if (Array.isArray(data?.products)) {
          setCatalogProducts(data.products);
        }
      })
      .catch(async () => {
        const snap = await loadStaticCatalogSnapshot();
        if (Array.isArray(snap?.products)) setCatalogProducts(snap.products);
      });
  }, []);

  const updateItem = (idx: number, patch: Partial<EnquiryLineItem>) => {
    setItems((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const handleSelectProduct = (idx: number, selectedIdStr: string) => {
    if (!selectedIdStr) {
      updateItem(idx, { productId: null });
      return;
    }
    const found = catalogProducts.find((p) => String(p.id) === selectedIdStr);
    if (found) {
      updateItem(idx, {
        productId: found.id,
        productNameSnapshot: found.name,
        skuSnapshot: found.sku,
      });
    }
  };

  const addLineItem = () => {
    setItems((prev) => [
      ...prev,
      { productId: null, productNameSnapshot: '', skuSnapshot: '', quantity: 1 },
    ]);
  };

  const removeLineItem = (idx: number) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanItems = items.filter((item) => item.productNameSnapshot.trim().length > 0);
    if (cleanItems.length === 0) {
      setError('Please select or enter at least one required Car AC spare part.');
      return;
    }

    if (!/^[+\d][\d\s-]{8,18}$/.test(mobileNumber.trim())) {
      setError('Please enter a valid 10-digit mobile number (e.g. +91 9876543210).');
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enquiryType: 'product_quote',
          customerName,
          businessName: businessName || null,
          mobileNumber,
          email,
          vehicleModel: vehicleModel || null,
          additionalRequirements: additionalRequirements || null,
          items: cleanItems.map((it) => ({
            productId: it.productId,
            productNameSnapshot: it.productNameSnapshot,
            skuSnapshot: it.skuSnapshot || null,
            quantity: Number(it.quantity) || 1,
          })),
        }),
      });

      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error || 'Could not submit enquiry. Please review your details.');
      }

      setSubmittedEnquiry(body);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit enquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedEnquiry) {
    const itemLines = submittedEnquiry.items
      .map((i) => `- ${i.productNameSnapshot}${i.skuSnapshot ? ` (${i.skuSnapshot})` : ''} x ${i.quantity}`)
      .join('\n');

    const waConfirmUrl = buildWhatsAppUrl(
      `Hello ${settings.businessName}, I just submitted a quotation enquiry.\nReference ID: ${submittedEnquiry.referenceCode}\nName: ${submittedEnquiry.customerName}\nVehicle: ${submittedEnquiry.vehicleModel || 'Not specified'}\nParts:\n${itemLines}`
    );

    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-slate-200 rounded-lg p-8 sm:p-10">
          <div className="flex items-center gap-3 text-emerald-700 mb-4">
            <CheckCircle2 className="w-7 h-7 shrink-0" />
            <h1 className="text-2xl font-bold text-[#0B1F3A]">Quotation Enquiry Submitted</h1>
          </div>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Thank you, <strong>{submittedEnquiry.customerName}</strong>. Your product enquiry has
            been recorded in our system. Our parts desk will review stock availability and contact
            you with quotation details.
          </p>

          <div className="mt-6 p-5 rounded-lg bg-slate-50 border border-slate-200 space-y-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <span className="text-slate-500">Enquiry Reference Code</span>
              <span className="font-mono font-bold text-base text-[#0B1F3A] tabular-nums">
                {submittedEnquiry.referenceCode}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-500">Contact</span>
              <span className="text-slate-800 font-mono text-xs tabular-nums">
                {submittedEnquiry.mobileNumber} · {submittedEnquiry.email}
              </span>
            </div>
            {submittedEnquiry.vehicleModel && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500">Vehicle Model</span>
                <span className="text-slate-800 font-medium">{submittedEnquiry.vehicleModel}</span>
              </div>
            )}
            <div className="pt-2">
              <p className="text-xs font-semibold text-slate-600 mb-2">Requested Parts</p>
              <ul className="space-y-1.5">
                {submittedEnquiry.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 text-xs sm:text-sm bg-white border border-slate-200 rounded px-3 py-2"
                  >
                    <span className="font-medium text-[#0B1F3A]">
                      {item.productNameSnapshot}
                      {item.skuSnapshot ? (
                        <span className="ml-2 font-mono text-xs text-slate-500">
                          [{item.skuSnapshot}]
                        </span>
                      ) : null}
                    </span>
                    <span className="font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                      Qty: {item.quantity}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href={waConfirmUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Share Reference on WhatsApp</span>
            </a>
            <Link
              to="/products"
              className="inline-flex items-center justify-center px-5 py-2.5 text-sm font-semibold text-[#0B1F3A] border border-slate-300 hover:border-[#0B1F3A] rounded transition-colors"
            >
              Continue Browsing Catalogue
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white">
      <section className="bg-[#0B1F3A] text-white py-12 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Product Enquiry &amp; Quotation Request
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-2xl">
            Submit your Car AC spare parts requirements with vehicle model and quantity. Receive an
            instant reference code for workshop, dealer, or individual quotations.
          </p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <form onSubmit={handleSubmit} className="space-y-8">
          {error && (
            <div
              role="alert"
              className="p-4 rounded border border-red-200 bg-red-50 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          {/* Section 1: Customer & Business Details */}
          <div className="p-6 sm:p-8 rounded-lg border border-slate-200 bg-white space-y-5">
            <div>
              <h2 className="text-lg font-bold text-[#0B1F3A]">01. Customer &amp; Business Details</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Provide your contact details so our parts team can send your quotation.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="enq-name" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Customer Name <span className="text-[#C8102E]">*</span>
                </label>
                <input
                  id="enq-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full name"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm"
                />
              </div>
              <div>
                <label htmlFor="enq-business" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Business / Workshop Name
                </label>
                <input
                  id="enq-business"
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Optional (for dealers, workshops, fleets)"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm"
                />
              </div>
              <div>
                <label htmlFor="enq-mobile" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Mobile Number <span className="text-[#C8102E]">*</span>
                </label>
                <input
                  id="enq-mobile"
                  type="tel"
                  required
                  value={mobileNumber}
                  onChange={(e) => setMobileNumber(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="enq-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Email Address <span className="text-[#C8102E]">*</span>
                </label>
                <input
                  id="enq-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@workshop.com"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Required Spare Parts & Vehicle Model */}
          <div className="p-6 sm:p-8 rounded-lg border border-slate-200 bg-white space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#0B1F3A]">02. Product &amp; Vehicle Requirements</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select from our catalogue or type the exact Car AC component you need.
                </p>
              </div>
              <button
                type="button"
                onClick={addLineItem}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] bg-slate-100 hover:bg-slate-200 rounded transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Another Part</span>
              </button>
            </div>

            <div className="space-y-4">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded border border-slate-200 bg-slate-50/70 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-5">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Select Catalogue Item (Optional)
                    </label>
                    <select
                      value={item.productId ? String(item.productId) : ''}
                      onChange={(e) => handleSelectProduct(idx, e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                    >
                      <option value="">-- Choose from catalogue or enter manually --</option>
                      {catalogProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.sku})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-4">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Product Required <span className="text-[#C8102E]">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={item.productNameSnapshot}
                      onChange={(e) => updateItem(idx, { productNameSnapshot: e.target.value })}
                      placeholder="e.g. Car AC Compressor / Condenser"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Quantity <span className="text-[#C8102E]">*</span>
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      required
                      value={item.quantity}
                      onChange={(e) =>
                        updateItem(idx, { quantity: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-sm font-mono tabular-nums"
                    />
                  </div>

                  <div className="md:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeLineItem(idx)}
                      disabled={items.length === 1}
                      aria-label="Remove line item"
                      className="p-2 text-slate-400 hover:text-red-600 disabled:opacity-30 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              <div>
                <label htmlFor="enq-vehicle" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Vehicle Make, Model &amp; Year
                </label>
                <input
                  id="enq-vehicle"
                  type="text"
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                  placeholder="e.g. Maruti Swift 2021 Petrol / Hyundai Creta 2020"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm"
                />
              </div>
              <div>
                <label htmlFor="enq-notes" className="block text-sm font-medium text-slate-700 mb-1.5">
                  Additional Requirements
                </label>
                <textarea
                  id="enq-notes"
                  rows={3}
                  value={additionalRequirements}
                  onChange={(e) => setAdditionalRequirements(e.target.value)}
                  placeholder="OEM part code, pulley grooves, connector type, delivery city, or urgency..."
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              No online payment required. Submitting this form creates a tracked quotation enquiry.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-8 py-3 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] disabled:opacity-60 rounded transition-colors whitespace-nowrap"
            >
              {submitting ? 'Submitting Enquiry...' : 'Submit Product Enquiry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
