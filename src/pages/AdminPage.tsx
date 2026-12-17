import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Download,
  FolderTree,
  Inbox,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageCircle,
  Package,
  Pencil,
  Plus,
  Settings as SettingsIcon,
  ShieldCheck,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import {
  AdminRazorpayOverview,
  AdminStats,
  AvailabilityStatus,
  Category,
  CustomerEnquiry,
  EnquiryStatus,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  RazorpayGatewaySettings,
  WebsiteSettings,
} from '../types/index.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useSettings } from '../context/SettingsContext.tsx';
import { formatInr } from '../context/CartContext.tsx';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { useSeo } from '../hooks/useSeo.ts';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'razorpay'
  | 'products'
  | 'categories'
  | 'enquiries'
  | 'settings';

interface ProductFormState {
  id: number | null;
  categoryId: number;
  name: string;
  sku: string;
  brand: string;
  shortDescription: string;
  description: string;
  unitPriceInr: number;
  availability: AvailabilityStatus;
  isPopular: boolean;
  isSampleData: boolean;
  specs: Array<{ key: string; value: string }>;
  images: Array<{ imageUrl: string; altText: string; isPrimary: boolean }>;
  compatibilities: Array<{
    make: string;
    model: string;
    yearRange: string;
    engineOrVariant: string;
    notes: string;
  }>;
}

const EMPTY_PRODUCT_FORM = (defaultCatId: number): ProductFormState => ({
  id: null,
  categoryId: defaultCatId,
  name: '',
  sku: '',
  brand: '',
  shortDescription: '',
  description: '',
  unitPriceInr: 0,
  availability: 'in_stock',
  isPopular: false,
  isSampleData: false,
  specs: [{ key: 'Refrigerant Type', value: 'R134a' }],
  images: [],
  compatibilities: [{ make: '', model: '', yearRange: '', engineOrVariant: '', notes: '' }],
});

