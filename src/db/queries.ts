import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import crypto from 'crypto';
import { db } from './index.ts';
import {
  categories,
  customerEnquiries,
  enquiryItems,
  orderItems,
  orders,
  paymentGatewaySettings,
  payments,
  productImages,
  products,
  vehicleCompatibility,
  websiteSettings,
} from './schema.ts';
import { ensureDatabaseSeeded } from './seed.ts';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

export async function getSettings() {
  try {
    await ensureDatabaseSeeded();
    const rows = await db.select().from(websiteSettings).orderBy(asc(websiteSettings.id)).limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed (getSettings):', error);
    throw new Error('Unable to load website settings. Please try again later.', { cause: error });
  }
}

export async function updateSettings(data: {
  businessName: string;
  tagline: string;
  logoUrl?: string | null;
  address: string;
  city: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  operatingHours: string;
  mapLat: number;
  mapLng: number;
  isVerifiedDetails: boolean;
}) {
  try {
    await ensureDatabaseSeeded();
    const existing = await db.select().from(websiteSettings).orderBy(asc(websiteSettings.id)).limit(1);
    if (existing.length === 0) {
      const [inserted] = await db
        .insert(websiteSettings)
        .values({
          ...data,
          logoUrl: data.logoUrl || '',
          updatedAt: new Date(),
        })
        .returning();
      return inserted;
    }

    const [updated] = await db
      .update(websiteSettings)
      .set({
        businessName: data.businessName,
        tagline: data.tagline,
        logoUrl: data.logoUrl ?? '',
        address: data.address,
        city: data.city,
        phone: data.phone,
        whatsappNumber: data.whatsappNumber,
        email: data.email,
        operatingHours: data.operatingHours,
        mapLat: data.mapLat,
        mapLng: data.mapLng,
        isVerifiedDetails: data.isVerifiedDetails,
        updatedAt: new Date(),
      })
      .where(eq(websiteSettings.id, existing[0].id))
      .returning();
    return updated;
  } catch (error) {
    console.error('Database query failed (updateSettings):', error);
    throw new Error('Unable to save website settings. Please try again.', { cause: error });
  }
}

export async function getCategoriesWithCounts() {
  try {
    await ensureDatabaseSeeded();
    const allCats = await db
      .select()
      .from(categories)
      .orderBy(asc(categories.displayOrder), asc(categories.name));

    const counts = await db
      .select({
        categoryId: products.categoryId,
        count: sql<number>`count(*)::int`,
      })
      .from(products)
      .groupBy(products.categoryId);

    const countMap: Record<number, number> = {};
    for (const row of counts) {
      countMap[row.categoryId] = Number(row.count || 0);
    }

    return allCats.map((cat) => ({
      ...cat,
      productCount: countMap[cat.id] || 0,
    }));
  } catch (error) {
    console.error('Database query failed (getCategoriesWithCounts):', error);
    throw new Error('Unable to load product categories. Please try again.', { cause: error });
  }
}

async function hydrateProducts(
  productRows: Array<typeof products.$inferSelect>,
  categoryMap: Record<number, typeof categories.$inferSelect>
) {
  if (productRows.length === 0) return [];
  const productIds = productRows.map((p) => p.id);

  const [allImages, allCompat] = await Promise.all([
    db
      .select()
      .from(productImages)
      .where(inArray(productImages.productId, productIds))
      .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder), asc(productImages.id)),
    db
      .select()
      .from(vehicleCompatibility)
      .where(inArray(vehicleCompatibility.productId, productIds))
      .orderBy(asc(vehicleCompatibility.make), asc(vehicleCompatibility.model)),
  ]);

  const imagesByProduct: Record<number, typeof allImages> = {};
  for (const img of allImages) {
    if (!imagesByProduct[img.productId]) imagesByProduct[img.productId] = [];
    imagesByProduct[img.productId].push(img);
  }

  const compatByProduct: Record<number, typeof allCompat> = {};
  for (const vc of allCompat) {
    if (!compatByProduct[vc.productId]) compatByProduct[vc.productId] = [];
    compatByProduct[vc.productId].push(vc);
  }

  return productRows.map((p) => {
    const cat = categoryMap[p.categoryId];
    return {
      ...p,
      categoryName: cat?.name || 'Uncategorized',
      categorySlug: cat?.slug || 'uncategorized',
      images: imagesByProduct[p.id] || [],
      compatibilities: compatByProduct[p.id] || [],
    };
  });
}

