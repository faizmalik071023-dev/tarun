import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import {
  createCategoryRecord,
  createCustomerEnquiry,
  createProductRecord,
  createServerPricedOrder,
  deleteCategoryRecord,
  deleteProductRecord,
  getAdminDashboardStats,
  getAdminEnquiries,
  getAdminOrders,
  getAdminPaymentTransactions,
  getCatalogProducts,
  getCategoriesWithCounts,
  getOrderById,
  getPaymentGatewaySettings,
  getProductDetailBySlug,
  getSettings,
  lookupCustomerOrder,
  markOrderPaymentCaptured,
  markOrderPaymentFailed,
  recordPendingGatewayPayment,
  updateAdminOrder,
  updateCategoryRecord,
  updateEnquiryStatus,
  updatePaymentGatewaySettings,
  updateProductRecord,
  updateSettings,
} from './src/db/queries.ts';
import { requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';

// Ephemeral server-only signing key for Sandbox Test Gateway mode (never persisted or exposed)
const SANDBOX_SIGNING_SECRET = crypto.randomBytes(32).toString('hex');

function getRazorpayCredentials() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  return {
    hasKeyId: Boolean(keyId),
    hasKeySecret: Boolean(keySecret),
    isLive: Boolean(keyId && keySecret),
    keyId,
    keySecret,
  };
}

function maskRazorpayKeyId(keyId: string): string | null {
  if (!keyId) return null;
  if (keyId.length <= 10) return `${keyId.slice(0, 4)}••••`;
  return `${keyId.slice(0, 9)}••••${keyId.slice(-4)}`;
}

function timingSafeHexEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR =
  path.basename(__dirname) === 'dist' ? path.resolve(__dirname, '..') : __dirname;

const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads');
const PUBLIC_DIR = path.resolve(ROOT_DIR, 'public');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '6mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// Basic security headers (compatible with AI Studio preview iframe)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Serve public static assets & generated JSON exports reliably in dev and prod
if (fs.existsSync(PUBLIC_DIR)) {
  app.use(
    express.static(PUBLIC_DIR, {
      dotfiles: 'deny',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );
}

// Serve generated automotive imagery directly in dev and Node.js production
const GENERATED_IMAGES_DIR = path.resolve(ROOT_DIR, 'src', 'assets', 'images');
if (fs.existsSync(GENERATED_IMAGES_DIR)) {
  app.use(
    '/src/assets/images',
    express.static(GENERATED_IMAGES_DIR, {
      maxAge: '7d',
      dotfiles: 'deny',
    })
  );
}

// Serve securely uploaded product / logo images with browser caching
app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    maxAge: '7d',
    dotfiles: 'deny',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

// Validation Schemas
const enquirySubmitSchema = z.object({
  enquiryType: z.enum(['product_quote', 'general_contact']).default('product_quote'),
  customerName: z.string().trim().min(2, 'Please enter your full name.').max(120),
  businessName: z.string().trim().max(160).optional().nullable(),
  mobileNumber: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s-]{8,18}$/, 'Please enter a valid mobile or phone number.'),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  vehicleModel: z.string().trim().max(160).optional().nullable(),
  additionalRequirements: z.string().trim().max(2000).optional().nullable(),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive().optional().nullable(),
        productNameSnapshot: z.string().trim().min(2).max(200),
        skuSnapshot: z.string().trim().max(80).optional().nullable(),
        quantity: z.number().int().min(1).max(10000).default(1),
      })
    )
    .default([]),
});

const safeImageUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      val === '' ||
      val.startsWith('/uploads/') ||
      val.startsWith('/assets/') ||
      val.startsWith('/src/assets/') ||
      val.startsWith('https://') ||
      val.startsWith('http://'),
    'Image URL must be a valid local path or http(s) URL.'
  );

