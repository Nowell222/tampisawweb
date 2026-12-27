'use client';

import { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone, Clock, ExternalLink } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { ResortSettings } from '@/types/resort';

export function ContactInquiryForm({ settings }: { settings: ResortSettings }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [preferred, setPreferred] = useState<'email' | 'phone' | 'sms'>('email');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [websiteTrap, setWebsiteTrap] = useState(''); // spam honeypot
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (websiteTrap) return;
    setSubmitting(true);
    setError(null);

    const supabase = createClient();
    const { error: insertErr } = await supabase.from('inquiries').insert({
      sender_name: name.trim(),
      sender_email: email.trim(),
      sender_phone: phone.trim(),
      preferred_contact: preferred,
      subject: subject.trim(),
      message: message.trim(),
      status: 'new',
    });

    setSubmitting(false);
    if (insertErr) {
      setError('Unable to send your inquiry right now. Please try again or call our reception desk.');
      return;
    }

    setDone(true);
    setName('');
    setEmail('');
    setPhone('');
    setSubject('');
    setMessage('');
  }

  return (
    <section id="contact" className="border-t border-stone-line bg-canvas py-20">
      <div className="mx-auto max-w-[1320px] px-6 lg:px-12">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
          {/* Left: Official Contact & Directions */}
          <div className="lg:col-span-5">
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-teal-booking">
              Location &amp; Concierge
            </p>
            <h2 className="mt-2 font-display text-[32px] sm:text-[38px] font-semibold leading-tight text-teal-deep">
              Plan Your Visit
            </h2>
            <p className="mt-4 text-[14.5px] leading-relaxed text-teal-deep/75">
              Have questions about large family gatherings, accessibility support, or seasonal spring
              conditions? Reach our reception team directly.
            </p>

            <div className="mt-8 space-y-4 rounded-2xl border border-stone-line bg-white p-6 text-[14.5px] shadow-xs">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cream text-teal-booking">
                  <MapPin className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-medium text-teal-deep">{settings.address}</p>
                  {settings.map_url && (
                    <a
                      href={settings.map_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-[12.5px] font-semibold text-sand hover:underline"
                    >
                      Open Directions in Maps <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cream text-teal-booking">
                  <Phone className="h-4 w-4" />
                </div>
                <span>{settings.phone}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cream text-teal-booking">
                  <Mail className="h-4 w-4" />
                </div>
                <span>{settings.email}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cream text-teal-booking">
                  <Clock className="h-4 w-4" />
                </div>
                <span>{settings.operating_hours_label}</span>
              </div>
            </div>
          </div>

          {/* Right: Inquiry Form */}
          <div className="rounded-2xl border border-stone-line bg-white p-7 sm:p-10 shadow-xs lg:col-span-7">
            <h3 className="font-display text-[24px] font-semibold text-teal-deep">
              Send an Inquiry
            </h3>
            <p className="mt-1 text-[13.5px] text-teal-deep/65">
              Please note: submitting an inquiry does not reserve a cottage or confirm admission.
            </p>

            {done ? (
              <div className="mt-6 rounded-xl border border-[#B8DDD5] bg-[#E6F3F0] p-6 text-[#14594C]">
                <div className="flex items-center gap-2 font-display text-lg font-semibold">
                  <CheckCircle2 className="h-5 w-5" />
                  Inquiry Received
                </div>
                <p className="mt-2 text-[14px]">
                  Thank you for writing to {settings.resort_name}. Our reception team has logged
                  your inquiry and will respond via your preferred channel.
                </p>
                <button
                  type="button"
                  onClick={() => setDone(false)}
                  className="btn-outline-sand mt-4 !py-2 !px-5 !text-[12.5px]"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {/* Honeypot */}
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={websiteTrap}
                  onChange={(e) => setWebsiteTrap(e.target.value)}
                  className="hidden"
                  aria-hidden="true"
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                      Full Name *
                    </label>
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="input-editorial"
                      placeholder="Juan Dela Cruz"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="input-editorial"
                      placeholder="you@example.com"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                      Mobile Number
                    </label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="input-editorial"
                      placeholder="+63 9XX XXX XXXX"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                      Preferred Contact Method
                    </label>
                    <select
                      value={preferred}
                      onChange={(e) => setPreferred(e.target.value as 'email' | 'phone' | 'sms')}
                      className="input-editorial"
                    >
                      <option value="email">Email</option>
                      <option value="phone">Phone Call</option>
                      <option value="sms">SMS / Text</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                    Subject *
                  </label>
                  <input
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="input-editorial"
                    placeholder="Group gathering, cottage availability, accessibility..."
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-teal-deep/75 mb-1">
                    Message *
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="input-editorial"
                    placeholder="Share your intended visit date, group size, and questions..."
                  />
                </div>

                {error && <p className="text-[13px] text-rose-700">{error}</p>}

                <button type="submit" disabled={submitting} className="btn-sand w-full sm:w-auto">
                  {submitting ? 'Sending Inquiry...' : 'Submit Inquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