export async function getCatalogProducts(filters?: {
  search?: string;
  category?: string;
  brand?: string;
  make?: string;
  model?: string;
  minPrice?: number;
  maxPrice?: number;
  availability?: string;
  sort?: string;
  popular?: boolean;
}) {
  try {
    await ensureDatabaseSeeded();
    const [allCats, allProds] = await Promise.all([
      db.select().from(categories),
      db.select().from(products).orderBy(desc(products.isPopular), desc(products.createdAt)),
    ]);

    const categoryMap: Record<number, typeof categories.$inferSelect> = {};
    for (const c of allCats) {
      categoryMap[c.id] = c;
    }

    const hydrated = await hydrateProducts(allProds, categoryMap);

    // Collect facets from the complete catalog before applying user filters
    const brandsSet = new Set<string>();
    const makesSet = new Set<string>();
    const modelsSet = new Set<string>();
    let minCatalogPrice = Number.POSITIVE_INFINITY;
    let maxCatalogPrice = 0;

    for (const item of hydrated) {
      if (item.brand) brandsSet.add(item.brand);
      if (item.unitPriceInr > 0) {
        if (item.unitPriceInr < minCatalogPrice) minCatalogPrice = item.unitPriceInr;
        if (item.unitPriceInr > maxCatalogPrice) maxCatalogPrice = item.unitPriceInr;
      }
      for (const vc of item.compatibilities) {
        if (vc.make) makesSet.add(vc.make);
        if (vc.model) modelsSet.add(vc.model);
      }
    }

    let filtered = hydrated;

    if (filters?.category && filters.category !== 'all') {
      const catFilter = filters.category.toLowerCase();
      filtered = filtered.filter(
        (p) => p.categorySlug.toLowerCase() === catFilter || String(p.categoryId) === catFilter
      );
    }

    if (filters?.brand && filters.brand !== 'all') {
      const brandFilter = filters.brand.toLowerCase();
      filtered = filtered.filter((p) => p.brand.toLowerCase() === brandFilter);
    }

    if (filters?.availability && filters.availability !== 'all') {
      filtered = filtered.filter((p) => p.availability === filters.availability);
    }

    if (filters?.make && filters.make !== 'all') {
      const makeFilter = filters.make.toLowerCase();
      filtered = filtered.filter((p) =>
        p.compatibilities.some((vc) => vc.make.toLowerCase() === makeFilter)
      );
    }

    if (filters?.model && filters.model.trim() && filters.model !== 'all') {
      const modelFilter = filters.model.trim().toLowerCase();
      filtered = filtered.filter((p) =>
        p.compatibilities.some(
          (vc) =>
            vc.model.toLowerCase().includes(modelFilter) ||
            `${vc.make} ${vc.model}`.toLowerCase().includes(modelFilter) ||
            vc.yearRange.toLowerCase().includes(modelFilter)
        )
      );
    }

    if (typeof filters?.minPrice === 'number' && Number.isFinite(filters.minPrice) && filters.minPrice > 0) {
      filtered = filtered.filter((p) => p.unitPriceInr >= filters.minPrice!);
    }

    if (typeof filters?.maxPrice === 'number' && Number.isFinite(filters.maxPrice) && filters.maxPrice >= 0) {
      filtered = filtered.filter((p) => p.unitPriceInr > 0 && p.unitPriceInr <= filters.maxPrice!);
    }

    if (filters?.popular) {
      filtered = filtered.filter((p) => p.isPopular);
    }

    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      filtered = filtered.filter((p) => {
        const inCore =
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q);
        if (inCore) return true;
        return p.compatibilities.some(
          (vc) =>
            vc.make.toLowerCase().includes(q) ||
            vc.model.toLowerCase().includes(q) ||
            vc.yearRange.toLowerCase().includes(q) ||
            (vc.engineOrVariant || '').toLowerCase().includes(q)
        );
      });
    }

    if (filters?.sort === 'price_asc') {
      filtered = [...filtered].sort((a, b) => a.unitPriceInr - b.unitPriceInr);
    } else if (filters?.sort === 'price_desc') {
      filtered = [...filtered].sort((a, b) => b.unitPriceInr - a.unitPriceInr);
    } else if (filters?.sort === 'name_asc') {
      filtered = [...filtered].sort((a, b) => a.name.localeCompare(b.name));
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
  } catch (error) {
    console.error('Database query failed (getCatalogProducts):', error);
    throw new Error('Unable to load product catalogue. Please try again later.', { cause: error });
  }
}

export async function getProductDetailBySlug(slugOrId: string) {
  try {
    await ensureDatabaseSeeded();
    const allCats = await db.select().from(categories);
    const categoryMap: Record<number, typeof categories.$inferSelect> = {};
    for (const c of allCats) categoryMap[c.id] = c;

    let rows = await db.select().from(products).where(eq(products.slug, slugOrId)).limit(1);
    if (rows.length === 0 && /^\d+$/.test(slugOrId)) {
      rows = await db.select().from(products).where(eq(products.id, Number(slugOrId))).limit(1);
    }
    if (rows.length === 0) return null;

    const [hydrated] = await hydrateProducts(rows, categoryMap);
    const relatedRows = await db
      .select()
      .from(products)
      .where(eq(products.categoryId, hydrated.categoryId))
      .limit(5);

    const relatedHydrated = (
      await hydrateProducts(
        relatedRows.filter((r) => r.id !== hydrated.id).slice(0, 3),
        categoryMap
      )
    );

    // If same category has fewer than 3 related items, fill from popular products
    let related = relatedHydrated;
    if (related.length < 3) {
      const popularRows = await db
        .select()
        .from(products)
        .where(eq(products.isPopular, true))
        .limit(6);
      const excludeIds = new Set([hydrated.id, ...related.map((r) => r.id)]);
      const extras = await hydrateProducts(
        popularRows.filter((r) => !excludeIds.has(r.id)).slice(0, 3 - related.length),
        categoryMap
      );
      related = [...related, ...extras];
    }

    return { product: hydrated, related };
  } catch (error) {
    console.error('Database query failed (getProductDetailBySlug):', error);
    throw new Error('Unable to load product details. Please try again later.', { cause: error });
  }
}

