import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

// 1. Users (linked to Firebase Auth UID)
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 2. Administrators (RBAC for Admin Dashboard)
export const administrators = pgTable('administrators', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'set null' })
    .unique(),
  email: text('email').notNull().unique(),
  role: text('role').notNull().default('super_admin'), // 'super_admin' | 'catalog_manager'
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 3. Categories (11 core Car AC spare parts categories)
export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull(),
  imageUrl: text('image_url'),
  displayOrder: integer('display_order').notNull().default(0),
  isFeatured: boolean('is_featured').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 4. Products (Car AC spare parts catalogue)
export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  categoryId: integer('category_id')
    .references(() => categories.id, { onDelete: 'restrict' })
    .notNull(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  sku: text('sku').notNull().unique(),
  brand: text('brand').notNull(),
  shortDescription: text('short_description').notNull(),
  description: text('description').notNull(),
  specifications: jsonb('specifications').$type<Record<string, string>>().notNull().default({}),
  unitPriceInr: integer('unit_price_inr').notNull().default(0),
  availability: text('availability').notNull().default('in_stock'), // 'in_stock' | 'on_order' | 'out_of_stock'
  isPopular: boolean('is_popular').notNull().default(false),
  isSampleData: boolean('is_sample_data').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 5. Product Images
export const productImages = pgTable('product_images', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  imageUrl: text('image_url').notNull(),
  altText: text('alt_text').notNull(),
  isPrimary: boolean('is_primary').notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
});

// 6. Vehicle Compatibility
export const vehicleCompatibility = pgTable('vehicle_compatibility', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  make: text('make').notNull(),
  model: text('model').notNull(),
  yearRange: text('year_range').notNull(),
  engineOrVariant: text('engine_or_variant'),
  notes: text('notes'),
});

