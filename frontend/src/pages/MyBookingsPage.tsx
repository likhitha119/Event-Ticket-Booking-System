import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  MapPin,
  Ticket,
  AlertCircle,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Download,
  Printer,
  Eye,
  CreditCard,
  Clock,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { bookingsApi, getErrorMessage } from '../services/api';
import { formatCurrency, formatEventDate, resolveEventImage } from '../components/EventCard';
import { BookingItem } from '../types';

export default function MyBookingsPage() {
  const { showToast } = useToast();

  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadBookings() {
      setLoading(true);
      setError('');
      try {
        const data = await bookingsApi.myBookings();
        if (active) setBookings(data);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Failed to fetch bookings'));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadBookings();
    return () => {
      active = false;
    };
  }, []);

  async function handleCancel(bookingId: string) {
    setError('');
    setNotice('');
    setCancellingId(bookingId);
    try {
      const updated = await bookingsApi.cancel(bookingId);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
      const msg = 'Booking cancelled and seats restored.';
      setNotice(msg);
      showToast(msg, 'success');
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to cancel booking');
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setCancellingId(null);
    }
  }

  async function handleDownloadPdf(bookingId: string) {
    setDownloadingId(bookingId);
    try {
      const blob = await bookingsApi.downloadTicketPdf(bookingId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `StagePulse-Ticket-${bookingId.slice(-8).toUpperCase()}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast('PDF ticket downloaded!', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Unable to download PDF ticket'), 'error');
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Account History
          </span>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">My Bookings</h1>
          <p className="mt-1 text-slate-600">
            Download PDF passes, retry pending UPI payments, or cancel eligible bookings.
          </p>
        </div>
        <Link
          to="/events"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
        >
          Browse more events
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {notice && (
        <div
          role="status"
          className="mb-6 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl bg-white border border-slate-200" />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <Ticket className="mx-auto h-12 w-12 text-slate-400" />
          <h3 className="mt-3 text-lg font-semibold text-slate-900">No bookings yet</h3>
          <p className="mt-1 text-sm text-slate-500">
            Find an upcoming concert, summit, or workshop to reserve your first seats.
          </p>
          <Link
            to="/events"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Explore Events
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {bookings.map((booking) => {
            const eventStarted = new Date(booking.event.dateTime) <= new Date();
            const isConfirmed = booking.status === 'CONFIRMED';
            const isPending = booking.status === 'PENDING';
            const canCancel = (isConfirmed || isPending) && !eventStarted;
            const latestPayment = booking.payments?.[0];
            const paymentStatusLabel = latestPayment?.paymentStatus || (isConfirmed ? 'SUCCESS' : 'PENDING');

            return (
              <div
                key={booking.id}
                className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md lg:flex-row lg:items-center"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                  <img
                    src={resolveEventImage(booking.event)}
                    alt={booking.event.name}
                    className="h-24 w-full rounded-xl object-cover sm:w-36 shrink-0"
                  />

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                          isConfirmed
                            ? 'bg-emerald-100 text-emerald-800'
                            : isPending
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isConfirmed ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : isPending ? (
                          <Clock className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        {booking.status}
                      </span>

                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          paymentStatusLabel === 'SUCCESS'
                            ? 'bg-emerald-50 text-emerald-700'
                            : paymentStatusLabel === 'FAILED'
                              ? 'bg-rose-50 text-rose-700'
                              : paymentStatusLabel === 'REFUNDED'
                                ? 'bg-sky-50 text-sky-700'
                                : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        Payment: {paymentStatusLabel}
                      </span>

                      <span className="font-mono text-xs text-slate-400">
                        ID: {booking.id.slice(-8).toUpperCase()}
                      </span>
                      {isPending && booking.expiresAt && (
                        <span className="text-xs font-medium text-amber-700">
                          Hold until {new Date(booking.expiresAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>

                    <Link
                      to={`/events/${booking.eventId}`}
                      className="block text-xl font-bold text-slate-900 hover:text-indigo-600"
                    >
                      {booking.event.name}
                    </Link>

                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-indigo-500" />
                        {formatEventDate(booking.event.dateTime)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-indigo-500" />
                        {booking.event.venue}
                        {booking.event.city ? `, ${booking.event.city}` : ''}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Ticket className="h-4 w-4 text-indigo-500" />
                        {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'}
                      </span>
                      <span className="text-xs text-slate-400 self-center">
                        Booked {new Date(booking.bookedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-start justify-between gap-4 border-t border-slate-100 pt-4 lg:items-end lg:border-t-0 lg:pt-0">
                  <div className="text-left lg:text-right">
                    <p className="text-xs uppercase tracking-wider text-slate-400">Total Amount</p>
                    <p className="text-2xl font-extrabold text-slate-900">
                      {formatCurrency(booking.totalPrice)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isConfirmed && (
                      <>
                        <button
                          type="button"
                          disabled={downloadingId === booking.id}
                          onClick={() => handleDownloadPdf(booking.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {downloadingId === booking.id ? 'Downloading...' : 'Download PDF'}
                        </button>
                        <Link
                          to={`/bookings/${booking.id}/confirmed`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View / Print Ticket
                        </Link>
                        <Link
                          to={`/bookings/${booking.id}/confirmed`}
                          aria-label={`Print ticket for ${booking.event.name}`}
                          className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </Link>
                      </>
                    )}

                    {isPending && !eventStarted && (
                      <Link
                        to={`/checkout/${booking.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        {paymentStatusLabel === 'FAILED' ? 'Retry Payment' : 'Complete Payment'}
                      </Link>
                    )}

                    {canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === booking.id}
                        onClick={() => handleCancel(booking.id)}
                        className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                      >
                        {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