export async function createProductRecord(input: {
  categoryId: number;
  name: string;
  slug?: string;
  sku: string;
  brand: string;
  shortDescription: string;
  description: string;
  specifications: Record<string, string>;
  unitPriceInr?: number;
  availability: string;
  isPopular: boolean;
  isSampleData: boolean;
  images: Array<{ imageUrl: string; altText: string; isPrimary?: boolean }>;
  compatibilities: Array<{
    make: string;
    model: string;
    yearRange: string;
    engineOrVariant?: string;
    notes?: string;
  }>;
}) {
  try {
    const baseSlug = slugify(input.slug || input.name) || `product-${Date.now()}`;
    const existingSlug = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, baseSlug))
      .limit(1);
    const finalSlug = existingSlug.length > 0 ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const [created] = await db
      .insert(products)
      .values({
        categoryId: input.categoryId,
        name: input.name.trim(),
        slug: finalSlug,
        sku: input.sku.trim().toUpperCase(),
        brand: input.brand.trim(),
        shortDescription: input.shortDescription.trim(),
        description: input.description.trim(),
        specifications: input.specifications || {},
        unitPriceInr: Math.max(0, Math.round(input.unitPriceInr ?? 0)),
        availability: input.availability || 'in_stock',
        isPopular: Boolean(input.isPopular),
        isSampleData: Boolean(input.isSampleData),
        updatedAt: new Date(),
      })
      .returning();

    if (input.images.length > 0) {
      await db.insert(productImages).values(
        input.images.map((img, idx) => ({
          productId: created.id,
          imageUrl: img.imageUrl,
          altText: img.altText || input.name,
          isPrimary: img.isPrimary ?? idx === 0,
          sortOrder: idx,
        }))
      );
    }

    if (input.compatibilities.length > 0) {
      await db.insert(vehicleCompatibility).values(
        input.compatibilities.map((vc) => ({
          productId: created.id,
          make: vc.make.trim(),
          model: vc.model.trim(),
          yearRange: vc.yearRange.trim(),
          engineOrVariant: vc.engineOrVariant?.trim() || null,
          notes: vc.notes?.trim() || null,
        }))
      );
    }

    return created;
  } catch (error: unknown) {
    console.error('Database query failed (createProductRecord):', error);
    const pgErr = error as { code?: string };
    if (pgErr?.code === '23505') {
      throw new Error('A product with this SKU or URL slug already exists.', { cause: error });
    }
    throw new Error('Failed to create product. Please verify all fields and try again.', { cause: error });
  }
}

