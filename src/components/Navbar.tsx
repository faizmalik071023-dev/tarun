import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, ShoppingCart, X } from 'lucide-react';
import { useSettings } from '../context/SettingsContext.tsx';
import { useCart } from '../context/CartContext.tsx';
import { BrandLogo } from './BrandLogo.tsx';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About', end: false },
  { to: '/products', label: 'Products', end: false },
  { to: '/track-order', label: 'Track Order', end: false },
  { to: '/contact', label: 'Contact', end: false },
];

export const Navbar: React.FC = () => {
  const { settings } = useSettings();
  const { itemCount, setDrawerOpen } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Official MH Motor Necessities Brand Logo */}
        <Link
          to="/"
          className="flex items-center whitespace-nowrap shrink-0"
          aria-label={settings.businessName}
        >
          <BrandLogo
            logoUrl={settings.logoUrl}
            businessName={settings.businessName}
            variant="navbar"
          />
        </Link>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `text-sm font-medium whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  isActive
                    ? 'text-[#0B1F3A] border-[#C8102E]'
                    : 'text-slate-600 border-transparent hover:text-[#0B1F3A] hover:border-slate-300'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: Cart Trigger & Primary Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-[#0B1F3A] border border-slate-300 hover:border-[#0B1F3A] hover:bg-slate-50 rounded transition-colors whitespace-nowrap shrink-0"
            aria-label={`Open order cart (${itemCount} items)`}
          >
            <ShoppingCart className="w-4 h-4" />
            <span className="hidden sm:inline">Cart</span>
            <span className="font-mono text-xs tabular-nums text-[#C8102E]">
              ({itemCount})
            </span>
          </button>

          <Link
            to="/enquiry"
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] rounded transition-colors whitespace-nowrap shrink-0"
          >
            Request Quote
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-t border-slate-200 px-4 py-4 space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `block px-3 py-2.5 rounded text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-slate-100 text-[#0B1F3A] font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
            <Link
              to="/checkout"
              onClick={() => setMobileOpen(false)}
              className="w-full text-center px-4 py-2.5 text-sm font-semibold text-[#0B1F3A] border border-slate-300 bg-slate-50 hover:bg-slate-100 rounded transition-colors"
            >
              Checkout &amp; Pay ({itemCount})
            </Link>
            <Link
              to="/enquiry"
              onClick={() => setMobileOpen(false)}
              className="w-full text-center px-4 py-2.5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] rounded transition-colors"
            >
              Request Quote
            </Link>
            <Link
              to="/docs"
              onClick={() => setMobileOpen(false)}
              className="w-full text-center px-4 py-2 text-xs font-medium text-slate-600 hover:text-[#0B1F3A]"
            >
              Technical Documentation
            </Link>
            <Link
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="w-full text-center px-4 py-2 text-xs font-medium text-slate-600 hover:text-[#0B1F3A]"
            >
              Admin Dashboard
            </Link>
          </div>
        </div>
      )}
    </header>
  );
};
