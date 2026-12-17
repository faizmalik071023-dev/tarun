import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  administrators,
  categories,
  orderItems,
  orders,
  paymentGatewaySettings,
  payments,
  productImages,
  products,
  vehicleCompatibility,
  websiteSettings,
} from './schema.ts';

export const OFFICIAL_LOGO_URL = '/assets/aistudio/Screenshot_2026-11-26_122330_d083c71a.png';

const IMG_HERO = '/src/assets/images/hero_automotive_ac_1795845302451.jpg';
const IMG_COMPRESSOR = '/src/assets/images/part_ac_compressor_1795845303354.jpg';
const IMG_CONDENSER = '/src/assets/images/part_ac_condenser_1795845304190.jpg';
const IMG_EVAPORATOR = '/src/assets/images/part_evaporator_coil_1795845304983.jpg';
const IMG_BLOWER = '/src/assets/images/part_blower_motor_1795845309502.jpg';
const IMG_VALVES = '/src/assets/images/part_valves_clutches_1795845305767.jpg';

const INITIAL_CATEGORIES = [
  {
    name: 'Car AC Compressors',
    slug: 'car-ac-compressors',
    description: 'Rotary, scroll, and variable-displacement automotive air conditioning compressors engineered for passenger cars and commercial fleets.',
    imageUrl: IMG_COMPRESSOR,
    displayOrder: 1,
    isFeatured: true,
  },
  {
    name: 'AC Condensers',
    slug: 'ac-condensers',
    description: 'High-efficiency aluminum parallel-flow and multi-flow condensers built for high ambient heat dissipation across Indian driving conditions.',
    imageUrl: IMG_CONDENSER,
    displayOrder: 2,
    isFeatured: true,
  },
  {
    name: 'AC Evaporators',
    slug: 'ac-evaporators',
    description: 'Precision-brazed cabin evaporator assemblies designed for rapid thermal exchange and corrosion-resistant longevity.',
    imageUrl: IMG_EVAPORATOR,
    displayOrder: 3,
    isFeatured: true,
  },
  {
    name: 'Cooling Coils',
    slug: 'cooling-coils',
    description: 'Replacement aluminum laminated and serpentine cooling coils for front and rear HVAC cabin units.',
    imageUrl: IMG_EVAPORATOR,
    displayOrder: 4,
    isFeatured: true,
  },
  {
    name: 'Blower Motors',
    slug: 'blower-motors',
    description: 'Balanced 12V cabin blower motor assemblies and impeller wheels for quiet, high-CFM airflow delivery.',
    imageUrl: IMG_BLOWER,
    displayOrder: 5,
    isFeatured: true,
  },
  {
    name: 'Expansion Valves',
    slug: 'expansion-valves',
    description: 'Block-type and externally equalized thermal expansion valves (TXV) regulating R134a and R1234yf refrigerant flow.',
    imageUrl: IMG_VALVES,
    displayOrder: 6,
    isFeatured: true,
  },
  {
    name: 'Filters and Driers',
    slug: 'filters-and-driers',
    description: 'Receiver driers, desiccant bags, and cabin micro-filters that protect AC circuits from moisture and particulate contamination.',
    imageUrl: IMG_VALVES,
    displayOrder: 7,
    isFeatured: false,
  },
  {
    name: 'Magnetic Clutches',
    slug: 'magnetic-clutches',
    description: 'Electromagnetic clutch assemblies, pulleys, bearings, and field coils for dependable compressor engagement.',
    imageUrl: IMG_COMPRESSOR,
    displayOrder: 8,
    isFeatured: false,
  },
  {
    name: 'AC Pipes and Hoses',
    slug: 'ac-pipes-and-hoses',
    description: 'High-pressure discharge lines, suction hoses, barrier hose assemblies, and aluminum crimp fittings.',
    imageUrl: IMG_HERO,
    displayOrder: 9,
    isFeatured: false,
  },
  {
    name: 'Pressure Sensors',
    slug: 'pressure-sensors',
    description: 'Binary, trinary, and linear AC refrigerant pressure switches and transducers for ECU-controlled HVAC protection.',
    imageUrl: IMG_VALVES,
    displayOrder: 10,
    isFeatured: false,
  },
  {
    name: 'Other Automotive AC Components',
    slug: 'other-automotive-ac-components',
    description: 'Condenser fan assemblies, O-ring seal kits, thermistor sensors, control valves, and workshop service fittings.',
    imageUrl: IMG_HERO,
    displayOrder: 11,
    isFeatured: false,
  },
];