export async function updateProductRecord(
  id: number,
  input: {
    categoryId: number;
    name: string;
    sku: string;
    brand: string;
    shortDescription: string;
    description: string;
    specifications: Record<string, string>;
    unitPriceInr?: number;
    availability: string;
    isPopular: boolean;
    isSampleData: boolean;
    images: Array<{ imageUrl: string; altText: string; isPrimary?: boolean }>;
    compatibilities: Array<{
      make: string;
      model: string;
      yearRange: string;
      engineOrVariant?: string;
      notes?: string;
    }>;
  }
) {
  try {
    const [updated] = await db
      .update(products)
      .set({
        categoryId: input.categoryId,
        name: input.name.trim(),
        sku: input.sku.trim().toUpperCase(),
        brand: input.brand.trim(),
        shortDescription: input.shortDescription.trim(),
        description: input.description.trim(),
        specifications: input.specifications || {},
        unitPriceInr: Math.max(0, Math.round(input.unitPriceInr ?? 0)),
        availability: input.availability || 'in_stock',
        isPopular: Boolean(input.isPopular),
        isSampleData: Boolean(input.isSampleData),
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();

    if (!updated) return null;

    await db.delete(productImages).where(eq(productImages.productId, id));
    if (input.images.length > 0) {
      await db.insert(productImages).values(
        input.images.map((img, idx) => ({
          productId: id,
          imageUrl: img.imageUrl,
          altText: img.altText || input.name,
          isPrimary: img.isPrimary ?? idx === 0,
          sortOrder: idx,
        }))
      );
    }

    await db.delete(vehicleCompatibility).where(eq(vehicleCompatibility.productId, id));
    if (input.compatibilities.length > 0) {
      await db.insert(vehicleCompatibility).values(
        input.compatibilities.map((vc) => ({
          productId: id,
          make: vc.make.trim(),
          model: vc.model.trim(),
          yearRange: vc.yearRange.trim(),
          engineOrVariant: vc.engineOrVariant?.trim() || null,
          notes: vc.notes?.trim() || null,
        }))
      );
    }

    return updated;
  } catch (error: unknown) {
    console.error('Database query failed (updateProductRecord):', error);
    const pgErr = error as { code?: string };
    if (pgErr?.code === '23505') {
      throw new Error('Another product already uses this SKU.', { cause: error });
    }
    throw new Error('Failed to update product. Please try again.', { cause: error });
  }
}

export async function deleteProductRecord(id: number) {
  try {
    const deleted = await db.delete(products).where(eq(products.id, id)).returning();
    return deleted[0] || null;
  } catch (error) {
    console.error('Database query failed (deleteProductRecord):', error);
    throw new Error('Failed to delete product.', { cause: error });
  }
}

export async function createCategoryRecord(input: {
  name: string;
  description: string;
  imageUrl?: string | null;
  displayOrder: number;
  isFeatured: boolean;
}) {
  try {
    const slug = slugify(input.name) || `category-${Date.now()}`;
    const [created] = await db
      .insert(categories)
      .values({
        name: input.name.trim(),
        slug,
        description: input.description.trim(),
        imageUrl: input.imageUrl || null,
        displayOrder: input.displayOrder || 0,
        isFeatured: Boolean(input.isFeatured),
      })
      .returning();
    return created;
  } catch (error: unknown) {
    console.error('Database query failed (createCategoryRecord):', error);
    const pgErr = error as { code?: string };
    if (pgErr?.code === '23505') {
      throw new Error('A category with this name already exists.', { cause: error });
    }
    throw new Error('Failed to create category.', { cause: error });
  }
}

export async function updateCategoryRecord(
  id: number,
  input: {
    name: string;
    description: string;
    imageUrl?: string | null;
    displayOrder: number;
    isFeatured: boolean;
  }
) {
  try {
    const slug = slugify(input.name) || `category-${id}`;
    const [updated] = await db
      .update(categories)
      .set({
        name: input.name.trim(),
        slug,
        description: input.description.trim(),
        imageUrl: input.imageUrl ?? null,
        displayOrder: input.displayOrder || 0,
        isFeatured: Boolean(input.isFeatured),
      })
      .where(eq(categories.id, id))
      .returning();
    return updated || null;
  } catch (error: unknown) {
    console.error('Database query failed (updateCategoryRecord):', error);
    const pgErr = error as { code?: string };
    if (pgErr?.code === '23505') {
      throw new Error('Another category already uses this name.', { cause: error });
    }
    throw new Error('Failed to update category.', { cause: error });
  }
}

export async function deleteCategoryRecord(id: number) {
  try {
    const linked = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.categoryId, id))
      .limit(1);
    if (linked.length > 0) {
      throw new Error('Cannot delete a category that still contains products. Reassign or remove its products first.');
    }
    const deleted = await db.delete(categories).where(eq(categories.id, id)).returning();
    return deleted[0] || null;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Cannot delete')) {
      throw error;
    }
    console.error('Database query failed (deleteCategoryRecord):', error);
    throw new Error('Failed to delete category.', { cause: error });
  }
}

export async function createCustomerEnquiry(input: {
  enquiryType: 'product_quote' | 'general_contact';
  customerName: string;
  businessName?: string | null;
  mobileNumber: string;
  email: string;
  vehicleModel?: string | null;
  additionalRequirements?: string | null;
  items: Array<{
    productId?: number | null;
    productNameSnapshot: string;
    skuSnapshot?: string | null;
    quantity: number;
  }>;
}) {
  try {
    await ensureDatabaseSeeded();
    const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const referenceCode = `MH-${dateStamp}-${suffix}`;

    const [created] = await db
      .insert(customerEnquiries)
      .values({
        referenceCode,
        enquiryType: input.enquiryType,
        customerName: input.customerName.trim(),
        businessName: input.businessName?.trim() || null,
        mobileNumber: input.mobileNumber.trim(),
        email: input.email.trim().toLowerCase(),
        vehicleModel: input.vehicleModel?.trim() || null,
        additionalRequirements: input.additionalRequirements?.trim() || null,
        status: 'new',
        updatedAt: new Date(),
      })
      .returning();

    const insertedItems =
      input.items.length > 0
        ? await db
            .insert(enquiryItems)
            .values(
              input.items.map((item) => ({
                enquiryId: created.id,
                productId: item.productId || null,
                productNameSnapshot: item.productNameSnapshot.trim(),
                skuSnapshot: item.skuSnapshot?.trim() || null,
                quantity: Math.max(1, item.quantity || 1),
              }))
            )
            .returning()
        : [];

    return {
      ...created,
      items: insertedItems,
    };
  } catch (error) {
    console.error('Database query failed (createCustomerEnquiry):', error);
    throw new Error('Unable to submit your enquiry right now. Please try again.', { cause: error });
  }
}

