import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, MessageCircle } from 'lucide-react';
import { useSettings } from '../context/SettingsContext.tsx';
import { useSeo } from '../hooks/useSeo.ts';

const SPECIALIZATION_AREAS = [
  'Car AC Compressors (Rotary, Scroll & Variable Displacement)',
  'Parallel-Flow & Multi-Flow Aluminum AC Condensers',
  'Cabin AC Evaporators & Laminated Cooling Coils',
  '12V Cabin Blower Motor & Impeller Assemblies',
  'Thermal Expansion Valves (Block & Externally Equalized)',
  'Receiver Driers, Desiccant Cartridges & Cabin Filters',
  'Electromagnetic Clutches, Pulleys, Bearings & Field Coils',
  'High-Pressure Discharge & Suction AC Pipes and Hoses',
  'Binary, Trinary & Linear Refrigerant Pressure Sensors',
];

const CORE_VALUES = [
  {
    number: '01',
    title: 'Technical Accuracy First',
    body: 'Every component inquiry starts with verifying vehicle make, model, engine variant, and mounting interface so workshops receive parts that fit right the first time.',
  },
  {
    number: '02',
    title: 'Transparent Product Information',
    body: 'We distinguish clearly between verified in-stock items and order-to-source components, avoiding misleading claims or unverified specifications.',
  },
  {
    number: '03',
    title: 'Consistent Quality Commitment',
    body: 'Automotive AC circuits run under high pressure and severe Indian summer ambient temperatures. We prioritize leak-tested cores, balanced blowers, and durable seals.',
  },
  {
    number: '04',
    title: 'Long-Term Trade Partnerships',
    body: 'From independent AC service bays to regional spare parts distributors, we build dependable supply relationships backed by prompt quotation turnaround.',
  },
];

export const AboutPage: React.FC = () => {
  const { settings, buildWhatsAppUrl } = useSettings();

  useSeo({
    title: `About Us | ${settings.businessName} — Car AC Spare Parts Specialists`,
    description:
      'Learn about MH Motor Necessities, our specialization in automotive car air conditioning spare parts, quality standards, and trade support across India.',
    canonicalPath: '/about',
  });

  return (
    <div className="bg-white">
      {/* Page Header */}
      <section className="bg-[#0B1F3A] text-white py-14 lg:py-16 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="text-xs font-medium text-slate-300 mb-3">About {settings.businessName}</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight max-w-3xl">
            Focused Expertise in Automotive Car Air Conditioning Spare Parts
          </h1>
          <p className="mt-4 text-base text-slate-300 max-w-2xl leading-relaxed">
            Serving automotive spare parts dealers, car AC workshops, independent mechanics, fleet
            managers, and vehicle owners across India with dependable thermal management components.
          </p>
        </div>
      </section>

      {/* Company Introduction & Business Background */}
      <section className="py-16 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 space-y-5">
            <h2 className="text-2xl font-bold text-[#0B1F3A]">Company Introduction &amp; Background</h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {settings.businessName} operates within the Indian automotive spare parts industry with
              a dedicated focus on <strong>Car Air Conditioning Spare Parts</strong>. Unlike generic
              multi-category parts listings, our catalogue and technical desk are structured
              specifically around automotive HVAC assemblies and replacement sub-components.
            </p>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Modern vehicles across domestic Indian and international platforms utilize increasingly
              specialized compressor clutches, parallel-flow condensers, electronically controlled
              valves, and pressure transducers. Our digital product catalogue and enquiry platform
              was built so technicians and procurement teams can quickly locate required parts,
              review vehicle compatibility tables, and request accurate quotations without delay.
            </p>
            {!settings.isVerifiedDetails && (
              <div className="p-4 rounded border border-amber-200 bg-amber-50 text-xs sm:text-sm text-amber-900">
                <strong>Profile Note:</strong> Company founding year, GST/trade registration details,
                and verified brand distribution authorizations can be added directly once official
                company profile documentation is supplied by MH Motor Necessities.
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-6 sm:p-8">
            <h3 className="text-lg font-bold text-[#0B1F3A]">Product Specialization</h3>
            <p className="mt-1 text-sm text-slate-600">
              Complete automotive HVAC circuit coverage across 11 structured categories:
            </p>
            <ul className="mt-5 space-y-2.5">
              {SPECIALIZATION_AREAS.map((area) => (
                <li key={area} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-[#C8102E] shrink-0 mt-0.5" />
                  <span>{area}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Business Values & Quality Commitment */}
      <section className="py-16 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A]">
              Business Values &amp; Quality Commitment
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              How we uphold reliability and technical clarity across every customer quotation.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {CORE_VALUES.map((val) => (
              <div key={val.number} className="bg-white border border-slate-200 rounded-lg p-6">
                <p className="font-mono text-xs font-semibold text-[#C8102E] tabular-nums">
                  {val.number}.
                </p>
                <h3 className="mt-2 text-lg font-semibold text-[#0B1F3A]">{val.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{val.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Company Strengths CTA */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-bold text-[#0B1F3A]">
                Partner with {settings.businessName} for Your AC Spare Parts Requirements
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Explore our structured catalogue by component category or reach out directly to our
                quotation desk for workshop and distributor pricing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] rounded transition-colors whitespace-nowrap"
              >
                <span>Browse Catalogue</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href={buildWhatsAppUrl(
                  `Hello ${settings.businessName}, I would like to connect regarding trade/workshop Car AC spare parts supply.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp Desk</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