const productPayloadSchema = z.object({
  categoryId: z.number().int().positive(),
  name: z.string().trim().min(2).max(200),
  sku: z.string().trim().min(2).max(80),
  brand: z.string().trim().min(2).max(120),
  shortDescription: z.string().trim().min(5).max(400),
  description: z.string().trim().min(5).max(4000),
  specifications: z.record(z.string(), z.string()).default({}),
  unitPriceInr: z.number().int().min(0).max(10000000).default(0),
  availability: z.enum(['in_stock', 'on_order', 'out_of_stock']).default('in_stock'),
  isPopular: z.boolean().default(false),
  isSampleData: z.boolean().default(false),
  images: z
    .array(
      z.object({
        imageUrl: safeImageUrlSchema.refine((v) => v.length > 0, 'Image URL is required.'),
        altText: z.string().trim().min(1).max(200),
        isPrimary: z.boolean().optional(),
      })
    )
    .default([]),
  compatibilities: z
    .array(
      z.object({
        make: z.string().trim().min(1).max(100),
        model: z.string().trim().min(1).max(120),
        yearRange: z.string().trim().min(2).max(60),
        engineOrVariant: z.string().trim().max(120).optional(),
        notes: z.string().trim().max(240).optional(),
      })
    )
    .default([]),
});

const categoryPayloadSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(600),
  imageUrl: safeImageUrlSchema.optional().nullable(),
  displayOrder: z.number().int().min(0).max(999).default(0),
  isFeatured: z.boolean().default(false),
});

const settingsPayloadSchema = z.object({
  businessName: z.string().trim().min(2).max(160),
  tagline: z.string().trim().min(2).max(220),
  logoUrl: safeImageUrlSchema.optional().nullable(),
  address: z.string().trim().min(5).max(500),
  city: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(40),
  whatsappNumber: z.string().trim().regex(/^\d{10,15}$/, 'WhatsApp number must contain 10–15 digits including country code (e.g. 919876543210).'),
  email: z.string().trim().email().max(160),
  operatingHours: z.string().trim().min(4).max(240),
  mapLat: z.number().min(-90).max(90),
  mapLng: z.number().min(-180).max(180),
  isVerifiedDetails: z.boolean().default(false),
});

const uploadPayloadSchema = z.object({
  filename: z.string().trim().min(1).max(160),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  dataBase64: z.string().min(10),
});

const createOrderPayloadSchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your full name.').max(120),
  businessName: z.string().trim().max(160).optional().nullable(),
  gstin: z
    .string()
    .trim()
    .refine(
      (v) => v === '' || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i.test(v),
      'GSTIN must be a valid 15-character Indian GST number.'
    )
    .optional()
    .nullable(),
  mobileNumber: z
    .string()
    .trim()
    .regex(/^[+\d][\d\s-]{8,18}$/, 'Please enter a valid mobile number.'),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  shippingAddress: z.string().trim().min(5, 'Please enter your delivery address.').max(400),
  city: z.string().trim().min(2, 'Please enter your city.').max(100),
  state: z.string().trim().min(2, 'Please enter your state.').max(100),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Please enter a valid 6-digit Indian PIN code.'),
  paymentMethod: z.enum(['razorpay', 'cod']),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(500),
      })
    )
    .min(1, 'Your cart is empty.'),
});

const verifyPaymentPayloadSchema = z.object({
  orderId: z.number().int().positive(),
  gatewayOrderId: z.string().trim().min(4).max(120),
  gatewayPaymentId: z.string().trim().min(4).max(120),
  signature: z.string().trim().min(16).max(200),
  paymentChannel: z.enum(['upi', 'card', 'netbanking', 'wallet']).default('upi'),
});

const razorpaySettingsPayloadSchema = z
  .object({
    razorpayEnabled: z.boolean(),
    codEnabled: z.boolean(),
    modePreference: z.enum(['auto', 'sandbox_test']),
    displayName: z.string().trim().min(2, 'Display name must be at least 2 characters.').max(120),
    themeColor: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/, 'Theme color must be a valid 6-digit hex color (e.g. #0B1F3A).'),
    channels: z.object({
      upi: z.boolean(),
      card: z.boolean(),
      netbanking: z.boolean(),
      wallet: z.boolean(),
    }),
    gstRatePercent: z.number().int().min(0).max(28),
    freeShippingThresholdInr: z.number().int().min(0).max(500000),
    standardShippingInr: z.number().int().min(0).max(50000),
  })
  .refine((data) => data.razorpayEnabled || data.codEnabled, {
    message: 'Enable at least one payment method (Razorpay or Cash on Delivery).',
  });

function verifyImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

// =======================
// PUBLIC API ROUTES
// =======================

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'MH Motor Necessities API' });
});

