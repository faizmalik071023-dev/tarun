import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  Search,
  ShieldCheck,
  Truck,
  Wrench,
} from 'lucide-react';
import { Category, Product } from '../types/index.ts';
import { ProductCard } from '../components/ProductCard.tsx';
import { useSettings } from '../context/SettingsContext.tsx';
import { useSeo } from '../hooks/useSeo.ts';
import { loadStaticCatalogSnapshot } from '../lib/catalogFallback.ts';

const HERO_IMG = '/src/assets/images/hero_automotive_ac_1795845302451.jpg';

const WHY_CHOOSE_ITEMS = [
  {
    num: '01',
    title: 'Dedicated Car AC Specialization',
    description:
      'Focused exclusively on automotive air conditioning systems — from rotary and variable compressors to parallel-flow condensers, evaporators, valves, and sensors.',
  },
  {
    num: '02',
    title: 'Vehicle Fitment & Part Code Support',
    description:
      'Structured SKU indexing and vehicle compatibility tables help mechanics and service advisors confirm exact part fitment prior to quotation and dispatch.',
  },
  {
    num: '03',
    title: 'Built for Workshops, Dealers & Distributors',
    description:
      'Streamlined bulk and single-unit quotation workflows tailored for automotive AC workshops, spare parts retailers, fleet operators, and individual car owners.',
  },
  {
    num: '04',
    title: 'Direct Quotation & WhatsApp Desk',
    description:
      'No complex checkout barriers — submit itemized online enquiries with reference tracking or connect directly with our parts desk via WhatsApp.',
  },
];

