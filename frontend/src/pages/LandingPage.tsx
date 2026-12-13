import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Sparkles,
  ArrowRight,
  Cpu,
  Music,
  Palette,
  Trophy,
  Wrench,
  Utensils,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { eventsApi } from '../services/api';
import EventCard from '../components/EventCard';
import { EventItem } from '../types';

const CATEGORY_CARDS = [
  { name: 'Technology', icon: Cpu, accent: 'from-indigo-500 to-cyan-500' },
  { name: 'Music', icon: Music, accent: 'from-purple-500 to-pink-500' },
  { name: 'Arts', icon: Palette, accent: 'from-amber-500 to-orange-500' },
  { name: 'Sports', icon: Trophy, accent: 'from-emerald-500 to-teal-500' },
  { name: 'Workshop', icon: Wrench, accent: 'from-sky-500 to-blue-600' },
  { name: 'Food & Drink', icon: Utensils, accent: 'from-rose-500 to-amber-500' },
];

export default function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    eventsApi
      .listUpcoming()
      .then((data) => {
        if (active) setEvents(data);
      })
      .catch(() => {
        if (active) setEvents([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/events?q=${encodeURIComponent(q)}` : '/events');
  }

  const featuredEvents = events.slice(0, 3);
  const upcomingEvents = events.slice(0, 6);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(99,102,241,0.35),_transparent_50%),radial-gradient(circle_at_bottom_left,_rgba(14,165,233,0.2),_transparent_45%)]" />
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-semibold text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Real-time seat availability & instant passes</span>
            </div>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-6xl">
              Discover live events that move you.
            </h1>
            <p className="mt-5 text-lg text-slate-300 leading-relaxed">
              Reserve tickets for concerts, tech summits, workshops, and city festivals with
              guaranteed concurrency-safe seating and instant booking management.
            </p>

            {/* Search Bar */}
            <form
              onSubmit={handleSearch}
              className="mt-8 flex flex-col gap-3 rounded-2xl bg-white/10 p-2 backdrop-blur-md sm:flex-row"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-slate-300" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search events, venues, or categories..."
                  className="w-full rounded-xl bg-white px-4 py-3 pl-11 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-indigo-500 px-6 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-indigo-400"
              >
                Explore Events
              </button>
            </form>

            {!user && (
              <div className="mt-6 flex flex-wrap items-center gap-4 text-sm">
                <Link
                  to="/register"
                  className="font-semibold text-indigo-300 hover:text-white transition"
                >
                  Create a free account →
                </Link>
                <Link to="/login" className="text-slate-300 hover:text-white transition">
                  Already a member? Sign in
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Browse by Category</h2>
            <p className="mt-1 text-sm text-slate-600">Jump straight into what excites you most.</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {CATEGORY_CARDS.map(({ name, icon: Icon, accent }) => (
            <Link
              key={name}
              to={`/events?category=${encodeURIComponent(name)}`}
              className="group rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm transition hover:-translate-y-1 hover:shadow-md"
            >
              <div
                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${accent} text-white shadow-sm`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-800 group-hover:text-indigo-600">
                {name}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Events */}
      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-indigo-600">
              Curated Picks
            </span>
            <h2 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">Featured Events</h2>
          </div>
          <Link
            to="/events"
            className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            View all
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : featuredEvents.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No upcoming events are currently scheduled.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {featuredEvents.map((ev) => (
              <EventCard key={ev.id} event={ev} />
            ))}
          </div>
        )}
      </section>

      {/* Upcoming Events */}
      {upcomingEvents.length > 0 && (
        <section className="border-t border-slate-200 bg-white py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-8 flex items-end justify-between">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Upcoming Schedule</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Live seat availability pulled directly from the booking database.
                </p>
              </div>
              <Link
                to="/events"
                className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
              >
                Search & Filter
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {upcomingEvents.map((ev) => (
                <EventCard key={ev.id} event={ev} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
