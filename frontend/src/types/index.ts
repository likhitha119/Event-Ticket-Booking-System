export type Role = 'USER' | 'ADMIN';

export type EventStatus = 'ACTIVE' | 'CANCELLED' | 'COMPLETED';

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';

export type PaymentStatus = 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';

export type PaymentMethod = 'UPI_ID' | 'UPI_QR' | 'GPAY' | 'PHONEPE' | 'PAYTM' | 'RAZORPAY_UPI';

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
  city: string;
  category: string;
  description?: string | null;
  imageUrl?: string | null;
  dateTime: string;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
  status: EventStatus;
  createdAt: string;
  updatedAt: string;
  _count?: {
    bookings: number;
  };
}

export interface PaymentItem {
  id: string;
  bookingId: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  provider: string;
  orderId: string;
  upiId?: string | null;
  transactionReference?: string | null;
  paymentStatus: PaymentStatus;
  failureReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IssuedTicketItem {
  id: string;
  bookingId: string;
  ticketNumber: string;
  verificationToken: string;
  unitIndex: number;
  status: 'VALID' | 'CANCELLED' | 'USED';
  createdAt: string;
}

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  expiresAt?: string | null;
  confirmedAt?: string | null;
  status: BookingStatus;
  event: EventItem;
  user?: {
    id: string;
    name: string;
    email: string;
  };
  payments?: PaymentItem[];
  issuedTickets?: IssuedTicketItem[];
}

export interface AdminOverview {
  summary: {
    totalEvents: number;
    totalBookings: number;
    totalConfirmedBookings: number;
    totalPendingBookings: number;
    totalCancelledBookings: number;
    totalExpiredBookings: number;
    pendingPayments: number;
    totalAvailableSeats: number;
    totalRevenue: number;
  };
  events: EventItem[];
  bookings: BookingItem[];
  payments: PaymentItem[];
}

export interface EventSearchParams {
  q?: string;
  name?: string;
  venue?: string;
  city?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string | number;
  maxPrice?: string | number;
}

export interface TicketVerificationResult {
  found?: boolean;
  valid: boolean;
  status: string;
  reason?: string;
  message?: string;
  bookingStatus?: BookingStatus;
  ticket?: {
    id: string;
    ticketNumber: string;
    unitIndex: number;
    totalTickets: number;
    status: string;
    customerName?: string;
  };
  event?: {
    id: string;
    eventCode: string;
    name: string;
    category: string;
    venue: string;
    city: string;
    dateTime: string;
  };
}
