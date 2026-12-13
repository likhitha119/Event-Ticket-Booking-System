export type Role = 'USER' | 'ADMIN';

export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  description?: string | null;
  imageUrl?: string | null;
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
  createdAt: string;
  updatedAt: string;
  _count?: {
    bookings: number;
  };
}

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  event: EventItem;
  user?: {
    id: string;
    name: string;
    email: string;
  };
}

export interface AdminOverview {
  summary: {
    totalEvents: number;
    totalBookings: number;
    totalAvailableSeats: number;
    totalRevenue: number;
  };
  events: EventItem[];
  bookings: BookingItem[];
}

export interface EventSearchParams {
  q?: string;
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string | number;
  maxPrice?: string | number;
}
