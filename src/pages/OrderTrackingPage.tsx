import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  PackageCheck,
  PackageSearch,
  Phone,
  Printer,
  RefreshCw,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import { OrderStatus, TrackedOrderResponse } from '../types/index.ts';
import { formatInr } from '../context/CartContext.tsx';
import { useSettings } from '../context/SettingsContext.tsx';
import { useSeo } from '../hooks/useSeo.ts';
import { loadStaticCatalogSnapshot } from '../lib/catalogFallback.ts';

interface ShipmentStage {
  key: Exclude<OrderStatus, 'cancelled'>;
  label: string;
  description: string;
  icon: React.ReactNode;
}

const SHIPMENT_STAGES: ShipmentStage[] = [
  {
    key: 'placed',
    label: 'Order Placed',
    description: 'Order recorded in warehouse queue',
    icon: <ClipboardCheck className="w-4 h-4" />,
  },
  {
    key: 'confirmed',
    label: 'Confirmed & Packed',
    description: 'Parts inspected & packed for dispatch',
    icon: <Package className="w-4 h-4" />,
  },
  {
    key: 'dispatched',
    label: 'Dispatched',
    description: 'Handed over to surface / air courier',
    icon: <Truck className="w-4 h-4" />,
  },
  {
    key: 'delivered',
    label: 'Delivered',
    description: 'Received at workshop or delivery address',
    icon: <PackageCheck className="w-4 h-4" />,
  },
];

const STAGE_INDEX: Record<Exclude<OrderStatus, 'cancelled'>, number> = {
  placed: 0,
  confirmed: 1,
  dispatched: 2,
  delivered: 3,
};

function formatOrderStatusHeading(status: OrderStatus): {
  label: string;
  summary: string;
  toneClass: string;
} {
  switch (status) {
    case 'placed':
      return {
        label: 'Order Placed',
        summary: 'Your order has been logged and is awaiting payment/warehouse confirmation.',
        toneClass: 'text-amber-800',
      };
    case 'confirmed':
      return {
        label: 'Confirmed & Preparing Shipment',
        summary: 'Parts are verified in stock and being packed for safe transit.',
        toneClass: 'text-[#0B1F3A]',
      };
    case 'dispatched':
      return {
        label: 'Dispatched & In Transit',
        summary: 'Your AC spare parts consignment has left our facility with the assigned carrier.',
        toneClass: 'text-sky-800',
      };
    case 'delivered':
      return {
        label: 'Delivered',
        summary: 'Shipment has been delivered to the destination address.',
        toneClass: 'text-emerald-800',
      };
    case 'cancelled':
      return {
        label: 'Order Cancelled',
        summary: 'This order was cancelled prior to delivery. Contact our desk if you need assistance.',
        toneClass: 'text-red-700',
      };
  }
}

