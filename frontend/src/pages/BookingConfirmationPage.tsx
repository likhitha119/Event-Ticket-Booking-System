import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Download,
  Home,
  ListChecks,
  MapPin,
  Printer,
  Ticket,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { bookingsApi, getErrorMessage } from '../services/api';
import { formatCurrency, formatEventDate, resolveEventImage } from '../components/EventCard';
import { BookingItem } from '../types';

export default function BookingConfirmationPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const { showToast } = useToast();

  const [booking, setBooking] = useState<BookingItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!bookingId) return;
      setLoading(true);
      setError('');
      try {
        const data = await bookingsApi.getById(bookingId);
        if (active) setBooking(data);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Unable to load booking confirmation'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [bookingId]);

  async function handleDownloadPdf() {
    if (!booking) return;
    setDownloading(true);
    try {
      const blob = await bookingsApi.downloadTicketPdf(booking.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `StagePulse-Ticket-${booking.id.slice(-8).toUpperCase()}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast('PDF ticket downloaded!', 'success');
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to download PDF ticket'), 'error');
    } finally {
      setDownloading(false);
    }
  }

  function handlePrint() {
    window.print();
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <div className="h-96 animate-pulse rounded-3xl bg-slate-200" />
      </div>
    );
  }

  if (error || !booking) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-rose-500" />
        <h2 className="mt-4 text-2xl font-bold text-slate-900">Booking Not Found</h2>
        <p className="mt-2 text-slate-600">{error || 'Unable to load ticket confirmation.'}</p>
        <Link
          to="/bookings"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Go to My Bookings
        </Link>
      </div>
    );
  }

  if (booking.status !== 'CONFIRMED') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-amber-500" />
        <h2 className="mt-4 text-2xl font-bold text-slate-900">
          Booking Status: {booking.status}
        </h2>
        <p className="mt-2 text-slate-600">
          Valid tickets are only generated for confirmed bookings with verified payments.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          {booking.status === 'PENDING' && (
            <Link
              to={`/checkout/${booking.id}`}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Complete Payment
            </Link>
          )}
          <Link
            to="/bookings"
            className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700"
          >
            My Bookings
          </Link>
        </div>
      </div>
    );
  }

  const latestPayment = booking.payments?.[0];
  const tickets = booking.issuedTickets || [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Confirmation Banner */}
      <div className="print:hidden mb-8 rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-indigo-50 p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md animate-bounce">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">
              Payment Verified
            </span>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Booking Confirmed! Your tickets are ready.
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Booking ID <span className="font-mono font-semibold">{booking.id}</span> •{' '}
              {booking.tickets} ticket{booking.tickets === 1 ? '' : 's'} • Total Paid{' '}
              <strong>{formatCurrency(booking.totalPrice)}</strong>
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {downloading ? 'Preparing PDF...' : 'Download PDF Ticket'}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print Ticket
          </button>

          <Link
            to="/bookings"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ListChecks className="h-4 w-4" />
            View Booking Details
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Home className="h-4 w-4" />
            Return to Home
          </Link>
        </div>
      </div>

      {/* Printable A4 Ticket Units */}
      <div className="space-y-6">
        {tickets.map((t) => (
          <article
            key={t.id}
            className="print-ticket-card overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-950 px-6 py-5 text-white">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600">
                  <Ticket className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-lg font-bold">StagePulse</p>
                  <p className="text-xs text-slate-300">Official QR E-Ticket</p>
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-white">
                  {booking.status}
                </span>
                <p className="mt-1 text-xs text-slate-300">
                  Ticket {t.unitIndex} of {booking.tickets}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-4">
              <div className="md:col-span-3 space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <img
                    src={resolveEventImage(booking.event)}
                    alt={booking.event.name}
                    className="h-16 w-24 rounded-xl object-cover border border-slate-200"
                  />
                  <div>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {booking.event.category}
                    </span>
                    <h2 className="mt-1 text-xl font-bold text-slate-900">{booking.event.name}</h2>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-2xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
                  <div className="flex items-start gap-2">
                    <Calendar className="mt-0.5 h-4 w-4 text-indigo-600" />
                    <div>
                      <p className="text-xs font-semibold text-slate-400">DATE &amp; TIME</p>
                      <p className="font-medium text-slate-800">
                        {formatEventDate(booking.event.dateTime)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 text-indigo-600" />
                    <div>
                      <p className="text-xs font-semibold text-slate-400">VENUE</p>
                      <p className="font-medium text-slate-800">
                        {booking.event.venue}, {booking.event.city}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-3">
                  <div>
                    <p className="font-semibold text-slate-400">ATTENDEE</p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {booking.user?.name || 'Guest'}
                    </p>
                    <p className="text-slate-500">{booking.user?.email}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-400">TICKET NUMBER</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-indigo-700">
                      {t.ticketNumber}
                    </p>
                    <p className="text-slate-500">Booking: {booking.id.slice(-8).toUpperCase()}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-400">PAYMENT</p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">
                      {formatCurrency(booking.totalPrice)} ({booking.tickets} ×{' '}
                      {formatCurrency(booking.event.ticketPrice)})
                    </p>
                    <p className="font-semibold text-emerald-700">
                      {latestPayment?.paymentStatus || 'SUCCESS'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                <QRCodeSVG value={t.verificationToken} size={126} />
                <p className="mt-2 font-mono text-[10px] font-semibold text-slate-600 break-all">
                  {t.verificationToken}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">Scan at entry gate</p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
