import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  CreditCard,
  Landmark,
  Lock,
  MessageCircle,
  Minus,
  PackageSearch,
  Plus,
  Printer,
  ShieldCheck,
  Smartphone,
  Truck,
  X,
} from 'lucide-react';
import { Order, PaymentMethod } from '../types/index.ts';
import { formatInr, useCart } from '../context/CartContext.tsx';
import { useSettings } from '../context/SettingsContext.tsx';
import { useSeo } from '../hooks/useSeo.ts';

interface PaymentGatewayConfig {
  gateway: string;
  razorpayEnabled: boolean;
  codSupported: boolean;
  mode: 'live_razorpay' | 'sandbox_test';
  keyId: string;
  displayName?: string;
  themeColor?: string;
  channels?: {
    upi: boolean;
    card: boolean;
    netbanking: boolean;
    wallet: boolean;
  };
  currency: string;
  gstRatePercent: number;
  freeShippingThresholdInr: number;
  standardShippingInr: number;
}

interface PendingGatewaySession {
  order: Order;
  mode: 'live_razorpay' | 'sandbox_test';
  keyId: string;
  gatewayOrderId: string;
  sandboxToken?: string;
  amountPaise: number;
  currency: string;
}

interface RazorpayHandlerResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, callback: () => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

const INDIAN_STATES = [
  'Delhi',
  'Maharashtra',
  'Karnataka',
  'Tamil Nadu',
  'Gujarat',
  'Uttar Pradesh',
  'Haryana',
  'Rajasthan',
  'Telangana',
  'West Bengal',
  'Punjab',
  'Madhya Pradesh',
  'Kerala',
  'Andhra Pradesh',
  'Bihar',
  'Odisha',
  'Assam',
  'Chhattisgarh',
  'Jharkhand',
  'Uttarakhand',
  'Himachal Pradesh',
  'Goa',
  'Chandigarh',
  'Jammu & Kashmir',
];

function loadRazorpayCheckoutScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatPaymentStatusLabel(status: Order['paymentStatus']): string {
  switch (status) {
    case 'paid':
      return 'Paid & Verified';
    case 'cod_pending':
      return 'Cash on Delivery Due';
    case 'failed':
      return 'Payment Failed';
    default:
      return 'Pending Payment';
  }
}