async function hydrateEnquiries(rows: Array<typeof customerEnquiries.$inferSelect>) {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const allItems = await db
    .select()
    .from(enquiryItems)
    .where(inArray(enquiryItems.enquiryId, ids))
    .orderBy(asc(enquiryItems.id));

  const itemsMap: Record<number, typeof allItems> = {};
  for (const item of allItems) {
    if (!itemsMap[item.enquiryId]) itemsMap[item.enquiryId] = [];
    itemsMap[item.enquiryId].push(item);
  }

  return rows.map((r) => ({
    ...r,
    items: itemsMap[r.id] || [],
  }));
}

export async function getAdminEnquiries(statusFilter?: string) {
  try {
    await ensureDatabaseSeeded();
    const rows =
      statusFilter && statusFilter !== 'all'
        ? await db
            .select()
            .from(customerEnquiries)
            .where(eq(customerEnquiries.status, statusFilter))
            .orderBy(desc(customerEnquiries.createdAt))
        : await db
            .select()
            .from(customerEnquiries)
            .orderBy(desc(customerEnquiries.createdAt));

    return await hydrateEnquiries(rows);
  } catch (error) {
    console.error('Database query failed (getAdminEnquiries):', error);
    throw new Error('Unable to load customer enquiries.', { cause: error });
  }
}

export async function updateEnquiryStatus(
  id: number,
  data: { status: string; adminNotes?: string | null }
) {
  try {
    const [updated] = await db
      .update(customerEnquiries)
      .set({
        status: data.status,
        adminNotes: data.adminNotes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(customerEnquiries.id, id))
      .returning();
    if (!updated) return null;
    const [hydrated] = await hydrateEnquiries([updated]);
    return hydrated;
  } catch (error) {
    console.error('Database query failed (updateEnquiryStatus):', error);
    throw new Error('Failed to update enquiry status.', { cause: error });
  }
}

export async function getAdminDashboardStats() {
  try {
    await ensureDatabaseSeeded();
    const [prodCountRes, catCountRes, allEnquiries, allOrders] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(products),
      db.select({ count: sql<number>`count(*)::int` }).from(categories),
      db.select().from(customerEnquiries).orderBy(desc(customerEnquiries.createdAt)),
      db.select().from(orders),
    ]);

    const newEnquiries = allEnquiries.filter((e) => e.status === 'new').length;
    const pendingEnquiries = allEnquiries.filter((e) => e.status === 'pending').length;
    const paidRevenueInr = allOrders
      .filter((o) => o.paymentStatus === 'paid')
      .reduce((sum, o) => sum + o.totalInr, 0);
    const recentEnquiries = await hydrateEnquiries(allEnquiries.slice(0, 8));

    return {
      totalProducts: Number(prodCountRes[0]?.count || 0),
      totalCategories: Number(catCountRes[0]?.count || 0),
      newEnquiries,
      pendingEnquiries,
      totalEnquiries: allEnquiries.length,
      totalOrders: allOrders.length,
      paidRevenueInr,
      recentEnquiries,
    };
  } catch (error) {
    console.error('Database query failed (getAdminDashboardStats):', error);
    throw new Error('Unable to load dashboard metrics.', { cause: error });
  }
}

async function hydrateOrders(rows: Array<typeof orders.$inferSelect>) {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [allItems, allPayments] = await Promise.all([
    db.select().from(orderItems).where(inArray(orderItems.orderId, ids)).orderBy(asc(orderItems.id)),
    db.select().from(payments).where(inArray(payments.orderId, ids)).orderBy(desc(payments.createdAt)),
  ]);

  const itemsMap: Record<number, typeof allItems> = {};
  for (const it of allItems) {
    if (!itemsMap[it.orderId]) itemsMap[it.orderId] = [];
    itemsMap[it.orderId].push(it);
  }

  const payMap: Record<number, typeof allPayments> = {};
  for (const pay of allPayments) {
    if (!payMap[pay.orderId]) payMap[pay.orderId] = [];
    payMap[pay.orderId].push(pay);
  }

  return rows.map((o) => ({
    ...o,
    items: itemsMap[o.id] || [],
    payments: payMap[o.id] || [],
  }));
}

