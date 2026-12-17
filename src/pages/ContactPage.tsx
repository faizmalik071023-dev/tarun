import React, { useState } from 'react';
import { CheckCircle2, Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { StoreMap } from '../components/StoreMap.tsx';
import { useSettings } from '../context/SettingsContext.tsx';
import { useSeo } from '../hooks/useSeo.ts';

export const ContactPage: React.FC = () => {
  const { settings, buildWhatsAppUrl } = useSettings();

  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  useSeo({
    title: `Contact Us | ${settings.businessName} — Car AC Spare Parts Delhi, India`,
    description: `Contact ${settings.businessName} for Car AC spare parts quotations, wholesale inquiries, operating hours, WhatsApp support, and location directions.`,
    canonicalPath: '/contact',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      setSubmitting(true);
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enquiryType: 'general_contact',
          customerName: name,
          businessName: businessName || null,
          mobileNumber: mobile,
          email,
          additionalRequirements: message,
          items: [
            {
              productId: null,
              productNameSnapshot: 'General Contact Inquiry',
              skuSnapshot: null,
              quantity: 1,
            },
          ],
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error || 'Could not send message. Please check your details.');
      }
      setSubmittedRef(body.referenceCode);
      setName('');
      setBusinessName('');
      setMobile('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white">
      <section className="bg-[#0B1F3A] text-white py-12 border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">Contact Us</h1>
          <p className="mt-2 text-sm sm:text-base text-slate-300 max-w-2xl">
            Reach our Car AC spare parts desk by phone, WhatsApp, email, or visit our business
            location.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {!settings.isVerifiedDetails && (
          <div className="mb-8 p-4 rounded border border-amber-200 bg-amber-50 text-xs sm:text-sm text-amber-900">
            <strong>Pending Verified Business Details:</strong> Address, phone, WhatsApp number,
            email, operating hours, and map coordinates shown below are clearly labelled placeholders
            until verified MH Motor Necessities details are updated in the Admin Dashboard.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Left Column: Contact Info & Google Maps */}
          <div className="lg:col-span-6 space-y-8">
            <div className="p-6 rounded-lg border border-slate-200 bg-slate-50 space-y-5">
              <h2 className="text-lg font-bold text-[#0B1F3A]">Business Information</h2>

              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-[#C8102E] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#0B1F3A]">Business Address</p>
                    <p className="text-slate-600 mt-0.5">
                      {settings.address}, {settings.city}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-[#C8102E] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#0B1F3A]">Phone Number</p>
                    <p className="font-mono text-slate-700 mt-0.5 tabular-nums">{settings.phone}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-[#C8102E] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#0B1F3A]">Email Address</p>
                    <p className="text-slate-700 mt-0.5 break-all">{settings.email}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-[#C8102E] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[#0B1F3A]">Business Operating Hours</p>
                    <p className="text-slate-600 mt-0.5">{settings.operatingHours}</p>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <a
                  href={buildWhatsAppUrl(
                    `Hello ${settings.businessName}, I am contacting you via your website regarding Car AC spare parts.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Message on WhatsApp</span>
                </a>
              </div>
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#0B1F3A] mb-3">Location Map</h2>
              <StoreMap settings={settings} />
            </div>
          </div>

          {/* Right Column: Contact Form */}
          <div className="lg:col-span-6">
            <div className="p-6 sm:p-8 rounded-lg border border-slate-200 bg-white">
              <h2 className="text-xl font-bold text-[#0B1F3A]">Send Us a Message</h2>
              <p className="mt-1 text-sm text-slate-600">
                Have questions about trade distribution, part availability, or workshop support?
                Send a message directly to our team.
              </p>

              {submittedRef && (
                <div className="mt-5 p-4 rounded border border-emerald-200 bg-emerald-50 text-sm text-emerald-900 flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Message Received</p>
                    <p className="text-xs mt-0.5">
                      Reference ID: <span className="font-mono font-bold">{submittedRef}</span>.
                      Our team will get back to you promptly.
                    </p>
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mt-5 p-4 rounded border border-red-200 bg-red-50 text-sm text-red-800"
                >
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label htmlFor="c-name" className="block text-sm font-medium text-slate-700 mb-1">
                    Full Name <span className="text-[#C8102E]">*</span>
                  </label>
                  <input
                    id="c-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="c-business" className="block text-sm font-medium text-slate-700 mb-1">
                    Company / Workshop Name
                  </label>
                  <input
                    id="c-business"
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="c-mobile" className="block text-sm font-medium text-slate-700 mb-1">
                      Mobile Number <span className="text-[#C8102E]">*</span>
                    </label>
                    <input
                      id="c-mobile"
                      type="tel"
                      required
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="c-email" className="block text-sm font-medium text-slate-700 mb-1">
                      Email Address <span className="text-[#C8102E]">*</span>
                    </label>
                    <input
                      id="c-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="c-message" className="block text-sm font-medium text-slate-700 mb-1">
                    Message <span className="text-[#C8102E]">*</span>
                  </label>
                  <textarea
                    id="c-message"
                    rows={5}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can MH Motor Necessities assist you?"
                    className="w-full px-3.5 py-2.5 border border-slate-300 rounded text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-6 py-3 text-sm font-semibold text-white bg-[#C8102E] hover:bg-[#A60D25] disabled:opacity-60 rounded transition-colors"
                >
                  {submitting ? 'Sending Message...' : 'Send Message'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
