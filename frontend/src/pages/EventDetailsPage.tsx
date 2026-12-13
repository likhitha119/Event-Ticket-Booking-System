import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Ticket,
  Minus,
  Plus,
  AlertCircle,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { bookingsApi, eventsApi, getErrorMessage } from '../services/api';
import { formatCurrency, formatEventDate, resolveEventImage } from '../components/EventCard';
import { EventItem } from '../types';

export default function EventDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) return;
      setLoading(true);
      setError('');
      try {
        const data = await eventsApi.getById(id);
        if (active) setEvent(data);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Unable to load event details'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  async function handleBook() {
    if (!event) return;
    if (!user) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }

    setBookingError('');
    setSubmitting(true);
    try {
      const booking = await bookingsApi.book(event.id, tickets);
      showToast('Seats reserved! Complete UPI payment within 10 minutes.', 'info');
      navigate(`/checkout/${booking.id}`);
    } catch (err) {
      const msg = getErrorMessage(err, 'Could not reserve seats');
      setBookingError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <div className="h-96 animate-pulse rounded-3xl bg-slate-200" />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-rose-500" />
        <h2 className="mt-4 text-2xl font-bold text-slate-900">Event not found</h2>
        <p className="mt-2 text-slate-600">{error || 'This event may have been removed.'}</p>
        <Link
          to="/events"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Events
        </Link>
      </div>
    );
  }

  const isPast = new Date(event.dateTime) <= new Date();
  const soldOut = event.availableSeats <= 0;
  const maxBookable = Math.max(1, event.availableSeats);
  const totalPrice = event.ticketPrice * tickets;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        to="/events"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to all events
      </Link>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="relative h-72 sm:h-80">
              <img
                src={resolveEventImage(event)}
                alt={event.name}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
              <div className="absolute bottom-6 left-6 right-6 text-white">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-indigo-500/90 px-3 py-1 text-xs font-semibold">
                    {event.category}
                  </span>
                  <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-medium backdrop-blur">
                    {event.eventCode}
                  </span>
                </div>
                <h1 className="text-3xl font-bold sm:text-4xl">{event.name}</h1>
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <div className="grid grid-cols-1 gap-4 rounded-2xl bg-slate-50 p-5 sm:grid-cols-3">
                <div className="flex items-start gap-3">
                  <Calendar className="mt-0.5 h-5 w-5 text-indigo-600" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Date &amp; Time
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-slate-800">
                      {formatEventDate(event.dateTime)}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 text-indigo-600" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Venue &amp; City
                    </p>
                    <p className="mt-0.5 text-sm font-medium text-slate-800">
                      {event.venue}
                      {event.city ? `, ${event.city}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Ticket className="mt-0.5 h-5 w-5 text-indigo-600" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Availability
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-emerald-700">
                      {event.availableSeats} seats available
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <h2 className="text-lg font-bold text-slate-900">About this event</h2>
                <p className="mt-2 leading-relaxed text-slate-600">
                  {event.description ||
                    'Join us for an unforgettable live experience featuring curated programming, reserved seating, and instant QR-verified PDF e-tickets.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Booking Checkout Panel */}
        <div className="lg:col-span-1">
          <div className="sticky top-24 rounded-3xl border border-slate-200 bg-white p-6 shadow-lg">
            <div className="flex items-baseline justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Ticket Price
                </p>
                <p className="text-3xl font-extrabold text-slate-900">
                  {formatCurrency(event.ticketPrice)}
                </p>
              </div>
              <span className="text-xs font-medium text-slate-500">per ticket</span>
            </div>

            {bookingError && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{bookingError}</span>
              </div>
            )}

            <div className="mt-6 space-y-5">
              <div>
                <label className="block text-sm font-semibold text-slate-700">
                  Select Tickets
                </label>
                <div className="mt-2 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <button
                    type="button"
                    aria-label="Decrease tickets"
                    disabled={tickets <= 1 || soldOut || isPast}
                    onClick={() => setTickets((t) => Math.max(1, t - 1))}
                    className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="text-lg font-bold text-slate-900" data-testid="ticket-count">
                    {tickets}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase tickets"
                    disabled={tickets >= maxBookable || soldOut || isPast}
                    onClick={() => setTickets((t) => Math.min(maxBookable, t + 1))}
                    className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-2 rounded-2xl bg-slate-50 p-4 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>
                    {tickets} × {formatCurrency(event.ticketPrice)}
                  </span>
                  <span>{formatCurrency(totalPrice)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                  <span>Total Amount</span>
                  <span data-testid="total-amount">{formatCurrency(totalPrice)}</span>
                </div>
              </div>

              {isPast ? (
                <div className="rounded-xl bg-slate-100 py-3 text-center text-sm font-semibold text-slate-500">
                  This event has already started
                </div>
              ) : soldOut ? (
                <div className="rounded-xl bg-rose-50 py-3 text-center text-sm font-semibold text-rose-600">
                  Sold Out
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleBook}
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-md transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span>
                    {submitting
                      ? 'Reserving seats...'
                      : user
                        ? 'Continue to Payment'
                        : 'Sign In to Book Tickets'}
                  </span>
                  {!submitting && <ArrowRight className="h-4 w-4" />}
                </button>
              )}

              <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>10-minute seat hold • UPI checkout • Instant PDF ticket</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