interface SampleProductSeed {
  categorySlug: string;
  name: string;
  slug: string;
  sku: string;
  brand: string;
  shortDescription: string;
  description: string;
  specifications: Record<string, string>;
  unitPriceInr: number;
  availability: 'in_stock' | 'on_order' | 'out_of_stock';
  isPopular: boolean;
  imageUrl: string;
  altText: string;
  compatibilities: Array<{
    make: string;
    model: string;
    yearRange: string;
    engineOrVariant: string;
    notes: string;
  }>;
}

const SAMPLE_PRODUCTS: SampleProductSeed[] = [
  {
    categorySlug: 'car-ac-compressors',
    name: 'Sample 5-Groove Rotary Car AC Compressor Assembly',
    slug: 'sample-5-groove-rotary-ac-compressor',
    sku: 'SAMPLE-CMP-101',
    brand: 'Sample OEM-Grade Series',
    shortDescription: 'Clearly labelled sample compressor listing demonstrating technical specs and multi-vehicle fitment layout.',
    description: 'Sample catalogue entry for a 12V rotary automotive AC compressor with integrated 5-PK electromagnetic clutch pulley. All specifications, SKU references, and vehicle compatibility entries are clearly marked sample data until verified inventory is uploaded via the Admin Dashboard.',
    specifications: {
      'Data Notice': 'Sample Listing (Pending Verified Inventory)',
      'Operating Voltage': '12V DC (Sample)',
      'Pulley Grooves': '5-PK Multi-Ribbed (Sample)',
      'Refrigerant Type': 'R134a Compatible (Sample)',
      'Lubricant Type': 'PAG 46 Pre-Filled Spec (Sample)',
      'Mounting Type': 'Direct Bolt-On Ear Mount (Sample)',
    },
    unitPriceInr: 8450,
    availability: 'in_stock',
    isPopular: true,
    imageUrl: IMG_COMPRESSOR,
    altText: 'Sample aluminum car AC compressor with multi-ribbed clutch pulley',
    compatibilities: [
      { make: 'Maruti Suzuki (Sample)', model: 'Swift / Dzire', yearRange: '2018–2024', engineOrVariant: '1.2L Petrol (Sample)', notes: 'Verify bracket & clutch connector before ordering' },
      { make: 'Maruti Suzuki (Sample)', model: 'Baleno', yearRange: '2017–2023', engineOrVariant: '1.2L K-Series (Sample)', notes: 'Sample fitment reference only' },
    ],
  },
  {
    categorySlug: 'car-ac-compressors',
    name: 'Sample Variable Displacement Swash-Plate Compressor',
    slug: 'sample-variable-displacement-compressor',
    sku: 'SAMPLE-CMP-204',
    brand: 'Sample Thermal Line',
    shortDescription: 'Sample high-capacity compressor unit with electronic control valve for mid-size SUVs and sedans.',
    description: 'Representative sample listing for a variable-displacement swash-plate AC compressor designed for heavy-duty Indian summer cooling loads. Replace with verified brand, part number, and OEM cross-references in the Admin Dashboard.',
    specifications: {
      'Data Notice': 'Sample Listing (Pending Verified Inventory)',
      'Operating Voltage': '12V DC (Sample)',
      'Pulley Grooves': '6-PK Clutchless / ECV (Sample)',
      'Refrigerant Type': 'R134a (Sample)',
      'Housing Material': 'Die-Cast Aluminum Alloy (Sample)',
    },
    unitPriceInr: 11900,
    availability: 'in_stock',
    isPopular: true,
    imageUrl: IMG_COMPRESSOR,
    altText: 'Sample variable displacement automotive AC compressor assembly',
    compatibilities: [
      { make: 'Hyundai (Sample)', model: 'Creta', yearRange: '2016–2023', engineOrVariant: '1.5L / 1.6L (Sample)', notes: 'Confirm pulley diameter via WhatsApp' },
      { make: 'Kia (Sample)', model: 'Seltos', yearRange: '2019–2024', engineOrVariant: '1.5L Petrol/Diesel (Sample)', notes: 'Sample fitment reference only' },
    ],
  },
  {
    categorySlug: 'ac-condensers',
    name: 'Sample Parallel-Flow Aluminum AC Condenser with Sub-Cooler',
    slug: 'sample-parallel-flow-ac-condenser',
    sku: 'SAMPLE-CND-301',
    brand: 'Sample OEM-Grade Series',
    shortDescription: 'Sample micro-channel brazed aluminum condenser featuring integrated receiver drier bottle.',
    description: 'Sample product record illustrating an automotive parallel-flow AC condenser core with side-mounted receiver drier canister and block fittings. Designed for demonstration until verified catalogue records are entered.',
    specifications: {
      'Data Notice': 'Sample Listing (Pending Verified Inventory)',
      'Core Construction': 'Brazed Parallel-Flow Aluminum (Sample)',
      'Integrated Drier': 'Yes — Side-Mounted Canister (Sample)',
      'Core Thickness': '16 mm (Sample)',
      'Pressure Test Rating': 'Nitrogen Leak Tested (Sample)',
    },
    unitPriceInr: 4250,
    availability: 'in_stock',
    isPopular: true,
    imageUrl: IMG_CONDENSER,
    altText: 'Sample aluminum parallel-flow car AC condenser with integrated receiver bottle',
    compatibilities: [
      { make: 'Toyota (Sample)', model: 'Innova Crysta', yearRange: '2016–2023', engineOrVariant: '2.4L Diesel / 2.7L Petrol (Sample)', notes: 'Verify block fitting orientation' },
      { make: 'Toyota (Sample)', model: 'Fortuner', yearRange: '2017–2023', engineOrVariant: '2.8L Diesel (Sample)', notes: 'Sample fitment reference only' },
    ],
  },
  {
    categorySlug: 'ac-evaporators',
    name: 'Sample Laminated Plate-Fin AC Evaporator Unit',
    slug: 'sample-laminated-ac-evaporator',
    sku: 'SAMPLE-EVP-401',
    brand: 'Sample Thermal Line',
    shortDescription: 'Sample compact cabin evaporator core engineered for rapid cabin pull-down cooling.',
    description: 'Sample automotive AC evaporator listing showcasing dual aluminum inlet/outlet pipes and high-density louvered fins. Update with verified OEM part codes and dimensions from the Admin Console.',
    specifications: {
      'Data Notice': 'Sample Listing (Pending Verified Inventory)',
      'Core Type': 'Laminated Plate-Fin Aluminum (Sample)',
      'Surface Finish': 'Hydrophilic Anti-Corrosion Coat (Sample)',
      'Connection Type': 'Block Valve O-Ring Interface (Sample)',
    },
    unitPriceInr: 3600,
    availability: 'in_stock',
    isPopular: true,
    imageUrl: IMG_EVAPORATOR,
    altText: 'Sample laminated aluminum car AC evaporator core',
    compatibilities: [
      { make: 'Honda (Sample)', model: 'City', yearRange: '2014–2023', engineOrVariant: '1.5L i-VTEC / i-DTEC (Sample)', notes: 'Confirm pipe angle before dispatch' },
      { make: 'Honda (Sample)', model: 'Amaze', yearRange: '2018–2024', engineOrVariant: '1.2L Petrol (Sample)', notes: 'Sample fitment reference only' },
    ],
  },
  {
    categorySlug: 'cooling-coils',
    name: 'Sample Serpentine Cabin AC Cooling Coil',
    slug: 'sample-serpentine-cooling-coil',
    sku: 'SAMPLE-CLC-501',
    brand: 'Sample Aftermarket Pro',
    shortDescription: 'Sample heavy-duty front cabin cooling coil built for compact SUVs and commercial passenger vehicles.',
    description: 'Sample cooling coil entry demonstrating technical attribute structure and vehicle model searchability. Replace with verified dimensions and pricing/availability notes in the Admin Dashboard.',
    specifications: {
      'Data Notice': 'Sample Listing (Pending Verified Inventory)',
      'Material': '3003 Grade Aluminum Alloy (Sample)',
      'Core Depth': '38 mm (Sample)',
      'Fitting Style': 'Flare / O-Ring Union (Sample)',
    },
    unitPriceInr: 3250,
    availability: 'in_stock',
    isPopular: false,
    imageUrl: IMG_EVAPORATOR,
    altText: 'Sample aluminum car AC cooling coil assembly',
    compatibilities: [
      { make: 'Tata (Sample)', model: 'Nexon', yearRange: '2018–2024', engineOrVariant: '1.2L Turbo / 1.5L Diesel (Sample)', notes: 'Sample fitment reference only' },
      { make: 'Mahindra (Sample)', model: 'Scorpio-N / XUV300', yearRange: '2019–2024', engineOrVariant: 'Diesel & Petrol (Sample)', notes: 'Confirm HVAC housing revision' },
    ],
  },
  {
    categorySlug: 'blower-motors',
    name: 'Sample 12V Cabin AC Blower Motor with Impeller Wheel',
    slug: 'sample-12v-cabin-blower-motor',
    sku: 'SAMPLE-BLW-601',
    brand: 'Sample OEM-Grade Series',
    shortDescription: 'Sample dynamically balanced cabin blower fan and sealed DC motor assembly.',
    description: 'Sample cabin blower motor assembly with composite squirrel-cage fan wheel and 2-pin OE-style harness connector. Clearly labelled as sample catalogue data pending verified stock upload.',
    specifications: {
      'Data Notice': 'Sample Listing (Pending Verified Inventory)',
      'Voltage': '12V DC (Sample)',
      'Connector Type': '2-Pin Sealed Socket (Sample)',
      'Rotation Direction': 'Clockwise / Counter-Clockwise Variants (Sample)',
      'Wheel Material': 'Balanced ABS Composite (Sample)',
    },
    unitPriceInr: 2850,
    availability: 'in_stock',
    isPopular: true,
    imageUrl: IMG_BLOWER,
    altText: 'Sample car cabin AC blower motor with black squirrel-cage impeller wheel',
    compatibilities: [
      { make: 'Hyundai (Sample)', model: 'i20 / Grand i10', yearRange: '2015–2023', engineOrVariant: 'All Variants (Sample)', notes: 'Verify connector pin orientation' },
      { make: 'Maruti Suzuki (Sample)', model: 'Ertiga / Brezza', yearRange: '2018–2024', engineOrVariant: '1.5L K15B/K15C (Sample)', notes: 'Sample fitment reference only' },
    ],
  },
  {
    categorySlug: 'expansion-valves',
    name: 'Sample Block-Type Thermal Expansion Valve (TXV)',
    slug: 'sample-block-thermal-expansion-valve',
    sku: 'SAMPLE-TXV-701',
    brand: 'Sample Precision HVAC',
    shortDescription: 'Sample machined aluminum block expansion valve for accurate superheat refrigerant metering.',
    description: 'Sample listing for a block-style automotive thermal expansion valve suitable for R134a HVAC loops. Replace with verified tonnage, port sizing, and OEM part numbers in the Admin Dashboard.',
    specifications: {
      'Data Notice': 'Sample Listing (Pending Verified Inventory)',
      'Valve Style': '2-Bolt Aluminum Block TXV (Sample)',
      'Nominal Capacity': '1.5 – 2.0 Ton (Sample)',
      'Refrigerant': 'R134a (Sample)',
      'Body Material': 'Machined Billet Aluminum (Sample)',
    },
    unitPriceInr: 1450,
    availability: 'in_stock',
    isPopular: true,
    imageUrl: IMG_VALVES,
    altText: 'Sample machined aluminum car AC block expansion valve',
    compatibilities: [
      { make: 'Maruti Suzuki (Sample)', model: 'WagonR / Celerio', yearRange: '2016–2024', engineOrVariant: '1.0L / 1.2L (Sample)', notes: 'Verify port O-ring diameters' },
      { make: 'Volkswagen (Sample)', model: 'Polo / Vento', yearRange: '2014–2022', engineOrVariant: 'MPI / TSI / TDI (Sample)', notes: 'Sample fitment reference only' },
    ],
  },
  {
    categorySlug: 'filters-and-driers',
    name: 'Sample Stainless Receiver Drier & Desiccant Cartridge',
    slug: 'sample-receiver-drier-cartridge',
    sku: 'SAMPLE-FDR-801',
    brand: 'Sample Precision HVAC',
    shortDescription: 'Sample inline moisture-absorbing receiver drier engineered to protect compressors after service.',
    description: 'Sample receiver drier listing featuring molecular sieve desiccant core and brazed steel/aluminum ports. Clearly marked as placeholder inventory until verified data is uploaded.',
    specifications: {
      'Data Notice': 'Sample Listing (Pending Verified Inventory)',
      'Desiccant Media': 'XH-7 / XH-9 Molecular Sieve (Sample)',
      'Port Connection': 'Male O-Ring / Pad Mount (Sample)',
      'Filtration': 'Integrated Fine Mesh Strainer (Sample)',
    },
    unitPriceInr: 980,
    availability: 'in_stock',
    isPopular: false,
    imageUrl: IMG_VALVES,
    altText: 'Sample automotive AC receiver drier cylinder and filter component',
    compatibilities: [
      { make: 'Mahindra (Sample)', model: 'Bolero / Scorpio', yearRange: '2015–2024', engineOrVariant: 'mHawk / m2DiCR (Sample)', notes: 'Sample fitment reference only' },
    ],
  },
  {
    categorySlug: 'magnetic-clutches',
    name: 'Sample Electromagnetic Compressor Clutch & Field Coil Kit',
    slug: 'sample-magnetic-clutch-kit',
    sku: 'SAMPLE-MCL-901',
    brand: 'Sample OEM-Grade Series',
    shortDescription: 'Sample 3-piece compressor clutch hub, pulley bearing, and 12V copper-wound field coil assembly.',
    description: 'Sample magnetic clutch repair kit designed to restore compressor engagement without replacing the complete compressor housing. Replace with verified pulley diameter and bearing specifications via Admin.',
    specifications: {
      'Data Notice': 'Sample Listing (Pending Verified Inventory)',
      'Coil Voltage': '12V DC (Sample)',
      'Pulley Profile': '6-PK / 115 mm Outer Diameter (Sample)',
      'Kit Contents': 'Hub Plate, Pulley w/ Bearing, Field Coil (Sample)',
    },
    unitPriceInr: 3400,
    availability: 'on_order',
    isPopular: false,
    imageUrl: IMG_COMPRESSOR,
    altText: 'Sample car AC compressor electromagnetic clutch assembly',
    compatibilities: [
      { make: 'Skoda (Sample)', model: 'Rapid / Octavia', yearRange: '2015–2022', engineOrVariant: 'TDI / TSI (Sample)', notes: 'Check compressor body code before ordering' },
    ],
  },
  {
    categorySlug: 'ac-pipes-and-hoses',
    name: 'Sample High-Pressure Discharge & Suction AC Hose Assembly',
    slug: 'sample-ac-discharge-suction-hose',
    sku: 'SAMPLE-HPS-1001',
    brand: 'Sample Aftermarket Pro',
    shortDescription: 'Sample multi-layer reduced-barrier refrigerant hose with crimped aluminum fittings and service port.',
    description: 'Sample AC pipe and hose assembly listing demonstrating barrier-hose construction for low refrigerant permeation and high burst pressure tolerance.',
    specifications: {
      'Data Notice': 'Sample Listing (Pending Verified Inventory)',
      'Hose Standard': 'SAE J2064 Barrier Hose Spec (Sample)',
      'Fittings': 'Crimped Aluminum Alloy w/ Charge Port (Sample)',
      'Operating Temp': '-30°C to +125°C (Sample)',
    },
    unitPriceInr: 2200,
    availability: 'on_order',
    isPopular: false,
    imageUrl: IMG_HERO,
    altText: 'Sample automotive AC refrigerant pipes and braided barrier hoses',
    compatibilities: [
      { make: 'Tata (Sample)', model: 'Tiago / Altroz', yearRange: '2017–2024', engineOrVariant: '1.2L Revotron (Sample)', notes: 'Confirm routing bends with sample photo' },
    ],
  },
  {
    categorySlug: 'pressure-sensors',
    name: 'Sample 3-Pin Linear AC Refrigerant Pressure Sensor Switch',
    slug: 'sample-ac-pressure-sensor-switch',
    sku: 'SAMPLE-PRS-1101',
    brand: 'Sample Precision HVAC',
    shortDescription: 'Sample brass-threaded 3-pin AC pressure transducer for ECU fan staging and compressor safety cut-off.',
    description: 'Sample high/low pressure sensor switch listing for modern electronically controlled automotive HVAC circuits. Update with verified pinout and thread pitch in Admin.',
    specifications: {
      'Data Notice': 'Sample Listing (Pending Verified Inventory)',
      'Connector': '3-Pin Waterproof Automotive Socket (Sample)',
      'Body Material': 'Machined Brass & Glass-Filled Nylon (Sample)',
      'Function': 'High/Low Cut-Out & Cooling Fan Staging (Sample)',
    },
    unitPriceInr: 1150,
    availability: 'in_stock',
    isPopular: false,
    imageUrl: IMG_VALVES,
    altText: 'Sample brass automotive AC refrigerant pressure sensor switch',
    compatibilities: [
      { make: 'Hyundai (Sample)', model: 'Verna / Venue', yearRange: '2018–2024', engineOrVariant: 'Petrol & Diesel (Sample)', notes: 'Verify connector keyway prior to dispatch' },
      { make: 'Maruti Suzuki (Sample)', model: 'Ciaz / S-Cross', yearRange: '2016–2023', engineOrVariant: '1.5L Smart Hybrid (Sample)', notes: 'Sample fitment reference only' },
    ],
  },
  {
    categorySlug: 'other-automotive-ac-components',
    name: 'Sample HNBR Automotive AC O-Ring & Service Valve Core Kit',
    slug: 'sample-hnbr-oring-service-kit',
    sku: 'SAMPLE-OTH-1201',
    brand: 'Sample Workshop Essentials',
    shortDescription: 'Sample workshop service kit containing R134a-resistant HNBR O-rings and Schrader service valve cores.',
    description: 'Sample workshop consumables and accessory kit under Other Automotive AC Components. Replace with actual verified accessory bundles via the Admin Console.',
    specifications: {
      'Data Notice': 'Sample Listing (Pending Verified Inventory)',
      'Elastomer Grade': 'Green HNBR (R134a / PAG Safe) (Sample)',
      'Application': 'Workshops, AC Mechanics & Distributors (Sample)',
      'Packaging': 'Assorted Compartmentalized Box (Sample)',
    },
    unitPriceInr: 850,
    availability: 'in_stock',
    isPopular: false,
    imageUrl: IMG_HERO,
    altText: 'Sample automotive AC workshop components and service fittings',
    compatibilities: [
      { make: 'Universal Workshop (Sample)', model: 'Multi-Brand Passenger Vehicles', yearRange: '2010–2025', engineOrVariant: 'R134a AC Systems (Sample)', notes: 'Confirm fitting sizes per vehicle' },
    ],
  },
];

let seedPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  // 1. Seed Website Settings singleton if missing, or backfill official logo if empty
  const existingSettings = await db
    .select({ id: websiteSettings.id, logoUrl: websiteSettings.logoUrl })
    .from(websiteSettings)
    .limit(1);
  if (existingSettings.length === 0) {
    await db.insert(websiteSettings).values({
      businessName: 'MH Motor Necessities',
      tagline: 'Car Air Conditioning Spare Parts Specialists',
      logoUrl: OFFICIAL_LOGO_URL,
      address: '[Verified Business Address Pending — Kashmere Gate Automotive Market Region, Delhi]',
      city: 'New Delhi, India',
      phone: '+91-00000-00000',
      whatsappNumber: '910000000000',
      email: 'enquiries@mhmotornecessities.example',
      operatingHours: 'Mon–Sat: 10:00 AM – 7:00 PM IST (Sample Hours — Update in Admin)',
      mapLat: 28.6675,
      mapLng: 77.2282,
      isVerifiedDetails: false,
    });
  } else if (!existingSettings[0].logoUrl) {
    await db
      .update(websiteSettings)
      .set({ logoUrl: OFFICIAL_LOGO_URL, updatedAt: new Date() })
      .where(eq(websiteSettings.id, existingSettings[0].id));
  }

  // 1b. Seed Payment Gateway Settings singleton if missing
  const existingPaymentSettings = await db
    .select({ id: paymentGatewaySettings.id })
    .from(paymentGatewaySettings)
    .limit(1);
  if (existingPaymentSettings.length === 0) {
    await db.insert(paymentGatewaySettings).values({
      razorpayEnabled: true,
      codEnabled: true,
      modePreference: 'auto',
      displayName: 'MH Motor Necessities',
      themeColor: '#0B1F3A',
      channels: { upi: true, card: true, netbanking: true, wallet: true },
      gstRatePercent: 18,
      freeShippingThresholdInr: 10000,
      standardShippingInr: 250,
    });
  }

  // 2. Seed default workspace administrator email if empty
  const existingAdmins = await db.select({ id: administrators.id }).from(administrators).limit(1);
  if (existingAdmins.length === 0) {
    const defaultEmails = new Set<string>(['faiz41041@gmail.com']);
    for (const raw of (process.env.ADMIN_BOOTSTRAP_EMAILS || '').split(',')) {
      const cleaned = raw.trim().toLowerCase();
      if (cleaned) defaultEmails.add(cleaned);
    }
    for (const email of defaultEmails) {
      await db
        .insert(administrators)
        .values({ email, role: 'super_admin', isActive: true })
        .onConflictDoNothing({ target: administrators.email });
    }
  }

  // 3. Seed 11 Car AC Spare Parts Categories if empty
  const existingCategories = await db.select().from(categories);
  const categorySlugToId = new Map<string, number>();

  if (existingCategories.length === 0) {
    const inserted = await db.insert(categories).values(INITIAL_CATEGORIES).returning();
    for (const c of inserted) {
      categorySlugToId.set(c.slug, c.id);
    }
  } else {
    for (const c of existingCategories) {
      categorySlugToId.set(c.slug, c.id);
    }
  }

  // 4. Seed clearly labelled sample products if products table is empty
  const existingProducts = await db.select({ id: products.id }).from(products).limit(1);
  if (existingProducts.length === 0) {
    for (const item of SAMPLE_PRODUCTS) {
      const catId = categorySlugToId.get(item.categorySlug);
      if (!catId) continue;

      const [insertedProduct] = await db
        .insert(products)
        .values({
          categoryId: catId,
          name: item.name,
          slug: item.slug,
          sku: item.sku,
          brand: item.brand,
          shortDescription: item.shortDescription,
          description: item.description,
          specifications: item.specifications,
          unitPriceInr: item.unitPriceInr,
          availability: item.availability,
          isPopular: item.isPopular,
          isSampleData: true,
        })
        .returning();

      if (insertedProduct) {
        await db.insert(productImages).values({
          productId: insertedProduct.id,
          imageUrl: item.imageUrl,
          altText: item.altText,
          isPrimary: true,
          sortOrder: 0,
        });

        if (item.compatibilities.length > 0) {
          await db.insert(vehicleCompatibility).values(
            item.compatibilities.map((vc) => ({
              productId: insertedProduct.id,
              make: vc.make,
              model: vc.model,
              yearRange: vc.yearRange,
              engineOrVariant: vc.engineOrVariant,
              notes: vc.notes,
            }))
          );
        }
      }
    }
  } else {
    // Backfill sample INR pricing for already-seeded sample records that had default 0
    for (const item of SAMPLE_PRODUCTS) {
      await db
        .update(products)
        .set({ unitPriceInr: item.unitPriceInr })
        .where(eq(products.sku, item.sku));
    }
  }

  // 5. Seed 2 clearly labelled sample shipment orders if orders table is empty
  const existingOrders = await db.select({ id: orders.id }).from(orders).limit(1);
  if (existingOrders.length === 0) {
    const allSeededProducts = await db.select().from(products);
    const bySku = new Map(allSeededProducts.map((p) => [p.sku, p]));

    const comp = bySku.get('SAMPLE-CMP-101') || allSeededProducts[0];
    const cond = bySku.get('SAMPLE-CND-301') || allSeededProducts[1];
    const drier = bySku.get('SAMPLE-FLT-801') || allSeededProducts[2];

    if (comp && cond) {
      const subtotal1 = comp.unitPriceInr + cond.unitPriceInr;
      const gst1 = Math.round(subtotal1 * 0.18);
      const shipping1 = subtotal1 >= 10000 ? 0 : 250;
      const total1 = subtotal1 + gst1 + shipping1;

      const [sampleOrder1] = await db
        .insert(orders)
        .values({
          orderNumber: 'MH-ORD-SAMPLE-1042',
          customerName: 'Rajesh Sharma (Sample Workshop)',
          businessName: 'Sample Auto Cool Service Centre',
          gstin: '07AABCS1429B1Z5',
          mobileNumber: '+91 98110 00104',
          email: 'sample.workshop@mhmotor.demo',
          shippingAddress: 'Plot 14, Sample Auto Market, Okhla Industrial Area Phase II',
          city: 'New Delhi',
          state: 'Delhi',
          pincode: '110020',
          paymentMethod: 'razorpay',
          paymentStatus: 'paid',
          orderStatus: 'dispatched',
          gatewayMode: 'sandbox_test',
          subtotalInr: subtotal1,
          gstInr: gst1,
          shippingInr: shipping1,
          totalInr: total1,
          courierName: 'Blue Dart Surface Cargo',
          trackingNumber: 'BD784512904IN',
          estimatedDelivery: '2–3 Business Days',
          shipmentNotes:
            'Sample shipment dispatched from Kashmere Gate warehouse after pressure & fitment inspection. In transit to Okhla Hub.',
          updatedAt: new Date(),
        })
        .returning();

      if (sampleOrder1) {
        await db.insert(orderItems).values([
          {
            orderId: sampleOrder1.id,
            productId: comp.id,
            productNameSnapshot: comp.name,
            skuSnapshot: comp.sku,
            unitPriceInr: comp.unitPriceInr,
            quantity: 1,
            lineTotalInr: comp.unitPriceInr,
          },
          {
            orderId: sampleOrder1.id,
            productId: cond.id,
            productNameSnapshot: cond.name,
            skuSnapshot: cond.sku,
            unitPriceInr: cond.unitPriceInr,
            quantity: 1,
            lineTotalInr: cond.unitPriceInr,
          },
        ]);

        await db.insert(payments).values({
          orderId: sampleOrder1.id,
          gateway: 'sandbox',
          gatewayOrderId: 'order_sbx_sample1042',
          gatewayPaymentId: 'pay_sbx_sample1042',
          paymentChannel: 'upi',
          amountInr: total1,
          currency: 'INR',
          status: 'captured',
          verifiedAt: new Date(),
        });
      }
    }

    if (drier) {
      const qty2 = 3;
      const subtotal2 = drier.unitPriceInr * qty2;
      const gst2 = Math.round(subtotal2 * 0.18);
      const shipping2 = subtotal2 >= 10000 ? 0 : 250;
      const total2 = subtotal2 + gst2 + shipping2;

      const [sampleOrder2] = await db
        .insert(orders)
        .values({
          orderNumber: 'MH-ORD-SAMPLE-1043',
          customerName: 'Vikram Patel (Sample Dealer)',
          businessName: 'Sample Western HVAC Spares',
          gstin: '27AAACW3412M1Z2',
          mobileNumber: '+91 98200 00105',
          email: 'sample.dealer@mhmotor.demo',
          shippingAddress: 'Unit 8, Sample Motor Spare Complex, Andheri East',
          city: 'Mumbai',
          state: 'Maharashtra',
          pincode: '400069',
          paymentMethod: 'cod',
          paymentStatus: 'paid',
          orderStatus: 'delivered',
          gatewayMode: 'cod',
          subtotalInr: subtotal2,
          gstInr: gst2,
          shippingInr: shipping2,
          totalInr: total2,
          courierName: 'Delhivery Surface Express',
          trackingNumber: 'DLV992814503IN',
          estimatedDelivery: 'Delivered',
          shipmentNotes:
            'Sample spare parts consignment delivered and signed by workshop receiving desk.',
          updatedAt: new Date(),
        })
        .returning();

      if (sampleOrder2) {
        await db.insert(orderItems).values([
          {
            orderId: sampleOrder2.id,
            productId: drier.id,
            productNameSnapshot: drier.name,
            skuSnapshot: drier.sku,
            unitPriceInr: drier.unitPriceInr,
            quantity: qty2,
            lineTotalInr: subtotal2,
          },
        ]);

        await db.insert(payments).values({
          orderId: sampleOrder2.id,
          gateway: 'cod',
          gatewayOrderId: 'MH-ORD-SAMPLE-1043',
          gatewayPaymentId: null,
          paymentChannel: 'cod',
          amountInr: total2,
          currency: 'INR',
          status: 'captured',
          verifiedAt: new Date(),
        });
      }
    }
  }
}
