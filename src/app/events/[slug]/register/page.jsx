'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Calendar, Clock, Loader2, MapPin, ShieldAlert, Users } from 'lucide-react';
import EventRegistrationForm from '@/components/events/EventRegistrationForm';

export default function EventRegisterPage() {
  const params = useParams();
  const slug = params?.slug;

  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    fetch(`/api/events/${encodeURIComponent(slug)}/register`, { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Event not found.');
        return data;
      })
      .then((data) => {
        if (active) setPayload(data);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#07090A] text-white pt-32 px-6 flex items-start justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading registration form...
        </div>
      </main>
    );
  }

  if (error || !payload?.event) {
    return (
      <main className="min-h-screen bg-[#07090A] text-white pt-32 px-6 text-center space-y-4">
        <h1 className="text-3xl font-bold text-white">Event Not Found</h1>
        <p className="text-sm text-slate-400">{error || 'This registration link is invalid or unavailable.'}</p>
        <Link
          href="/events"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white text-black text-xs font-bold"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Events
        </Link>
      </main>
    );
  }

  const { event, form, registrationState } = payload;

  return (
    <main className="min-h-screen bg-[#07090A] text-white pt-24 sm:pt-28 pb-20 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Events
        </Link>

        {/* Event Summary Card */}
        <section className="rounded-2xl border border-white/10 bg-[#0C1014] p-6 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {event.category && (
              <span className="px-2.5 py-0.5 rounded bg-white/10 border border-white/15 text-[10px] font-bold uppercase tracking-wider text-white">
                {event.category}
              </span>
            )}
            <span
              className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                registrationState.open
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                  : 'bg-white/5 text-slate-400 border-white/15'
              }`}
            >
              {registrationState.open ? 'Registration Open' : 'Registration Closed'}
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white">
            {event.title}
          </h1>

          {event.description && (
            <p className="text-sm text-slate-300 leading-relaxed">{event.description}</p>
          )}

          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-3 border-t border-white/10 text-xs text-slate-300">
            {event.date && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                {event.date}
              </span>
            )}
            {event.time && (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {event.time}
              </span>
            )}
            {event.venue && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {event.venue}
              </span>
            )}
            {registrationState.availableSeats !== null && (
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                {registrationState.availableSeats} seats left
              </span>
            )}
          </div>
        </section>

        {/* Registration Form Card */}
        <section className="rounded-2xl border border-white/10 bg-[#0C1014] p-6 sm:p-8">
          {!registrationState.open || !form ? (
            <div className="py-10 text-center space-y-3">
              <div className="mx-auto w-11 h-11 rounded-full bg-white/5 border border-white/15 flex items-center justify-center text-slate-400">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-white">Registration Unavailable</h2>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                {registrationState.reason || 'This event is not currently accepting registrations.'}
              </p>
            </div>
          ) : (
            <EventRegistrationForm
              eventSlug={event.slug || event.id}
              title={form.title}
              description={form.description}
              fields={form.fields}
            />
          )}
        </section>
      </div>
    </main>
  );
}
