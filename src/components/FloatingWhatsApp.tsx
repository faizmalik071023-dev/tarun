import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useSettings } from '../context/SettingsContext.tsx';

export const FloatingWhatsApp: React.FC = () => {
  const { settings, buildWhatsAppUrl } = useSettings();
  const href = buildWhatsAppUrl(
    `Hello ${settings.businessName}, I am looking for Car AC spare parts. Could you share availability and quotation details?`
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with MH Motor Necessities on WhatsApp"
      className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold shadow-lg transition-transform duration-150 hover:-translate-y-0.5"
    >
      <MessageCircle className="w-4 h-4 shrink-0" />
      <span className="hidden sm:inline whitespace-nowrap">WhatsApp Enquiry</span>
    </a>
  );
};
