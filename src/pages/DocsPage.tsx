import React, { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useSettings } from '../context/SettingsContext.tsx';
import { useSeo } from '../hooks/useSeo.ts';

interface DocSection {
  id: string;
  number: string;
  title: string;
  content: React.ReactNode;
}

const DOC_SECTIONS: DocSection[] = [
  {
    id: 'proposal',
    number: '01',
    title: 'Project Proposal',
    content: (
      <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
        <p>
          <strong>Client:</strong> MH Motor Necessities (Automotive Air Conditioning Spare Parts,
          India)
        </p>
        <p>
          <strong>Objective:</strong> Design, build, and deploy a corporate automotive AC spare
          parts catalogue, vehicle compatibility lookup system, customer quotation/enquiry portal,
          and role-based Administrator Dashboard without online payment/checkout friction.
        </p>
        <h3 className="text-base font-bold text-[#0B1F3A] pt-2">Business Value &amp; Scope</h3>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Centralizes 11 specialized Car AC Spare Parts categories in a responsive digital catalogue.</li>
          <li>Accelerates workshop, dealer, distributor, and individual customer quotation workflows via online enquiry forms and WhatsApp deep links.</li>
          <li>Eliminates source-code dependency for business updates via a secure RBAC Administrator Console backed by Cloud SQL PostgreSQL.</li>
        </ul>
      </div>
    ),
  },
  {
    id: 'prd',
    number: '02',
    title: 'Product Requirements Document (PRD)',
    content: (
      <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
        <p>
          Defines user personas, functional scope, non-functional constraints, and business
          transparency requirements across public and administrative surfaces.
        </p>
        <h3 className="text-base font-bold text-[#0B1F3A] pt-2">Target Personas</h3>
        <ul className="list-disc pl-5 space-y-1">
          <li><strong>Automotive AC Mechanics &amp; Workshops:</strong> Fast mobile lookup by SKU or car model + direct WhatsApp fitment verification.</li>
          <li><strong>Dealers &amp; Distributors:</strong> Multi-item quotation requests with quantity and business details.</li>
          <li><strong>Individual Vehicle Owners:</strong> Browse AC components and request verified replacement quotes.</li>
          <li><strong>Administrators:</strong> Full catalogue CRUD, image uploads, enquiry status workflow, and live store settings.</li>
        </ul>
        <h3 className="text-base font-bold text-[#0B1F3A] pt-2">Explicit Non-Goals</h3>
        <p>
          Online checkout, payment gateways, automated shipping calculation, and invented real
          inventory figures are explicitly excluded. Seeded products remain visibly marked as{' '}
          <strong>Sample Data</strong> until replaced by verified inventory.
        </p>
      </div>
    ),
  },
  {
    id: 'srs',
    number: '03',
    title: 'Software Requirements Specification (SRS)',
    content: (
      <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
        <div className="overflow-x-auto border border-slate-200 rounded">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-[#0B1F3A]">
              <tr>
                <th className="py-2.5 px-3">ID</th>
                <th className="py-2.5 px-3">Requirement</th>
                <th className="py-2.5 px-3">Verification Criteria</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="py-2.5 px-3 font-mono">FR-01</td>
                <td className="py-2.5 px-3">11-Category AC Parts Catalogue &amp; Multi-Facet Search</td>
                <td className="py-2.5 px-3">Search by keyword/SKU/model; filter by category, make, brand, availability.</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-mono">FR-02</td>
                <td className="py-2.5 px-3">Individual Product Detail Pages</td>
                <td className="py-2.5 px-3">Displays gallery, SKU, specs table, compatibility matrix, related parts, quote &amp; WhatsApp CTAs.</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-mono">FR-03</td>
                <td className="py-2.5 px-3">Validated Multi-Item Enquiry &amp; Contact Forms</td>
                <td className="py-2.5 px-3">Zod server validation, PostgreSQL persistence, unique Reference ID confirmation.</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-mono">FR-04</td>
                <td className="py-2.5 px-3">RBAC Admin Dashboard</td>
                <td className="py-2.5 px-3">Firebase Auth ID token + server-side administrators check on all /api/admin/* endpoints.</td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-mono">NFR-01</td>
                <td className="py-2.5 px-3">Security &amp; SEO Compliance</td>
                <td className="py-2.5 px-3">Parameterized Drizzle ORM queries, safe image upload validation, dynamic XML sitemap &amp; JSON-LD.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    ),
  },
  {
    id: 'architecture',
    number: '04',
    title: 'System Architecture Document',
    content: (
      <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
        <p>
          Full-stack TypeScript monorepo serving a React 19 + Tailwind CSS v4 frontend alongside an
          Express REST API on port 3000, persisting relational data in Google Cloud SQL
          (PostgreSQL) via Drizzle ORM and authenticating administrators via Firebase Auth.
        </p>
        <pre className="p-4 rounded bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
{`┌──────────────────────────────────────────────────────────────────┐
│               Browser Client (React 19 + Tailwind v4)            │
│  Public Storefront (/ /about /products /enquiry /contact /docs)  │
│  Protected Admin Console (/admin -> Firebase Google Sign-In)     │
└───────────────────┬──────────────────────────┬───────────────────┘
                    │ Public REST / SEO        │ Bearer ID Token
                    ▼                          ▼
┌──────────────────────────────────────────────────────────────────┐
│                Express API Server (Node.js :3000)                │
│  • /api/settings, /api/categories, /api/products, /api/enquiries │
│  • /sitemap.xml, /robots.txt, /uploads/*                         │
│  • /api/admin/* (requireAuth + requireAdmin RBAC + Zod + Upload) │
└───────────────────────────────┬──────────────────────────────────┘
                                │ Parameterized Drizzle ORM (pg.Pool)
                                ▼
┌──────────────────────────────────────────────────────────────────┐
│            Google Cloud SQL — PostgreSQL (9 Tables)              │
└──────────────────────────────────────────────────────────────────┘`}
        </pre>
      </div>
    ),
  },
  {
    id: 'database',
    number: '05',
    title: 'Database Design Document',
    content: (
      <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
        <p>
          Nine normalized PostgreSQL tables enforce primary keys, unique constraints, and foreign
          key referential integrity:
        </p>
        <div className="overflow-x-auto border border-slate-200 rounded">
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-[#0B1F3A]">
              <tr>
                <th className="py-2.5 px-3">Table</th>
                <th className="py-2.5 px-3">Keys &amp; Constraints</th>
                <th className="py-2.5 px-3">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono text-xs">
              <tr><td className="py-2 px-3">users</td><td className="py-2 px-3">PK id, UNIQUE uid</td><td className="py-2 px-3 font-sans">Authenticated Firebase user records</td></tr>
              <tr><td className="py-2 px-3">administrators</td><td className="py-2 px-3">PK id, FK user_id, UNIQUE email</td><td className="py-2 px-3 font-sans">RBAC admin authorization allowlist &amp; roles</td></tr>
              <tr><td className="py-2 px-3">categories</td><td className="py-2 px-3">PK id, UNIQUE name &amp; slug</td><td className="py-2 px-3 font-sans">11 core Car AC spare parts categories</td></tr>
              <tr><td className="py-2 px-3">products</td><td className="py-2 px-3">PK id, FK category_id, UNIQUE sku &amp; slug</td><td className="py-2 px-3 font-sans">Catalogue items with JSONB technical specs</td></tr>
              <tr><td className="py-2 px-3">product_images</td><td className="py-2 px-3">PK id, FK product_id (CASCADE)</td><td className="py-2 px-3 font-sans">Product gallery images &amp; descriptive alt text</td></tr>
              <tr><td className="py-2 px-3">vehicle_compatibility</td><td className="py-2 px-3">PK id, FK product_id (CASCADE)</td><td className="py-2 px-3 font-sans">Make, model, year range, variant &amp; fitment notes</td></tr>
              <tr><td className="py-2 px-3">customer_enquiries</td><td className="py-2 px-3">PK id, UNIQUE reference_code</td><td className="py-2 px-3 font-sans">Customer quote &amp; contact submissions + workflow status</td></tr>
              <tr><td className="py-2 px-3">enquiry_items</td><td className="py-2 px-3">PK id, FK enquiry_id (CASCADE), FK product_id (SET NULL)</td><td className="py-2 px-3 font-sans">Itemized part snapshots &amp; requested quantities</td></tr>
              <tr><td className="py-2 px-3">website_settings</td><td className="py-2 px-3">PK id (singleton)</td><td className="py-2 px-3 font-sans">Live editable logo, address, WhatsApp, phone, hours &amp; coordinates</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    ),
  },
  {
    id: 'uiux',
    number: '06',
    title: 'UI/UX Design Specifications',
    content: (
      <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
        <ul className="list-disc pl-5 space-y-1.5">
          <li><strong>Palette (60-30-10):</strong> White / Cool Alabaster canvas (<code>#FFFFFF</code> / <code>#F8FAFC</code>), Deep Automotive Navy structural surfaces (<code>#0B1F3A</code>) &amp; Metallic Grey borders (<code>#E2E8F0</code>), Automotive Crimson Red primary CTAs (<code>#C8102E</code>), and WhatsApp Green (<code>#15803D</code>) strictly for WhatsApp links.</li>
          <li><strong>Typography (2+1 System):</strong> <code>Archivo</code> for authoritative display headings, <code>Plus Jakarta Sans</code> for technical body prose, and <code>JetBrains Mono</code> with tabular numerals for SKUs, quantities, and dashboard counters.</li>
          <li><strong>Accessibility &amp; Mobile-First:</strong> WCAG AA contrast ratios, visible crimson focus rings, 44px+ mobile touch targets, clean single-row 3-zone desktop top bar, and <code>prefers-reduced-motion</code> support.</li>
        </ul>
      </div>
    ),
  },
  {
    id: 'frontend',
    number: '07',
    title: 'Frontend Development Documentation',
    content: (
      <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
        <p>
          Built with React 19, TypeScript, React Router v7, Tailwind CSS v4, Lucide icons, and{' '}
          <code>@vis.gl/react-google-maps</code> for the Contact Us store map.
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li><strong>Contexts:</strong> <code>SettingsContext</code> synchronizes live store branding, contact details, and WhatsApp URL builders; <code>AuthContext</code> manages Firebase Google Sign-In with in-memory ID tokens (never persisted in <code>localStorage</code>).</li>
          <li><strong>Dynamic SEO Hook:</strong> <code>useSeo</code> updates page titles, meta descriptions, OpenGraph tags, canonical links, and Schema.org JSON-LD per route.</li>
          <li><strong>State Completeness:</strong> Skeleton loaders, empty-state filter recovery, inline form validation, and graceful image fallbacks across all views.</li>
        </ul>
      </div>
    ),
  },
  {
    id: 'backend',
    number: '08',
    title: 'Backend Development Documentation',
    content: (
      <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
        <p>
          Express 4 TypeScript server (<code>server.ts</code>) running Vite middleware in
          development and serving static production bundles in production on port 3000.
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li><strong>Connection Pooling:</strong> Lazy <code>pg.Pool</code> configured via the Object Method using platform-injected <code>SQL_HOST</code>, <code>SQL_USER</code>, <code>SQL_PASSWORD</code>, and <code>SQL_DB_NAME</code>.</li>
          <li><strong>Two-Layer Error Handling:</strong> Database queries translate and log internal errors before returning sanitized user-safe error messages.</li>
          <li><strong>Secure Uploads:</strong> <code>POST /api/admin/uploads</code> enforces MIME allowlist (JPEG/PNG/WebP), binary magic-byte inspection, 4 MB cap, random filenames, and confined directory boundary checks.</li>
        </ul>
      </div>
    ),
  },
  {
    id: 'api',
    number: '09',
    title: 'API Documentation',
    content: (
      <div className="overflow-x-auto border border-slate-200 rounded">
        <table className="w-full text-xs sm:text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-[#0B1F3A]">
            <tr>
              <th className="py-2.5 px-3">Method &amp; Endpoint</th>
              <th className="py-2.5 px-3">Access</th>
              <th className="py-2.5 px-3">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            <tr><td className="py-2 px-3 font-mono text-xs">GET /api/settings</td><td className="py-2 px-3">Public</td><td className="py-2 px-3">Fetch active business details &amp; map coordinates</td></tr>
            <tr><td className="py-2 px-3 font-mono text-xs">GET /api/categories</td><td className="py-2 px-3">Public</td><td className="py-2 px-3">List all AC categories with product counts</td></tr>
            <tr><td className="py-2 px-3 font-mono text-xs">GET /api/products</td><td className="py-2 px-3">Public</td><td className="py-2 px-3">Search &amp; filter catalogue + brand/make facets</td></tr>
            <tr><td className="py-2 px-3 font-mono text-xs">GET /api/products/:slug</td><td className="py-2 px-3">Public</td><td className="py-2 px-3">Product detail, specs, compatibility &amp; related items</td></tr>
            <tr><td className="py-2 px-3 font-mono text-xs">POST /api/enquiries</td><td className="py-2 px-3">Public</td><td className="py-2 px-3">Submit validated quotation or contact enquiry</td></tr>
            <tr><td className="py-2 px-3 font-mono text-xs">GET /sitemap.xml &amp; /robots.txt</td><td className="py-2 px-3">Public</td><td className="py-2 px-3">Dynamic SEO crawl directives &amp; URL inventory</td></tr>
            <tr><td className="py-2 px-3 font-mono text-xs">GET /api/admin/stats</td><td className="py-2 px-3">Admin RBAC</td><td className="py-2 px-3">Dashboard KPIs and recent customer enquiries</td></tr>
            <tr><td className="py-2 px-3 font-mono text-xs">POST/PUT/DELETE /api/admin/products</td><td className="py-2 px-3">Admin RBAC</td><td className="py-2 px-3">Create, update, and delete products &amp; fitment data</td></tr>
            <tr><td className="py-2 px-3 font-mono text-xs">POST/PUT/DELETE /api/admin/categories</td><td className="py-2 px-3">Admin RBAC</td><td className="py-2 px-3">Manage AC spare parts categories</td></tr>
            <tr><td className="py-2 px-3 font-mono text-xs">GET/PATCH /api/admin/enquiries</td><td className="py-2 px-3">Admin RBAC</td><td className="py-2 px-3">Review customer enquiries &amp; update workflow status</td></tr>
            <tr><td className="py-2 px-3 font-mono text-xs">PUT /api/admin/settings</td><td className="py-2 px-3">Admin RBAC</td><td className="py-2 px-3">Update live website details, logo &amp; coordinates</td></tr>
            <tr><td className="py-2 px-3 font-mono text-xs">POST /api/admin/uploads</td><td className="py-2 px-3">Admin RBAC</td><td className="py-2 px-3">Upload validated JPEG/PNG/WebP product or logo images</td></tr>
          </tbody>
        </table>
      </div>
    ),
  },
  {
    id: 'qa',
    number: '10',
    title: 'Testing & Quality Assurance Report',
    content: (
      <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
        <div className="overflow-x-auto border border-slate-200 rounded">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 font-semibold text-[#0B1F3A]">
              <tr>
                <th className="py-2.5 px-3">TC</th>
                <th className="py-2.5 px-3">Area Tested</th>
                <th className="py-2.5 px-3">Expected Result</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {[
                ['TC-01', 'Homepage Navigation', 'All 3-zone header links, mobile drawer, and hero CTAs navigate accurately.', 'Verified'],
                ['TC-02', 'Category Navigation', 'All 11 AC categories filter products and sync URL query params.', 'Verified'],
                ['TC-03', 'Product Search', 'Keyword matching across product name, SKU, brand, and vehicle models.', 'Verified'],
                ['TC-04', 'Multi-Facet Filtering', 'Vehicle make, brand, and availability filters combine and reset cleanly.', 'Verified'],
                ['TC-05', 'Product Detail Pages', 'Gallery, specs table, compatibility filter, related products & JSON-LD render.', 'Verified'],
                ['TC-06', 'Enquiry Form Submission', 'Validates phone/email, stores in PostgreSQL, returns Reference ID.', 'Verified'],
                ['TC-07', 'WhatsApp Integration', 'Deep links pre-fill SKU/part details using live website_settings number.', 'Verified'],
                ['TC-08', 'Admin Login & RBAC', 'Unauthenticated /api/admin/* returns 401; Google Sign-In validates admin table.', 'Verified'],
                ['TC-09', 'Product CRUD', 'Admin creates, edits specs/compatibility, and deletes products seamlessly.', 'Verified'],
                ['TC-10', 'Secure Image Upload', 'Rejects non-images/oversized files; saves valid JPEG/PNG/WebP under /uploads.', 'Verified'],
                ['TC-11', 'Mobile Responsiveness', 'Responsive grids and mobile slide drawer render without horizontal overflow.', 'Verified'],
                ['TC-12', 'Security Hardening', 'Parameterized Drizzle queries, safe React bindings, server-side secret isolation.', 'Verified'],
                ['TC-13', 'Performance & SEO', 'Static asset caching, lazy images, /sitemap.xml & /robots.txt active.', 'Verified'],
              ].map(([id, area, exp, status]) => (
                <tr key={id}>
                  <td className="py-2 px-3 font-mono">{id}</td>
                  <td className="py-2 px-3 font-medium text-[#0B1F3A]">{area}</td>
                  <td className="py-2 px-3">{exp}</td>
                  <td className="py-2 px-3 font-semibold text-emerald-700">{status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    ),
  },
  {
    id: 'deployment',
    number: '11',
    title: 'Deployment Guide',
    content: (
      <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
        <h3 className="text-base font-bold text-[#0B1F3A]">Option A: Hostinger Node.js Web App / Cloud Hosting (Full Stack)</h3>
        <ol className="list-decimal pl-5 space-y-1.5">
          <li>Install dependencies: <code>npm install</code>.</li>
          <li>Configure environment variables in Hostinger hPanel (see <code>.env.example</code>): set <code>DATABASE_URL</code> (or <code>SQL_HOST</code>, <code>SQL_DB_NAME</code>, <code>SQL_USER</code>, <code>SQL_PASSWORD</code>), <code>APP_URL</code>, <code>VITE_GOOGLE_MAPS_API_KEY</code>, <code>RAZORPAY_KEY_ID</code>, and <code>RAZORPAY_KEY_SECRET</code>.</li>
          <li>Push schema to PostgreSQL: <code>npx drizzle-kit push --config=src/db/drizzle.config.ts</code>.</li>
          <li>Build frontend &amp; bundled Node server: <code>npm run build:hostinger</code> (creates <code>dist/</code> and <code>dist/server.mjs</code> compatible with Node 20+).</li>
          <li>Start production server: <code>npm run start:hostinger</code> (or <code>NODE_ENV=production node server.ts</code> on Node 22+ or PM2 via <code>ecosystem.config.cjs</code>).</li>
        </ol>
        <h3 className="text-base font-bold text-[#0B1F3A] pt-2">Option B: Hostinger Shared Hosting (<code>public_html</code> Static Upload)</h3>
        <ol className="list-decimal pl-5 space-y-1.5">
          <li>Run <code>npm run build</code> locally and upload everything inside <code>dist/</code> (including <code>.htaccess</code> and <code>mh-motor-necessities-data.json</code>) to <code>public_html/</code>.</li>
          <li>Apache SPA routing via <code>public/.htaccess</code> ensures refreshes on <code>/products</code>, <code>/track-order</code>, and <code>/about</code> work cleanly, while public catalogue pages automatically fall back to <code>mh-motor-necessities-data.json</code>.</li>
          <li>Note: Live PostgreSQL writes (enquiries, Razorpay checkout, live order updates, Admin CRUD) require Option A (Node.js Hosting or VPS).</li>
        </ol>
        <h3 className="text-base font-bold text-[#0B1F3A] pt-2">Post-Launch Checklist</h3>
        <ul className="list-disc pl-5 space-y-1">
          <li>Sign in to <code>/admin</code> and verify the official MH Motor Necessities logo &amp; address/phone/WhatsApp details.</li>
          <li>Replace sample product records with verified inventory, OEM numbers, and compatibility tables.</li>
          <li>Add your Hostinger domain to Firebase Auth Authorized Domains and Google Maps HTTP Referrer restrictions.</li>
          <li>Submit <code>/sitemap.xml</code> in Google Search Console.</li>
        </ul>
      </div>
    ),
  },
  {
    id: 'report',
    number: '12',
    title: 'Final Project Report',
    content: (
      <div className="space-y-4 text-sm text-slate-700 leading-relaxed">
        <p>
          All 12 lifecycle phases — from Requirement Analysis, PRD, SRS, System Architecture,
          Relational Database Design, Corporate UI/UX, Full-Stack Frontend/Backend Development,
          Cloud SQL &amp; Google Maps Integration, RBAC Admin Dashboard, SEO Optimization, QA
          Verification, and Technical Documentation — have been delivered in a unified production
          codebase.
        </p>
        <p>
          <strong>Zero Fabricated Business Data Compliance:</strong> All seeded products are
          explicitly marked <code>Sample Data</code>, and all business contact fields remain flagged
          as pending verification until MH Motor Necessities enters official company records via{' '}
          <code>/admin</code>.
        </p>
      </div>
    ),
  },
];

export const DocsPage: React.FC = () => {
  const { settings } = useSettings();
  const [activeId, setActiveId] = useState(DOC_SECTIONS[0].id);

  useSeo({
    title: `Technical Documentation & PRD | ${settings.businessName}`,
    description:
      'Complete engineering documentation for the MH Motor Necessities Car AC Spare Parts web application including PRD, SRS, Architecture, Database Design, API, QA Report, and Deployment Guide.',
    canonicalPath: '/docs',
  });

  const activeSection = DOC_SECTIONS.find((s) => s.id === activeId) || DOC_SECTIONS[0];

  return (
    <div className="bg-white min-h-[70vh]">
      <section className="bg-[#0B1F3A] text-white py-12 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-300 mb-2">Engineering Deliverables (12 Documents)</p>
            <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
              Project Technical Documentation
            </h1>
            <p className="mt-2 text-sm text-slate-300 max-w-2xl">
              Complete PRD, SRS, System Architecture, Database Schema, UI/UX Specifications, API
              Reference, QA Report, and Deployment Guide for {settings.businessName}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 print:hidden">
            <a
              href="/mh-motor-necessities-project-files.json"
              download="mh-motor-necessities-project-files.json"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] rounded transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>All Files (JSON)</span>
            </a>
            <a
              href="/mh-motor-necessities-data.json"
              download="mh-motor-necessities-data.json"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded transition-colors whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>Catalogue Data (JSON)</span>
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>Print Docs</span>
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Document Index */}
          <aside className="lg:col-span-4 xl:col-span-3 border border-slate-200 rounded-lg p-3 bg-slate-50 print:hidden">
            <p className="px-3 py-2 text-xs font-semibold text-slate-500">Document Index</p>
            <nav aria-label="Technical documentation sections" className="space-y-1">
              {DOC_SECTIONS.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveId(sec.id)}
                  className={`w-full text-left px-3 py-2 rounded text-xs sm:text-sm transition-colors flex items-baseline gap-2.5 ${
                    sec.id === activeId
                      ? 'bg-[#0B1F3A] text-white font-semibold'
                      : 'text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  <span className="font-mono text-[11px] opacity-75 tabular-nums">{sec.number}.</span>
                  <span className="truncate">{sec.title}</span>
                </button>
              ))}
            </nav>
          </aside>

          {/* Right Document Content */}
          <article className="lg:col-span-8 xl:col-span-9 border border-slate-200 rounded-lg p-6 sm:p-8 bg-white">
            <div className="pb-4 mb-6 border-b border-slate-200">
              <p className="font-mono text-xs text-[#C8102E] font-semibold tabular-nums">
                Document {activeSection.number} of 12
              </p>
              <h2 className="mt-1 text-2xl font-bold text-[#0B1F3A]">{activeSection.title}</h2>
            </div>
            {activeSection.content}
          </article>
        </div>
      </div>
    </div>
  );
};
