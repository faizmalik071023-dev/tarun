export type AvailabilityStatus = 'in_stock' | 'on_order' | 'out_of_stock';
export type EnquiryStatus = 'new' | 'pending' | 'quoted' | 'closed';
export type EnquiryType = 'product_quote' | 'general_contact';

export interface WebsiteSettings {
  id: number;
  businessName: string;
  tagline: string;
  logoUrl: string | null;
  address: string;
  city: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  operatingHours: string;
  mapLat: number;
  mapLng: number;
  isVerifiedDetails: boolean;
  updatedAt: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl: string | null;
  displayOrder: number;
  isFeatured: boolean;
  productCount?: number;
}

export interface ProductImage {
  id: number;
  productId: number;
  imageUrl: string;
  altText: string;
  isPrimary: boolean;
  sortOrder: number;
}

export interface VehicleCompatibility {
  id: number;
  productId: number;
  make: string;
  model: string;
  yearRange: string;
  engineOrVariant: string | null;
  notes: string | null;
}

export interface Product {
  id: number;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  name: string;
  slug: string;
  sku: string;
  brand: string;
  shortDescription: string;
  description: string;
  specifications: Record<string, string>;
  unitPriceInr: number;
  availability: AvailabilityStatus;
  isPopular: boolean;
  isSampleData: boolean;
  createdAt: string;
  updatedAt: string;
  images: ProductImage[];
  compatibilities: VehicleCompatibility[];
}

export interface EnquiryItem {
  id: number;
  enquiryId: number;
  productId: number | null;
  productNameSnapshot: string;
  skuSnapshot: string | null;
  quantity: number;
}

export interface CustomerEnquiry {
  id: number;
  referenceCode: string;
  enquiryType: EnquiryType;
  customerName: string;
  businessName: string | null;
  mobileNumber: string;
  email: string;
  vehicleModel: string | null;
  additionalRequirements: string | null;
  status: EnquiryStatus;
  adminNotes: string | null;
  createdAt: string;
  updatedAt: string;
  items: EnquiryItem[];
}

export type PaymentMethod = 'razorpay' | 'cod';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cod_pending';
export type OrderStatus = 'placed' | 'confirmed' | 'dispatched' | 'delivered' | 'cancelled';

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number | null;
  productNameSnapshot: string;
  skuSnapshot: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
}

export interface PaymentRecord {
  id: number;
  orderId: number;
  gateway: string;
  gatewayOrderId: string | null;
  gatewayPaymentId: string | null;
  paymentChannel: string | null;
  amountInr: number;
  currency: string;
  status: string;
  verifiedAt: string | null;
  createdAt: string;
}

export interface Order {
  id: number;
  orderNumber: string;
  customerName: string;
  businessName: string | null;
  gstin: string | null;
  mobileNumber: string;
  email: string;
  shippingAddress: string;
  city: string;
  state: string;
  pincode: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  gatewayMode: 'live_razorpay' | 'sandbox_test' | 'cod';
  subtotalInr: number;
  gstInr: number;
  shippingInr: number;
  totalInr: number;
  courierName?: string | null;
  trackingNumber?: string | null;
  estimatedDelivery?: string | null;
  shipmentNotes?: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  payments: PaymentRecord[];
}

export interface TrackedOrderResponse {
  id: number;
  orderNumber: string;
  verifiedEmail: boolean;
  recipientLabel: string;
  destinationLabel: string;
  customerName?: string;
  businessName?: string | null;
  gstin?: string | null;
  mobileNumber?: string;
  email?: string;
  shippingAddress?: string;
  city: string;
  state: string;
  pincode: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  gatewayMode: 'live_razorpay' | 'sandbox_test' | 'cod';
  subtotalInr: number;
  gstInr: number;
  shippingInr: number;
  totalInr: number;
  courierName: string | null;
  trackingNumber: string | null;
  estimatedDelivery: string | null;
  shipmentNotes: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  payments: Array<{
    id: number;
    gateway: string;
    gatewayPaymentId: string | null;
    paymentChannel: string | null;
    amountInr: number;
    status: string;
    verifiedAt: string | null;
    createdAt: string;
  }>;
}

export interface CartItem {
  productId: number;
  slug: string;
  name: string;
  sku: string;
  brand: string;
  unitPriceInr: number;
  imageUrl: string | null;
  isSampleData: boolean;
  quantity: number;
}

export interface AdminStats {
  totalProducts: number;
  totalCategories: number;
  newEnquiries: number;
  pendingEnquiries: number;
  totalEnquiries: number;
  totalOrders: number;
  paidRevenueInr: number;
  recentEnquiries: CustomerEnquiry[];
}

export interface CatalogResponse {
  products: Product[];
  facets: {
    brands: string[];
    makes: string[];
    models?: string[];
    priceRange?: {
      min: number;
      max: number;
    };
  };
}

export interface PaymentGatewayChannels {
  upi: boolean;
  card: boolean;
  netbanking: boolean;
  wallet: boolean;
}

export interface RazorpayGatewaySettings {
  id: number;
  razorpayEnabled: boolean;
  codEnabled: boolean;
  modePreference: 'auto' | 'sandbox_test';
  displayName: string;
  themeColor: string;
  channels: PaymentGatewayChannels;
  gstRatePercent: number;
  freeShippingThresholdInr: number;
  standardShippingInr: number;
  updatedAt: string;
}

export interface AdminPaymentTransaction {
  id: number;
  orderId: number;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  gateway: string;
  gatewayOrderId: string | null;
  gatewayPaymentId: string | null;
  paymentChannel: string | null;
  amountInr: number;
  currency: string;
  status: string;
  verifiedAt: string | null;
  createdAt: string;
}

export interface AdminRazorpayOverview {
  settings: RazorpayGatewaySettings;
  envStatus: {
    hasKeyId: boolean;
    hasKeySecret: boolean;
    isLiveReady: boolean;
    maskedKeyId: string | null;
    effectiveMode: 'live_razorpay' | 'sandbox_test';
  };
  summary: {
    totalRazorpayCapturedInr: number;
    capturedCount: number;
    pendingOrFailedCount: number;
    codTotalInr: number;
  };
  transactions: AdminPaymentTransaction[];
}