app.get('/api/settings', async (_req: Request, res: Response) => {
  try {
    const settings = await getSettings();
    res.json(settings);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unable to fetch settings.';
    res.status(500).json({ error: msg });
  }
});

app.get('/api/categories', async (_req: Request, res: Response) => {
  try {
    const list = await getCategoriesWithCounts();
    res.json(list);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unable to fetch categories.';
    res.status(500).json({ error: msg });
  }
});

app.get('/api/products', async (req: Request, res: Response) => {
  try {
    const parseOptionalPrice = (raw: unknown): number | undefined => {
      if (typeof raw !== 'string' || raw.trim() === '') return undefined;
      const num = Number(raw);
      return Number.isFinite(num) && num >= 0 && num <= 10000000 ? num : undefined;
    };

    const result = await getCatalogProducts({
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      brand: typeof req.query.brand === 'string' ? req.query.brand : undefined,
      make: typeof req.query.make === 'string' ? req.query.make : undefined,
      model: typeof req.query.model === 'string' ? req.query.model : undefined,
      minPrice: parseOptionalPrice(req.query.minPrice),
      maxPrice: parseOptionalPrice(req.query.maxPrice),
      availability: typeof req.query.availability === 'string' ? req.query.availability : undefined,
      sort: typeof req.query.sort === 'string' ? req.query.sort : undefined,
      popular: req.query.popular === 'true',
    });
    res.json(result);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unable to fetch products.';
    res.status(500).json({ error: msg });
  }
});

app.get('/api/products/:slug', async (req: Request, res: Response) => {
  try {
    const data = await getProductDetailBySlug(req.params.slug);
    if (!data) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    return res.json(data);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unable to load product.';
    return res.status(500).json({ error: msg });
  }
});

app.post('/api/enquiries', async (req: Request, res: Response) => {
  const parsed = enquirySubmitSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please check the form inputs and try again.',
      details: parsed.error.flatten(),
    });
  }

  try {
    const created = await createCustomerEnquiry(parsed.data);
    return res.status(201).json(created);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unable to submit enquiry.';
    return res.status(500).json({ error: msg });
  }
});

// =======================
// PAYMENT GATEWAY & ORDER ROUTES
// =======================

