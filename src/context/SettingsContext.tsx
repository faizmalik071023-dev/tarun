import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { WebsiteSettings } from '../types/index.ts';
import { loadStaticCatalogSnapshot } from '../lib/catalogFallback.ts';

const FALLBACK_SETTINGS: WebsiteSettings = {
  id: 1,
  businessName: 'MH Motor Necessities',
  tagline: 'Car Air Conditioning Spare Parts Specialists',
  logoUrl: '/assets/aistudio/Screenshot_2026-11-26_122330_d083c71a.png',
  address: '[Verified Business Address Pending — Kashmere Gate Automotive Market Region, Delhi]',
  city: 'New Delhi, India',
  phone: '+91-00000-00000',
  whatsappNumber: '910000000000',
  email: 'enquiries@mhmotornecessities.example',
  operatingHours: 'Mon–Sat: 10:00 AM – 7:00 PM IST (Sample Hours — Update in Admin)',
  mapLat: 28.6675,
  mapLng: 77.2282,
  isVerifiedDetails: false,
  updatedAt: new Date().toISOString(),
};

interface SettingsContextValue {
  settings: WebsiteSettings;
  loading: boolean;
  refreshSettings: () => Promise<void>;
  buildWhatsAppUrl: (message: string) => string;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<WebsiteSettings>(FALLBACK_SETTINGS);
  const [loading, setLoading] = useState(true);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/settings');
      if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
        const data = await res.json();
        if (data && data.businessName) {
          setSettings(data);
          return;
        }
      }
      const snapshot = await loadStaticCatalogSnapshot();
      if (snapshot?.websiteSettings?.businessName) {
        setSettings(snapshot.websiteSettings);
      }
    } catch {
      const snapshot = await loadStaticCatalogSnapshot();
      if (snapshot?.websiteSettings?.businessName) {
        setSettings(snapshot.websiteSettings);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  const buildWhatsAppUrl = useCallback(
    (message: string) => {
      const digits = (settings.whatsappNumber || '910000000000').replace(/\D/g, '');
      return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
    },
    [settings.whatsappNumber]
  );

  return (
    <SettingsContext.Provider value={{ settings, loading, refreshSettings, buildWhatsAppUrl }}>
      {children}
    </SettingsContext.Provider>
  );
};

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider');
  return ctx;
}
