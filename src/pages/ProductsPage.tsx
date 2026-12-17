import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Car,
  FolderTree,
  IndianRupee,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { CatalogResponse, Category, Product } from '../types/index.ts';
import { ProductCard } from '../components/ProductCard.tsx';
import { formatInr } from '../context/CartContext.tsx';
import { useSettings } from '../context/SettingsContext.tsx';
import { useSeo } from '../hooks/useSeo.ts';
import { filterSnapshotProducts, loadStaticCatalogSnapshot } from '../lib/catalogFallback.ts';

interface PricePreset {
  id: string;
  label: string;
  min: string;
  max: string;
}

const PRICE_PRESETS: PricePreset[] = [
  { id: 'all', label: 'Any Price', min: '', max: '' },
  { id: 'under-2000', label: 'Under ₹2,000', min: '', max: '2000' },
  { id: '2000-5000', label: '₹2,000 – ₹5,000', min: '2000', max: '5000' },
  { id: '5000-10000', label: '₹5,000 – ₹10,000', min: '5000', max: '10000' },
  { id: '10000-plus', label: '₹10,000 & Above', min: '10000', max: '' },
];

export const ProductsPage: React.FC = () => {
  const { settings } = useSettings();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialCategory = searchParams.get('category') || 'all';
  const initialSearch = searchParams.get('search') || '';
  const initialMake = searchParams.get('make') || 'all';
  const initialModel = searchParams.get('model') || '';
  const initialMinPrice = searchParams.get('minPrice') || '';
  const initialMaxPrice = searchParams.get('maxPrice') || '';

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [makes, setMakes] = useState<string[]>([]);
  const [models, setModels] = useState<string[]>([]);
  const [catalogPriceRange, setCatalogPriceRange] = useState<{ min: number; max: number }>({
    min: 0,
    max: 0,
  });

  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [selectedMake, setSelectedMake] = useState(initialMake);
  const [vehicleModelInput, setVehicleModelInput] = useState(initialModel);
  const [debouncedModel, setDebouncedModel] = useState(initialModel);
  const [minPriceInput, setMinPriceInput] = useState(initialMinPrice);
  const [maxPriceInput, setMaxPriceInput] = useState(initialMaxPrice);
  const [debouncedMinPrice, setDebouncedMinPrice] = useState(initialMinPrice);
  const [debouncedMaxPrice, setDebouncedMaxPrice] = useState(initialMaxPrice);
  const [selectedAvailability, setSelectedAvailability] = useState('all');
  const [sortBy, setSortBy] = useState<'popular' | 'price_asc' | 'price_desc' | 'name_asc'>(
    'popular'
  );
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeCategoryObj = categories.find((c) => c.slug === selectedCategory);

  useSeo({
    title: activeCategoryObj
      ? `${activeCategoryObj.name} | ${settings.businessName} Car AC Catalogue`
      : `Car AC Spare Parts Catalogue | ${settings.businessName}`,
    description: activeCategoryObj
      ? activeCategoryObj.description
      : 'Browse all 11 Car AC spare parts categories including compressors, condensers, evaporators, cooling coils, blower motors, expansion valves, and sensors.',
    canonicalPath: '/products',
  });

  // Sync URL query params into local filter state when navigating from navbar/footer
  useEffect(() => {
    const urlCat = searchParams.get('category') || 'all';
    const urlSearch = searchParams.get('search') || '';
    setSelectedCategory(urlCat);
    if (urlSearch !== searchInput) {
      setSearchInput(urlSearch);
      setDebouncedSearch(urlSearch);
    }
  }, [searchParams]);

  // Debounce text and numeric inputs
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setDebouncedModel(vehicleModelInput);
      setDebouncedMinPrice(minPriceInput);
      setDebouncedMaxPrice(maxPriceInput);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput, vehicleModelInput, minPriceInput, maxPriceInput]);

  // Load categories once
  useEffect(() => {
    fetch('/api/categories')
      .then(async (res) => {
        if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
          return res.json();
        }
        const snap = await loadStaticCatalogSnapshot();
        return snap?.categories || [];
      })
      .then((data) => {
        if (Array.isArray(data)) setCategories(data);
      })
      .catch(async () => {
        const snap = await loadStaticCatalogSnapshot();
        if (Array.isArray(snap?.categories)) setCategories(snap.categories);
      });
  }, []);

  // Load filtered products whenever filters change
  useEffect(() => {
    let active = true;
    async function loadProducts() {
      try {
        setLoading(true);
        const params = new URLSearchParams();
        if (selectedCategory !== 'all') params.set('category', selectedCategory);
        if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
        if (selectedBrand !== 'all') params.set('brand', selectedBrand);
        if (selectedMake !== 'all') params.set('make', selectedMake);
        if (debouncedModel.trim()) params.set('model', debouncedModel.trim());
        if (debouncedMinPrice.trim()) params.set('minPrice', debouncedMinPrice.trim());
        if (debouncedMaxPrice.trim()) params.set('maxPrice', debouncedMaxPrice.trim());
        if (selectedAvailability !== 'all') params.set('availability', selectedAvailability);
        if (sortBy !== 'popular') params.set('sort', sortBy);

        const res = await fetch(`/api/products?${params.toString()}`);
        let data: CatalogResponse | null = null;

        if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
          data = (await res.json()) as CatalogResponse;
        } else {
          const snap = await loadStaticCatalogSnapshot();
          if (snap?.products) {
            data = filterSnapshotProducts(snap.products, {
              category: selectedCategory,
              search: debouncedSearch,
              brand: selectedBrand,
              make: selectedMake,
              model: debouncedModel,
              minPrice: debouncedMinPrice,
              maxPrice: debouncedMaxPrice,
              availability: selectedAvailability,
              sort: sortBy,
            });
          }
        }

        if (!data) throw new Error('Unable to load product catalogue.');
        if (active) {
          setProducts(Array.isArray(data.products) ? data.products : []);
          setBrands(data.facets?.brands || []);
          setMakes(data.facets?.makes || []);
          setModels(data.facets?.models || []);
          if (data.facets?.priceRange) {
            setCatalogPriceRange(data.facets.priceRange);
          }
          setError(null);
        }
      } catch (err) {
        const snap = await loadStaticCatalogSnapshot();
        if (snap?.products && active) {
          const data = filterSnapshotProducts(snap.products, {
            category: selectedCategory,
            search: debouncedSearch,
            brand: selectedBrand,
            make: selectedMake,
            model: debouncedModel,
            minPrice: debouncedMinPrice,
            maxPrice: debouncedMaxPrice,
            availability: selectedAvailability,
            sort: sortBy,
          });
          setProducts(data.products);
          setBrands(data.facets.brands);
          setMakes(data.facets.makes);
          setModels(data.facets.models || []);
          if (data.facets.priceRange) setCatalogPriceRange(data.facets.priceRange);
          setError(null);
        } else if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load products.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadProducts();
    return () => {
      active = false;
    };
  }, [
    selectedCategory,
    debouncedSearch,
    selectedBrand,
    selectedMake,
    debouncedModel,
    debouncedMinPrice,
    debouncedMaxPrice,
    selectedAvailability,
    sortBy,
  ]);

  const handleCategoryChange = (slug: string) => {
    setSelectedCategory(slug);
    const next = new URLSearchParams(searchParams);
    if (slug === 'all') next.delete('category');
    else next.set('category', slug);
    setSearchParams(next, { replace: true });
  };

  const applyPricePreset = (preset: PricePreset) => {
    setMinPriceInput(preset.min);
    setMaxPriceInput(preset.max);
    setDebouncedMinPrice(preset.min);
    setDebouncedMaxPrice(preset.max);
  };

  const resetFilters = () => {
    setSelectedCategory('all');
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedBrand('all');
    setSelectedMake('all');
    setVehicleModelInput('');
    setDebouncedModel('');
    setMinPriceInput('');
    setMaxPriceInput('');
    setDebouncedMinPrice('');
    setDebouncedMaxPrice('');
    setSelectedAvailability('all');
    setSortBy('popular');
    setSearchParams({}, { replace: true });
  };

  const activeFilterCount = [
    selectedCategory !== 'all',
    searchInput.trim() !== '',
    selectedBrand !== 'all',
    selectedMake !== 'all',
    vehicleModelInput.trim() !== '',
    minPriceInput.trim() !== '' || maxPriceInput.trim() !== '',
    selectedAvailability !== 'all',
  ].filter(Boolean).length;

  const hasActiveFilters = activeFilterCount > 0;
  const totalCategoryProducts = categories.reduce((sum, c) => sum + (c.productCount ?? 0), 0);

  const renderSidebarContent = () => (
    <div className="space-y-6">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200">
        <div className="flex items-center gap-2 text-[#0B1F3A]">
          <SlidersHorizontal className="w-4 h-4 text-[#C8102E]" />
          <h2 className="text-sm font-bold uppercase tracking-wider">Filter Parts</h2>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#C8102E] hover:underline"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset ({activeFilterCount})</span>
          </button>
        )}
      </div>

      {/* 1. Category Filter */}
      <section aria-labelledby="filter-category-heading" className="space-y-2.5">
        <h3
          id="filter-category-heading"
          className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500"
        >
          <FolderTree className="w-3.5 h-3.5 text-slate-400" />
          <span>AC Part Category</span>
        </h3>
        <div className="space-y-0.5 max-h-64 overflow-y-auto pr-1" role="radiogroup" aria-label="Filter by category">
          <button
            type="button"
            role="radio"
            aria-checked={selectedCategory === 'all'}
            onClick={() => handleCategoryChange('all')}
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-left text-xs transition-colors ${
              selectedCategory === 'all'
                ? 'bg-[#0B1F3A] text-white font-semibold'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <span className="truncate">All Categories</span>
            <span
              className={`font-mono tabular-nums text-[11px] ${
                selectedCategory === 'all' ? 'text-slate-200' : 'text-slate-400'
              }`}
            >
              {totalCategoryProducts || products.length}
            </span>
          </button>
          {categories.map((cat) => {
            const active = selectedCategory === cat.slug;
            return (
              <button
                key={cat.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleCategoryChange(cat.slug)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-left text-xs transition-colors ${
                  active
                    ? 'bg-[#0B1F3A] text-white font-semibold'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="truncate">{cat.name}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] shrink-0 ${
                    active ? 'text-slate-200' : 'text-slate-400'
                  }`}
                >
                  {cat.productCount ?? 0}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Vehicle Compatibility Filter */}
      <section aria-labelledby="filter-vehicle-heading" className="pt-5 border-t border-slate-200 space-y-3">
        <h3
          id="filter-vehicle-heading"
          className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500"
        >
          <Car className="w-3.5 h-3.5 text-slate-400" />
          <span>Vehicle Compatibility</span>
        </h3>

        <div>
          <label htmlFor="filter-make" className="block text-xs font-medium text-slate-700 mb-1">
            Vehicle Make
          </label>
          <select
            id="filter-make"
            value={selectedMake}
            onChange={(e) => setSelectedMake(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-800"
          >
            <option value="all">All Vehicle Makes</option>
            {makes.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-model" className="block text-xs font-medium text-slate-700 mb-1">
            Vehicle Model / Year
          </label>
          <input
            id="filter-model"
            type="text"
            list="vehicle-model-suggestions"
            value={vehicleModelInput}
            onChange={(e) => setVehicleModelInput(e.target.value)}
            placeholder="e.g. Swift, Creta, Innova..."
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-900 placeholder:text-slate-400"
          />
          <datalist id="vehicle-model-suggestions">
            {models.map((model) => (
              <option key={model} value={model} />
            ))}
          </datalist>
        </div>
      </section>

      {/* 3. Price Range Filter (INR) */}
      <section aria-labelledby="filter-price-heading" className="pt-5 border-t border-slate-200 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3
            id="filter-price-heading"
            className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500"
          >
            <IndianRupee className="w-3.5 h-3.5 text-slate-400" />
            <span>Price Range (INR)</span>
          </h3>
          {catalogPriceRange.max > 0 && (
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              {formatInr(catalogPriceRange.min)}–{formatInr(catalogPriceRange.max)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="filter-min-price" className="block text-[11px] text-slate-500 mb-1">
              Min (₹)
            </label>
            <input
              id="filter-min-price"
              type="number"
              min={0}
              step={100}
              value={minPriceInput}
              onChange={(e) => setMinPriceInput(e.target.value)}
              placeholder={catalogPriceRange.min ? String(catalogPriceRange.min) : '0'}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono tabular-nums text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="filter-max-price" className="block text-[11px] text-slate-500 mb-1">
              Max (₹)
            </label>
            <input
              id="filter-max-price"
              type="number"
              min={0}
              step={100}
              value={maxPriceInput}
              onChange={(e) => setMaxPriceInput(e.target.value)}
              placeholder={catalogPriceRange.max ? String(catalogPriceRange.max) : '20000'}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded text-xs font-mono tabular-nums text-slate-900"
            />
          </div>
        </div>

        <div className="space-y-1">
          {PRICE_PRESETS.map((preset) => {
            const isSelected = minPriceInput === preset.min && maxPriceInput === preset.max;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPricePreset(preset)}
                className={`w-full text-left px-2.5 py-1.5 rounded text-xs font-mono tabular-nums transition-colors ${
                  isSelected
                    ? 'bg-slate-200/80 text-[#0B1F3A] font-semibold'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Brand & Availability */}
      <section aria-labelledby="filter-other-heading" className="pt-5 border-t border-slate-200 space-y-3">
        <h3
          id="filter-other-heading"
          className="text-xs font-semibold uppercase tracking-wider text-slate-500"
        >
          Brand &amp; Stock
        </h3>

        <div>
          <label htmlFor="filter-brand" className="block text-xs font-medium text-slate-700 mb-1">
            Brand / Series
          </label>
          <select
            id="filter-brand"
            value={selectedBrand}
            onChange={(e) => setSelectedBrand(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-800"
          >
            <option value="all">All Brands</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-availability" className="block text-xs font-medium text-slate-700 mb-1">
            Availability
          </label>
          <select
            id="filter-availability"
            value={selectedAvailability}
            onChange={(e) => setSelectedAvailability(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-slate-300 rounded text-xs text-slate-800"
          >
            <option value="all">All Statuses</option>
            <option value="in_stock">In Stock</option>
            <option value="on_order">Available on Order</option>
            <option value="out_of_stock">Out of Stock</option>
          </select>
        </div>
      </section>
    </div>
  );

  return (
    <div className="bg-white min-h-[70vh]">
      {/* Header Banner */}
      <section className="bg-[#0B1F3A] text-white py-12 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            {activeCategoryObj ? activeCategoryObj.name : 'Car AC Spare Parts Catalogue'}
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-3xl leading-relaxed">
            {activeCategoryObj
              ? activeCategoryObj.description
              : 'Filter across all 11 specialized automotive air conditioning categories by vehicle compatibility, INR price range, brand, SKU, or stock availability.'}
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Sample Data Notice */}
        <div className="mb-6 px-4 py-3 rounded border border-amber-200 bg-amber-50 text-xs sm:text-sm text-amber-900">
          <strong>Sample Inventory Notice:</strong> Entries tagged{' '}
          <span className="font-semibold">Sample Data</span> demonstrate full catalogue structure,
          INR pricing, and vehicle compatibility indexing. Administrators can replace them with
          verified real stock from the Admin Dashboard.
        </div>

        <div className="flex flex-col lg:flex-row gap-8 items-start">
          {/* Desktop Sticky Filter Sidebar */}
          <aside
            aria-label="Catalogue filter sidebar"
            className="hidden lg:block w-72 shrink-0 sticky top-24 bg-[#F8FAFC] border border-slate-200 rounded-lg p-5"
          >
            {renderSidebarContent()}
          </aside>

          {/* Main Catalogue Column */}
          <div className="flex-1 min-w-0 w-full">
            {/* Top Search, Mobile Filter Trigger & Sort Bar */}
            <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 mb-6 space-y-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="Search part name, SKU, vehicle make or model..."
                    aria-label="Search spare parts"
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded text-sm text-slate-900 placeholder:text-slate-400"
                  />
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen((prev) => !prev)}
                    className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white border border-slate-300 rounded text-xs font-semibold text-[#0B1F3A] hover:bg-slate-100"
                    aria-expanded={mobileFiltersOpen}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-[#C8102E]" />
                    <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
                  </button>

                  <select
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(
                        e.target.value as 'popular' | 'price_asc' | 'price_desc' | 'name_asc'
                      )
                    }
                    aria-label="Sort products"
                    className="px-3 py-2.5 bg-white border border-slate-300 rounded text-xs sm:text-sm text-slate-800"
                  >
                    <option value="popular">Sort: Featured</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                    <option value="name_asc">Name: A to Z</option>
                  </select>
                </div>
              </div>

              {/* Mobile Collapsible Filter Panel */}
              {mobileFiltersOpen && (
                <div className="lg:hidden pt-4 mt-2 border-t border-slate-200 bg-white rounded-md p-4">
                  <div className="flex items-center justify-end mb-2">
                    <button
                      type="button"
                      onClick={() => setMobileFiltersOpen(false)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#0B1F3A]"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Close filters</span>
                    </button>
                  </div>
                  {renderSidebarContent()}
                </div>
              )}

              {/* Results Count & Active Criteria Summary */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="tabular-nums">
                  Showing <strong className="text-slate-800">{products.length}</strong>{' '}
                  {products.length === 1 ? 'component' : 'components'}
                  {activeCategoryObj ? ` in ${activeCategoryObj.name}` : ''}
                  {selectedMake !== 'all' ? ` · ${selectedMake}` : ''}
                  {vehicleModelInput.trim() ? ` · ${vehicleModelInput.trim()}` : ''}
                  {minPriceInput.trim() || maxPriceInput.trim()
                    ? ` · ${minPriceInput ? formatInr(Number(minPriceInput)) : '₹0'}–${
                        maxPriceInput ? formatInr(Number(maxPriceInput)) : 'Any'
                      }`
                    : ''}
                </span>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="font-semibold text-[#C8102E] hover:underline"
                  >
                    Clear all filters
                  </button>
                )}
              </div>
            </div>

            {/* Error State */}
            {error && (
              <div className="mb-8 p-4 rounded border border-red-200 bg-red-50 text-sm text-red-800 flex items-center justify-between gap-4">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-3 py-1.5 text-xs font-semibold bg-white border border-red-300 rounded text-red-800 hover:bg-red-100"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Loading / Empty / Grid */}
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-[420px] rounded-lg border border-slate-200 bg-slate-50 animate-pulse"
                  />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="py-16 px-6 text-center rounded-lg border border-slate-200 bg-slate-50">
                <h2 className="text-lg font-semibold text-[#0B1F3A]">
                  No matching Car AC components found
                </h2>
                <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
                  Try widening your price range or clearing filters, or submit a custom enquiry with
                  your vehicle model and our parts desk will source it for you.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-4 py-2 text-sm font-semibold text-[#0B1F3A] bg-white border border-slate-300 hover:border-[#0B1F3A] rounded transition-colors"
                  >
                    Reset All Filters
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