export const HomePage: React.FC = () => {
  const { settings, buildWhatsAppUrl } = useSettings();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [popularProducts, setPopularProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const jsonLd = useMemo(
    () => ({
      '@context': 'https://schema.org',
      '@type': 'AutoPartsStore',
      name: settings.businessName,
      description:
        'Specialized automotive car air conditioning spare parts catalogue and B2B quotation supplier serving dealers, workshops, mechanics, and car owners in India.',
      url: window.location.origin,
      telephone: settings.phone,
      email: settings.email,
      address: {
        '@type': 'PostalAddress',
        streetAddress: settings.address,
        addressLocality: settings.city,
        addressCountry: 'IN',
      },
      openingHours: settings.operatingHours,
    }),
    [settings]
  );

  useSeo({
    title: `${settings.businessName} — Car AC Spare Parts Supplier in India`,
    description:
      'Browse Car AC compressors, condensers, evaporators, cooling coils, blower motors, expansion valves, and sensors from MH Motor Necessities. Submit product enquiries or contact via WhatsApp.',
    canonicalPath: '/',
    jsonLd,
  });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setLoading(true);
        const [catRes, prodRes] = await Promise.all([
          fetch('/api/categories'),
          fetch('/api/products?popular=true'),
        ]);
        const isJson =
          catRes.ok &&
          prodRes.ok &&
          catRes.headers.get('content-type')?.includes('application/json') &&
          prodRes.headers.get('content-type')?.includes('application/json');

        if (isJson) {
          const catData = await catRes.json();
          const prodData = await prodRes.json();
          if (active) {
            setCategories(Array.isArray(catData) ? catData : []);
            setPopularProducts(Array.isArray(prodData?.products) ? prodData.products.slice(0, 6) : []);
            setError(null);
          }
          return;
        }

        const snapshot = await loadStaticCatalogSnapshot();
        if (!snapshot) throw new Error('Unable to load catalogue preview.');
        if (active) {
          setCategories(Array.isArray(snapshot.categories) ? snapshot.categories : []);
          const popular = (snapshot.products || []).filter((p) => p.isPopular);
          setPopularProducts((popular.length ? popular : snapshot.products || []).slice(0, 6));
          setError(null);
        }
      } catch (err) {
        const snapshot = await loadStaticCatalogSnapshot();
        if (snapshot && active) {
          setCategories(Array.isArray(snapshot.categories) ? snapshot.categories : []);
          const popular = (snapshot.products || []).filter((p) => p.isPopular);
          setPopularProducts((popular.length ? popular : snapshot.products || []).slice(0, 6));
          setError(null);
        } else if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load catalogue data.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/products?search=${encodeURIComponent(trimmed)}` : '/products');
  };

  const featuredCategories = categories.filter((c) => c.isFeatured).slice(0, 6);
  const displayCategories = featuredCategories.length > 0 ? featuredCategories : categories.slice(0, 6);

  return (
    <div>
      {/* Hero Section: Deep Navy Architectural Split */}
      <section className="bg-[#0B1F3A] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-wide text-slate-300 mb-4">
                Automotive Air Conditioning Spare Parts · India &amp; Delhi Supply Network
              </p>
              <h1 className="font-display font-bold tracking-tight text-white text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.1]">
                Precision Car AC Spare Parts for Workshops, Dealers &amp; Fleets
              </h1>
              <p className="mt-5 text-base text-slate-300 leading-relaxed max-w-2xl">
                {settings.businessName} provides a structured technical catalogue of automotive air
                conditioning compressors, condensers, evaporators, blower motors, valves, and
                sensors with vehicle fitment lookup and direct quotation support.
              </p>

              {/* Integrated Catalogue Search Bar */}
              <form onSubmit={handleHeroSearch} className="mt-7 max-w-xl">
                <label htmlFor="hero-part-search" className="sr-only">
                  Search car AC spare parts by name, SKU, or vehicle model
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="hero-part-search"
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search by part name, SKU, or car model (e.g. Swift, Creta)..."
                      className="w-full pl-10 pr-4 py-3 rounded bg-white text-slate-900 placeholder:text-slate-500 text-sm border border-transparent focus:border-[#C8102E]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-6 py-3 bg-[#C8102E] hover:bg-[#A60D25] text-white text-sm font-semibold rounded transition-colors whitespace-nowrap shrink-0"
                  >
                    Search Parts
                  </button>
                </div>
              </form>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <Link
                  to="/products"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-slate-200 underline underline-offset-4 transition-colors"
                >
                  <span>Explore All 11 AC Categories</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <span className="text-slate-600" aria-hidden="true">
                  |
                </span>
                <a
                  href={buildWhatsAppUrl(
                    `Hello ${settings.businessName}, I need a quotation for Car AC spare parts.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-300 hover:text-emerald-200 transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp Parts Desk</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-5 flex">
              <div className="relative w-full rounded-lg overflow-hidden border border-slate-700/80 bg-[#061326] min-h-[260px]">
                <img
                  src={HERO_IMG}
                  alt="Automotive car air conditioning compressor, condenser, receiver drier, and expansion valve assembly"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#061326]/90 via-[#061326]/45 to-transparent p-5">
                  <p className="text-xs text-slate-200 font-medium">
                    Complete Automotive HVAC Component Coverage
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Compressors · Condensers · Evaporators · Cooling Coils · Valves · Sensors
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width Business Advantages Strip */}
      <section className="bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-start gap-3">
              <Wrench className="w-5 h-5 text-[#C8102E] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#0B1F3A]">11 Specialized Categories</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Complete car air conditioning component architecture
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#C8102E] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#0B1F3A]">Technical Compatibility Data</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Check make, model, and year fitment before ordering
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Truck className="w-5 h-5 text-[#C8102E] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#0B1F3A]">B2B &amp; Retail Enquiries</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Serving dealers, AC workshops, mechanics &amp; owners
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#C8102E] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#0B1F3A]">Tracked Quote References</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  Instant enquiry reference IDs &amp; WhatsApp follow-up
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Product Categories */}
      <section className="py-16 lg:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
                Featured Car AC Spare Parts Categories
              </h2>
              <p className="mt-2 text-sm text-slate-600 max-w-2xl">
                Navigate directly to the automotive air conditioning sub-system you require.
              </p>
            </div>
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C8102E] hover:text-[#A60D25] whitespace-nowrap"
            >
              <span>View all {categories.length || 11} categories</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {error && (
            <div className="mb-8 p-4 rounded border border-red-200 bg-red-50 text-sm text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {loading
              ? Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-56 rounded-lg border border-slate-200 bg-slate-50 animate-pulse"
                  />
                ))
              : displayCategories.map((cat) => (
                  <Link
                    key={cat.id}
                    to={`/products?category=${encodeURIComponent(cat.slug)}`}
                    className="group bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col hover:border-[#0B1F3A]/40 transition-all duration-200 hover:-translate-y-0.5"
                  >
                    <div className="aspect-[16/9] bg-slate-100 overflow-hidden border-b border-slate-200">
                      {cat.imageUrl ? (
                        <img
                          src={cat.imageUrl}
                          alt={cat.name}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-slate-100 text-slate-400">
                          <Wrench className="w-8 h-8" />
                        </div>
                      )}
                    </div>
                    <div className="p-5 flex-1 flex flex-col">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-base font-semibold text-[#0B1F3A] group-hover:text-[#C8102E] transition-colors">
                          {cat.name}
                        </h3>
                        <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                          {cat.productCount ?? 0} {cat.productCount === 1 ? 'item' : 'items'}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                        {cat.description}
                      </p>
                      <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#0B1F3A] group-hover:text-[#C8102E]">
                        <span>Browse Category</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </Link>
                ))}
          </div>
        </div>
      </section>

      {/* Popular Sample Products */}
      <section className="py-16 lg:py-20 bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
                Popular Automotive AC Components
              </h2>
              <p className="mt-2 text-sm text-slate-600 max-w-2xl">
                Representative catalogue entries demonstrating SKU indexing, specifications, and
                vehicle compatibility lookup.
              </p>
            </div>
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1F3A] hover:text-[#C8102E] whitespace-nowrap"
            >
              <span>Open Full Catalogue</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="mb-8 px-4 py-3 rounded border border-amber-200 bg-amber-50 text-xs sm:text-sm text-amber-900">
            <strong>Catalogue Transparency Notice:</strong> Seeded items labelled{' '}
            <span className="font-semibold">Sample Data</span> are representative placeholders until
            verified MH Motor Necessities stock, brands, and OEM part codes are entered via the
            Admin Dashboard.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {loading
              ? Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-96 rounded-lg border border-slate-200 bg-white animate-pulse"
                  />
                ))
              : popularProducts.map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        </div>
      </section>

      {/* Company Introduction & Why Choose Us */}
      <section className="py-16 lg:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold text-[#C8102E] tracking-wide mb-2">
                Why Choose {settings.businessName}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight">
                Technical Reliability for India&apos;s Automotive AC Aftermarket
              </h2>
              <p className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed">
                Air conditioning systems operating in high-ambient Indian summers demand properly
                matched compressors, condensers, evaporators, and refrigerant controls. Our
                catalogue platform is engineered to connect mechanics, distributors, and vehicle
                owners directly to accurate component information and responsive quotations.
              </p>
              <div className="mt-6">
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0B1F3A] border border-slate-300 hover:border-[#0B1F3A] rounded transition-colors"
                >
                  <span>Read About Our Company</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {WHY_CHOOSE_ITEMS.map((item) => (
                <div
                  key={item.num}
                  className="p-6 rounded-lg border border-slate-200 bg-slate-50/60"
                >
                  <p className="font-mono text-xs font-semibold text-[#C8102E] tabular-nums">
                    {item.num}.
                  </p>
                  <h3 className="mt-2 text-base font-semibold text-[#0B1F3A]">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Conversion CTA Section */}
      <section className="bg-[#0B1F3A] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Need a Bulk Workshop Quote or Specific Car AC Part?
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-300 leading-relaxed">
                Share the required component, vehicle make/model, and quantity. Our parts desk
                reviews every submission and responds promptly with availability and pricing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/enquiry"
                className="inline-flex items-center justify-center px-6 py-3 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] rounded transition-colors whitespace-nowrap"
              >
                Submit Product Enquiry
              </Link>
              <a
                href={buildWhatsAppUrl(
                  `Hello ${settings.businessName}, I would like to request a quotation for Car AC spare parts.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
