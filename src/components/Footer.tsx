import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import { useSettings } from '../context/SettingsContext.tsx';
import { BrandLogo } from './BrandLogo.tsx';

const FOOTER_CATEGORIES = [
  { name: 'Car AC Compressors', slug: 'car-ac-compressors' },
  { name: 'AC Condensers', slug: 'ac-condensers' },
  { name: 'AC Evaporators', slug: 'ac-evaporators' },
  { name: 'Cooling Coils', slug: 'cooling-coils' },
  { name: 'Blower Motors', slug: 'blower-motors' },
  { name: 'Expansion Valves', slug: 'expansion-valves' },
];

export const Footer: React.FC = () => {
  const { settings, buildWhatsAppUrl } = useSettings();
  const whatsappHref = buildWhatsAppUrl(
    `Hello ${settings.businessName}, I would like to enquire about Car AC spare parts.`
  );

  return (
    <footer className="bg-[#0B1F3A] text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Column 1: Brand Identity */}
          <div className="space-y-4">
            <BrandLogo
              logoUrl={settings.logoUrl}
              businessName={settings.businessName}
              variant="footer"
            />
            <p className="text-sm text-slate-300 leading-relaxed">
              Dedicated Car Air Conditioning spare parts catalogue serving automotive dealers, AC
              workshops, fleet technicians, distributors, and vehicle owners across India.
            </p>
            {!settings.isVerifiedDetails && (
              <p className="text-xs text-amber-300/90 leading-relaxed">
                Business contact details and sample catalogue entries are editable from the Admin
                Dashboard once official company records are verified.
              </p>
            )}
          </div>

          {/* Column 2: Quick Links */}
          <div>
            <h3 className="text-sm font-semibold text-white tracking-wide mb-4">Company</h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/" className="hover:text-white transition-colors">
                  Homepage
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/products" className="hover:text-white transition-colors">
                  Full AC Parts Catalogue
                </Link>
              </li>
              <li>
                <Link to="/enquiry" className="hover:text-white transition-colors">
                  Request a Quotation
                </Link>
              </li>
              <li>
                <Link to="/track-order" className="hover:text-white transition-colors">
                  Track Order Shipment
                </Link>
              </li>
              <li>
                <Link to="/checkout" className="hover:text-white transition-colors">
                  Checkout &amp; Payment
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors">
                  Contact &amp; Location
                </Link>
              </li>
              <li>
                <Link to="/docs" className="hover:text-white transition-colors">
                  Technical Documentation
                </Link>
              </li>
              <li>
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#C8102E]" />
                  <span>Admin Dashboard</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Core AC Categories */}
          <div>
            <h3 className="text-sm font-semibold text-white tracking-wide mb-4">
              Core AC Categories
            </h3>
            <ul className="space-y-2.5 text-sm">
              {FOOTER_CATEGORIES.map((cat) => (
                <li key={cat.slug}>
                  <Link
                    to={`/products?category=${cat.slug}`}
                    className="hover:text-white transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/products"
                  className="text-white font-medium underline underline-offset-4 hover:text-slate-200 transition-colors"
                >
                  View all 11 categories
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Business Information */}
          <div>
            <h3 className="text-sm font-semibold text-white tracking-wide mb-4">
              Contact Information
            </h3>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  {settings.address}, {settings.city}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="font-mono text-xs tabular-nums">{settings.phone}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="break-all">{settings.email}</span>
              </li>
            </ul>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Enquiry Desk</span>
            </a>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>
            &copy; {new Date().getFullYear()} {settings.businessName}. Car Air Conditioning Spare
            Parts Catalogue &amp; Enquiry Platform.
          </p>
          <div className="flex items-center gap-5">
            <a href="/sitemap.xml" className="hover:text-white transition-colors">
              XML Sitemap
            </a>
            <a href="/robots.txt" className="hover:text-white transition-colors">
              Robots.txt
            </a>
            <Link to="/docs" className="hover:text-white transition-colors">
              PRD &amp; Docs
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
