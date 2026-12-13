import { Link } from 'react-router-dom';
import { Calendar, MapPin, Ticket, ArrowRight } from 'lucide-react';
import { EventItem } from '../types';

const CATEGORY_FALLBACK_IMAGES: Record<string, string> = {
  technology: '/images/event-tech.svg',
  music: '/images/event-music.svg',
  arts: '/images/event-arts.svg',
  sports: '/images/event-sports.svg',
  workshop: '/images/event-workshop.svg',
  'food & drink': '/images/event-food.svg',
  theatre: '/images/event-theatre.svg',
  comedy: '/images/event-comedy.svg',
  cultural: '/images/event-cultural.svg',
  college: '/images/event-college.svg',
  business: '/images/event-business.svg',
  'dance & entertainment': '/images/event-dance.svg',
};

export function resolveEventImage(event: Pick<EventItem, 'imageUrl' | 'category'>): string {
  if (event.imageUrl) return event.imageUrl;
  const key = event.category.toLowerCase();
  return CATEGORY_FALLBACK_IMAGES[key] || '/images/event-tech.svg';
}

export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatEventDate(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function EventCard({ event }: { event: EventItem }) {
  const soldOut = event.availableSeats <= 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative h-44 overflow-hidden bg-slate-900">
        <img
          src={resolveEventImage(event)}
          alt={event.name}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
        <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-indigo-700 shadow-sm backdrop-blur">
          {event.category}
        </span>
        {event.city && (
          <span className="absolute right-4 top-4 rounded-full bg-slate-950/75 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
            {event.city}
          </span>
        )}
        <span className="absolute bottom-3 left-4 rounded-md bg-slate-950/75 px-2.5 py-1 text-xs font-medium text-slate-200">
          {event.eventCode}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-lg font-bold text-slate-900 line-clamp-2 group-hover:text-indigo-600 transition-colors">
          {event.name}
        </h3>

        <div className="mt-3 space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-indigo-500" />
            <span>{formatEventDate(event.dateTime)}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-indigo-500" />
            <span className="line-clamp-1">
              {event.venue}
              {event.city ? `, ${event.city}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Ticket className="h-4 w-4 shrink-0 text-indigo-500" />
            <span className={soldOut ? 'font-semibold text-rose-600' : 'font-medium text-emerald-700'}>
              {soldOut ? 'Sold out' : `${event.availableSeats} seats left`}
            </span>
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 mt-5">
          <div>
            <p className="text-xs uppercase tracking-wider text-slate-400">From</p>
            <p className="text-xl font-extrabold text-slate-900">{formatCurrency(event.ticketPrice)}</p>
          </div>
          <Link
            to={`/events/${event.id}`}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
              soldOut
                ? 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                : 'bg-indigo-600 text-white shadow-sm hover:bg-indigo-700'
            }`}
          >
            {soldOut ? 'View Details' : 'Book Now'}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </article>
  );
}