export async function createServerPricedOrder(input: {
  customerName: string;
  businessName?: string | null;
  gstin?: string | null;
  mobileNumber: string;
  email: string;
  shippingAddress: string;
  city: string;
  state: string;
  pincode: string;
  paymentMethod: 'razorpay' | 'cod';
  gatewayMode: 'live_razorpay' | 'sandbox_test' | 'cod';
  items: Array<{ productId: number; quantity: number }>;
}) {
  try {
    await ensureDatabaseSeeded();
    const productIds = Array.from(new Set(input.items.map((i) => i.productId)));
    const dbProducts = await db
      .select()
      .from(products)
      .where(inArray(products.id, productIds));

    const prodMap: Record<number, typeof products.$inferSelect> = {};
    for (const p of dbProducts) prodMap[p.id] = p;

    const lineItems: Array<{
      productId: number;
      productNameSnapshot: string;
      skuSnapshot: string;
      unitPriceInr: number;
      quantity: number;
      lineTotalInr: number;
    }> = [];

    let subtotalInr = 0;
    for (const reqItem of input.items) {
      const dbProd = prodMap[reqItem.productId];
      if (!dbProd) {
        throw new Error('One or more selected products are no longer available.');
      }
      if (dbProd.availability === 'out_of_stock') {
        throw new Error(`${dbProd.name} is currently out of stock.`);
      }
      if (dbProd.unitPriceInr <= 0) {
        throw new Error(`${dbProd.name} requires a custom quotation rather than online checkout.`);
      }
      const qty = Math.max(1, Math.min(500, Math.floor(reqItem.quantity)));
      const lineTotal = dbProd.unitPriceInr * qty;
      subtotalInr += lineTotal;
      lineItems.push({
        productId: dbProd.id,
        productNameSnapshot: dbProd.name,
        skuSnapshot: dbProd.sku,
        unitPriceInr: dbProd.unitPriceInr,
        quantity: qty,
        lineTotalInr: lineTotal,
      });
    }

    const gatewayConfig = await getPaymentGatewaySettings();
    const gstRate = Math.max(0, Math.min(28, gatewayConfig.gstRatePercent)) / 100;
    const gstInr = Math.round(subtotalInr * gstRate);
    const shippingInr =
      subtotalInr >= gatewayConfig.freeShippingThresholdInr
        ? 0
        : gatewayConfig.standardShippingInr;
    const totalInr = subtotalInr + gstInr + shippingInr;

    const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const orderNumber = `MH-ORD-${dateStamp}-${suffix}`;

    const isCod = input.paymentMethod === 'cod';
    const [createdOrder] = await db
      .insert(orders)
      .values({
        orderNumber,
        customerName: input.customerName.trim(),
        businessName: input.businessName?.trim() || null,
        gstin: input.gstin?.trim().toUpperCase() || null,
        mobileNumber: input.mobileNumber.trim(),
        email: input.email.trim().toLowerCase(),
        shippingAddress: input.shippingAddress.trim(),
        city: input.city.trim(),
        state: input.state.trim(),
        pincode: input.pincode.trim(),
        paymentMethod: input.paymentMethod,
        paymentStatus: isCod ? 'cod_pending' : 'pending',
        orderStatus: isCod ? 'confirmed' : 'placed',
        gatewayMode: input.gatewayMode,
        subtotalInr,
        gstInr,
        shippingInr,
        totalInr,
        updatedAt: new Date(),
      })
      .returning();

    await db.insert(orderItems).values(
      lineItems.map((li) => ({
        orderId: createdOrder.id,
        ...li,
      }))
    );

    if (isCod) {
      await db.insert(payments).values({
        orderId: createdOrder.id,
        gateway: 'cod',
        gatewayOrderId: orderNumber,
        gatewayPaymentId: null,
        paymentChannel: 'cod',
        amountInr: totalInr,
        currency: 'INR',
        status: 'cod_due',
      });
    }

    const [hydrated] = await hydrateOrders([createdOrder]);
    return hydrated;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('out of stock') ||
        error.message.includes('no longer available') ||
        error.message.includes('custom quotation'))
    ) {
      throw error;
    }
    console.error('Database query failed (createServerPricedOrder):', error);
    throw new Error('Unable to create order. Please try again.', { cause: error });
  }
}

