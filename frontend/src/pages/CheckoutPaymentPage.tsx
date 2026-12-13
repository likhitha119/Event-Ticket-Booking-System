import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Info,
  QrCode,
  ShieldAlert,
  Smartphone,
  Wallet,
  XCircle,
} from 'lucide-react';
import { useToast } from '../context/ToastContext';
import { bookingsApi, getErrorMessage, paymentsApi } from '../services/api';
import { formatCurrency, formatEventDate, resolveEventImage } from '../components/EventCard';
import { BookingItem, PaymentMethod } from '../types';

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,64}$/;

const UPI_METHODS: { id: PaymentMethod; label: string; subtitle: string }[] = [
  { id: 'UPI_ID', label: 'UPI ID / VPA', subtitle: 'Enter name@bank handle' },
  { id: 'UPI_QR', label: 'Scan UPI QR', subtitle: 'Scan via any UPI app' },
  { id: 'GPAY', label: 'Google Pay', subtitle: 'Express UPI app' },
  { id: 'PHONEPE', label: 'PhonePe', subtitle: 'Express UPI app' },
  { id: 'PAYTM', label: 'Paytm UPI', subtitle: 'Express UPI app' },
];

export default function CheckoutPaymentPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [booking, setBooking] = useState<BookingItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI_ID');
  const [upiId, setUpiId] = useState('');
  const [upiError, setUpiError] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<'IDLE' | 'PROCESSING' | 'FAILED' | 'SUCCESS'>('IDLE');
  const [paymentError, setPaymentError] = useState('');
  const [previewOrderUri, setPreviewOrderUri] = useState<string>('');
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!bookingId) return;
      setLoading(true);
      setError('');
      try {
        const data = await bookingsApi.getById(bookingId);
        if (!active) return;
        setBooking(data);
        if (data.status === 'CONFIRMED') {
          navigate(`/bookings/${data.id}/confirmed`, { replace: true });
          return;
        }
        setPreviewOrderUri(
          `upi://pay?pa=stagepulse@upi&pn=StagePulse&am=${data.totalPrice.toFixed(2)}&cu=INR&tn=Booking-${data.id.slice(-6)}`,
        );
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Unable to load checkout session'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [bookingId, navigate]);

  useEffect(() => {
    if (!booking?.expiresAt) return;
    const updateTimer = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(booking.expiresAt!).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(diff);
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [booking?.expiresAt]);

  const formattedCountdown = useMemo(() => {
    if (secondsLeft === null) return null;
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }, [secondsLeft]);

  async function processSandboxPayment(outcome: 'SUCCESS' | 'FAILED') {
    if (!booking) return;
    setUpiError('');
    setPaymentError('');

    if (paymentMethod === 'UPI_ID' && !UPI_REGEX.test(upiId.trim())) {
      setUpiError('Please enter a valid UPI ID (e.g. name@okaxis)');
      return;
    }

    setPaymentStatus('PROCESSING');
    try {
      const order = await paymentsApi.createOrder({
        bookingId: booking.id,
        paymentMethod,
        ...(paymentMethod === 'UPI_ID' ? { upiId: upiId.trim() } : {}),
      });
      setPreviewOrderUri(order.upiUri);

      const callback = await paymentsApi.sandboxCallback({
        paymentId: order.payment.id,
        outcome,
      });

      const verified = await paymentsApi.verify(callback);
      if (verified.verified) {
        setPaymentStatus('SUCCESS');
        showToast('Payment verified! Generating your PDF tickets.', 'success');
        navigate(`/bookings/${booking.id}/confirmed`);
      }
    } catch (err) {
      const msg = getErrorMessage(
        err,
        'UPI payment failed. You can retry payment before your seat hold expires.',
      );
      setPaymentStatus('FAILED');
      setPaymentError(msg);
      showToast(msg, 'error');
    }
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
        <h2 className="mt-4 text-2xl font-bold text-slate-900">Checkout Unavailable</h2>
        <p className="mt-2 text-slate-600">{error || 'Reservation could not be found.'}</p>
        <Link
          to="/events"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Browse Events
        </Link>
      </div>
    );
  }

  const isExpired =
    booking.status === 'EXPIRED' || (secondsLeft !== null && secondsLeft <= 0);
  const isCancelled = booking.status === 'CANCELLED';

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        to={`/events/${booking.eventId}`}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to event details
      </Link>

      {/* Sandbox Notice Banner */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="text-sm font-bold uppercase tracking-wide">
              MOCK / SANDBOX PAYMENT MODE
            </p>
            <p className="text-xs text-amber-800">
              No real money is transferred. Payments are verified on the backend with HMAC-SHA256
              signatures and designed to swap cleanly to Razorpay UPI in production.
            </p>
          </div>
        </div>
        {formattedCountdown && !isExpired && !isCancelled && (
          <div className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-sm font-bold text-amber-900 shadow-sm">
            <Clock className="h-4 w-4 text-amber-600" />
            <span>Hold: {formattedCountdown}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* UPI Payment Panel */}
        <div className="lg:col-span-2 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">UPI Checkout</h1>
              <p className="text-sm text-slate-500">
                Select your preferred UPI method to confirm your booking.
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                paymentStatus === 'SUCCESS'
                  ? 'bg-emerald-100 text-emerald-800'
                  : paymentStatus === 'FAILED'
                    ? 'bg-rose-100 text-rose-700'
                    : paymentStatus === 'PROCESSING'
                      ? 'bg-indigo-100 text-indigo-800'
                      : 'bg-amber-100 text-amber-800'
              }`}
            >
              Payment: {paymentStatus === 'IDLE' ? 'PENDING' : paymentStatus}
            </span>
          </div>

          {isExpired || isCancelled ? (
            <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
              <XCircle className="mx-auto h-10 w-10 text-rose-500" />
              <h2 className="mt-3 text-lg font-bold text-rose-900">
                {isCancelled ? 'Reservation Cancelled' : 'Seat Hold Expired'}
              </h2>
              <p className="mt-1 text-sm text-rose-700">
                Held seats have been released back to event inventory.
              </p>
              <Link
                to={`/events/${booking.eventId}`}
                className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
              >
                Select Seats Again
              </Link>
            </div>
          ) : (
            <>
              {/* Payment Method Selector */}
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {UPI_METHODS.map((m) => {
                  const selected = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setPaymentMethod(m.id);
                        setUpiError('');
                      }}
                      className={`rounded-2xl border p-3.5 text-left transition ${
                        selected
                          ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-500/20'
                          : 'border-slate-200 bg-white hover:border-indigo-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        {m.id === 'UPI_QR' ? (
                          <QrCode className="h-5 w-5 text-indigo-600" />
                        ) : m.id === 'UPI_ID' ? (
                          <Wallet className="h-5 w-5 text-indigo-600" />
                        ) : (
                          <Smartphone className="h-5 w-5 text-indigo-600" />
                        )}
                        {selected && <CheckCircle2 className="h-4 w-4 text-indigo-600" />}
                      </div>
                      <p className="mt-2 text-sm font-bold text-slate-900">{m.label}</p>
                      <p className="text-xs text-slate-500">{m.subtitle}</p>
                    </button>
                  );
                })}
              </div>

              {/* Method Details */}
              <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5">
                {paymentMethod === 'UPI_ID' && (
                  <div>
                    <label
                      htmlFor="checkout-upi-id"
                      className="block text-sm font-semibold text-slate-800"
                    >
                      Enter your UPI ID
                    </label>
                    <input
                      id="checkout-upi-id"
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="yourname@okaxis"
                      className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    {upiError && <p className="mt-1.5 text-xs font-medium text-rose-600">{upiError}</p>}
                    <p className="mt-2 text-xs text-slate-500">
                      Supported handles: `@okaxis`, `@okhdfcbank`, `@ybl`, `@paytm`, `@ibl`.
                    </p>
                  </div>
                )}

                {paymentMethod === 'UPI_QR' && (
                  <div className="flex flex-col items-center gap-4 sm:flex-row">
                    <div className="rounded-2xl bg-white p-3 shadow-sm border border-slate-200">
                      <QRCodeSVG value={previewOrderUri} size={136} />
                    </div>
                    <div className="text-sm text-slate-600">
                      <p className="font-bold text-slate-900">Scan with any UPI App</p>
                      <p className="mt-1">
                        Open Google Pay, PhonePe, Paytm, or BHIM and scan this sandbox QR code to
                        authorize {formatCurrency(booking.totalPrice)}.
                      </p>
                      <p className="mt-2 text-xs text-slate-400">Merchant VPA: stagepulse@upi</p>
                    </div>
                  </div>
                )}

                {(paymentMethod === 'GPAY' ||
                  paymentMethod === 'PHONEPE' ||
                  paymentMethod === 'PAYTM') && (
                  <div className="flex items-start gap-3 text-sm text-slate-700">
                    <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
                    <div>
                      <p className="font-bold text-slate-900">
                        {UPI_METHODS.find((m) => m.id === paymentMethod)?.label} Intent Ready
                      </p>
                      <p className="mt-1 text-slate-600">
                        In sandbox mode, click <strong>Simulate Successful UPI Payment</strong>{' '}
                        below to test verified confirmation and PDF ticket generation, or{' '}
                        <strong>Simulate Failed Payment</strong> to test retry handling.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Payment Instructions */}
              <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-indigo-50/60 p-3.5 text-xs text-indigo-900">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                <ol className="list-decimal pl-4 space-y-1">
                  <li>Never share your UPI PIN or banking password on any checkout screen.</li>
                  <li>
                    Only backend-verified gateway signatures mark your booking as{' '}
                    <strong>CONFIRMED</strong>.
                  </li>
                  <li>
                    Upon confirmation, downloadable A4 PDF tickets with QR verification codes are
                    generated automatically.
                  </li>
                </ol>
              </div>

              {paymentError && (
                <div
                  role="alert"
                  className="mt-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
                >
                  <AlertCircle className="h-5 w-5 shrink-0" />
                  <span>{paymentError}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  disabled={paymentStatus === 'PROCESSING'}
                  onClick={() => processSandboxPayment('SUCCESS')}
                  className="flex-1 rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-semibold text-white shadow-md transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {paymentStatus === 'PROCESSING'
                    ? 'Verifying Payment...'
                    : paymentStatus === 'FAILED'
                      ? 'Retry & Simulate Successful UPI Payment'
                      : 'Simulate Successful UPI Payment'}
                </button>
                <button
                  type="button"
                  disabled={paymentStatus === 'PROCESSING'}
                  onClick={() => processSandboxPayment('FAILED')}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-sm font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                >
                  Simulate Failed Payment
                </button>
              </div>
            </>
          )}
        </div>

        {/* Order Summary Sidebar */}
        <div className="lg:col-span-1">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <img
              src={resolveEventImage(booking.event)}
              alt={booking.event.name}
              className="h-36 w-full rounded-2xl object-cover"
            />
            <span className="mt-4 inline-block rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              {booking.event.category}
            </span>
            <h2 className="mt-2 text-lg font-bold text-slate-900">{booking.event.name}</h2>
            <p className="mt-1 text-xs text-slate-500">
              {booking.event.venue}, {booking.event.city}
            </p>
            <p className="mt-1 text-xs text-slate-500">{formatEventDate(booking.event.dateTime)}</p>

            <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Booking ID</span>
                <span className="font-mono text-xs text-slate-800">{booking.id.slice(-10)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Tickets</span>
                <span>
                  {booking.tickets} × {formatCurrency(booking.event.ticketPrice)}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-3 text-lg font-extrabold text-slate-900">
                <span>Total Payable</span>
                <span>{formatCurrency(booking.totalPrice)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