function formatPaymentStatusLabel(status: TrackedOrderResponse['paymentStatus']): string {
  switch (status) {
    case 'paid':
      return 'Paid & Verified';
    case 'cod_pending':
      return 'Cash on Delivery Due';
    case 'failed':
      return 'Payment Failed';
    default:
      return 'Payment Pending';
  }
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const OrderTrackingPage: React.FC = () => {
  const { settings, buildWhatsAppUrl } = useSettings();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialOrderId = searchParams.get('orderId') || '';

  const [orderIdInput, setOrderIdInput] = useState(initialOrderId);
  const [emailInput, setEmailInput] = useState('');
  const [showOptionalEmail, setShowOptionalEmail] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrderResponse | null>(null);

  // Inline email verification state for upgrading an Order-ID-only view to full GST receipt
  const [verifyEmailInput, setVerifyEmailInput] = useState('');
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [verifyEmailError, setVerifyEmailError] = useState<string | null>(null);

  // Copy feedback
  const [copiedField, setCopiedField] = useState<'order' | 'awb' | null>(null);

  useSeo({
    title: `Track Your Spare Parts Order | ${settings.businessName}`,
    description:
      'Enter your MH Motor Necessities Order ID to check real-time fulfillment status, courier AWB tracking details, and itemized Car AC spare parts shipment manifests.',
    canonicalPath: '/track-order',
  });

  const fetchOrderStatus = useCallback(
    async (rawOrderId: string, rawEmail?: string, updateQuery = true) => {
      const cleanedId = rawOrderId.trim();
      const cleanedEmail = rawEmail?.trim() || '';

      if (!cleanedId) {
        setError('Please enter your Order ID (for example, MH-ORD-SAMPLE-1042).');
        return;
      }

      setLoading(true);
      setError(null);
      setVerifyEmailError(null);

      try {
        const params = new URLSearchParams();
        if (cleanedEmail) params.set('email', cleanedEmail);
        const querySuffix = params.toString() ? `?${params.toString()}` : '';

        const res = await fetch(
          `/api/orders/track/${encodeURIComponent(cleanedId)}${querySuffix}`
        );

        const isJson = res.headers.get('content-type')?.includes('application/json');
        if (!isJson) {
          const snap = await loadStaticCatalogSnapshot();
          const staticMatch = snap?.sampleTrackedOrders?.find(
            (o) =>
              o.orderNumber.toUpperCase() === cleanedId.toUpperCase() ||
              String(o.id) === cleanedId.replace(/^#/, '')
          );
          if (staticMatch) {
            setOrder(staticMatch);
            if (updateQuery) {
              setSearchParams({ orderId: staticMatch.orderNumber }, { replace: true });
            }
            return;
          }
          setOrder(null);
          throw new Error(
            'Live order lookup requires the Node.js server. Sample order IDs MH-ORD-SAMPLE-1042 and MH-ORD-SAMPLE-1043 are available in static preview.'
          );
        }

        const data = await res.json();

        if (!res.ok) {
          setOrder(null);
          throw new Error(data.error || 'Unable to locate an order with that ID.');
        }

        const tracked = data as TrackedOrderResponse;
        setOrder(tracked);

        if (updateQuery) {
          setSearchParams({ orderId: tracked.orderNumber }, { replace: true });
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to check order status right now.');
      } finally {
        setLoading(false);
      }
    },
    [setSearchParams]
  );

  useEffect(() => {
    if (initialOrderId.trim()) {
      setOrderIdInput(initialOrderId);
      fetchOrderStatus(initialOrderId, undefined, false);
    }
    // Only trigger on mount or explicit URL param change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOrderId]);

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchOrderStatus(orderIdInput, showOptionalEmail ? emailInput : undefined, true);
  };

  const handleQuickSampleLookup = (sampleOrderId: string) => {
    setOrderIdInput(sampleOrderId);
    setEmailInput('');
    setShowOptionalEmail(false);
    fetchOrderStatus(sampleOrderId, undefined, true);
  };

  const handleVerifyEmailUpgrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    const cleaned = verifyEmailInput.trim();
    if (!cleaned) {
      setVerifyEmailError('Enter the billing email address used during checkout.');
      return;
    }

    setVerifyingEmail(true);
    setVerifyEmailError(null);
    try {
      const res = await fetch(
        `/api/orders/track/${encodeURIComponent(order.orderNumber)}?email=${encodeURIComponent(cleaned)}`
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Email did not match this order.');
      }
      setOrder(data as TrackedOrderResponse);
      setVerifyEmailInput('');
    } catch (err: unknown) {
      setVerifyEmailError(
        err instanceof Error ? err.message : 'Unable to verify billing email.'
      );
    } finally {
      setVerifyingEmail(false);
    }
  };

  const handleCopy = async (value: string, field: 'order' | 'awb') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard fallback not critical
    }
  };

  const isSampleOrder = order?.orderNumber.includes('SAMPLE') ?? false;
  const statusMeta = order ? formatOrderStatusHeading(order.orderStatus) : null;
  const currentStageIdx =
    order && order.orderStatus !== 'cancelled' ? STAGE_INDEX[order.orderStatus] : -1;

  const latestPayment = order?.payments?.[0];

  const whatsappHref = buildWhatsAppUrl(
    order
      ? `Hello ${settings.businessName}, I am checking the dispatch status of Order ${order.orderNumber} (${order.orderStatus}).`
      : `Hello ${settings.businessName}, I need assistance tracking my Car AC spare parts shipment.`
  );

  return (
    <div className="bg-[#F8FAFC] min-h-[78vh]">
      {/* Page Header Band */}
      <section className="bg-[#0B1F3A] text-white border-b border-slate-800 print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="max-w-3xl">
            <p className="text-xs font-mono text-slate-300 tracking-wide">
              Shipment Tracking &amp; Dispatch Status
            </p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-white [text-wrap:balance]">
              Track Your Spare Parts Shipment
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Enter your Order ID from your confirmation receipt to check live warehouse processing,
              courier AWB docket numbers, and itemized Car AC spare parts dispatch status.
            </p>
          </div>
        </div>
      </section>

      {/* Main Content Container */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        {/* Primary Order ID Lookup Card */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 print:hidden">
          <form onSubmit={handleLookupSubmit} className="space-y-4">
            <div className="flex flex-col lg:flex-row gap-4 items-stretch lg:items-end">
              <div className="flex-1">
                <label
                  htmlFor="track-order-id"
                  className="block text-sm font-semibold text-[#0B1F3A] mb-1.5"
                >
                  Order ID / Order Number
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="track-order-id"
                    type="text"
                    required
                    value={orderIdInput}
                    onChange={(e) => setOrderIdInput(e.target.value)}
                    placeholder="e.g. MH-ORD-20261127-A1B2 or MH-ORD-SAMPLE-1042"
                    className="w-full pl-10 pr-4 py-3 text-sm font-mono uppercase border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#0B1F3A] focus:border-[#0B1F3A] text-[#0B1F3A] placeholder:normal-case placeholder:font-sans placeholder:text-slate-400"
                  />
                </div>
              </div>

              {showOptionalEmail && (
                <div className="lg:w-80">
                  <label
                    htmlFor="track-billing-email"
                    className="block text-sm font-semibold text-[#0B1F3A] mb-1.5"
                  >
                    Billing Email <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="track-billing-email"
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="workshop@domain.in"
                      className="w-full pl-10 pr-4 py-3 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#0B1F3A] focus:border-[#0B1F3A] text-[#0B1F3A]"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] disabled:opacity-60 rounded transition-colors whitespace-nowrap shrink-0"
              >
                <PackageSearch className="w-4 h-4" />
                <span>{loading ? 'Checking Status...' : 'Track Shipment'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-500">
              <button
                type="button"
                onClick={() => {
                  setShowOptionalEmail((prev) => !prev);
                  if (showOptionalEmail) setEmailInput('');
                }}
                className="inline-flex items-center gap-1.5 font-medium text-[#0B1F3A] hover:text-[#C8102E] transition-colors"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>
                  {showOptionalEmail
                    ? 'Hide billing email field'
                    : 'Add billing email to unlock full GST receipt & address'}
                </span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-slate-500">Try sample orders:</span>
                <button
                  type="button"
                  onClick={() => handleQuickSampleLookup('MH-ORD-SAMPLE-1042')}
                  className="font-mono text-xs text-[#0B1F3A] underline underline-offset-4 hover:text-[#C8102E] transition-colors"
                >
                  MH-ORD-SAMPLE-1042
                </button>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => handleQuickSampleLookup('MH-ORD-SAMPLE-1043')}
                  className="font-mono text-xs text-[#0B1F3A] underline underline-offset-4 hover:text-[#C8102E] transition-colors"
                >
                  MH-ORD-SAMPLE-1043
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-2 flex items-start gap-2.5 p-3.5 rounded border border-red-200 bg-red-50 text-sm text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
          </form>
        </div>

        {/* Loading Skeleton */}
        {loading && !order && (
          <div className="bg-white border border-slate-200 rounded-lg p-8 space-y-6 animate-pulse">
            <div className="h-6 w-56 bg-slate-200 rounded" />
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((idx) => (
                <div key={idx} className="h-20 bg-slate-100 rounded" />
              ))}
            </div>
            <div className="h-40 bg-slate-100 rounded" />
          </div>
        )}

        {/* Tracked Order Result View */}
        {order && statusMeta && (
          <div className="space-y-8">
            {/* Shipment Status Banner & Milestone Stepper */}
            <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-8">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 pb-6 border-b border-slate-200">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono text-[#0B1F3A] font-semibold">
                      {order.orderNumber}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Placed {formatDateTime(order.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>Updated {formatDateTime(order.updatedAt)}</span>
                    {isSampleOrder && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-700 font-medium">Sample Shipment Record</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 pt-1">
                    {order.orderStatus === 'cancelled' ? (
                      <XCircle className="w-6 h-6 text-red-600 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0" />
                    )}
                    <h2 className={`text-2xl font-bold tracking-tight ${statusMeta.toneClass}`}>
                      {statusMeta.label}
                    </h2>
                  </div>

                  <p className="text-sm text-slate-600 max-w-2xl">{statusMeta.summary}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0 print:hidden">
                  <button
                    type="button"
                    onClick={() =>
                      fetchOrderStatus(
                        order.orderNumber,
                        order.verifiedEmail ? order.email : undefined,
                        false
                      )
                    }
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] border border-slate-300 bg-white hover:bg-slate-50 rounded transition-colors whitespace-nowrap"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>Refresh Status</span>
                  </button>

                  {order.verifiedEmail && (
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132F55] rounded transition-colors whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print GST Receipt</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 4-Stage Visual Progress Timeline */}
              {order.orderStatus === 'cancelled' ? (
                <div className="p-5 rounded-lg border border-red-200 bg-red-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-red-900">
                        Shipment Cancelled by Warehouse or Customer Request
                      </p>
                      <p className="text-xs text-red-800 mt-1">
                        {order.shipmentNotes ||
                          'If online payment was captured for this order, please reach out to our billing desk with your Order ID for refund confirmation.'}
                      </p>
                    </div>
                  </div>
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Contact Support</span>
                  </a>
                </div>
              ) : (
                <div aria-label="Shipment progress milestones" className="relative">
                  {/* Horizontal connector line on desktop */}
                  <div
                    aria-hidden="true"
                    className="hidden md:block absolute top-5 left-6 right-6 h-0.5 bg-slate-200"
                  />
                  <div
                    aria-hidden="true"
                    className="hidden md:block absolute top-5 left-6 h-0.5 bg-[#0B1F3A] transition-all duration-300"
                    style={{
                      width:
                        currentStageIdx <= 0
                          ? '0%'
                          : `calc(${(currentStageIdx / (SHIPMENT_STAGES.length - 1)) * 100}% - 3rem)`,
                    }}
                  />

                  <ol className="grid grid-cols-1 md:grid-cols-4 gap-6 relative">
                    {SHIPMENT_STAGES.map((stage, idx) => {
                      const isCompleted = idx < currentStageIdx;
                      const isCurrent = idx === currentStageIdx;

                      return (
                        <li key={stage.key} className="flex md:flex-col items-start gap-3.5 md:gap-3">
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border-2 transition-colors ${
                              isCompleted
                                ? 'bg-[#0B1F3A] border-[#0B1F3A] text-white'
                                : isCurrent
                                  ? 'bg-[#C8102E] border-[#C8102E] text-white'
                                  : 'bg-white border-slate-300 text-slate-400'
                            }`}
                          >
                            {isCompleted ? <Check className="w-4 h-4" /> : stage.icon}
                          </div>

                          <div className="space-y-0.5">
                            <p
                              className={`text-sm font-semibold ${
                                isCurrent
                                  ? 'text-[#C8102E]'
                                  : isCompleted
                                    ? 'text-[#0B1F3A]'
                                    : 'text-slate-400'
                              }`}
                            >
                              {stage.label}
                            </p>
                            <p className="text-xs text-slate-500 leading-relaxed">
                              {stage.description}
                            </p>
                            {isCurrent && (
                              <p className="text-xs font-medium text-[#0B1F3A] pt-0.5">
                                Current Stage
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}

              {/* Dispatch & Carrier Telemetry Strip (Real DB Fields) */}
              <div className="pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <div>
                  <p className="text-xs text-slate-500">Courier / Logistics Partner</p>
                  <p className="mt-1 text-sm font-semibold text-[#0B1F3A]">
                    {order.courierName || 'Pending carrier assignment'}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">AWB / Tracking Number</p>
                  {order.trackingNumber ? (
                    <div className="mt-1 flex items-center gap-2">
                      <span className="text-sm font-mono font-semibold text-[#0B1F3A] tabular-nums">
                        {order.trackingNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(order.trackingNumber!, 'awb')}
                        className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-[#0B1F3A] transition-colors print:hidden"
                        aria-label="Copy AWB tracking number"
                      >
                        {copiedField === 'awb' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-slate-500">Assigned upon dispatch</p>
                  )}
                </div>

                <div>
                  <p className="text-xs text-slate-500">Estimated Delivery</p>
                  <p className="mt-1 text-sm font-semibold text-[#0B1F3A]">
                    {order.estimatedDelivery ||
                      (order.orderStatus === 'delivered'
                        ? 'Delivered'
                        : order.orderStatus === 'cancelled'
                          ? 'Not applicable'
                          : '3–5 Business Days across India')}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Delivery Destination</p>
                  <p className="mt-1 text-sm font-semibold text-[#0B1F3A] flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{order.destinationLabel}</span>
                  </p>
                </div>
              </div>

              {order.shipmentNotes && (
                <div className="pt-5 border-t border-slate-100">
                  <p className="text-xs font-semibold text-slate-500">Latest Dispatch Update</p>
                  <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                    {order.shipmentNotes}
                  </p>
                </div>
              )}
            </div>

            {/* 2-Column Detailed Manifest & Order Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Spare Parts Manifest */}
              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-200">
                  <h3 className="text-lg font-bold text-[#0B1F3A]">
                    Spare Parts Shipment Manifest
                  </h3>
                  <p className="text-xs font-mono text-slate-500 tabular-nums">
                    {order.items.reduce((sum, it) => sum + it.quantity, 0)} unit(s) across{' '}
                    {order.items.length} line item(s)
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="border-b border-slate-200 text-xs text-slate-500">
                      <tr>
                        <th className="pb-3 pr-4 font-semibold">Spare Part &amp; SKU</th>
                        <th className="pb-3 px-3 text-right font-semibold">Unit Price</th>
                        <th className="pb-3 px-3 text-right font-semibold">Qty</th>
                        <th className="pb-3 pl-3 text-right font-semibold">Line Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {order.items.map((item) => (
                        <tr key={item.id}>
                          <td className="py-3.5 pr-4">
                            <p className="font-semibold text-[#0B1F3A]">
                              {item.productNameSnapshot}
                            </p>
                            <p className="text-xs font-mono text-slate-500 mt-0.5">
                              {item.skuSnapshot}
                            </p>
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-600">
                            {formatInr(item.unitPriceInr)}
                          </td>
                          <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-700">
                            {item.quantity}
                          </td>
                          <td className="py-3.5 pl-3 text-right font-mono font-semibold tabular-nums text-[#0B1F3A]">
                            {formatInr(item.lineTotalInr)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Totals Breakdown */}
                <div className="pt-4 border-t border-slate-200 flex justify-end">
                  <dl className="w-full sm:w-80 space-y-2 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <dt>Taxable Subtotal</dt>
                      <dd className="font-mono tabular-nums">{formatInr(order.subtotalInr)}</dd>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <dt>GST</dt>
                      <dd className="font-mono tabular-nums">{formatInr(order.gstInr)}</dd>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <dt>Shipping &amp; Handling</dt>
                      <dd className="font-mono tabular-nums">
                        {order.shippingInr === 0 ? 'Free' : formatInr(order.shippingInr)}
                      </dd>
                    </div>
                    <div className="pt-3 border-t border-slate-200 flex justify-between text-base font-bold text-[#0B1F3A]">
                      <dt>Order Total (INR)</dt>
                      <dd className="font-mono tabular-nums">{formatInr(order.totalInr)}</dd>
                    </div>
                  </dl>
                </div>
              </div>

              {/* Right Column: Order Metadata, Email Verification & Dispatch Support */}
              <div className="lg:col-span-4 space-y-6">
                {/* Order & Payment Summary */}
                <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200">
                    <h3 className="text-base font-bold text-[#0B1F3A]">Order &amp; Payment</h3>
                    <button
                      type="button"
                      onClick={() => handleCopy(order.orderNumber, 'order')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#0B1F3A] transition-colors print:hidden"
                    >
                      {copiedField === 'order' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-700" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy ID</span>
                        </>
                      )}
                    </button>
                  </div>

                  <dl className="space-y-3 text-xs">
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Consignee</dt>
                      <dd className="font-semibold text-[#0B1F3A] text-right">
                        {order.verifiedEmail
                          ? order.customerName || order.recipientLabel
                          : order.recipientLabel}
                      </dd>
                    </div>
                    {order.verifiedEmail && order.businessName && (
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500">Business / Workshop</dt>
                        <dd className="font-medium text-slate-800 text-right">
                          {order.businessName}
                        </dd>
                      </div>
                    )}
                    {order.verifiedEmail && order.gstin && (
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500">GSTIN</dt>
                        <dd className="font-mono text-slate-800">{order.gstin}</dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Payment Mode</dt>
                      <dd className="font-semibold text-[#0B1F3A] text-right">
                        {order.paymentMethod === 'cod'
                          ? 'Cash on Delivery'
                          : `Razorpay (${(latestPayment?.paymentChannel || 'Online').toUpperCase()})`}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Payment Status</dt>
                      <dd
                        className={`font-semibold text-right ${
                          order.paymentStatus === 'paid'
                            ? 'text-emerald-700'
                            : order.paymentStatus === 'failed'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {formatPaymentStatusLabel(order.paymentStatus)}
                      </dd>
                    </div>
                    {order.verifiedEmail && latestPayment?.gatewayPaymentId && (
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500">Payment Ref</dt>
                        <dd className="font-mono text-slate-700 text-right break-all">
                          {latestPayment.gatewayPaymentId}
                        </dd>
                      </div>
                    )}
                    {order.verifiedEmail && order.shippingAddress && (
                      <div className="pt-3 border-t border-slate-100 space-y-1">
                        <dt className="text-slate-500">Verified Shipping Address</dt>
                        <dd className="text-slate-700 leading-relaxed">
                          {order.shippingAddress}, {order.city}, {order.state} -{' '}
                          <span className="font-mono">{order.pincode}</span>
                        </dd>
                        {order.mobileNumber && (
                          <dd className="font-mono text-slate-600 pt-0.5">
                            {order.mobileNumber} · {order.email}
                          </dd>
                        )}
                      </div>
                    )}
                  </dl>

                  {/* Privacy-safe Email Unlock Prompt when viewed via Order ID only */}
                  {!order.verifiedEmail && (
                    <form
                      onSubmit={handleVerifyEmailUpgrade}
                      className="pt-4 border-t border-slate-200 space-y-2.5 print:hidden"
                    >
                      <p className="text-xs font-semibold text-[#0B1F3A]">
                        Need full GST receipt &amp; street address?
                      </p>
                      <p className="text-xs text-slate-500 leading-relaxed">
                        For customer privacy, street address and contact details stay masked on
                        Order-ID-only lookups. Verify with your billing email to print the full GST
                        invoice.
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="email"
                          required
                          value={verifyEmailInput}
                          onChange={(e) => setVerifyEmailInput(e.target.value)}
                          placeholder="Billing email address"
                          className="flex-1 min-w-0 px-3 py-2 text-xs border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#0B1F3A]"
                        />
                        <button
                          type="submit"
                          disabled={verifyingEmail}
                          className="px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132F55] disabled:opacity-60 rounded transition-colors whitespace-nowrap shrink-0"
                        >
                          {verifyingEmail ? 'Verifying...' : 'Verify'}
                        </button>
                      </div>
                      {verifyEmailError && (
                        <p className="text-xs text-red-700">{verifyEmailError}</p>
                      )}
                    </form>
                  )}
                </div>

                {/* Dispatch Support Card */}
                <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4 print:hidden">
                  <h3 className="text-base font-bold text-[#0B1F3A]">Dispatch Help Desk</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Need urgent transport bilty details, revised delivery timing, or workshop
                    fitment confirmation for this order? Connect directly with our dispatch counter.
                  </p>
                  <div className="space-y-2.5">
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>WhatsApp Dispatch Desk</span>
                    </a>
                    <div className="pt-1 flex items-center justify-between text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        {settings.phone}
                      </span>
                      <Link
                        to="/contact"
                        className="font-semibold text-[#0B1F3A] hover:text-[#C8102E] transition-colors"
                      >
                        Contact Us
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Helpful Empty-State Guide before First Lookup */}
        {!order && !loading && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-2">
              <p className="text-xs font-mono text-slate-400">01</p>
              <h2 className="text-base font-bold text-[#0B1F3A]">Locate Your Order ID</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Every online Razorpay or Cash on Delivery checkout generates a unique Order ID
                starting with <span className="font-mono text-xs text-[#0B1F3A]">MH-ORD-</span> on
                your confirmation receipt.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-2">
              <p className="text-xs font-mono text-slate-400">02</p>
              <h2 className="text-base font-bold text-[#0B1F3A]">Check Courier &amp; AWB</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Once our warehouse team inspects and dispatches your AC components, the assigned
                carrier, AWB docket number, and dispatch remarks appear here immediately.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
              <p className="text-xs font-mono text-slate-400">03</p>
              <h2 className="text-base font-bold text-[#0B1F3A]">Bulk Quotation Instead?</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Looking for dealer trade pricing or B2B transport dispatch across India? Submit an
                enquiry or browse our full 11-category AC spare parts catalogue.
              </p>
              <Link
                to="/products"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C8102E] hover:text-[#A60D25] transition-colors"
              >
                <span>Browse AC Spare Parts</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