// 7. Customer Enquiries (Product quotes & general contact messages)
export const customerEnquiries = pgTable('customer_enquiries', {
  id: serial('id').primaryKey(),
  referenceCode: text('reference_code').notNull().unique(),
  enquiryType: text('enquiry_type').notNull().default('product_quote'), // 'product_quote' | 'general_contact'
  customerName: text('customer_name').notNull(),
  businessName: text('business_name'),
  mobileNumber: text('mobile_number').notNull(),
  email: text('email').notNull(),
  vehicleModel: text('vehicle_model'),
  additionalRequirements: text('additional_requirements'),
  status: text('status').notNull().default('new'), // 'new' | 'pending' | 'quoted' | 'closed'
  adminNotes: text('admin_notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 8. Enquiry Items
export const enquiryItems = pgTable('enquiry_items', {
  id: serial('id').primaryKey(),
  enquiryId: integer('enquiry_id')
    .references(() => customerEnquiries.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id, {
    onDelete: 'set null',
  }),
  productNameSnapshot: text('product_name_snapshot').notNull(),
  skuSnapshot: text('sku_snapshot'),
  quantity: integer('quantity').notNull().default(1),
});

// 9. Website Settings (Singleton business details editable from Admin Dashboard)
export const websiteSettings = pgTable('website_settings', {
  id: serial('id').primaryKey(),
  businessName: text('business_name').notNull(),
  tagline: text('tagline').notNull(),
  logoUrl: text('logo_url'),
  address: text('address').notNull(),
  city: text('city').notNull(),
  phone: text('phone').notNull(),
  whatsappNumber: text('whatsapp_number').notNull(),
  email: text('email').notNull(),
  operatingHours: text('operating_hours').notNull(),
  mapLat: doublePrecision('map_lat').notNull(),
  mapLng: doublePrecision('map_lng').notNull(),
  isVerifiedDetails: boolean('is_verified_details').notNull().default(false),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 10. Customer Orders (Online Checkout & COD)
export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  customerName: text('customer_name').notNull(),
  businessName: text('business_name'),
  gstin: text('gstin'),
  mobileNumber: text('mobile_number').notNull(),
  email: text('email').notNull(),
  shippingAddress: text('shipping_address').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  pincode: text('pincode').notNull(),
  paymentMethod: text('payment_method').notNull().default('razorpay'), // 'razorpay' | 'cod'
  paymentStatus: text('payment_status').notNull().default('pending'), // 'pending' | 'paid' | 'failed' | 'cod_pending'
  orderStatus: text('order_status').notNull().default('placed'), // 'placed' | 'confirmed' | 'dispatched' | 'delivered' | 'cancelled'
  gatewayMode: text('gateway_mode').notNull().default('sandbox_test'), // 'live_razorpay' | 'sandbox_test' | 'cod'
  subtotalInr: integer('subtotal_inr').notNull(),
  gstInr: integer('gst_inr').notNull(),
  shippingInr: integer('shipping_inr').notNull(),
  totalInr: integer('total_inr').notNull(),
  courierName: text('courier_name'),
  trackingNumber: text('tracking_number'),
  estimatedDelivery: text('estimated_delivery'),
  shipmentNotes: text('shipment_notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 11. Order Line Items
export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id, {
    onDelete: 'set null',
  }),
  productNameSnapshot: text('product_name_snapshot').notNull(),
  skuSnapshot: text('sku_snapshot').notNull(),
  unitPriceInr: integer('unit_price_inr').notNull(),
  quantity: integer('quantity').notNull(),
  lineTotalInr: integer('line_total_inr').notNull(),
});

// 12. Payment Transactions
export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  gateway: text('gateway').notNull(), // 'razorpay' | 'sandbox' | 'cod'
  gatewayOrderId: text('gateway_order_id'),
  gatewayPaymentId: text('gateway_payment_id'),
  paymentChannel: text('payment_channel'), // 'upi' | 'card' | 'netbanking' | 'cod'
  amountInr: integer('amount_inr').notNull(),
  currency: text('currency').notNull().default('INR'),
  status: text('status').notNull().default('created'), // 'created' | 'captured' | 'failed' | 'cod_due'
  verifiedAt: timestamp('verified_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 13. Payment Gateway Settings (Non-secret Razorpay & checkout rules editable in Admin Panel)
export const paymentGatewaySettings = pgTable('payment_gateway_settings', {
  id: serial('id').primaryKey(),
  razorpayEnabled: boolean('razorpay_enabled').notNull().default(true),
  codEnabled: boolean('cod_enabled').notNull().default(true),
  modePreference: text('mode_preference').notNull().default('auto'), // 'auto' | 'sandbox_test'
  displayName: text('display_name').notNull().default('MH Motor Necessities'),
  themeColor: text('theme_color').notNull().default('#0B1F3A'),
  channels: jsonb('channels')
    .$type<{ upi: boolean; card: boolean; netbanking: boolean; wallet: boolean }>()
    .notNull()
    .default({ upi: true, card: true, netbanking: true, wallet: true }),
  gstRatePercent: integer('gst_rate_percent').notNull().default(18),
  freeShippingThresholdInr: integer('free_shipping_threshold_inr').notNull().default(10000),
  standardShippingInr: integer('standard_shipping_inr').notNull().default(250),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ one }) => ({
  administrator: one(administrators, {
    fields: [users.id],
    references: [administrators.userId],
  }),
}));

export const administratorsRelations = relations(administrators, ({ one }) => ({
  user: one(users, {
    fields: [administrators.userId],
    references: [users.id],
  }),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  images: many(productImages),
  compatibilities: many(vehicleCompatibility),
  enquiryItems: many(enquiryItems),
  orderItems: many(orderItems),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, {
    fields: [productImages.productId],
    references: [products.id],
  }),
}));

export const vehicleCompatibilityRelations = relations(vehicleCompatibility, ({ one }) => ({
  product: one(products, {
    fields: [vehicleCompatibility.productId],
    references: [products.id],
  }),
}));

export const customerEnquiriesRelations = relations(customerEnquiries, ({ many }) => ({
  items: many(enquiryItems),
}));

export const enquiryItemsRelations = relations(enquiryItems, ({ one }) => ({
  enquiry: one(customerEnquiries, {
    fields: [enquiryItems.enquiryId],
    references: [customerEnquiries.id],
  }),
  product: one(products, {
    fields: [enquiryItems.productId],
    references: [products.id],
  }),
}));

export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
  payments: many(payments),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id],
  }),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, {
    fields: [payments.orderId],
    references: [orders.id],
  }),
}));