export const CheckoutPage: React.FC = () => {
  const { settings, buildWhatsAppUrl } = useSettings();
  const {
    items,
    updateQuantity,
    removeItem,
    clearCart,
    subtotalInr,
    gstInr,
    shippingInr,
    totalInr,
    gstRatePercent,
  } = useCart();

  const [viewMode, setViewMode] = useState<'checkout' | 'track'>('checkout');
  const [gatewayConfig, setGatewayConfig] = useState<PaymentGatewayConfig | null>(null);

  // Billing & shipping form
  const [customerName, setCustomerName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [gstin, setGstin] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Delhi');
  const [pincode, setPincode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('razorpay');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  // Sandbox Gateway Modal state
  const [sandboxSession, setSandboxSession] = useState<PendingGatewaySession | null>(null);
  const [sandboxChannel, setSandboxChannel] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [sandboxUpiId, setSandboxUpiId] = useState('workshop@upi');
  const [sandboxCardLast4, setSandboxCardLast4] = useState('4111');
  const [sandboxBank, setSandboxBank] = useState('HDFC Bank');
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [sandboxError, setSandboxError] = useState<string | null>(null);

  // Order tracking form state
  const [trackOrderNumber, setTrackOrderNumber] = useState('');
  const [trackEmail, setTrackEmail] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);

  useSeo({
    title: `Checkout & Payment Gateway | ${settings.businessName}`,
    description:
      'Complete your Car AC spare parts order with Razorpay UPI, Cards, NetBanking, or Cash on Delivery with GST invoicing.',
    canonicalPath: '/checkout',
  });

  useEffect(() => {
    let active = true;
    fetch('/api/payments/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: PaymentGatewayConfig | null) => {
        if (!active || !data) return;
        setGatewayConfig(data);
        if (data.razorpayEnabled === false && data.codSupported) {
          setPaymentMethod('cod');
        } else if (data.codSupported === false && data.razorpayEnabled) {
          setPaymentMethod('razorpay');
        }
        if (data.channels) {
          if (!data.channels.upi) {
            if (data.channels.card) setSandboxChannel('card');
            else if (data.channels.netbanking) setSandboxChannel('netbanking');
          }
        }
      })
      .catch(() => {
        // Non-blocking fallback
      });
    return () => {
      active = false;
    };
  }, []);

  const verifyPaymentWithServer = async (params: {
    orderId: number;
    gatewayOrderId: string;
    gatewayPaymentId: string;
    signature: string;
    paymentChannel: 'upi' | 'card' | 'netbanking' | 'wallet';
  }) => {
    const res = await fetch('/api/payments/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const body = await res.json();
    if (!res.ok || !body.verified || !body.order) {
      throw new Error(body.error || 'Payment verification failed on server.');
    }
    return body.order as Order;
  };

  const launchLiveRazorpay = async (session: PendingGatewaySession) => {
    const loaded = await loadRazorpayCheckoutScript();
    if (!loaded || !window.Razorpay) {
      setError('Unable to load Razorpay Checkout script. Please check your connection and retry.');
      return;
    }

    const rzp = new window.Razorpay({
      key: session.keyId,
      amount: session.amountPaise,
      currency: session.currency,
      name: gatewayConfig?.displayName || settings.businessName,
      description: `Car AC Spare Parts Order ${session.order.orderNumber}`,
      order_id: session.gatewayOrderId,
      prefill: {
        name: session.order.customerName,
        email: session.order.email,
        contact: session.order.mobileNumber,
      },
      theme: {
        color: gatewayConfig?.themeColor || '#0B1F3A',
      },
      handler: async (response: RazorpayHandlerResponse) => {
        try {
          setSubmitting(true);
          const verified = await verifyPaymentWithServer({
            orderId: session.order.id,
            gatewayOrderId: response.razorpay_order_id,
            gatewayPaymentId: response.razorpay_payment_id,
            signature: response.razorpay_signature,
            paymentChannel: 'upi',
          });
          setConfirmedOrder(verified);
          clearCart();
          setError(null);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Payment could not be verified.');
        } finally {
          setSubmitting(false);
        }
      },
    });

    rzp.on('payment.failed', () => {
      setError('Payment was declined or cancelled in Razorpay. You can retry safely.');
    });

    rzp.open();
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      setError('Your cart is empty. Add Car AC spare parts before proceeding to payment.');
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/orders/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          businessName: businessName.trim() || undefined,
          gstin: gstin.trim() ? gstin.trim().toUpperCase() : undefined,
          mobileNumber,
          email,
          shippingAddress,
          city,
          state: stateName,
          pincode,
          paymentMethod,
          items: items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        }),
      });

      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error || 'Could not initialize order.');
      }

      const createdOrder = body.order as Order;
      const gw = body.gateway as Omit<PendingGatewaySession, 'order'> | null;

      if (paymentMethod === 'cod' || !gw) {
        setConfirmedOrder(createdOrder);
        clearCart();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const session: PendingGatewaySession = {
        order: createdOrder,
        ...gw,
      };

      if (session.mode === 'live_razorpay') {
        await launchLiveRazorpay(session);
      } else {
        setSandboxError(null);
        setSandboxSession(session);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start checkout.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAuthorizeSandboxPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sandboxSession || !sandboxSession.sandboxToken) return;
    setSandboxError(null);
    setVerifyingPayment(true);

    try {
      const paymentId = `pay_sbx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const verified = await verifyPaymentWithServer({
        orderId: sandboxSession.order.id,
        gatewayOrderId: sandboxSession.gatewayOrderId,
        gatewayPaymentId: paymentId,
        signature: sandboxSession.sandboxToken,
        paymentChannel: sandboxChannel,
      });

      setSandboxSession(null);
      setConfirmedOrder(verified);
      clearCart();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSandboxError(err instanceof Error ? err.message : 'Sandbox payment verification failed.');
    } finally {
      setVerifyingPayment(false);
    }
  };

  const handleTrackOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackingError(null);
    setTrackedOrder(null);
    setTrackingLoading(true);
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: trackOrderNumber.trim(),
          email: trackEmail.trim(),
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error || 'Order not found.');
      }
      setTrackedOrder(body as Order);
    } catch (err) {
      setTrackingError(err instanceof Error ? err.message : 'Unable to track order.');
    } finally {
      setTrackingLoading(false);
    }
  };

  const renderOrderReceipt = (order: Order, isTrackingResult = false) => {
    const latestPayment = order.payments?.[0];
    const whatsappHref = buildWhatsAppUrl(
      `Hello ${settings.businessName}, sharing my order confirmation:\nOrder No: ${order.orderNumber}\nCustomer: ${order.customerName}\nPayment Status: ${formatPaymentStatusLabel(order.paymentStatus)}\nTotal: ${formatInr(order.totalInr)}\nPlease confirm dispatch schedule.`
    );

    return (
      <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-slate-200">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-7 h-7 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-mono text-slate-500 uppercase tracking-wider">
                {isTrackingResult ? 'Order Status Record' : 'Order Confirmed'}
              </p>
              <h2 className="text-2xl font-bold text-[#0B1F3A] mt-0.5 font-mono tabular-nums">
                {order.orderNumber}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Placed on {new Date(order.createdAt).toLocaleString('en-IN')} · Order Status:{' '}
                <strong className="capitalize text-[#0B1F3A]">{order.orderStatus}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] border border-slate-300 bg-white hover:bg-slate-50 rounded transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print GST Receipt</span>
            </button>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Share on WhatsApp</span>
            </a>
          </div>
        </div>

        {/* Billing & Payment Metadata */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
          <div className="space-y-1">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Billing &amp; Shipping Details
            </h3>
            <p className="font-semibold text-[#0B1F3A]">{order.customerName}</p>
            {order.businessName && <p className="text-slate-700">{order.businessName}</p>}
            {order.gstin && (
              <p className="text-xs font-mono text-slate-700">GSTIN: {order.gstin}</p>
            )}
            <p className="text-slate-600">
              {order.shippingAddress}, {order.city}, {order.state} -{' '}
              <span className="font-mono tabular-nums">{order.pincode}</span>
            </p>
            <p className="text-xs text-slate-600 font-mono">
              {order.mobileNumber} · {order.email}
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Payment Gateway Summary
            </h3>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Payment Method</span>
              <span className="font-semibold text-[#0B1F3A] uppercase">
                {order.paymentMethod === 'cod'
                  ? 'Cash on Delivery'
                  : `Razorpay (${latestPayment?.paymentChannel || 'Online'})`}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Payment Status</span>
              <span
                className={`font-semibold ${
                  order.paymentStatus === 'paid'
                    ? 'text-emerald-700'
                    : order.paymentStatus === 'failed'
                      ? 'text-red-700'
                      : 'text-amber-700'
                }`}
              >
                {formatPaymentStatusLabel(order.paymentStatus)}
              </span>
            </div>
            {latestPayment?.gatewayPaymentId && (
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Transaction ID</span>
                <span className="font-mono text-slate-800">{latestPayment.gatewayPaymentId}</span>
              </div>
            )}
            {order.gatewayMode === 'sandbox_test' && (
              <p className="pt-1 text-xs text-amber-700">
                Processed via Razorpay Sandbox Test Mode (no real funds debited).
              </p>
            )}
          </div>
        </div>

        {/* Itemized GST Table */}
        <div className="border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-2.5 px-4">Part &amp; SKU</th>
                <th className="py-2.5 px-4 text-right">Unit Price</th>
                <th className="py-2.5 px-4 text-right">Qty</th>
                <th className="py-2.5 px-4 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {order.items.map((it) => (
                <tr key={it.id}>
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#0B1F3A]">{it.productNameSnapshot}</p>
                    <p className="text-xs font-mono text-slate-500">{it.skuSnapshot}</p>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {formatInr(it.unitPriceInr)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                    {it.quantity}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[#0B1F3A]">
                    {formatInr(it.lineTotalInr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Financial Breakdown */}
        <div className="flex justify-end">
          <dl className="w-full sm:w-80 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <dt>Taxable Subtotal</dt>
              <dd className="font-mono tabular-nums">{formatInr(order.subtotalInr)}</dd>
            </div>
            <div className="flex justify-between text-slate-600">
              <dt>GST (18%)</dt>
              <dd className="font-mono tabular-nums">{formatInr(order.gstInr)}</dd>
            </div>
            <div className="flex justify-between text-slate-600">
              <dt>Standard Shipping</dt>
              <dd className="font-mono tabular-nums">
                {order.shippingInr === 0 ? 'Free' : formatInr(order.shippingInr)}
              </dd>
            </div>
            <div className="pt-2.5 border-t border-slate-200 flex justify-between text-base font-bold text-[#0B1F3A]">
              <dt>Grand Total (INR)</dt>
              <dd className="font-mono tabular-nums">{formatInr(order.totalInr)}</dd>
            </div>
          </dl>
        </div>

        {!isTrackingResult && (
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1F3A] hover:text-[#C8102E]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Continue Browsing AC Spare Parts</span>
            </Link>
            <Link
              to={`/track-order?orderId=${encodeURIComponent(order.orderNumber)}`}
              className="text-xs font-semibold text-[#C8102E] hover:text-[#A60D25] transition-colors"
            >
              Track this shipment →
            </Link>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-[#F8FAFC] min-h-[75vh]">
      {/* Page Header */}
      <section className="bg-[#0B1F3A] text-white border-b border-slate-800 print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-slate-400">
              Secure Indian INR Payment Gateway
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">Checkout &amp; Order Payment</h1>
            <p className="mt-2 text-sm text-slate-300 max-w-2xl">
              Pay online via Razorpay (UPI, Credit/Debit Cards, NetBanking) or confirm a Cash on
              Delivery order with 18% GST tax invoice support.
            </p>
          </div>

          <div className="inline-flex rounded border border-slate-700 bg-slate-900/60 p-1 shrink-0 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setViewMode('checkout')}
              className={`px-4 py-2 text-xs font-semibold rounded transition-colors ${
                viewMode === 'checkout'
                  ? 'bg-[#C8102E] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Checkout &amp; Pay
            </button>
            <button
              type="button"
              onClick={() => setViewMode('track')}
              className={`px-4 py-2 text-xs font-semibold rounded transition-colors ${
                viewMode === 'track'
                  ? 'bg-[#C8102E] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Track Order
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {viewMode === 'track' ? (
          <div className="max-w-3xl mx-auto space-y-6">
            <form
              onSubmit={handleTrackOrderSubmit}
              className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-5"
            >
              <div className="flex items-center gap-2.5 text-[#0B1F3A]">
                <PackageSearch className="w-5 h-5 text-[#C8102E]" />
                <h2 className="text-lg font-bold">Track Your Order &amp; Payment Status</h2>
              </div>
              <p className="text-sm text-slate-600">
                Enter the Order Number (for example <span className="font-mono">MH-ORD-...</span>)
                and the billing email address used during checkout.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Order Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={trackOrderNumber}
                    onChange={(e) => setTrackOrderNumber(e.target.value)}
                    placeholder="MH-ORD-..."
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm font-mono bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Billing Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={trackEmail}
                    onChange={(e) => setTrackEmail(e.target.value)}
                    placeholder="buyer@workshop.in"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm bg-white"
                  />
                </div>
              </div>

              {trackingError && (
                <div className="p-3.5 rounded border border-red-200 bg-red-50 text-xs text-red-800">
                  {trackingError}
                </div>
              )}

              <button
                type="submit"
                disabled={trackingLoading}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[#0B1F3A] hover:bg-[#132F55] disabled:opacity-60 rounded transition-colors"
              >
                {trackingLoading ? 'Checking Order...' : 'Check Order Status'}
              </button>
            </form>

            {trackedOrder && renderOrderReceipt(trackedOrder, true)}
          </div>
        ) : confirmedOrder ? (
          <div className="max-w-4xl mx-auto">{renderOrderReceipt(confirmedOrder, false)}</div>
        ) : items.length === 0 ? (
          <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-lg p-10 text-center">
            <h2 className="text-xl font-bold text-[#0B1F3A]">Your Order Cart is Empty</h2>
            <p className="mt-2 text-sm text-slate-600">
              Add Car AC compressors, condensers, evaporators, or cooling coils from the catalogue
              to proceed through the payment gateway.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/products"
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] rounded transition-colors"
              >
                Browse AC Spare Parts
              </Link>
              <button
                type="button"
                onClick={() => setViewMode('track')}
                className="px-5 py-2.5 text-sm font-semibold text-[#0B1F3A] border border-slate-300 bg-white hover:bg-slate-50 rounded transition-colors"
              >
                Track Existing Order
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCheckoutSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Customer Billing, Shipping & Payment Gateway Method */}
            <div className="lg:col-span-7 space-y-6">
              {gatewayConfig?.mode === 'sandbox_test' && (
                <div className="p-4 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-950 leading-relaxed">
                  <strong>Razorpay Sandbox Test Mode Active:</strong> Live Razorpay merchant keys
                  are not configured yet, so online payments open a server-verified Razorpay Sandbox
                  modal for end-to-end testing without charging real cards or UPI accounts.
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-4 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800"
                >
                  {error}
                </div>
              )}

              {/* Step 1: Buyer & GST Details */}
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                  <Building2 className="w-4 h-4 text-[#C8102E]" />
                  <h2 className="text-base font-bold text-[#0B1F3A]">1. Buyer &amp; GST Billing Details</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="e.g. Rajesh Sharma"
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Workshop / Business Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. CoolTech Auto AC Service"
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Mobile Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm font-mono bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Email Address (for Receipt) *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="orders@workshop.in"
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm bg-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Indian GSTIN (Optional — 15 characters for B2B input tax credit)
                    </label>
                    <input
                      type="text"
                      maxLength={15}
                      value={gstin}
                      onChange={(e) => setGstin(e.target.value.toUpperCase())}
                      placeholder="e.g. 07AAACM1234A1Z5"
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm font-mono uppercase bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Step 2: Delivery Address */}
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                  <Truck className="w-4 h-4 text-[#C8102E]" />
                  <h2 className="text-base font-bold text-[#0B1F3A]">2. Dispatch &amp; Delivery Address</h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Street / Workshop / Market Address *
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="Shop / Plot No., Street, Landmark"
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">City *</label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. New Delhi"
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">State *</label>
                    <select
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm bg-white"
                    >
                      {INDIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      6-Digit PIN Code *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      pattern="\d{6}"
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="110006"
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm font-mono tabular-nums bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Step 3: Payment Gateway Selection */}
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#C8102E]" />
                    <h2 className="text-base font-bold text-[#0B1F3A]">3. Select Payment Method</h2>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <Lock className="w-3.5 h-3.5" />
                    Server-Verified Pricing
                  </span>
                </div>

                <div className="space-y-3">
                  {(gatewayConfig?.razorpayEnabled ?? true) && (
                    <label
                      className={`block p-4 rounded-lg border cursor-pointer transition-colors ${
                        paymentMethod === 'razorpay'
                          ? 'border-[#0B1F3A] bg-slate-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="radio"
                          name="paymentMethod"
                          value="razorpay"
                          checked={paymentMethod === 'razorpay'}
                          onChange={() => setPaymentMethod('razorpay')}
                          className="mt-1 accent-[#C8102E]"
                        />
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-bold text-[#0B1F3A]">
                              Razorpay Online Payment (UPI, Cards, NetBanking)
                            </span>
                            <span className="text-xs font-mono text-slate-500">
                              {gatewayConfig?.mode === 'live_razorpay'
                                ? 'Live Gateway'
                                : 'Sandbox Test'}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                            Instant payment confirmation via UPI (GPay, PhonePe, Paytm, BHIM), Visa
                            / Mastercard / RuPay cards, and Indian NetBanking with HMAC signature
                            verification.
                          </p>
                        </div>
                      </div>
                    </label>
                  )}

                  {(gatewayConfig?.codSupported ?? true) && (
                    <label
                      className={`block p-4 rounded-lg border cursor-pointer transition-colors ${
                        paymentMethod === 'cod'
                          ? 'border-[#0B1F3A] bg-slate-50'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="radio"
                          name="paymentMethod"
                          value="cod"
                          checked={paymentMethod === 'cod'}
                          onChange={() => setPaymentMethod('cod')}
                          className="mt-1 accent-[#C8102E]"
                        />
                        <div className="flex-1">
                          <span className="text-sm font-bold text-[#0B1F3A]">
                            Cash on Delivery (COD)
                          </span>
                          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                            Confirm your parts order immediately and pay in cash or UPI upon
                            delivery at your workshop or address.
                          </p>
                        </div>
                      </div>
                    </label>
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Sticky Order Summary */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
                <h2 className="text-base font-bold text-[#0B1F3A] pb-3 border-b border-slate-100">
                  Order Summary ({items.reduce((s, i) => s + i.quantity, 0)} items)
                </h2>

                <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
                  {items.map((item) => (
                    <div key={item.productId} className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#0B1F3A] leading-snug line-clamp-2">
                          {item.name}
                        </p>
                        <p className="text-xs font-mono text-slate-500 mt-0.5">
                          {item.sku} · {formatInr(item.unitPriceInr)} each
                          {item.isSampleData && (
                            <span className="font-sans text-amber-700 ml-1">· Sample Price</span>
                          )}
                        </p>
                        <div className="mt-2 flex items-center gap-3">
                          <div className="inline-flex items-center border border-slate-300 rounded">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                              aria-label="Decrease quantity"
                              className="px-1.5 py-0.5 text-slate-600 hover:bg-slate-100"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2 text-xs font-mono font-semibold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                              aria-label="Increase quantity"
                              className="px-1.5 py-0.5 text-slate-600 hover:bg-slate-100"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.productId)}
                            className="text-xs text-slate-400 hover:text-red-600"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                      <span className="font-mono text-sm font-semibold text-[#0B1F3A] tabular-nums shrink-0">
                        {formatInr(item.unitPriceInr * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <dl className="pt-4 border-t border-slate-200 space-y-2 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <dt>Taxable Subtotal</dt>
                    <dd className="font-mono tabular-nums">{formatInr(subtotalInr)}</dd>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <dt>GST ({gstRatePercent}%)</dt>
                    <dd className="font-mono tabular-nums">{formatInr(gstInr)}</dd>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <dt>Shipping</dt>
                    <dd className="font-mono tabular-nums">
                      {shippingInr === 0 ? 'Free' : formatInr(shippingInr)}
                    </dd>
                  </div>
                  <div className="pt-3 border-t border-slate-200 flex justify-between text-base font-bold text-[#0B1F3A]">
                    <dt>Total Payable</dt>
                    <dd className="font-mono tabular-nums">{formatInr(totalInr)}</dd>
                  </div>
                </dl>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3.5 px-5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] disabled:opacity-60 rounded transition-colors"
                >
                  {submitting
                    ? 'Initializing Payment...'
                    : paymentMethod === 'cod'
                      ? `Confirm COD Order (${formatInr(totalInr)})`
                      : `Pay ${formatInr(totalInr)} via Razorpay`}
                </button>

                <div className="flex items-start gap-2 text-xs text-slate-500">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <p>
                    Final payable amount is recalculated from live catalogue prices on the server
                    before payment authorization.
                  </p>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Razorpay Sandbox Test Gateway Modal */}
      {sandboxSession && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1F3A]/70 backdrop-blur-[1px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Razorpay Sandbox Test Payment"
        >
          <div className="bg-white rounded-lg border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            {/* Gateway Header */}
            <div className="bg-[#0B1F3A] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-slate-300">
                  Razorpay Sandbox Test Gateway
                </p>
                <p className="text-base font-bold mt-0.5">{settings.businessName}</p>
              </div>
              <button
                type="button"
                onClick={() => setSandboxSession(null)}
                aria-label="Cancel sandbox payment"
                className="p-1.5 text-slate-300 hover:text-white rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Amount Bar */}
            <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-600 font-mono">
                {sandboxSession.order.orderNumber}
              </span>
              <span className="text-lg font-mono font-bold text-[#0B1F3A] tabular-nums">
                {formatInr(sandboxSession.order.totalInr)}
              </span>
            </div>

            <form onSubmit={handleAuthorizeSandboxPayment} className="p-6 space-y-5">
              {/* Channel Tabs */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'upi' as const, label: 'UPI', icon: <Smartphone className="w-4 h-4" /> },
                  { id: 'card' as const, label: 'Card', icon: <CreditCard className="w-4 h-4" /> },
                  {
                    id: 'netbanking' as const,
                    label: 'NetBanking',
                    icon: <Landmark className="w-4 h-4" />,
                  },
                ].map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setSandboxChannel(ch.id)}
                    className={`flex flex-col items-center justify-center gap-1 py-2.5 px-2 rounded border text-xs font-semibold transition-colors ${
                      sandboxChannel === ch.id
                        ? 'border-[#0B1F3A] bg-[#0B1F3A] text-white'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {ch.icon}
                    <span>{ch.label}</span>
                  </button>
                ))}
              </div>

              {sandboxChannel === 'upi' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Test UPI ID (GPay / PhonePe / Paytm)
                  </label>
                  <input
                    type="text"
                    required
                    value={sandboxUpiId}
                    onChange={(e) => setSandboxUpiId(e.target.value)}
                    placeholder="success@razorpay"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm font-mono"
                  />
                </div>
              )}

              {sandboxChannel === 'card' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Test Card Ending (No real card required)
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      value={sandboxCardLast4}
                      onChange={(e) => setSandboxCardLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm font-mono tabular-nums"
                    />
                  </div>
                  <p className="text-xs text-slate-500">
                    Simulated Visa Test Card •••• {sandboxCardLast4 || '4111'} · Valid 12/30
                  </p>
                </div>
              )}

              {sandboxChannel === 'netbanking' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Select Indian Bank (Test Mode)
                  </label>
                  <select
                    value={sandboxBank}
                    onChange={(e) => setSandboxBank(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm bg-white"
                  >
                    <option value="HDFC Bank">HDFC Bank</option>
                    <option value="State Bank of India">State Bank of India (SBI)</option>
                    <option value="ICICI Bank">ICICI Bank</option>
                    <option value="Axis Bank">Axis Bank</option>
                    <option value="Kotak Mahindra Bank">Kotak Mahindra Bank</option>
                  </select>
                </div>
              )}

              {sandboxError && (
                <div className="p-3 rounded border border-red-200 bg-red-50 text-xs text-red-800">
                  {sandboxError}
                </div>
              )}

              <div className="space-y-2 pt-1">
                <button
                  type="submit"
                  disabled={verifyingPayment}
                  className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] disabled:opacity-60 rounded transition-colors"
                >
                  {verifyingPayment
                    ? 'Verifying Signature...'
                    : `Authorize Test Payment (${formatInr(sandboxSession.order.totalInr)})`}
                </button>
                <button
                  type="button"
                  onClick={() => setSandboxSession(null)}
                  className="w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  Cancel &amp; Return to Checkout
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
