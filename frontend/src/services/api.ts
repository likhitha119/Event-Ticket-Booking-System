import axios from 'axios';
import {
  AdminOverview,
  BookingItem,
  EventItem,
  EventSearchParams,
  EventStatus,
  PaymentItem,
  PaymentMethod,
  TicketVerificationResult,
  User,
} from '../types';

const rawApiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim().replace(/\/+$/, '');
const apiBaseUrl = rawApiUrl
  ? rawApiUrl.endsWith('/api')
    ? rawApiUrl
    : `${rawApiUrl}/api`
  : '/api';

const api = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function getErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export const authApi = {
  register: async (payload: { name: string; email: string; password: string }) => {
    const res = await api.post<{ user: User; token: string }>('/auth/register', payload);
    return res.data;
  },
  login: async (payload: { email: string; password: string }) => {
    const res = await api.post<{ user: User; token: string }>('/auth/login', payload);
    return res.data;
  },
  me: async () => {
    const res = await api.get<{ user: User }>('/auth/me');
    return res.data;
  },
};

export const eventsApi = {
  listUpcoming: async () => {
    const res = await api.get<{ events: EventItem[] }>('/events');
    return res.data.events;
  },
  search: async (params: EventSearchParams) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null),
    );
    const res = await api.get<{ events: EventItem[] }>('/events/search', { params: cleanParams });
    return res.data.events;
  },
  getById: async (id: string) => {
    const res = await api.get<{ event: EventItem }>(`/events/${id}`);
    return res.data.event;
  },
  create: async (payload: {
    eventCode: string;
    name: string;
    venue: string;
    city?: string;
    category: string;
    description?: string;
    imageUrl?: string;
    dateTime: string;
    ticketPrice: number;
    totalSeats: number;
    status?: EventStatus;
  }) => {
    const res = await api.post<{ event: EventItem }>('/events', payload);
    return res.data.event;
  },
  update: async (
    id: string,
    payload: Partial<{
      eventCode: string;
      name: string;
      venue: string;
      city: string;
      category: string;
      description: string;
      imageUrl: string;
      dateTime: string;
      ticketPrice: number;
      totalSeats: number;
      status: EventStatus;
    }>,
  ) => {
    const res = await api.put<{ event: EventItem }>(`/events/${id}`, payload);
    return res.data.event;
  },
  delete: async (id: string) => {
    const res = await api.delete<{ message: string }>(`/events/${id}`);
    return res.data;
  },
  addSeats: async (id: string, seats: number) => {
    const res = await api.post<{ event: EventItem }>(`/events/${id}/add-seats`, { seats });
    return res.data.event;
  },
  adminOverview: async () => {
    const res = await api.get<AdminOverview>('/events/admin/overview');
    return res.data;
  },
};

export const bookingsApi = {
  book: async (eventId: string, tickets: number) => {
    const res = await api.post<{ booking: BookingItem }>(`/events/${eventId}/book`, { tickets });
    return res.data.booking;
  },
  myBookings: async () => {
    const res = await api.get<{ bookings: BookingItem[] }>('/bookings/me');
    return res.data.bookings;
  },
  getById: async (bookingId: string) => {
    const res = await api.get<{ booking: BookingItem }>(`/bookings/${bookingId}`);
    return res.data.booking;
  },
  cancel: async (bookingId: string) => {
    const res = await api.post<{ booking: BookingItem }>(`/bookings/${bookingId}/cancel`);
    return res.data.booking;
  },
  downloadTicketPdf: async (bookingId: string) => {
    const res = await api.get<Blob>(`/bookings/${bookingId}/ticket`, {
      responseType: 'blob',
    });
    return res.data;
  },
};

export const paymentsApi = {
  createOrder: async (payload: {
    bookingId: string;
    paymentMethod: PaymentMethod;
    upiId?: string;
  }) => {
    const res = await api.post<{
      mode: 'MOCK_SANDBOX' | 'RAZORPAY';
      payment: PaymentItem;
      booking: BookingItem;
      upiUri: string;
    }>('/payments/create-order', payload);
    return res.data;
  },
  sandboxCallback: async (payload: { paymentId: string; outcome: 'SUCCESS' | 'FAILED' }) => {
    const res = await api.post<{
      paymentId: string;
      orderId: string;
      transactionReference: string;
      signature: string;
      outcome: 'SUCCESS' | 'FAILED';
    }>('/payments/sandbox-callback', payload);
    return res.data;
  },
  verify: async (payload: {
    paymentId: string;
    orderId: string;
    transactionReference: string;
    signature: string;
    outcome?: 'SUCCESS' | 'FAILED';
  }) => {
    const res = await api.post<{
      verified: boolean;
      payment: PaymentItem;
      booking: BookingItem;
      message?: string;
    }>('/payments/verify', payload);
    return res.data;
  },
  getStatus: async (paymentId: string) => {
    const res = await api.get<{ payment: PaymentItem }>(`/payments/${paymentId}/status`);
    return res.data.payment;
  },
};

export const ticketsApi = {
  verify: async (ticketId: string) => {
    const res = await api.get<TicketVerificationResult>(
      `/tickets/verify/${encodeURIComponent(ticketId)}`,
    );
    return res.data;
  },
  checkIn: async (ticketId: string) => {
    const res = await api.post<{
      checkedIn: boolean;
      status: string;
      ticketNumber: string;
      customerName: string;
      eventName: string;
    }>(`/tickets/verify/${encodeURIComponent(ticketId)}/check-in`);
    return res.data;
  },
};

export default api;
