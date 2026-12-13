import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarPlus,
  Edit3,
  Trash2,
  PlusCircle,
  Ticket,
  Calendar,
  Armchair,
  IndianRupee,
  AlertCircle,
  CheckCircle2,
  X,
  Clock,
  XCircle,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { eventsApi, getErrorMessage, ticketsApi } from '../services/api';
import { formatCurrency, formatEventDate } from '../components/EventCard';
import { AdminOverview, EventItem, EventStatus, TicketVerificationResult } from '../types';

const DEFAULT_FORM = {
  eventCode: '',
  name: '',
  venue: '',
  city: 'Bengaluru',
  category: 'Technology',
  description: '',
  imageUrl: '',
  dateTime: '',
  ticketPrice: '',
  totalSeats: '',
  status: 'ACTIVE' as EventStatus,
};

const CATEGORIES = [
  'Music',
  'Technology',
  'Sports',
  'Theatre',
  'Comedy',
  'Workshop',
  'Cultural',
  'College',
  'Business',
  'Dance & Entertainment',
];

function toDateTimeLocal(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [form, setForm] = useState(DEFAULT_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [verifyInput, setVerifyInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [checkingIn, setCheckingIn] = useState(false);
  const [verifyResult, setVerifyResult] = useState<TicketVerificationResult | null>(null);
  const [verifyError, setVerifyError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await eventsApi.adminOverview();
      setOverview(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load admin overview'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  function startEdit(ev: EventItem) {
    setEditingId(ev.id);
    setForm({
      eventCode: ev.eventCode,
      name: ev.name,
      venue: ev.venue,
      city: ev.city || 'Bengaluru',
      category: ev.category,
      description: ev.description || '',
      imageUrl: ev.imageUrl || '',
      dateTime: toDateTimeLocal(ev.dateTime),
      ticketPrice: String(ev.ticketPrice),
      totalSeats: String(ev.totalSeats),
      status: ev.status || 'ACTIVE',
    });
    setNotice('');
    setError('');
    if (typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(DEFAULT_FORM);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const payload = {
        eventCode: form.eventCode.trim(),
        name: form.name.trim(),
        venue: form.venue.trim(),
        city: form.city.trim() || 'Bengaluru',
        category: form.category,
        description: form.description.trim() || undefined,
        imageUrl: form.imageUrl.trim() || undefined,
        dateTime: new Date(form.dateTime).toISOString(),
        ticketPrice: Number(form.ticketPrice),
        totalSeats: Number(form.totalSeats),
        status: form.status,
      };

      if (editingId) {
        await eventsApi.update(editingId, payload);
        setNotice(`Updated event "${payload.name}"`);
        setEditingId(null);
      } else {
        await eventsApi.create(payload);
        setNotice(`Created event "${payload.name}"`);
      }

      setForm(DEFAULT_FORM);
      await loadOverview();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save event'));
    } finally {
      setSaving(false);
    }
  }

  async function handleAddSeats(ev: EventItem, seats = 10) {
    setError('');
    setNotice('');
    try {
      await eventsApi.addSeats(ev.id, seats);
      setNotice(`Added ${seats} seats to "${ev.name}"`);
      await loadOverview();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to add seats'));
    }
  }

  async function handleDelete(ev: EventItem) {
    setError('');
    setNotice('');
    try {
      await eventsApi.delete(ev.id);
      setNotice(`Deleted event "${ev.name}"`);
      await loadOverview();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete event'));
    }
  }

  async function handleVerifyTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!verifyInput.trim()) return;
    setVerifying(true);
    setVerifyResult(null);
    setVerifyError('');
    try {
      const res = await ticketsApi.verify(verifyInput.trim());
      setVerifyResult(res);
    } catch (err) {
      setVerifyError(getErrorMessage(err, 'Ticket not found or invalid'));
    } finally {
      setVerifying(false);
    }
  }

  async function handleCheckInTicket() {
    if (!verifyInput.trim()) return;
    setCheckingIn(true);
    setVerifyError('');
    try {
      const res = await ticketsApi.checkIn(verifyInput.trim());
      setNotice(`Checked in ticket ${res.ticketNumber} for ${res.customerName}`);
      setVerifyResult((prev) =>
        prev
          ? {
              ...prev,
              valid: false,
              status: 'USED',
              reason: 'Ticket has been checked in at the venue gate',
            }
          : null,
      );
    } catch (err) {
      setVerifyError(getErrorMessage(err, 'Unable to check in ticket'));
    } finally {
      setCheckingIn(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
          Operations Console
        </span>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">Admin Dashboard</h1>
        <p className="mt-1 text-slate-600">
          Manage events, seat inventory, revenue analytics, and verify ticket QR codes.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Total Events</span>
            <Calendar className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {overview?.summary.totalEvents ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Total Bookings</span>
            <Ticket className="h-4 w-4 text-slate-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {overview?.summary.totalBookings ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Confirmed Bookings</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700">
            {overview?.summary.totalConfirmedBookings ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Pending Payments</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-amber-700">
            {overview?.summary.pendingPayments ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Cancelled Bookings</span>
            <XCircle className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-rose-700">
            {overview?.summary.totalCancelledBookings ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold">Available Seats</span>
            <Armchair className="h-4 w-4 text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {overview?.summary.totalAvailableSeats ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-sm">
          <div className="flex items-center justify-between text-emerald-800">
            <span className="text-xs font-semibold">Verified Revenue</span>
            <IndianRupee className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-xl font-extrabold text-emerald-900">
            {formatCurrency(overview?.summary.totalRevenue ?? 0)}
          </p>
        </div>
      </div>

      {/* Admin Ticket QR Verification Panel */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <QrCode className="h-5 w-5 text-indigo-600" />
          <h2 className="text-lg font-bold text-slate-900">Ticket QR Verification Scanner</h2>
        </div>
        <form onSubmit={handleVerifyTicket} className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={verifyInput}
            onChange={(e) => setVerifyInput(e.target.value)}
            placeholder="Scan or paste QR Verification ID (STG-...) or Ticket Number (TKT-...)"
            aria-label="Ticket QR Verification ID"
            className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={verifying}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            {verifying ? 'Verifying...' : 'Verify Ticket'}
          </button>
        </form>

        {verifyError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {verifyError}
          </div>
        )}

        {verifyResult && (
          <div
            className={`mt-4 rounded-xl border p-4 text-sm ${
              verifyResult.valid
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
              <span>
                {verifyResult.valid ? 'VALID CONFIRMED TICKET' : `INVALID (${verifyResult.status})`}
              </span>
              {verifyResult.ticket && (
                <span className="font-mono text-xs">{verifyResult.ticket.ticketNumber}</span>
              )}
            </div>
            <p className="mt-1">{verifyResult.reason}</p>
            {verifyResult.event && (
              <p className="mt-1 text-xs">
                Event: <strong>{verifyResult.event.name}</strong> ({verifyResult.event.city}) •{' '}
                {verifyResult.ticket?.customerName && `Attendee: ${verifyResult.ticket.customerName} • `}
                Unit {verifyResult.ticket?.unitIndex} of {verifyResult.ticket?.totalTickets}
              </p>
            )}
            {verifyResult.valid && (
              <div className="mt-3">
                <button
                  type="button"
                  disabled={checkingIn}
                  onClick={handleCheckInTicket}
                  className="rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {checkingIn ? 'Checking in...' : 'Mark as Checked-In'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Event Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarPlus className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900">
              {editingId ? 'Edit Event' : 'Add New Event'}
            </h2>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="admin-event-code" className="block text-sm font-medium text-slate-700">
              Event Code
            </label>
            <input
              id="admin-event-code"
              required
              value={form.eventCode}
              onChange={(e) => setForm({ ...form, eventCode: e.target.value })}
              placeholder="EVT-SUM-2026"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-event-name" className="block text-sm font-medium text-slate-700">
              Event Name
            </label>
            <input
              id="admin-event-name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="AI Developers Summit"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-event-venue" className="block text-sm font-medium text-slate-700">
              Venue
            </label>
            <input
              id="admin-event-venue"
              required
              value={form.venue}
              onChange={(e) => setForm({ ...form, venue: e.target.value })}
              placeholder="Grand Convention Hall"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-event-city" className="block text-sm font-medium text-slate-700">
              City
            </label>
            <input
              id="admin-event-city"
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="Bengaluru"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-event-category" className="block text-sm font-medium text-slate-700">
              Category
            </label>
            <select
              id="admin-event-category"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="admin-event-date" className="block text-sm font-medium text-slate-700">
              Date &amp; Time
            </label>
            <input
              id="admin-event-date"
              type="datetime-local"
              required
              value={form.dateTime}
              onChange={(e) => setForm({ ...form, dateTime: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="admin-event-price" className="block text-sm font-medium text-slate-700">
                Ticket Price (₹)
              </label>
              <input
                id="admin-event-price"
                type="number"
                step="0.01"
                min="0"
                required
                value={form.ticketPrice}
                onChange={(e) => setForm({ ...form, ticketPrice: e.target.value })}
                placeholder="999"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="admin-event-seats" className="block text-sm font-medium text-slate-700">
                Total Seats
              </label>
              <input
                id="admin-event-seats"
                type="number"
                min="1"
                required
                value={form.totalSeats}
                onChange={(e) => setForm({ ...form, totalSeats: e.target.value })}
                placeholder="150"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="admin-event-status" className="block text-sm font-medium text-slate-700">
              Event Status
            </label>
            <select
              id="admin-event-status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as EventStatus })}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="CANCELLED">CANCELLED</option>
              <option value="COMPLETED">COMPLETED</option>
            </select>
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="admin-event-desc" className="block text-sm font-medium text-slate-700">
              Description (Optional)
            </label>
            <input
              id="admin-event-desc"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Highlights, speakers, or seating information..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="admin-event-image" className="block text-sm font-medium text-slate-700">
              Image URL (Optional)
            </label>
            <input
              id="admin-event-image"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              placeholder="/images/event-tech.svg"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Event'}
          </button>
        </div>
      </form>

      {/* Events Management Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">Manage Events</h2>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading events...</div>
        ) : !overview?.events.length ? (
          <div className="p-8 text-center text-sm text-slate-500">No events created yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Event</th>
                  <th className="px-6 py-3">Date, Venue &amp; City</th>
                  <th className="px-6 py-3">Price</th>
                  <th className="px-6 py-3">Seats</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/80">
                    <td className="px-6 py-4">
                      <p className="font-semibold text-slate-900">{ev.name}</p>
                      <p className="text-xs text-slate-500">
                        {ev.eventCode} • {ev.category}
                      </p>
                    </td>
                    <td className="px-6 py-4 text-slate-600">
                      <p>{formatEventDate(ev.dateTime)}</p>
                      <p className="text-xs text-slate-500">
                        {ev.venue}
                        {ev.city ? `, ${ev.city}` : ''}
                      </p>
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-900">
                      {formatCurrency(ev.ticketPrice)}
                    </td>
                    <td className="px-6 py-4 text-slate-700">
                      <span className="font-semibold text-emerald-700">{ev.availableSeats}</span> /{' '}
                      {ev.totalSeats}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          ev.status === 'ACTIVE'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {ev.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleAddSeats(ev, 10)}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          +10 Seats
                        </button>
                        <button
                          type="button"
                          aria-label={`Edit ${ev.name}`}
                          onClick={() => startEdit(ev)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${ev.name}`}
                          onClick={() => handleDelete(ev)}
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bookings & Payments Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900">Customer Bookings &amp; Payments</h2>
        </div>

        {!overview?.bookings.length ? (
          <div className="p-8 text-center text-sm text-slate-500">No bookings recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Customer</th>
                  <th className="px-6 py-3">Event</th>
                  <th className="px-6 py-3">Tickets</th>
                  <th className="px-6 py-3">Total</th>
                  <th className="px-6 py-3">Payment</th>
                  <th className="px-6 py-3">Booking Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overview.bookings.map((b) => {
                  const latestPayment = b.payments?.[0];
                  return (
                    <tr key={b.id}>
                      <td className="px-6 py-3.5">
                        <p className="font-medium text-slate-900">{b.user?.name || 'Guest'}</p>
                        <p className="text-xs text-slate-500">{b.user?.email}</p>
                      </td>
                      <td className="px-6 py-3.5 text-slate-700">{b.event.name}</td>
                      <td className="px-6 py-3.5 font-medium">{b.tickets}</td>
                      <td className="px-6 py-3.5 font-semibold text-slate-900">
                        {formatCurrency(b.totalPrice)}
                      </td>
                      <td className="px-6 py-3.5 text-xs">
                        <span className="font-semibold text-slate-700">
                          {latestPayment?.paymentStatus || 'NONE'}
                        </span>
                        {latestPayment?.transactionReference && (
                          <p className="font-mono text-[11px] text-slate-400">
                            {latestPayment.transactionReference}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            b.status === 'CONFIRMED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : b.status === 'PENDING'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
