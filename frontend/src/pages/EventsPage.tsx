import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, RotateCcw, CalendarX2, AlertCircle } from 'lucide-react';
import EventCard from '../components/EventCard';
import { eventsApi, getErrorMessage } from '../services/api';
import { EventItem } from '../types';

const CATEGORIES = [
  'All',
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

export default function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [name, setName] = useState(searchParams.get('q') || searchParams.get('name') || '');
  const [venue, setVenue] = useState(searchParams.get('venue') || '');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [minPrice, setMinPrice] = useState(searchParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') || '');
  const [startDate, setStartDate] = useState(searchParams.get('startDate') || '');
  const [endDate, setEndDate] = useState(searchParams.get('endDate') || '');

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      setLoading(true);
      setError('');
      try {
        const q = searchParams.get('q') || '';
        const cat = searchParams.get('category') || '';
        const cityParam = searchParams.get('city') || '';
        const hasInitialFilters = Boolean(q || cat || cityParam);
        const data = hasInitialFilters
          ? await eventsApi.search({
              q: q || undefined,
              category: cat || undefined,
              city: cityParam || undefined,
            })
          : await eventsApi.listUpcoming();
        if (active) setEvents(data);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Failed to load upcoming events'));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadInitial();
    return () => {
      active = false;
    };
  }, [searchParams]);

  async function runSearch(overrides?: { category?: string }) {
    setLoading(true);
    setError('');
    try {
      const activeCategory = overrides?.category !== undefined ? overrides.category : category;
      const hasAnyFilter = Boolean(
        name.trim() ||
          venue.trim() ||
          city.trim() ||
          activeCategory ||
          minPrice ||
          maxPrice ||
          startDate ||
          endDate,
      );

      const data = hasAnyFilter
        ? await eventsApi.search({
            name: name.trim() || undefined,
            venue: venue.trim() || undefined,
            city: city.trim() || undefined,
            category: activeCategory || undefined,
            minPrice: minPrice || undefined,
            maxPrice: maxPrice || undefined,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
          })
        : await eventsApi.listUpcoming();
      setEvents(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to filter events'));
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    runSearch();
  }

  function handleCategoryClick(cat: string) {
    const nextCat = cat === 'All' ? '' : cat;
    setCategory(nextCat);
    runSearch({ category: nextCat });
  }

  function handleReset() {
    setName('');
    setVenue('');
    setCity('');
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    setStartDate('');
    setEndDate('');
    setSearchParams({});
    setLoading(true);
    setError('');
    eventsApi
      .listUpcoming()
      .then(setEvents)
      .catch((err) => setError(getErrorMessage(err, 'Failed to load events')))
      .finally(() => setLoading(false));
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
            Live Discovery
          </span>
          <h1 className="mt-1 text-3xl font-bold text-slate-900 sm:text-4xl">
            Upcoming Events
          </h1>
          <p className="mt-2 text-slate-600">
            Browse concerts, tech conferences, comedy shows, and cultural festivals across cities.
          </p>
        </div>
        <div className="text-sm font-medium text-slate-500">
          {!loading && `${events.length} event${events.length === 1 ? '' : 's'} available`}
        </div>
      </div>

      {/* Category Pills */}
      <div className="mb-6 flex flex-wrap gap-2">
        {CATEGORIES.map((cat) => {
          const isActive = (cat === 'All' && !category) || category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => handleCategoryClick(cat)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-600'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Search & Filter Bar */}
      <form
        onSubmit={handleSubmit}
        className="mb-10 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-800">
          <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
          <span>Search &amp; Filter Events</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Search event name"
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <input
            type="text"
            list="city-options"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Filter by city"
            aria-label="Filter by city"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          <datalist id="city-options">
            {Array.from(new Set(events.map((ev) => ev.city).filter(Boolean)))
              .sort()
              .map((c) => (
                <option key={c} value={c} />
              ))}
          </datalist>

          <input
            type="text"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            placeholder="Filter by venue"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min="0"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="Min ₹"
              aria-label="Minimum price"
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <input
              type="number"
              min="0"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max ₹"
              aria-label="Maximum price"
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="Start date"
              className="w-full rounded-xl border border-slate-300 px-2.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="End date"
              className="w-full rounded-xl border border-slate-300 px-2.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            Apply Filters
          </button>
        </div>
      </form>

      {error && (
        <div
          role="alert"
          className="mb-8 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-96 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            >
              <div className="h-40 rounded-xl bg-slate-200" />
              <div className="mt-4 h-5 w-3/4 rounded bg-slate-200" />
              <div className="mt-3 h-4 w-1/2 rounded bg-slate-100" />
              <div className="mt-2 h-4 w-2/3 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <CalendarX2 className="mx-auto h-12 w-12 text-slate-400" />
          <h3 className="mt-3 text-lg font-semibold text-slate-900">No upcoming events found</h3>
          <p className="mt-1 text-sm text-slate-500">
            Try adjusting your search keywords, city, price range, or category filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}
    </div>
  );
}
