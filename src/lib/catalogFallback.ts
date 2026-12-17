import { CatalogResponse, Category, Product, TrackedOrderResponse, WebsiteSettings } from '../types/index.ts';

interface StaticDataSnapshot {
  websiteSettings?: WebsiteSettings;
  categories?: Category[];
  products?: Product[];
  sampleTrackedOrders?: TrackedOrderResponse[];
}

let cachedSnapshotPromise: Promise<StaticDataSnapshot | null> | null = null;

export async function loadStaticCatalogSnapshot(): Promise<StaticDataSnapshot | null> {
  if (!cachedSnapshotPromise) {
    cachedSnapshotPromise = fetch('/mh-motor-necessities-data.json')
      .then((res) => (res.ok ? (res.json() as Promise<StaticDataSnapshot>) : null))
      .catch(() => null);
  }
  return cachedSnapshotPromise;
}

export function filterSnapshotProducts(
  allProducts: Product[],
  filters: {
    category?: string;
    search?: string;
    brand?: string;
    make?: string;
    model?: string;
    minPrice?: string;
    maxPrice?: string;
    availability?: string;
    sort?: string;
    popularOnly?: boolean;
  }
): CatalogResponse {
  const brandsSet = new Set<string>();
  const makesSet = new Set<string>();
  const modelsSet = new Set<string>();
  let minCatalogPrice = Infinity;
  let maxCatalogPrice = 0;

  for (const p of allProducts) {
    brandsSet.add(p.brand);
    if (p.unitPriceInr > 0) {
      if (p.unitPriceInr < minCatalogPrice) minCatalogPrice = p.unitPriceInr;
      if (p.unitPriceInr > maxCatalogPrice) maxCatalogPrice = p.unitPriceInr;
    }
    for (const c of p.compatibilities) {
      makesSet.add(c.make);
      modelsSet.add(`${c.make} ${c.model}`);
    }
  }

  let filtered = allProducts.slice();

  if (filters.popularOnly) {
    filtered = filtered.filter((p) => p.isPopular);
  }
  if (filters.category && filters.category !== 'all') {
    filtered = filtered.filter((p) => p.categorySlug === filters.category);
  }
  if (filters.brand && filters.brand !== 'all') {
    filtered = filtered.filter((p) => p.brand === filters.brand);
  }
  if (filters.availability && filters.availability !== 'all') {
    filtered = filtered.filter((p) => p.availability === filters.availability);
  }
  if (filters.make && filters.make !== 'all') {
    const mk = filters.make.toLowerCase();
    filtered = filtered.filter((p) => p.compatibilities.some((c) => c.make.toLowerCase() === mk));
  }
  if (filters.model && filters.model.trim()) {
    const md = filters.model.trim().toLowerCase();
    filtered = filtered.filter((p) =>
      p.compatibilities.some(
        (c) =>
          c.model.toLowerCase().includes(md) ||
          c.make.toLowerCase().includes(md) ||
          `${c.make} ${c.model}`.toLowerCase().includes(md) ||
          c.yearRange.toLowerCase().includes(md)
      )
    );
  }
  const minP = filters.minPrice ? Number(filters.minPrice) : NaN;
  const maxP = filters.maxPrice ? Number(filters.maxPrice) : NaN;
  if (Number.isFinite(minP) && minP >= 0) {
    filtered = filtered.filter((p) => p.unitPriceInr >= minP);
  }
  if (Number.isFinite(maxP) && maxP >= 0) {
    filtered = filtered.filter((p) => p.unitPriceInr <= maxP);
  }
  if (filters.search && filters.search.trim()) {
    const q = filters.search.trim().toLowerCase();
    filtered = filtered.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q) ||
        p.compatibilities.some(
          (c) => c.make.toLowerCase().includes(q) || c.model.toLowerCase().includes(q)
        )
    );
  }

  if (filters.sort === 'price_asc') {
    filtered.sort((a, b) => a.unitPriceInr - b.unitPriceInr);
  } else if (filters.sort === 'price_desc') {
    filtered.sort((a, b) => b.unitPriceInr - a.unitPriceInr);
  } else if (filters.sort === 'name_asc') {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  }

  return {
    products: filtered,
    facets: {
      brands: Array.from(brandsSet).sort(),
      makes: Array.from(makesSet).sort(),
      models: Array.from(modelsSet).sort(),
      priceRange: {
        min: Number.isFinite(minCatalogPrice) ? minCatalogPrice : 0,
        max: maxCatalogPrice,
      },
    },
  };
}