app.get('/api/payments/config', async (_req: Request, res: Response) => {
  try {
    const rzp = getRazorpayCredentials();
    const pgSettings = await getPaymentGatewaySettings();
    const effectiveMode =
      rzp.isLive && pgSettings.modePreference === 'auto' ? 'live_razorpay' : 'sandbox_test';

    res.json({
      gateway: 'razorpay',
      razorpayEnabled: pgSettings.razorpayEnabled,
      codSupported: pgSettings.codEnabled,
      mode: effectiveMode,
      keyId: effectiveMode === 'live_razorpay' ? rzp.keyId : 'rzp_sandbox_preview',
      displayName: pgSettings.displayName,
      themeColor: pgSettings.themeColor,
      channels: pgSettings.channels,
      currency: 'INR',
      gstRatePercent: pgSettings.gstRatePercent,
      freeShippingThresholdInr: pgSettings.freeShippingThresholdInr,
      standardShippingInr: pgSettings.standardShippingInr,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unable to load payment configuration.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/orders/create', async (req: Request, res: Response) => {
  const parsed = createOrderPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Please review your shipping and contact details.',
    });
  }

  try {
    const rzp = getRazorpayCredentials();
    const pgSettings = await getPaymentGatewaySettings();

    if (parsed.data.paymentMethod === 'razorpay' && !pgSettings.razorpayEnabled) {
      return res.status(400).json({
        error: 'Razorpay online payments are currently paused by the store administrator.',
      });
    }
    if (parsed.data.paymentMethod === 'cod' && !pgSettings.codEnabled) {
      return res.status(400).json({
        error: 'Cash on Delivery is currently disabled by the store administrator.',
      });
    }

    const useLiveRazorpay = rzp.isLive && pgSettings.modePreference === 'auto';
    const gatewayMode =
      parsed.data.paymentMethod === 'cod'
        ? 'cod'
        : useLiveRazorpay
          ? 'live_razorpay'
          : 'sandbox_test';

    const order = await createServerPricedOrder({
      ...parsed.data,
      gatewayMode,
    });

    if (parsed.data.paymentMethod === 'cod') {
      return res.status(201).json({ order, gateway: null });
    }

    const amountPaise = order.totalInr * 100;

    if (useLiveRazorpay) {
      // Live Razorpay Orders API call (server-side Basic Auth using secret from process.env)
      const authToken = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');
      const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: order.orderNumber,
          notes: {
            customer_name: order.customerName,
            order_number: order.orderNumber,
          },
        }),
      });

      const rzpData = (await rzpResponse.json()) as { id?: string; error?: { description?: string } };
      if (!rzpResponse.ok || !rzpData.id) {
        throw new Error(rzpData?.error?.description || 'Payment gateway could not initialize order.');
      }

      await recordPendingGatewayPayment({
        orderId: order.id,
        gateway: 'razorpay',
        gatewayOrderId: rzpData.id,
        amountInr: order.totalInr,
      });

      return res.status(201).json({
        order,
        gateway: {
          mode: 'live_razorpay',
          keyId: rzp.keyId,
          gatewayOrderId: rzpData.id,
          amountPaise,
          currency: 'INR',
        },
      });
    }

    // Sandbox Test Mode (uses server-signed HMAC challenge token)
    const sandboxOrderId = `order_sbx_${crypto.randomBytes(7).toString('hex')}`;
    const sandboxToken = crypto
      .createHmac('sha256', SANDBOX_SIGNING_SECRET)
      .update(`${order.id}|${sandboxOrderId}`)
      .digest('hex');

    await recordPendingGatewayPayment({
      orderId: order.id,
      gateway: 'sandbox',
      gatewayOrderId: sandboxOrderId,
      amountInr: order.totalInr,
    });

    return res.status(201).json({
      order,
      gateway: {
        mode: 'sandbox_test',
        keyId: 'rzp_sandbox_preview',
        gatewayOrderId: sandboxOrderId,
        sandboxToken,
        amountPaise,
        currency: 'INR',
      },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unable to initiate order.';
    return res.status(400).json({ error: msg });
  }
});

app.post('/api/payments/verify', async (req: Request, res: Response) => {
  const parsed = verifyPaymentPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid payment verification payload.' });
  }

  try {
    const existingOrder = await getOrderById(parsed.data.orderId);
    if (!existingOrder) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    if (existingOrder.paymentStatus === 'paid') {
      return res.json({ verified: true, order: existingOrder });
    }

    const rzp = getRazorpayCredentials();
    let expectedSignature = '';

    if (existingOrder.gatewayMode === 'live_razorpay') {
      if (!rzp.isLive) {
        return res.status(500).json({ error: 'Payment gateway secret is not configured.' });
      }
      expectedSignature = crypto
        .createHmac('sha256', rzp.keySecret)
        .update(`${parsed.data.gatewayOrderId}|${parsed.data.gatewayPaymentId}`)
        .digest('hex');
    } else if (existingOrder.gatewayMode === 'sandbox_test') {
      expectedSignature = crypto
        .createHmac('sha256', SANDBOX_SIGNING_SECRET)
        .update(`${existingOrder.id}|${parsed.data.gatewayOrderId}`)
        .digest('hex');
    } else {
      return res.status(400).json({ error: 'This order does not require online payment verification.' });
    }

    if (!timingSafeHexEquals(expectedSignature, parsed.data.signature)) {
      await markOrderPaymentFailed(existingOrder.id, parsed.data.gatewayOrderId);
      return res.status(400).json({ error: 'Payment signature verification failed.' });
    }

    const verifiedOrder = await markOrderPaymentCaptured({
      orderId: existingOrder.id,
      gatewayOrderId: parsed.data.gatewayOrderId,
      gatewayPaymentId: parsed.data.gatewayPaymentId,
      paymentChannel: parsed.data.paymentChannel,
    });

    return res.json({ verified: true, order: verifiedOrder });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unable to verify payment.';
    return res.status(500).json({ error: msg });
  }
});