export const AdminPage: React.FC = () => {
  const { user, adminProfile, loading: authLoading, authError, signInWithGoogle, logout, getAuthHeaders } =
    useAuth();
  const { settings, refreshSettings } = useSettings();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [enquiries, setEnquiries] = useState<CustomerEnquiry[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [enquiryStatusFilter, setEnquiryStatusFilter] = useState<string>('all');
  const [productSearch, setProductSearch] = useState('');

  const [dataLoading, setDataLoading] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [productForm, setProductForm] = useState<ProductFormState>(EMPTY_PRODUCT_FORM(1));
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Category modal state
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catForm, setCatForm] = useState<{
    id: number | null;
    name: string;
    description: string;
    imageUrl: string;
    displayOrder: number;
    isFeatured: boolean;
  }>({ id: null, name: '', description: '', imageUrl: '', displayOrder: 12, isFeatured: false });
  const [savingCat, setSavingCat] = useState(false);

  // Settings form state
  const [settingsForm, setSettingsForm] = useState<WebsiteSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  // Enquiry drawer/selected state
  const [selectedEnquiry, setSelectedEnquiry] = useState<CustomerEnquiry | null>(null);
  const [enquiryStatusEdit, setEnquiryStatusEdit] = useState<EnquiryStatus>('new');
  const [enquiryNotesEdit, setEnquiryNotesEdit] = useState('');
  const [savingEnquiry, setSavingEnquiry] = useState(false);

  // Order inspector state
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderStatusEdit, setOrderStatusEdit] = useState<OrderStatus>('placed');
  const [paymentStatusEdit, setPaymentStatusEdit] = useState<PaymentStatus>('pending');
  const [courierNameEdit, setCourierNameEdit] = useState('');
  const [trackingNumberEdit, setTrackingNumberEdit] = useState('');
  const [estimatedDeliveryEdit, setEstimatedDeliveryEdit] = useState('');
  const [shipmentNotesEdit, setShipmentNotesEdit] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  // Razorpay gateway admin state
  const [razorpayData, setRazorpayData] = useState<AdminRazorpayOverview | null>(null);
  const [razorpayForm, setRazorpayForm] = useState<RazorpayGatewaySettings | null>(null);
  const [savingRazorpay, setSavingRazorpay] = useState(false);
  const [testingRazorpay, setTestingRazorpay] = useState(false);
  const [razorpayTestResult, setRazorpayTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useSeo({
    title: `Admin Dashboard | ${settings.businessName}`,
    description: 'Administrator dashboard for managing MH Motor Necessities products, categories, enquiries, and website settings.',
    canonicalPath: '/admin',
  });

  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  const showNotice = (type: 'success' | 'error', message: string) => {
    setBanner({ type, message });
    window.setTimeout(() => {
      setBanner((prev) => (prev?.message === message ? null : prev));
    }, 5000);
  };

  const loadAllAdminData = useCallback(async () => {
    if (!adminProfile) return;
    try {
      setDataLoading(true);
      const headers = await getAuthHeaders();
      const [statsRes, prodsRes, catsRes, enqRes, ordRes, rzpRes] = await Promise.all([
        fetch('/api/admin/stats', { headers }),
        fetch('/api/admin/products', { headers }),
        fetch('/api/categories'),
        fetch('/api/admin/enquiries', { headers }),
        fetch('/api/admin/orders', { headers }),
        fetch('/api/admin/razorpay', { headers }),
      ]);

      if (statsRes.ok) setStats(await statsRes.json());
      if (prodsRes.ok) setProducts(await prodsRes.json());
      if (catsRes.ok) setCategories(await catsRes.json());
      if (enqRes.ok) setEnquiries(await enqRes.json());
      if (ordRes.ok) setOrders(await ordRes.json());
      if (rzpRes.ok) {
        const rzpJson = (await rzpRes.json()) as AdminRazorpayOverview;
        setRazorpayData(rzpJson);
        setRazorpayForm(rzpJson.settings);
      }
    } catch {
      showNotice('error', 'Failed to synchronize dashboard data from server.');
    } finally {
      setDataLoading(false);
    }
  }, [adminProfile, getAuthHeaders]);

  useEffect(() => {
    if (adminProfile) {
      loadAllAdminData();
    }
  }, [adminProfile, loadAllAdminData]);

  // Secure image upload helper
  const uploadImageFile = async (file: File): Promise<string> => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('Only JPEG, PNG, and WebP images are permitted.');
    }
    if (file.size > 4 * 1024 * 1024) {
      throw new Error('Image size must be 4 MB or smaller.');
    }

    const dataBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.readAsDataURL(file);
    });

    const headers = await getAuthHeaders();
    const res = await fetch('/api/admin/uploads', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        filename: file.name,
        mimeType: file.type,
        dataBase64,
      }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || 'Image upload failed.');
    return body.imageUrl as string;
  };

  // Product modal handlers
  const openCreateProduct = () => {
    const firstCatId = categories[0]?.id || 1;
    setProductForm(EMPTY_PRODUCT_FORM(firstCatId));
    setProductModalOpen(true);
  };

  const openEditProduct = (prod: Product) => {
    const specRows = Object.entries(prod.specifications || {}).map(([key, value]) => ({
      key,
      value,
    }));
    setProductForm({
      id: prod.id,
      categoryId: prod.categoryId,
      name: prod.name,
      sku: prod.sku,
      brand: prod.brand,
      shortDescription: prod.shortDescription,
      description: prod.description,
      unitPriceInr: prod.unitPriceInr ?? 0,
      availability: prod.availability,
      isPopular: prod.isPopular,
      isSampleData: prod.isSampleData,
      specs: specRows.length > 0 ? specRows : [{ key: '', value: '' }],
      images: prod.images.map((img) => ({
        imageUrl: img.imageUrl,
        altText: img.altText,
        isPrimary: img.isPrimary,
      })),
      compatibilities:
        prod.compatibilities.length > 0
          ? prod.compatibilities.map((vc) => ({
              make: vc.make,
              model: vc.model,
              yearRange: vc.yearRange,
              engineOrVariant: vc.engineOrVariant || '',
              notes: vc.notes || '',
            }))
          : [{ make: '', model: '', yearRange: '', engineOrVariant: '', notes: '' }],
    });
    setProductModalOpen(true);
  };

  const handleProductFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingImage(true);
      const imageUrl = await uploadImageFile(file);
      setProductForm((prev) => ({
        ...prev,
        images: [
          ...prev.images,
          {
            imageUrl,
            altText: prev.name || file.name.replace(/\.[^.]+$/, ''),
            isPrimary: prev.images.length === 0,
          },
        ],
      }));
      showNotice('success', 'Product image uploaded successfully.');
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingProduct(true);
      const headers = await getAuthHeaders();
      const specsRecord: Record<string, string> = {};
      for (const row of productForm.specs) {
        if (row.key.trim() && row.value.trim()) {
          specsRecord[row.key.trim()] = row.value.trim();
        }
      }

      const payload = {
        categoryId: Number(productForm.categoryId),
        name: productForm.name,
        sku: productForm.sku,
        brand: productForm.brand,
        shortDescription: productForm.shortDescription,
        description: productForm.description,
        specifications: specsRecord,
        unitPriceInr: Math.max(0, Math.round(Number(productForm.unitPriceInr) || 0)),
        availability: productForm.availability,
        isPopular: productForm.isPopular,
        isSampleData: productForm.isSampleData,
        images: productForm.images.filter((i) => i.imageUrl.trim()),
        compatibilities: productForm.compatibilities
          .filter((c) => c.make.trim() && c.model.trim() && c.yearRange.trim())
          .map((c) => ({
            make: c.make,
            model: c.model,
            yearRange: c.yearRange,
            engineOrVariant: c.engineOrVariant || undefined,
            notes: c.notes || undefined,
          })),
      };

      const url = productForm.id ? `/api/admin/products/${productForm.id}` : '/api/admin/products';
      const method = productForm.id ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(payload),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Unable to save product.');

      setProductModalOpen(false);
      showNotice('success', productForm.id ? 'Product updated.' : 'New product added to catalogue.');
      await loadAllAdminData();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (prod: Product) => {
    if (!window.confirm(`Delete "${prod.name}" (${prod.sku})? This cannot be undone.`)) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/products/${prod.id}`, {
        method: 'DELETE',
        headers,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Could not delete product.');
      }
      showNotice('success', `Deleted product ${prod.sku}.`);
      await loadAllAdminData();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  // Category CRUD handlers
  const openCreateCategory = () => {
    setCatForm({
      id: null,
      name: '',
      description: '',
      imageUrl: '',
      displayOrder: categories.length + 1,
      isFeatured: false,
    });
    setCatModalOpen(true);
  };

  const openEditCategory = (cat: Category) => {
    setCatForm({
      id: cat.id,
      name: cat.name,
      description: cat.description,
      imageUrl: cat.imageUrl || '',
      displayOrder: cat.displayOrder,
      isFeatured: cat.isFeatured,
    });
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingCat(true);
      const headers = await getAuthHeaders();
      const url = catForm.id ? `/api/admin/categories/${catForm.id}` : '/api/admin/categories';
      const method = catForm.id ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify({
          name: catForm.name,
          description: catForm.description,
          imageUrl: catForm.imageUrl || null,
          displayOrder: Number(catForm.displayOrder) || 0,
          isFeatured: catForm.isFeatured,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Unable to save category.');
      setCatModalOpen(false);
      showNotice('success', catForm.id ? 'Category updated.' : 'Category created.');
      await loadAllAdminData();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to save category.');
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: 'DELETE',
        headers,
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Unable to delete category.');
      showNotice('success', `Deleted category "${cat.name}".`);
      await loadAllAdminData();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  // Enquiry status handler
  const openEnquiryDetail = (enq: CustomerEnquiry) => {
    setSelectedEnquiry(enq);
    setEnquiryStatusEdit(enq.status);
    setEnquiryNotesEdit(enq.adminNotes || '');
  };

  const handleUpdateEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEnquiry) return;
    try {
      setSavingEnquiry(true);
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/enquiries/${selectedEnquiry.id}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          status: enquiryStatusEdit,
          adminNotes: enquiryNotesEdit,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Failed to update enquiry.');
      setSelectedEnquiry(body);
      showNotice('success', `Enquiry ${body.referenceCode} updated to ${body.status}.`);
      await loadAllAdminData();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSavingEnquiry(false);
    }
  };

  // Order status handler
  const openOrderDetail = (ord: Order) => {
    setSelectedOrder(ord);
    setOrderStatusEdit(ord.orderStatus);
    setPaymentStatusEdit(ord.paymentStatus);
    setCourierNameEdit(ord.courierName || '');
    setTrackingNumberEdit(ord.trackingNumber || '');
    setEstimatedDeliveryEdit(ord.estimatedDelivery || '');
    setShipmentNotesEdit(ord.shipmentNotes || '');
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    try {
      setSavingOrder(true);
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/admin/orders/${selectedOrder.id}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          orderStatus: orderStatusEdit,
          paymentStatus: paymentStatusEdit,
          courierName: courierNameEdit.trim() || null,
          trackingNumber: trackingNumberEdit.trim() || null,
          estimatedDelivery: estimatedDeliveryEdit.trim() || null,
          shipmentNotes: shipmentNotesEdit.trim() || null,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Failed to update order.');
      setSelectedOrder(body);
      showNotice('success', `Order ${body.orderNumber} shipment & status updated.`);
      await loadAllAdminData();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Order update failed.');
    } finally {
      setSavingOrder(false);
    }
  };

  // Website Settings handler
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setUploadingImage(true);
      const imageUrl = await uploadImageFile(file);
      setSettingsForm((prev) => ({ ...prev, logoUrl: imageUrl }));
      showNotice('success', 'Official logo uploaded. Click Save Settings to apply live.');
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Logo upload failed.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingSettings(true);
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          businessName: settingsForm.businessName,
          tagline: settingsForm.tagline,
          logoUrl: settingsForm.logoUrl || '',
          address: settingsForm.address,
          city: settingsForm.city,
          phone: settingsForm.phone,
          whatsappNumber: settingsForm.whatsappNumber.replace(/\D/g, ''),
          email: settingsForm.email,
          operatingHours: settingsForm.operatingHours,
          mapLat: Number(settingsForm.mapLat),
          mapLng: Number(settingsForm.mapLng),
          isVerifiedDetails: settingsForm.isVerifiedDetails,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Unable to save website settings.');
      await refreshSettings();
      showNotice('success', 'Website information updated across the live storefront.');
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingSettings(false);
    }
  };

  // Razorpay gateway settings & connection test handlers
  const handleSaveRazorpay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!razorpayForm) return;
    try {
      setSavingRazorpay(true);
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/razorpay', {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          razorpayEnabled: razorpayForm.razorpayEnabled,
          codEnabled: razorpayForm.codEnabled,
          modePreference: razorpayForm.modePreference,
          displayName: razorpayForm.displayName,
          themeColor: razorpayForm.themeColor,
          channels: razorpayForm.channels,
          gstRatePercent: Math.max(0, Math.min(28, Number(razorpayForm.gstRatePercent) || 0)),
          freeShippingThresholdInr: Math.max(0, Number(razorpayForm.freeShippingThresholdInr) || 0),
          standardShippingInr: Math.max(0, Number(razorpayForm.standardShippingInr) || 0),
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Unable to save Razorpay settings.');
      showNotice('success', 'Razorpay gateway settings saved and active on storefront checkout.');
      await loadAllAdminData();
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to save Razorpay settings.');
    } finally {
      setSavingRazorpay(false);
    }
  };

  const handleTestRazorpayConnection = async () => {
    try {
      setTestingRazorpay(true);
      setRazorpayTestResult(null);
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/razorpay/test', {
        method: 'POST',
        headers,
      });
      const body = await res.json();
      setRazorpayTestResult({
        ok: Boolean(body.ok),
        message: body.message || (res.ok ? 'Gateway verified.' : 'Connection check failed.'),
      });
    } catch (err) {
      setRazorpayTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to reach gateway test endpoint.',
      });
    } finally {
      setTestingRazorpay(false);
    }
  };

  const handleExportJson = async () => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/admin/export.json', { headers });
      if (!res.ok) throw new Error('Unable to generate JSON export.');
      const text = await res.text();
      const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mh-motor-necessities-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showNotice('success', 'Exported complete store data as JSON.');
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'JSON export failed.');
    }
  };

  // Auth Gate
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-600">Verifying administrator session...</div>
      </div>
    );
  }

  if (!user || !adminProfile) {
    return (
      <div className="min-h-screen bg-[#0B1F3A] flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-lg border border-slate-200 p-8 shadow-xl">
          <div className="flex items-center gap-4 mb-6">
            <BrandLogo
              logoUrl={settings.logoUrl}
              businessName={settings.businessName}
              variant="card"
            />
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#C8102E] uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4" />
                <span>Admin Access</span>
              </div>
              <span className="block font-display font-bold text-lg text-[#0B1F3A] mt-0.5">
                {settings.businessName}
              </span>
            </div>
          </div>
          <h1 className="text-2xl font-bold text-[#0B1F3A]">Administrator Console</h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Sign in with your authorized Google account to manage Car AC spare parts, categories,
            product images, customer enquiries, and live business settings.
          </p>

          {authError && (
            <div className="mt-4 p-3.5 rounded border border-red-200 bg-red-50 text-xs text-red-800">
              {authError}
            </div>
          )}

          <div className="mt-6 space-y-3">
            {!user ? (
              <button
                type="button"
                onClick={signInWithGoogle}
                className="w-full py-3 px-4 bg-[#C8102E] hover:bg-[#A60D25] text-white text-sm font-semibold rounded transition-colors"
              >
                Sign in with Google
              </button>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  Signed in as <span className="font-mono">{user.email}</span>
                </p>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold rounded transition-colors"
                >
                  Sign Out &amp; Switch Account
                </button>
              </div>
            )}

            <Link
              to="/"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-medium text-slate-600 hover:text-[#0B1F3A]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Public Storefront</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const filteredProducts = products.filter((p) => {
    if (!productSearch.trim()) return true;
    const q = productSearch.trim().toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.categoryName.toLowerCase().includes(q)
    );
  });

  const filteredEnquiries = enquiries.filter(
    (e) => enquiryStatusFilter === 'all' || e.status === enquiryStatusFilter
  );

  const filteredOrders = orders.filter(
    (o) => orderStatusFilter === 'all' || o.orderStatus === orderStatusFilter
  );

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'orders', label: 'Orders & Payments', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'razorpay', label: 'Razorpay Gateway', icon: <Wallet className="w-4 h-4" /> },
    { id: 'products', label: 'Products', icon: <Package className="w-4 h-4" /> },
    { id: 'categories', label: 'Categories', icon: <FolderTree className="w-4 h-4" /> },
    { id: 'enquiries', label: 'Enquiries', icon: <Inbox className="w-4 h-4" /> },
    { id: 'settings', label: 'Website Settings', icon: <SettingsIcon className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Sidebar Navigation */}
      <aside className="lg:w-64 bg-[#0B1F3A] text-slate-200 flex flex-col shrink-0">
        <div className="p-5 border-b border-slate-800">
          <BrandLogo
            logoUrl={settings.logoUrl}
            businessName={settings.businessName}
            variant="admin-sidebar"
          />
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto flex-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded text-sm font-medium whitespace-nowrap transition-colors ${
                activeTab === item.id
                  ? 'bg-[#C8102E] text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2 text-xs">
          <div className="truncate text-slate-400 font-mono">{adminProfile.email}</div>
          <div className="flex items-center justify-between gap-2">
            <Link to="/" className="text-slate-300 hover:text-white inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Storefront</span>
            </Link>
            <button
              type="button"
              onClick={logout}
              className="text-slate-300 hover:text-white inline-flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Breadcrumb Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4">
          <div className="text-sm text-slate-500">
            <span>Admin</span>
            <span className="mx-2">/</span>
            <span className="font-semibold text-[#0B1F3A] capitalize">{activeTab}</span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1F3A] border border-slate-300 bg-white hover:bg-slate-50 rounded transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
            {activeTab === 'products' && (
              <button
                type="button"
                onClick={openCreateProduct}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] rounded transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            )}
            {activeTab === 'categories' && (
              <button
                type="button"
                onClick={openCreateCategory}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] rounded transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Add Category</span>
              </button>
            )}
          </div>
        </header>

        <main className="p-6 max-w-7xl w-full mx-auto space-y-6">
          {banner && (
            <div
              role="status"
              className={`p-3.5 rounded border text-sm flex items-center justify-between gap-3 ${
                banner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {banner.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-700" />}
                {banner.message}
              </span>
              <button type="button" onClick={() => setBanner(null)} aria-label="Dismiss notice">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Total Products', display: String(stats?.totalProducts ?? products.length), highlight: false },
                  { label: 'Total Orders', display: String(stats?.totalOrders ?? orders.length), highlight: false },
                  {
                    label: 'Paid Revenue (INR)',
                    display: formatInr(stats?.paidRevenueInr ?? 0),
                    highlight: false,
                  },
                  {
                    label: 'New Enquiries',
                    display: String(stats?.newEnquiries ?? 0),
                    highlight: (stats?.newEnquiries ?? 0) > 0,
                  },
                  { label: 'Pending Enquiries', display: String(stats?.pendingEnquiries ?? 0), highlight: false },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-white border border-slate-200 rounded-lg p-5"
                  >
                    <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                    <p
                      className={`mt-2 text-2xl font-mono font-bold tabular-nums ${
                        kpi.highlight ? 'text-[#C8102E]' : 'text-[#0B1F3A]'
                      }`}
                    >
                      {dataLoading && !stats ? '—' : kpi.display}
                    </p>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="text-base font-bold text-[#0B1F3A]">Recent Customer Enquiries</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('enquiries')}
                    className="text-xs font-semibold text-[#C8102E] hover:underline"
                  >
                    View all enquiries
                  </button>
                </div>

                {stats && stats.recentEnquiries.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                        <tr>
                          <th className="py-2.5 px-4">Reference</th>
                          <th className="py-2.5 px-4">Customer</th>
                          <th className="py-2.5 px-4">Parts / Type</th>
                          <th className="py-2.5 px-4">Status</th>
                          <th className="py-2.5 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {stats.recentEnquiries.map((enq) => (
                          <tr key={enq.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-[#0B1F3A]">
                              {enq.referenceCode}
                            </td>
                            <td className="py-2.5 px-4">
                              <p className="font-medium text-slate-900">{enq.customerName}</p>
                              <p className="text-xs text-slate-500">{enq.mobileNumber}</p>
                            </td>
                            <td className="py-2.5 px-4 text-xs text-slate-700">
                              {enq.items[0]?.productNameSnapshot || enq.enquiryType}
                              {enq.items.length > 1 ? ` (+${enq.items.length - 1} more)` : ''}
                            </td>
                            <td className="py-2.5 px-4 text-xs font-semibold capitalize text-slate-700">
                              {enq.status}
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTab('enquiries');
                                  openEnquiryDetail(enq);
                                }}
                                className="text-xs font-semibold text-[#0B1F3A] hover:text-[#C8102E]"
                              >
                                Inspect
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-8 text-center text-sm text-slate-500">
                    No customer enquiries submitted yet. Incoming quotation requests and contact
                    messages will appear here automatically.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PRODUCTS TAB */}
          {activeTab === 'products' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Filter products by name, SKU, brand, or category..."
                  className="w-full sm:w-80 px-3.5 py-2 bg-white border border-slate-300 rounded text-sm"
                />
                <span className="text-xs text-slate-500 tabular-nums">
                  {filteredProducts.length} of {products.length} products
                </span>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                    <tr>
                      <th className="py-3 px-4">SKU</th>
                      <th className="py-3 px-4">Product Name</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4 text-right">Unit Price</th>
                      <th className="py-3 px-4">Availability</th>
                      <th className="py-3 px-4">Data Tag</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-700">
                          {p.sku}
                        </td>
                        <td className="py-2.5 px-4">
                          <p className="font-medium text-[#0B1F3A]">{p.name}</p>
                          <p className="text-xs text-slate-500">{p.brand}</p>
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-700">{p.categoryName}</td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[#0B1F3A]">
                          {p.unitPriceInr > 0 ? formatInr(p.unitPriceInr) : 'On Quote'}
                        </td>
                        <td className="py-2.5 px-4 text-xs capitalize text-slate-700">
                          {p.availability.replace('_', ' ')}
                        </td>
                        <td className="py-2.5 px-4 text-xs">
                          {p.isSampleData ? (
                            <span className="text-amber-700 font-medium">Sample</span>
                          ) : (
                            <span className="text-emerald-700 font-medium">Verified</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-3">
                          <button
                            type="button"
                            onClick={() => openEditProduct(p)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B1F3A] hover:text-[#C8102E]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 hover:text-red-900"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CATEGORIES TAB */}
          {activeTab === 'categories' && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3 px-4">Order</th>
                    <th className="py-3 px-4">Category Name</th>
                    <th className="py-3 px-4">Featured</th>
                    <th className="py-3 px-4 text-right">Products</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {categories.map((cat) => (
                    <tr key={cat.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-slate-500">
                        {cat.displayOrder}
                      </td>
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-[#0B1F3A]">{cat.name}</p>
                        <p className="text-xs text-slate-500 line-clamp-1">{cat.description}</p>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700">
                        {cat.isFeatured ? 'Featured' : 'Standard'}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums text-slate-700">
                        {cat.productCount ?? 0}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-3">
                        <button
                          type="button"
                          onClick={() => openEditCategory(cat)}
                          className="text-xs font-semibold text-[#0B1F3A] hover:text-[#C8102E]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(cat)}
                          className="text-xs font-semibold text-red-700 hover:text-red-900"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* ENQUIRIES TAB */}
          {activeTab === 'enquiries' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {['all', 'new', 'pending', 'quoted', 'closed'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setEnquiryStatusFilter(st)}
                    className={`px-3 py-1.5 rounded text-xs font-semibold capitalize border transition-colors ${
                      enquiryStatusFilter === st
                        ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-x-auto">
                  {filteredEnquiries.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      No enquiries matching this status filter.
                    </div>
                  ) : (
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                        <tr>
                          <th className="py-2.5 px-4">Ref</th>
                          <th className="py-2.5 px-4">Customer</th>
                          <th className="py-2.5 px-4">Status</th>
                          <th className="py-2.5 px-4 text-right">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredEnquiries.map((enq) => (
                          <tr
                            key={enq.id}
                            onClick={() => openEnquiryDetail(enq)}
                            className={`cursor-pointer hover:bg-slate-50 ${
                              selectedEnquiry?.id === enq.id ? 'bg-slate-100/80' : ''
                            }`}
                          >
                            <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-[#0B1F3A]">
                              {enq.referenceCode}
                            </td>
                            <td className="py-2.5 px-4">
                              <p className="font-medium text-slate-900">{enq.customerName}</p>
                              <p className="text-xs text-slate-500">
                                {enq.businessName || enq.mobileNumber}
                              </p>
                            </td>
                            <td className="py-2.5 px-4 text-xs font-semibold capitalize">
                              {enq.status}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-500 tabular-nums">
                              {new Date(enq.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* Enquiry Inspector Panel */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
                  {selectedEnquiry ? (
                    <form onSubmit={handleUpdateEnquiry} className="space-y-4">
                      <div className="pb-3 border-b border-slate-200 flex items-center justify-between">
                        <div>
                          <p className="font-mono text-xs text-slate-500">
                            {selectedEnquiry.referenceCode}
                          </p>
                          <h3 className="text-base font-bold text-[#0B1F3A]">
                            {selectedEnquiry.customerName}
                          </h3>
                        </div>
                        <a
                          href={`https://wa.me/${selectedEnquiry.mobileNumber.replace(/\D/g, '')}?text=${encodeURIComponent(
                            `Hello ${selectedEnquiry.customerName}, regarding your MH Motor Necessities enquiry (${selectedEnquiry.referenceCode}): `
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>WhatsApp Reply</span>
                        </a>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-700">
                        <p><strong>Business:</strong> {selectedEnquiry.businessName || '—'}</p>
                        <p><strong>Mobile:</strong> <span className="font-mono">{selectedEnquiry.mobileNumber}</span></p>
                        <p><strong>Email:</strong> {selectedEnquiry.email}</p>
                        <p><strong>Vehicle Model:</strong> {selectedEnquiry.vehicleModel || '—'}</p>
                        <p><strong>Notes:</strong> {selectedEnquiry.additionalRequirements || '—'}</p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-slate-600 mb-1.5">Requested Items</p>
                        <ul className="space-y-1">
                          {selectedEnquiry.items.map((it) => (
                            <li
                              key={it.id}
                              className="text-xs bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 flex justify-between"
                            >
                              <span>
                                {it.productNameSnapshot}
                                {it.skuSnapshot ? ` (${it.skuSnapshot})` : ''}
                              </span>
                              <span className="font-mono font-semibold tabular-nums">x{it.quantity}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-3 border-t border-slate-200 space-y-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Workflow Status
                          </label>
                          <select
                            value={enquiryStatusEdit}
                            onChange={(e) => setEnquiryStatusEdit(e.target.value as EnquiryStatus)}
                            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                          >
                            <option value="new">New</option>
                            <option value="pending">Pending</option>
                            <option value="quoted">Quoted</option>
                            <option value="closed">Closed</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Internal Admin Notes
                          </label>
                          <textarea
                            rows={3}
                            value={enquiryNotesEdit}
                            onChange={(e) => setEnquiryNotesEdit(e.target.value)}
                            placeholder="Record quotation price, supplier lead time, or call summary..."
                            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={savingEnquiry}
                          className="w-full py-2.5 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132F55] rounded transition-colors"
                        >
                          {savingEnquiry ? 'Saving...' : 'Update Enquiry'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className="text-sm text-slate-500 py-8 text-center">
                      Select an enquiry row to view details and update its quotation status.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ORDERS & PAYMENTS TAB */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {['all', 'placed', 'confirmed', 'dispatched', 'delivered', 'cancelled'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderStatusFilter(st)}
                      className={`px-3 py-1.5 rounded text-xs font-semibold capitalize border transition-colors ${
                        orderStatusFilter === st
                          ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {filteredOrders.length} orders · Paid Revenue {formatInr(stats?.paidRevenueInr ?? 0)}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-x-auto">
                  {filteredOrders.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      No orders matching this filter yet. Online Razorpay and Cash on Delivery
                      orders will appear here in real time.
                    </div>
                  ) : (
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                        <tr>
                          <th className="py-2.5 px-4">Order #</th>
                          <th className="py-2.5 px-4">Customer</th>
                          <th className="py-2.5 px-4">Payment</th>
                          <th className="py-2.5 px-4 text-right">Total</th>
                          <th className="py-2.5 px-4 text-right">Order</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredOrders.map((ord) => (
                          <tr
                            key={ord.id}
                            onClick={() => openOrderDetail(ord)}
                            className={`cursor-pointer hover:bg-slate-50 ${
                              selectedOrder?.id === ord.id ? 'bg-slate-100/80' : ''
                            }`}
                          >
                            <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-[#0B1F3A]">
                              {ord.orderNumber}
                            </td>
                            <td className="py-2.5 px-4">
                              <p className="font-medium text-slate-900">{ord.customerName}</p>
                              <p className="text-xs text-slate-500">
                                {ord.city}, {ord.state}
                              </p>
                            </td>
                            <td className="py-2.5 px-4 text-xs">
                              <span
                                className={`font-semibold capitalize ${
                                  ord.paymentStatus === 'paid'
                                    ? 'text-emerald-700'
                                    : ord.paymentStatus === 'failed'
                                      ? 'text-red-700'
                                      : 'text-amber-700'
                                }`}
                              >
                                {ord.paymentStatus.replace('_', ' ')}
                              </span>
                              <p className="text-[11px] text-slate-500 uppercase">
                                {ord.paymentMethod}
                                {ord.gatewayMode === 'sandbox_test' ? ' · Test' : ''}
                              </p>
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[#0B1F3A]">
                              {formatInr(ord.totalInr)}
                            </td>
                            <td className="py-2.5 px-4 text-right text-xs font-semibold capitalize text-slate-700">
                              {ord.orderStatus}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* Order Inspector Panel */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
                  {selectedOrder ? (
                    <form onSubmit={handleUpdateOrder} className="space-y-4">
                      <div className="pb-3 border-b border-slate-200 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-mono text-xs text-slate-500">
                            {selectedOrder.orderNumber}
                          </p>
                          <h3 className="text-base font-bold text-[#0B1F3A]">
                            {selectedOrder.customerName}
                          </h3>
                        </div>
                        <span className="font-mono text-base font-bold text-[#0B1F3A] tabular-nums">
                          {formatInr(selectedOrder.totalInr)}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-700">
                        <p>
                          <strong>Business:</strong> {selectedOrder.businessName || '—'}
                        </p>
                        {selectedOrder.gstin && (
                          <p>
                            <strong>GSTIN:</strong>{' '}
                            <span className="font-mono">{selectedOrder.gstin}</span>
                          </p>
                        )}
                        <p>
                          <strong>Contact:</strong>{' '}
                          <span className="font-mono">{selectedOrder.mobileNumber}</span> ·{' '}
                          {selectedOrder.email}
                        </p>
                        <p>
                          <strong>Address:</strong> {selectedOrder.shippingAddress},{' '}
                          {selectedOrder.city}, {selectedOrder.state} -{' '}
                          <span className="font-mono">{selectedOrder.pincode}</span>
                        </p>
                        {selectedOrder.payments?.[0]?.gatewayPaymentId && (
                          <p>
                            <strong>Gateway Txn ID:</strong>{' '}
                            <span className="font-mono">
                              {selectedOrder.payments[0].gatewayPaymentId}
                            </span>
                          </p>
                        )}
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-slate-600 mb-1.5">Order Items</p>
                        <ul className="space-y-1">
                          {selectedOrder.items.map((it) => (
                            <li
                              key={it.id}
                              className="text-xs bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 flex justify-between gap-2"
                            >
                              <span className="truncate">
                                {it.productNameSnapshot} ({it.skuSnapshot}) × {it.quantity}
                              </span>
                              <span className="font-mono font-semibold tabular-nums shrink-0">
                                {formatInr(it.lineTotalInr)}
                              </span>
                            </li>
                          ))}
                        </ul>
                        <div className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-600 flex justify-between font-mono tabular-nums">
                          <span>
                            Sub {formatInr(selectedOrder.subtotalInr)} + GST{' '}
                            {formatInr(selectedOrder.gstInr)} + Ship{' '}
                            {formatInr(selectedOrder.shippingInr)}
                          </span>
                          <strong className="text-[#0B1F3A]">{formatInr(selectedOrder.totalInr)}</strong>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Fulfillment Status
                          </label>
                          <select
                            value={orderStatusEdit}
                            onChange={(e) => setOrderStatusEdit(e.target.value as OrderStatus)}
                            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                          >
                            <option value="placed">Placed</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="dispatched">Dispatched</option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Payment Status
                          </label>
                          <select
                            value={paymentStatusEdit}
                            onChange={(e) => setPaymentStatusEdit(e.target.value as PaymentStatus)}
                            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                          >
                            <option value="pending">Pending</option>
                            <option value="paid">Paid</option>
                            <option value="cod_pending">COD Pending</option>
                            <option value="failed">Failed</option>
                          </select>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Courier Partner
                          </label>
                          <input
                            type="text"
                            value={courierNameEdit}
                            onChange={(e) => setCourierNameEdit(e.target.value)}
                            placeholder="e.g. Blue Dart Surface Cargo"
                            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            AWB / Tracking Number
                          </label>
                          <input
                            type="text"
                            value={trackingNumberEdit}
                            onChange={(e) => setTrackingNumberEdit(e.target.value)}
                            placeholder="e.g. BD784512904IN"
                            className="w-full px-3 py-2 border border-slate-300 rounded text-sm font-mono"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Estimated Delivery Window
                          </label>
                          <input
                            type="text"
                            value={estimatedDeliveryEdit}
                            onChange={(e) => setEstimatedDeliveryEdit(e.target.value)}
                            placeholder="e.g. 2–3 Business Days or Delivered"
                            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Customer-Visible Dispatch Notes
                          </label>
                          <textarea
                            rows={2}
                            value={shipmentNotesEdit}
                            onChange={(e) => setShipmentNotesEdit(e.target.value)}
                            placeholder="Latest hub scan, bilty reference, or delivery remark shown on /track-order"
                            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={savingOrder}
                        className="w-full py-2.5 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132F55] disabled:opacity-60 rounded transition-colors"
                      >
                        {savingOrder ? 'Updating Order...' : 'Save Order, Payment & Tracking'}
                      </button>
                    </form>
                  ) : (
                    <p className="text-sm text-slate-500 py-8 text-center">
                      Select an order row to inspect billing GST details, payment transaction IDs,
                      and update dispatch status.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* RAZORPAY GATEWAY TAB */}
          {activeTab === 'razorpay' && (
            <div className="space-y-6">
              {/* Summary KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-lg p-5">
                  <p className="text-xs font-medium text-slate-500">Razorpay Captured (INR)</p>
                  <p className="mt-2 text-2xl font-mono font-bold text-[#0B1F3A] tabular-nums">
                    {formatInr(razorpayData?.summary.totalRazorpayCapturedInr ?? 0)}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-5">
                  <p className="text-xs font-medium text-slate-500">Verified Transactions</p>
                  <p className="mt-2 text-2xl font-mono font-bold text-emerald-700 tabular-nums">
                    {razorpayData?.summary.capturedCount ?? 0}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-5">
                  <p className="text-xs font-medium text-slate-500">Pending / Failed</p>
                  <p className="mt-2 text-2xl font-mono font-bold text-amber-700 tabular-nums">
                    {razorpayData?.summary.pendingOrFailedCount ?? 0}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-5">
                  <p className="text-xs font-medium text-slate-500">COD Orders Volume</p>
                  <p className="mt-2 text-2xl font-mono font-bold text-[#0B1F3A] tabular-nums">
                    {formatInr(razorpayData?.summary.codTotalInr ?? 0)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left: Razorpay Server Connection & Secret Status */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
                    <div>
                      <h2 className="text-base font-bold text-[#0B1F3A]">
                        Razorpay API Connection
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Server-side credential verification &amp; HMAC-SHA256 capture
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono font-semibold ${
                        razorpayData?.envStatus.effectiveMode === 'live_razorpay'
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {razorpayData?.envStatus.effectiveMode === 'live_razorpay'
                        ? 'LIVE MODE'
                        : 'SANDBOX TEST'}
                    </span>
                  </div>

                  <dl className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-500">RAZORPAY_KEY_ID</dt>
                      <dd className="font-mono font-semibold text-[#0B1F3A]">
                        {razorpayData?.envStatus.maskedKeyId || 'Not configured'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-500">RAZORPAY_KEY_SECRET</dt>
                      <dd
                        className={`font-semibold ${
                          razorpayData?.envStatus.hasKeySecret
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {razorpayData?.envStatus.hasKeySecret
                          ? 'Configured on Server'
                          : 'Not configured'}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-500">Signature Verification</dt>
                      <dd className="font-mono text-emerald-700 font-semibold">
                        HMAC-SHA256 Active
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-500">Settlement Currency</dt>
                      <dd className="font-mono font-semibold text-[#0B1F3A]">INR (₹)</dd>
                    </div>
                  </dl>

                  <div className="p-3.5 rounded border border-slate-200 bg-slate-50 text-xs text-slate-700 space-y-1.5 leading-relaxed">
                    <p className="font-semibold text-[#0B1F3A] flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[#C8102E]" />
                      <span>How to Activate Live Razorpay Keys</span>
                    </p>
                    <p>
                      For security, Razorpay merchant secrets are never stored in browser forms or
                      database tables. Add{' '}
                      <code className="font-mono bg-white px-1 py-0.5 rounded border border-slate-200">
                        RAZORPAY_KEY_ID
                      </code>{' '}
                      and{' '}
                      <code className="font-mono bg-white px-1 py-0.5 rounded border border-slate-200">
                        RAZORPAY_KEY_SECRET
                      </code>{' '}
                      in the <strong>Secrets</strong> panel and restart the server.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={testingRazorpay}
                    onClick={handleTestRazorpayConnection}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132F55] disabled:opacity-60 rounded transition-colors"
                  >
                    <Activity className="w-4 h-4" />
                    <span>
                      {testingRazorpay
                        ? 'Checking Razorpay Connection...'
                        : 'Test Razorpay Connection'}
                    </span>
                  </button>

                  {razorpayTestResult && (
                    <div
                      className={`p-3 rounded border text-xs leading-relaxed ${
                        razorpayTestResult.ok
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : 'bg-red-50 border-red-200 text-red-800'
                      }`}
                    >
                      {razorpayTestResult.message}
                    </div>
                  )}
                </div>

                {/* Right: Razorpay Checkout, Channels & Tax Controls */}
                <form
                  onSubmit={handleSaveRazorpay}
                  className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-5"
                >
                  <div className="pb-3 border-b border-slate-200">
                    <h2 className="text-base font-bold text-[#0B1F3A]">
                      Razorpay Checkout &amp; Billing Controls
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Changes update live storefront cart totals, checkout payment methods, and
                      server-side order pricing immediately.
                    </p>
                  </div>

                  {razorpayForm && (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <label className="flex items-start gap-2.5 p-3.5 rounded border border-slate-200 bg-slate-50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={razorpayForm.razorpayEnabled}
                            onChange={(e) =>
                              setRazorpayForm({
                                ...razorpayForm,
                                razorpayEnabled: e.target.checked,
                              })
                            }
                            className="mt-0.5 accent-[#C8102E]"
                          />
                          <span className="text-xs">
                            <strong className="block text-[#0B1F3A]">
                              Enable Razorpay Online Payment
                            </strong>
                            <span className="text-slate-600">
                              Accept UPI, Cards, NetBanking &amp; Wallets at checkout
                            </span>
                          </span>
                        </label>

                        <label className="flex items-start gap-2.5 p-3.5 rounded border border-slate-200 bg-slate-50 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={razorpayForm.codEnabled}
                            onChange={(e) =>
                              setRazorpayForm({
                                ...razorpayForm,
                                codEnabled: e.target.checked,
                              })
                            }
                            className="mt-0.5 accent-[#C8102E]"
                          />
                          <span className="text-xs">
                            <strong className="block text-[#0B1F3A]">
                              Enable Cash on Delivery (COD)
                            </strong>
                            <span className="text-slate-600">
                              Allow buyers to pay upon workshop/home delivery
                            </span>
                          </span>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Gateway Mode Preference
                          </label>
                          <select
                            value={razorpayForm.modePreference}
                            onChange={(e) =>
                              setRazorpayForm({
                                ...razorpayForm,
                                modePreference: e.target.value as 'auto' | 'sandbox_test',
                              })
                            }
                            className="w-full px-3 py-2 border border-slate-300 rounded text-sm bg-white"
                          >
                            <option value="auto">
                              Auto (Live when Secrets set, else Sandbox)
                            </option>
                            <option value="sandbox_test">
                              Force Sandbox Test Mode (Safe Preview)
                            </option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Razorpay Modal Brand Name
                          </label>
                          <input
                            type="text"
                            required
                            value={razorpayForm.displayName}
                            onChange={(e) =>
                              setRazorpayForm({ ...razorpayForm, displayName: e.target.value })
                            }
                            className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Checkout Accent Hex Color
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              value={razorpayForm.themeColor}
                              onChange={(e) =>
                                setRazorpayForm({ ...razorpayForm, themeColor: e.target.value })
                              }
                              className="w-10 h-9 border border-slate-300 rounded p-0.5 bg-white cursor-pointer"
                            />
                            <input
                              type="text"
                              required
                              pattern="^#[0-9A-Fa-f]{6}$"
                              value={razorpayForm.themeColor}
                              onChange={(e) =>
                                setRazorpayForm({ ...razorpayForm, themeColor: e.target.value })
                              }
                              className="flex-1 px-3 py-2 border border-slate-300 rounded text-sm font-mono uppercase"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            GST Tax Rate (%)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={28}
                            value={razorpayForm.gstRatePercent}
                            onChange={(e) =>
                              setRazorpayForm({
                                ...razorpayForm,
                                gstRatePercent: Math.max(0, Math.min(28, Number(e.target.value) || 0)),
                              })
                            }
                            className="w-full px-3 py-2 border border-slate-300 rounded text-sm font-mono tabular-nums"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Free Shipping Threshold (INR)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={500000}
                            value={razorpayForm.freeShippingThresholdInr}
                            onChange={(e) =>
                              setRazorpayForm({
                                ...razorpayForm,
                                freeShippingThresholdInr: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full px-3 py-2 border border-slate-300 rounded text-sm font-mono tabular-nums"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Standard Shipping Charge (INR)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={50000}
                            value={razorpayForm.standardShippingInr}
                            onChange={(e) =>
                              setRazorpayForm({
                                ...razorpayForm,
                                standardShippingInr: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full px-3 py-2 border border-slate-300 rounded text-sm font-mono tabular-nums"
                          />
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-medium text-slate-700 mb-2">
                          Enabled Razorpay Payment Channels
                        </p>
                        <div className="flex flex-wrap gap-4 text-xs text-slate-700">
                          {(
                            [
                              ['upi', 'UPI (GPay / PhonePe / Paytm)'],
                              ['card', 'Credit & Debit Cards'],
                              ['netbanking', 'NetBanking'],
                              ['wallet', 'Wallets'],
                            ] as const
                          ).map(([key, label]) => (
                            <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={razorpayForm.channels[key]}
                                onChange={(e) =>
                                  setRazorpayForm({
                                    ...razorpayForm,
                                    channels: {
                                      ...razorpayForm.channels,
                                      [key]: e.target.checked,
                                    },
                                  })
                                }
                                className="accent-[#C8102E]"
                              />
                              <span>{label}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2">
                        <button
                          type="submit"
                          disabled={savingRazorpay}
                          className="px-6 py-2.5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] disabled:opacity-60 rounded transition-colors"
                        >
                          {savingRazorpay ? 'Saving Razorpay Settings...' : 'Save Razorpay Settings'}
                        </button>
                      </div>
                    </>
                  )}
                </form>
              </div>

              {/* Razorpay Transactions Ledger */}
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-[#0B1F3A]">
                      Payment Gateway Transactions Ledger
                    </h2>
                    <p className="text-xs text-slate-500">
                      Live record of Razorpay orders, verified payment IDs, channels, and COD dues
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    {razorpayData?.transactions.length ?? 0} records
                  </span>
                </div>

                {razorpayData && razorpayData.transactions.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                        <tr>
                          <th className="py-2.5 px-4">Order #</th>
                          <th className="py-2.5 px-4">Customer</th>
                          <th className="py-2.5 px-4">Gateway / Channel</th>
                          <th className="py-2.5 px-4">Payment ID</th>
                          <th className="py-2.5 px-4 text-right">Amount</th>
                          <th className="py-2.5 px-4">Status</th>
                          <th className="py-2.5 px-4 text-right">Timestamp</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {razorpayData.transactions.map((txn) => (
                          <tr key={txn.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-4 font-mono text-xs tabular-nums text-[#0B1F3A]">
                              {txn.orderNumber}
                            </td>
                            <td className="py-2.5 px-4">
                              <p className="font-medium text-slate-900">{txn.customerName}</p>
                              <p className="text-xs text-slate-500">{txn.customerEmail}</p>
                            </td>
                            <td className="py-2.5 px-4 text-xs uppercase text-slate-700">
                              {txn.gateway}
                              {txn.paymentChannel ? ` · ${txn.paymentChannel}` : ''}
                            </td>
                            <td className="py-2.5 px-4 font-mono text-xs text-slate-600">
                              {txn.gatewayPaymentId || txn.gatewayOrderId || '—'}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums text-[#0B1F3A]">
                              {formatInr(txn.amountInr)}
                            </td>
                            <td className="py-2.5 px-4 text-xs font-semibold capitalize">
                              <span
                                className={
                                  txn.status === 'captured'
                                    ? 'text-emerald-700'
                                    : txn.status === 'failed'
                                      ? 'text-red-700'
                                      : 'text-amber-700'
                                }
                              >
                                {txn.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-500 tabular-nums">
                              {new Date(txn.verifiedAt || txn.createdAt).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-8 text-center text-sm text-slate-500">
                    No Razorpay or COD transactions recorded yet. Test a checkout flow on{' '}
                    <Link to="/checkout" className="text-[#C8102E] font-semibold hover:underline">
                      /checkout
                    </Link>{' '}
                    to see live payment captures appear here.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* WEBSITE SETTINGS TAB */}
          {activeTab === 'settings' && (
            <form
              onSubmit={handleSaveSettings}
              className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-6 max-w-4xl"
            >
              <div>
                <h2 className="text-lg font-bold text-[#0B1F3A]">Live Website &amp; Business Details</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Upload the official MH Motor Necessities logo and enter verified contact info.
                  Changes update the public Header, Footer, Contact Us map, and WhatsApp links
                  immediately.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Business Name</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.businessName}
                    onChange={(e) => setSettingsForm({ ...settingsForm, businessName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tagline</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.tagline}
                    onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                  />
                </div>

                {/* Official Logo Upload & Live Preview */}
                <div className="sm:col-span-2 p-4 rounded border border-slate-200 bg-slate-50 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <BrandLogo
                    logoUrl={settingsForm.logoUrl}
                    businessName={settingsForm.businessName}
                    variant="card"
                  />
                  <div className="flex-1 w-full space-y-2">
                    <label className="block text-xs font-semibold text-[#0B1F3A]">
                      Official MH Motor Necessities Logo (PNG / JPEG / WebP)
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <input
                        type="text"
                        value={settingsForm.logoUrl || ''}
                        onChange={(e) => setSettingsForm({ ...settingsForm, logoUrl: e.target.value })}
                        placeholder="/assets/aistudio/... or /uploads/..."
                        className="flex-1 min-w-[220px] px-3 py-2 bg-white border border-slate-300 rounded text-xs font-mono"
                      />
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132F55] rounded cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploadingImage ? 'Uploading...' : 'Upload Logo'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleLogoUpload}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Business Address</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.address}
                    onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">City &amp; Country</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.city}
                    onChange={(e) => setSettingsForm({ ...settingsForm, city: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Operating Hours</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.operatingHours}
                    onChange={(e) => setSettingsForm({ ...settingsForm, operatingHours: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="text"
                    required
                    value={settingsForm.phone}
                    onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    WhatsApp Number (digits w/ country code, e.g. 919876543210)
                  </label>
                  <input
                    type="text"
                    required
                    value={settingsForm.whatsappNumber}
                    onChange={(e) => setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={settingsForm.email}
                    onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Map Latitude</label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={settingsForm.mapLat}
                      onChange={(e) => setSettingsForm({ ...settingsForm, mapLat: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Map Longitude</label>
                    <input
                      type="number"
                      step="any"
                      required
                      value={settingsForm.mapLng}
                      onChange={(e) => setSettingsForm({ ...settingsForm, mapLng: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-slate-300 rounded text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={settingsForm.isVerifiedDetails}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, isVerifiedDetails: e.target.checked })
                  }
                  className="rounded border-slate-300"
                />
                <span>Mark business address, phone, WhatsApp, and map location as verified</span>
              </label>

              <button
                type="submit"
                disabled={savingSettings}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] disabled:opacity-60 rounded transition-colors"
              >
                {savingSettings ? 'Saving Settings...' : 'Save Website Settings'}
              </button>
            </form>
          )}
        </main>
      </div>

      {/* PRODUCT CREATE / EDIT MODAL */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-lg border border-slate-200 w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#0B1F3A]">
                {productForm.id ? 'Edit Product' : 'Add Car AC Spare Part'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                aria-label="Close product modal"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Category *</label>
                  <select
                    required
                    value={productForm.categoryId}
                    onChange={(e) =>
                      setProductForm({ ...productForm, categoryId: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">SKU Code *</label>
                  <input
                    type="text"
                    required
                    value={productForm.sku}
                    onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                    placeholder="e.g. MH-CMP-201"
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Brand *</label>
                  <input
                    type="text"
                    required
                    value={productForm.brand}
                    onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Unit Price (INR, excl. GST)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={10000000}
                    step={1}
                    value={productForm.unitPriceInr}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        unitPriceInr: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    placeholder="e.g. 8450 (0 for Quote Only)"
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm font-mono tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Availability</label>
                  <select
                    value={productForm.availability}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        availability: e.target.value as AvailabilityStatus,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                  >
                    <option value="in_stock">In Stock / Available</option>
                    <option value="on_order">Available on Order</option>
                    <option value="out_of_stock">Out of Stock</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Short Description *</label>
                <input
                  type="text"
                  required
                  value={productForm.shortDescription}
                  onChange={(e) =>
                    setProductForm({ ...productForm, shortDescription: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Technical Description *</label>
                <textarea
                  rows={3}
                  required
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-6 text-sm">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={productForm.isPopular}
                    onChange={(e) => setProductForm({ ...productForm, isPopular: e.target.checked })}
                  />
                  <span>Feature in Popular Products</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={productForm.isSampleData}
                    onChange={(e) =>
                      setProductForm({ ...productForm, isSampleData: e.target.checked })
                    }
                  />
                  <span>Label as Sample Data</span>
                </label>
              </div>

              {/* Product Image Upload */}
              <div className="p-4 rounded border border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0B1F3A]">Product Images</span>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132F55] rounded cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleProductFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
                {productForm.images.map((img, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <img
                      src={img.imageUrl}
                      alt={img.altText}
                      className="w-12 h-9 object-cover rounded border border-slate-200 bg-white"
                    />
                    <input
                      type="text"
                      value={img.altText}
                      onChange={(e) =>
                        setProductForm((prev) => ({
                          ...prev,
                          images: prev.images.map((it, i) =>
                            i === idx ? { ...it, altText: e.target.value } : it
                          ),
                        }))
                      }
                      placeholder="Image alt description"
                      className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setProductForm((prev) => ({
                          ...prev,
                          images: prev.images.filter((_, i) => i !== idx),
                        }))
                      }
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Specifications Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0B1F3A]">Technical Specifications</span>
                  <button
                    type="button"
                    onClick={() =>
                      setProductForm((prev) => ({
                        ...prev,
                        specs: [...prev.specs, { key: '', value: '' }],
                      }))
                    }
                    className="text-xs font-semibold text-[#C8102E] hover:underline"
                  >
                    + Add Row
                  </button>
                </div>
                {productForm.specs.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-11 gap-2">
                    <input
                      type="text"
                      placeholder="Attribute (e.g. Voltage)"
                      value={row.key}
                      onChange={(e) =>
                        setProductForm((prev) => ({
                          ...prev,
                          specs: prev.specs.map((s, i) =>
                            i === idx ? { ...s, key: e.target.value } : s
                          ),
                        }))
                      }
                      className="col-span-5 px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Value (e.g. 12V DC)"
                      value={row.value}
                      onChange={(e) =>
                        setProductForm((prev) => ({
                          ...prev,
                          specs: prev.specs.map((s, i) =>
                            i === idx ? { ...s, value: e.target.value } : s
                          ),
                        }))
                      }
                      className="col-span-5 px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setProductForm((prev) => ({
                          ...prev,
                          specs: prev.specs.filter((_, i) => i !== idx),
                        }))
                      }
                      className="col-span-1 flex items-center justify-center text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Vehicle Compatibility Editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0B1F3A]">Vehicle Compatibility</span>
                  <button
                    type="button"
                    onClick={() =>
                      setProductForm((prev) => ({
                        ...prev,
                        compatibilities: [
                          ...prev.compatibilities,
                          { make: '', model: '', yearRange: '', engineOrVariant: '', notes: '' },
                        ],
                      }))
                    }
                    className="text-xs font-semibold text-[#C8102E] hover:underline"
                  >
                    + Add Vehicle
                  </button>
                </div>
                {productForm.compatibilities.map((vc, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <input
                      type="text"
                      placeholder="Make"
                      value={vc.make}
                      onChange={(e) =>
                        setProductForm((prev) => ({
                          ...prev,
                          compatibilities: prev.compatibilities.map((c, i) =>
                            i === idx ? { ...c, make: e.target.value } : c
                          ),
                        }))
                      }
                      className="col-span-3 px-2 py-1.5 border border-slate-300 rounded text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Model"
                      value={vc.model}
                      onChange={(e) =>
                        setProductForm((prev) => ({
                          ...prev,
                          compatibilities: prev.compatibilities.map((c, i) =>
                            i === idx ? { ...c, model: e.target.value } : c
                          ),
                        }))
                      }
                      className="col-span-3 px-2 py-1.5 border border-slate-300 rounded text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Years (2018-2024)"
                      value={vc.yearRange}
                      onChange={(e) =>
                        setProductForm((prev) => ({
                          ...prev,
                          compatibilities: prev.compatibilities.map((c, i) =>
                            i === idx ? { ...c, yearRange: e.target.value } : c
                          ),
                        }))
                      }
                      className="col-span-2 px-2 py-1.5 border border-slate-300 rounded text-xs font-mono"
                    />
                    <input
                      type="text"
                      placeholder="Engine / Notes"
                      value={vc.engineOrVariant}
                      onChange={(e) =>
                        setProductForm((prev) => ({
                          ...prev,
                          compatibilities: prev.compatibilities.map((c, i) =>
                            i === idx ? { ...c, engineOrVariant: e.target.value } : c
                          ),
                        }))
                      }
                      className="col-span-3 px-2 py-1.5 border border-slate-300 rounded text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setProductForm((prev) => ({
                          ...prev,
                          compatibilities: prev.compatibilities.filter((_, i) => i !== idx),
                        }))
                      }
                      className="col-span-1 flex items-center justify-center text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] disabled:opacity-60 rounded"
                >
                  {savingProduct ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CATEGORY MODAL */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg border border-slate-200 w-full max-w-lg shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0B1F3A]">
                {catForm.id ? 'Edit Category' : 'Add Category'}
              </h2>
              <button type="button" onClick={() => setCatModalOpen(false)}>
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleSaveCategory} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Category Name *</label>
                <input
                  type="text"
                  required
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Description *</label>
                <textarea
                  rows={3}
                  required
                  value={catForm.description}
                  onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Display Order</label>
                  <input
                    type="number"
                    min={0}
                    value={catForm.displayOrder}
                    onChange={(e) => setCatForm({ ...catForm, displayOrder: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded text-sm font-mono"
                  />
                </div>
                <label className="flex items-center gap-2 text-sm pt-5">
                  <input
                    type="checkbox"
                    checked={catForm.isFeatured}
                    onChange={(e) => setCatForm({ ...catForm, isFeatured: e.target.checked })}
                  />
                  <span>Featured on Homepage</span>
                </label>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCat}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] rounded"
                >
                  {savingCat ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