export async function recordPendingGatewayPayment(input: {
  orderId: number;
  gateway: 'razorpay' | 'sandbox';
  gatewayOrderId: string;
  amountInr: number;
}) {
  try {
    const [created] = await db
      .insert(payments)
      .values({
        orderId: input.orderId,
        gateway: input.gateway,
        gatewayOrderId: input.gatewayOrderId,
        amountInr: input.amountInr,
        currency: 'INR',
        status: 'created',
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Database query failed (recordPendingGatewayPayment):', error);
    throw new Error('Unable to initialize payment record.', { cause: error });
  }
}

export async function getOrderById(orderId: number) {
  try {
    const rows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    if (rows.length === 0) return null;
    const [hydrated] = await hydrateOrders(rows);
    return hydrated;
  } catch (error) {
    console.error('Database query failed (getOrderById):', error);
    throw new Error('Unable to retrieve order.', { cause: error });
  }
}

export async function markOrderPaymentCaptured(input: {
  orderId: number;
  gatewayOrderId: string;
  gatewayPaymentId: string;
  paymentChannel: string;
}) {
  try {
    const now = new Date();
    await db
      .update(payments)
      .set({
        gatewayPaymentId: input.gatewayPaymentId,
        paymentChannel: input.paymentChannel,
        status: 'captured',
        verifiedAt: now,
      })
      .where(
        and(
          eq(payments.orderId, input.orderId),
          eq(payments.gatewayOrderId, input.gatewayOrderId)
        )
      );

    const [updatedOrder] = await db
      .update(orders)
      .set({
        paymentStatus: 'paid',
        orderStatus: 'confirmed',
        updatedAt: now,
      })
      .where(eq(orders.id, input.orderId))
      .returning();

    if (!updatedOrder) return null;
    const [hydrated] = await hydrateOrders([updatedOrder]);
    return hydrated;
  } catch (error) {
    console.error('Database query failed (markOrderPaymentCaptured):', error);
    throw new Error('Unable to finalize payment status.', { cause: error });
  }
}

export async function markOrderPaymentFailed(orderId: number, gatewayOrderId: string) {
  try {
    await db
      .update(payments)
      .set({ status: 'failed' })
      .where(and(eq(payments.orderId, orderId), eq(payments.gatewayOrderId, gatewayOrderId)));

    await db
      .update(orders)
      .set({ paymentStatus: 'failed', updatedAt: new Date() })
      .where(eq(orders.id, orderId));
  } catch (error) {
    console.error('Database query failed (markOrderPaymentFailed):', error);
  }
}

function maskRecipientName(customerName: string, businessName: string | null): string {
  if (businessName && businessName.trim().length > 0) {
    return businessName.trim();
  }
  const parts = customerName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || 'Customer';
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

export async function lookupCustomerOrder(orderNumber: string, email?: string) {
  try {
    await ensureDatabaseSeeded();
    const cleaned = orderNumber.trim();
    const cleanedEmail = email?.trim().toLowerCase() || '';

    // Allow either full Order Number (e.g. MH-ORD-...) or numeric ID (e.g. 1042 or #1)
    const numericCandidate = cleaned.replace(/^#/, '');
    const isNumericId = /^\d+$/.test(numericCandidate);

    let rows: Array<typeof orders.$inferSelect> = [];
    if (isNumericId) {
      rows = await db
        .select()
        .from(orders)
        .where(eq(orders.id, Number(numericCandidate)))
        .limit(1);
    }

    if (rows.length === 0) {
      rows = await db
        .select()
        .from(orders)
        .where(eq(orders.orderNumber, cleaned.toUpperCase()))
        .limit(1);
    }

    if (rows.length === 0) return null;

    const match = rows[0];
    if (cleanedEmail && match.email.toLowerCase() !== cleanedEmail) {
      return null;
    }

    const [hydrated] = await hydrateOrders([match]);
    const verifiedEmail = Boolean(cleanedEmail && match.email.toLowerCase() === cleanedEmail);

    const baseResponse = {
      id: hydrated.id,
      orderNumber: hydrated.orderNumber,
      verifiedEmail,
      recipientLabel: maskRecipientName(hydrated.customerName, hydrated.businessName),
      destinationLabel: `${hydrated.city}, ${hydrated.state} - ${hydrated.pincode}`,
      city: hydrated.city,
      state: hydrated.state,
      pincode: hydrated.pincode,
      paymentMethod: hydrated.paymentMethod,
      paymentStatus: hydrated.paymentStatus,
      orderStatus: hydrated.orderStatus,
      gatewayMode: hydrated.gatewayMode,
      subtotalInr: hydrated.subtotalInr,
      gstInr: hydrated.gstInr,
      shippingInr: hydrated.shippingInr,
      totalInr: hydrated.totalInr,
      courierName: hydrated.courierName ?? null,
      trackingNumber: hydrated.trackingNumber ?? null,
      estimatedDelivery: hydrated.estimatedDelivery ?? null,
      shipmentNotes: hydrated.shipmentNotes ?? null,
      createdAt: hydrated.createdAt,
      updatedAt: hydrated.updatedAt,
      items: hydrated.items,
      payments: hydrated.payments.map((p) => ({
        id: p.id,
        gateway: p.gateway,
        gatewayPaymentId: verifiedEmail ? p.gatewayPaymentId : null,
        paymentChannel: p.paymentChannel,
        amountInr: p.amountInr,
        status: p.status,
        verifiedAt: p.verifiedAt,
        createdAt: p.createdAt,
      })),
    };

    if (verifiedEmail) {
      return {
        ...baseResponse,
        customerName: hydrated.customerName,
        businessName: hydrated.businessName,
        gstin: hydrated.gstin,
        mobileNumber: hydrated.mobileNumber,
        email: hydrated.email,
        shippingAddress: hydrated.shippingAddress,
      };
    }

    return baseResponse;
  } catch (error) {
    console.error('Database query failed (lookupCustomerOrder):', error);
    throw new Error('Unable to look up order.', { cause: error });
  }
}

export async function getAdminOrders() {
  try {
    await ensureDatabaseSeeded();
    const rows = await db.select().from(orders).orderBy(desc(orders.createdAt));
    return await hydrateOrders(rows);
  } catch (error) {
    console.error('Database query failed (getAdminOrders):', error);
    throw new Error('Unable to load orders.', { cause: error });
  }
}

export async function updateAdminOrder(
  id: number,
  data: {
    orderStatus?: string;
    paymentStatus?: string;
    courierName?: string | null;
    trackingNumber?: string | null;
    estimatedDelivery?: string | null;
    shipmentNotes?: string | null;
  }
) {
  try {
    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (data.orderStatus) patch.orderStatus = data.orderStatus;
    if (data.paymentStatus) patch.paymentStatus = data.paymentStatus;
    if (data.courierName !== undefined) patch.courierName = data.courierName?.trim() || null;
    if (data.trackingNumber !== undefined) patch.trackingNumber = data.trackingNumber?.trim() || null;
    if (data.estimatedDelivery !== undefined)
      patch.estimatedDelivery = data.estimatedDelivery?.trim() || null;
    if (data.shipmentNotes !== undefined) patch.shipmentNotes = data.shipmentNotes?.trim() || null;

    const [updated] = await db.update(orders).set(patch).where(eq(orders.id, id)).returning();
    if (!updated) return null;
    const [hydrated] = await hydrateOrders([updated]);
    return hydrated;
  } catch (error) {
    console.error('Database query failed (updateAdminOrder):', error);
    throw new Error('Failed to update order status.', { cause: error });
  }
}

export async function getPaymentGatewaySettings() {
  try {
    await ensureDatabaseSeeded();
    const rows = await db
      .select()
      .from(paymentGatewaySettings)
      .orderBy(asc(paymentGatewaySettings.id))
      .limit(1);
    if (rows.length > 0) return rows[0];

    const [created] = await db
      .insert(paymentGatewaySettings)
      .values({
        razorpayEnabled: true,
        codEnabled: true,
        modePreference: 'auto',
        displayName: 'MH Motor Necessities',
        themeColor: '#0B1F3A',
        channels: { upi: true, card: true, netbanking: true, wallet: true },
        gstRatePercent: 18,
        freeShippingThresholdInr: 10000,
        standardShippingInr: 250,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Database query failed (getPaymentGatewaySettings):', error);
    throw new Error('Unable to load Razorpay gateway settings.', { cause: error });
  }
}

export async function updatePaymentGatewaySettings(data: {
  razorpayEnabled: boolean;
  codEnabled: boolean;
  modePreference: 'auto' | 'sandbox_test';
  displayName: string;
  themeColor: string;
  channels: { upi: boolean; card: boolean; netbanking: boolean; wallet: boolean };
  gstRatePercent: number;
  freeShippingThresholdInr: number;
  standardShippingInr: number;
}) {
  try {
    const existing = await getPaymentGatewaySettings();
    const [updated] = await db
      .update(paymentGatewaySettings)
      .set({
        razorpayEnabled: data.razorpayEnabled,
        codEnabled: data.codEnabled,
        modePreference: data.modePreference,
        displayName: data.displayName.trim(),
        themeColor: data.themeColor.trim(),
        channels: data.channels,
        gstRatePercent: data.gstRatePercent,
        freeShippingThresholdInr: data.freeShippingThresholdInr,
        standardShippingInr: data.standardShippingInr,
        updatedAt: new Date(),
      })
      .where(eq(paymentGatewaySettings.id, existing.id))
      .returning();
    return updated;
  } catch (error) {
    console.error('Database query failed (updatePaymentGatewaySettings):', error);
    throw new Error('Unable to save Razorpay gateway settings.', { cause: error });
  }
}

export async function getAdminPaymentTransactions() {
  try {
    await ensureDatabaseSeeded();
    const rows = await db
      .select({
        id: payments.id,
        orderId: payments.orderId,
        orderNumber: orders.orderNumber,
        customerName: orders.customerName,
        customerEmail: orders.email,
        gateway: payments.gateway,
        gatewayOrderId: payments.gatewayOrderId,
        gatewayPaymentId: payments.gatewayPaymentId,
        paymentChannel: payments.paymentChannel,
        amountInr: payments.amountInr,
        currency: payments.currency,
        status: payments.status,
        verifiedAt: payments.verifiedAt,
        createdAt: payments.createdAt,
      })
      .from(payments)
      .innerJoin(orders, eq(payments.orderId, orders.id))
      .orderBy(desc(payments.createdAt))
      .limit(100);

    let totalRazorpayCapturedInr = 0;
    let capturedCount = 0;
    let pendingOrFailedCount = 0;
    let codTotalInr = 0;

    for (const row of rows) {
      if (row.gateway === 'cod') {
        codTotalInr += row.amountInr;
      } else if (row.status === 'captured') {
        totalRazorpayCapturedInr += row.amountInr;
        capturedCount += 1;
      } else {
        pendingOrFailedCount += 1;
      }
    }

    return {
      summary: {
        totalRazorpayCapturedInr,
        capturedCount,
        pendingOrFailedCount,
        codTotalInr,
      },
      transactions: rows,
    };
  } catch (error) {
    console.error('Database query failed (getAdminPaymentTransactions):', error);
    throw new Error('Unable to load Razorpay transactions.', { cause: error });
  }
}