app.get('/api/orders/track/:orderNumber', async (req: Request, res: Response) => {
  const orderNumber = String(req.params.orderNumber || '').trim();
  const email = typeof req.query.email === 'string' ? req.query.email.trim() : '';

  if (orderNumber.length < 1 || orderNumber.length > 40) {
    return res.status(400).json({ error: 'Please enter a valid Order ID (e.g. MH-ORD-...).' });
  }
  if (email && !z.string().email().max(160).safeParse(email).success) {
    return res.status(400).json({ error: 'Please enter a valid billing email address.' });
  }

  try {
    const found = await lookupCustomerOrder(orderNumber, email || undefined);
    if (!found) {
      return res.status(404).json({
        error: email
          ? 'No order matched that Order ID and Email address.'
          : 'No shipment found for that Order ID. Check your confirmation receipt and try again.',
      });
    }
    return res.json(found);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unable to retrieve order status.';
    return res.status(500).json({ error: msg });
  }
});

app.post('/api/orders/track', async (req: Request, res: Response) => {
  const parsed = z
    .object({
      orderNumber: z.string().trim().min(1).max(40),
      email: z.string().trim().email().max(160).optional().or(z.literal('')),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: 'Please enter a valid Order ID (and valid Email if provided).' });
  }
  try {
    const emailArg = parsed.data.email ? parsed.data.email : undefined;
    const found = await lookupCustomerOrder(parsed.data.orderNumber, emailArg);
    if (!found) {
      return res.status(404).json({
        error: emailArg
          ? 'No order matched that Order ID and Email address.'
          : 'No shipment found for that Order ID. Check your confirmation receipt and try again.',
      });
    }
    return res.json(found);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unable to retrieve order status.';
    return res.status(500).json({ error: msg });
  }
});

// =======================
// SEO ROUTES (Sitemap & Robots)
// =======================

app.get('/robots.txt', (req: Request, res: Response) => {
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  res.type('text/plain').send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /api/admin',
      '',
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ].join('\n')
  );
});

app.get('/sitemap.xml', async (req: Request, res: Response) => {
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  try {
    const [cats, catalog] = await Promise.all([getCategoriesWithCounts(), getCatalogProducts()]);
    const staticPaths = ['/', '/about', '/products', '/track-order', '/enquiry', '/contact', '/docs'];

    const urls = [
      ...staticPaths.map((p) => `${baseUrl}${p}`),
      ...cats.map((c) => `${baseUrl}/products?category=${encodeURIComponent(c.slug)}`),
      ...catalog.products.map((p) => `${baseUrl}/products/${encodeURIComponent(p.slug)}`),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map(
        (u) =>
          `  <url>\n    <loc>${u.replace(/&/g, '&amp;')}</loc>\n    <changefreq>weekly</changefreq>\n  </url>`
      )
      .join('\n')}\n</urlset>`;

    res.type('application/xml').send(xml);
  } catch {
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${baseUrl}/</loc></url></urlset>`
    );
  }
});

// =======================
// PROTECTED ADMIN API ROUTES
// =======================

app.get('/api/admin/me', requireAuth, requireAdmin, (req: AuthRequest, res: Response) => {
  res.json({
    email: req.authContext?.email,
    displayName: req.authContext?.displayName,
    role: req.authContext?.adminRole,
  });
});

app.get('/api/admin/stats', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const stats = await getAdminDashboardStats();
    res.json(stats);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to load admin stats.';
    res.status(500).json({ error: msg });
  }
});

app.get('/api/admin/products', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const catalog = await getCatalogProducts();
    res.json(catalog.products);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to load products.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/admin/products', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = productPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid product data.',
    });
  }
  try {
    const created = await createProductRecord(parsed.data);
    return res.status(201).json(created);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to create product.';
    return res.status(400).json({ error: msg });
  }
});

app.put('/api/admin/products/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid product ID.' });
  }
  const parsed = productPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid product data.',
    });
  }
  try {
    const updated = await updateProductRecord(id, parsed.data);
    if (!updated) return res.status(404).json({ error: 'Product not found.' });
    return res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to update product.';
    return res.status(400).json({ error: msg });
  }
});

app.delete('/api/admin/products/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid product ID.' });
  }
  try {
    const deleted = await deleteProductRecord(id);
    if (!deleted) return res.status(404).json({ error: 'Product not found.' });
    return res.json({ deleted: true, id });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to delete product.';
    return res.status(500).json({ error: msg });
  }
});

app.post('/api/admin/categories', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = categoryPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category data.' });
  }
  try {
    const created = await createCategoryRecord(parsed.data);
    return res.status(201).json(created);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to create category.';
    return res.status(400).json({ error: msg });
  }
});

app.put('/api/admin/categories/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid category ID.' });
  }
  const parsed = categoryPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category data.' });
  }
  try {
    const updated = await updateCategoryRecord(id, parsed.data);
    if (!updated) return res.status(404).json({ error: 'Category not found.' });
    return res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to update category.';
    return res.status(400).json({ error: msg });
  }
});

app.delete('/api/admin/categories/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid category ID.' });
  }
  try {
    const deleted = await deleteCategoryRecord(id);
    if (!deleted) return res.status(404).json({ error: 'Category not found.' });
    return res.json({ deleted: true, id });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to delete category.';
    return res.status(409).json({ error: msg });
  }
});

app.get('/api/admin/enquiries', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const rows = await getAdminEnquiries(status);
    res.json(rows);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to fetch enquiries.';
    res.status(500).json({ error: msg });
  }
});

app.patch('/api/admin/enquiries/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid enquiry ID.' });
  }
  const parsed = z
    .object({
      status: z.enum(['new', 'pending', 'quoted', 'closed']),
      adminNotes: z.string().max(1500).optional().nullable(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid status update payload.' });
  }
  try {
    const updated = await updateEnquiryStatus(id, parsed.data);
    if (!updated) return res.status(404).json({ error: 'Enquiry not found.' });
    return res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to update enquiry.';
    return res.status(500).json({ error: msg });
  }
});

app.get('/api/admin/orders', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await getAdminOrders();
    res.json(rows);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to fetch orders.';
    res.status(500).json({ error: msg });
  }
});

app.patch('/api/admin/orders/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'Invalid order ID.' });
  }
  const parsed = z
    .object({
      orderStatus: z.enum(['placed', 'confirmed', 'dispatched', 'delivered', 'cancelled']).optional(),
      paymentStatus: z.enum(['pending', 'paid', 'failed', 'cod_pending']).optional(),
      courierName: z.string().trim().max(120).optional().nullable(),
      trackingNumber: z.string().trim().max(80).optional().nullable(),
      estimatedDelivery: z.string().trim().max(80).optional().nullable(),
      shipmentNotes: z.string().trim().max(500).optional().nullable(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid order status update.' });
  }
  try {
    const updated = await updateAdminOrder(id, parsed.data);
    if (!updated) return res.status(404).json({ error: 'Order not found.' });
    return res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to update order.';
    return res.status(500).json({ error: msg });
  }
});

// Razorpay Gateway Administration Routes (never accepts or returns raw secret keys)
app.get('/api/admin/razorpay', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rzp = getRazorpayCredentials();
    const [pgSettings, ledger] = await Promise.all([
      getPaymentGatewaySettings(),
      getAdminPaymentTransactions(),
    ]);

    const effectiveMode =
      rzp.isLive && pgSettings.modePreference === 'auto' ? 'live_razorpay' : 'sandbox_test';

    return res.json({
      settings: pgSettings,
      envStatus: {
        hasKeyId: rzp.hasKeyId,
        hasKeySecret: rzp.hasKeySecret,
        isLiveReady: rzp.isLive,
        maskedKeyId: maskRazorpayKeyId(rzp.keyId),
        effectiveMode,
      },
      summary: ledger.summary,
      transactions: ledger.transactions,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to load Razorpay dashboard.';
    return res.status(500).json({ error: msg });
  }
});

app.put('/api/admin/razorpay', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = razorpaySettingsPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid Razorpay configuration.',
    });
  }
  try {
    const updated = await updatePaymentGatewaySettings(parsed.data);
    return res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to update Razorpay settings.';
    return res.status(500).json({ error: msg });
  }
});

app.post('/api/admin/razorpay/test', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rzp = getRazorpayCredentials();
    const pgSettings = await getPaymentGatewaySettings();

    if (!rzp.isLive) {
      return res.json({
        ok: true,
        mode: 'sandbox_test',
        message:
          'Sandbox Test Gateway is operational with server-side HMAC-SHA256 verification. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Secrets to enable live Razorpay transactions.',
      });
    }

    const authToken = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders?count=1', {
      method: 'GET',
      headers: {
        Authorization: `Basic ${authToken}`,
      },
    });

    if (!rzpRes.ok) {
      const errBody = (await rzpRes.json().catch(() => ({}))) as {
        error?: { description?: string };
      };
      return res.status(400).json({
        ok: false,
        mode: 'live_razorpay',
        message:
          errBody?.error?.description ||
          'Razorpay rejected the configured server credentials. Verify RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Secrets.',
      });
    }

    return res.json({
      ok: true,
      mode: pgSettings.modePreference === 'auto' ? 'live_razorpay' : 'sandbox_test',
      message:
        pgSettings.modePreference === 'auto'
          ? 'Live Razorpay API credentials verified successfully via server-side check.'
          : 'Live Razorpay credentials are valid, though Mode Preference is currently locked to Sandbox Test Mode.',
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unable to reach Razorpay API.';
    return res.status(502).json({ ok: false, message: msg });
  }
});

app.get('/api/admin/export.json', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const [settings, razorpaySettings, categories, catalog, enquiries, orders] = await Promise.all([
      getSettings(),
      getPaymentGatewaySettings(),
      getCategoriesWithCounts(),
      getCatalogProducts(),
      getAdminEnquiries(),
      getAdminOrders(),
    ]);

    const payload = {
      schemaVersion: '1.0.0',
      exportedAt: new Date().toISOString(),
      websiteSettings: settings,
      razorpaySettings,
      categories,
      products: catalog.products,
      enquiries,
      orders,
    };

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="mh-motor-necessities-export.json"');
    return res.send(JSON.stringify(payload, null, 2));
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to generate JSON export.';
    return res.status(500).json({ error: msg });
  }
});

app.put('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = settingsPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings payload.' });
  }
  try {
    const updated = await updateSettings(parsed.data);
    return res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Failed to update settings.';
    return res.status(500).json({ error: msg });
  }
});

// Secure Admin Image Upload Endpoint (MIME allowlist + magic bytes + path confinement)
app.post('/api/admin/uploads', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  const parsed = uploadPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Only JPEG, PNG, and WebP images are supported.' });
  }

  try {
    const rawBase64 = parsed.data.dataBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
    const buffer = Buffer.from(rawBase64, 'base64');

    if (buffer.length > 4 * 1024 * 1024) {
      return res.status(413).json({ error: 'Image size must not exceed 4 MB.' });
    }

    if (!verifyImageMagicBytes(buffer, parsed.data.mimeType)) {
      return res.status(400).json({ error: 'Uploaded file content does not match a valid image format.' });
    }

    const extMap: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
    };
    const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${extMap[parsed.data.mimeType]}`;
    const resolvedTarget = path.resolve(UPLOADS_DIR, safeName);

    if (!resolvedTarget.startsWith(UPLOADS_DIR + path.sep)) {
      return res.status(400).json({ error: 'Invalid upload destination.' });
    }

    await fs.promises.writeFile(resolvedTarget, buffer);
    return res.status(201).json({ imageUrl: `/uploads/${safeName}` });
  } catch (error) {
    console.error('Upload error:', error);
    return res.status(500).json({ error: 'Failed to store uploaded image.' });
  }
});

// =======================
// VITE DEV / PRODUCTION STATIC MOUNT
// =======================

async function startServer() {
  const distDir = path.resolve(ROOT_DIR, 'dist');
  const indexHtmlPath = path.join(distDir, 'index.html');
  const hasDistBuild = fs.existsSync(indexHtmlPath);
  const isDevEnv = process.env.NODE_ENV === 'development';
  const useProdStatic =
    hasDistBuild &&
    !isDevEnv &&
    (process.env.NODE_ENV === 'production' ||
      process.env.npm_lifecycle_event === 'start' ||
      process.env.npm_lifecycle_event === 'start:hostinger' ||
      Boolean(process.env.K_SERVICE));

  if (!useProdStatic) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir, { maxAge: '7d' }));
    app.get('*', (_req, res) => {
      res.sendFile(indexHtmlPath);
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(
      `MH Motor Necessities server listening on http://0.0.0.0:${port} (mode=${useProdStatic ? 'production' : 'development'})`
    );
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
