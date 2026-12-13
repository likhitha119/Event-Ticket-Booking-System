import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import MyBookingsPage from '../pages/MyBookingsPage';
import { bookingsApi } from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
  return {
    ...actual,
    bookingsApi: {
      myBookings: vi.fn(),
      cancel: vi.fn(),
      downloadTicketPdf: vi.fn(),
    },
  };
});

const futureDate = new Date(Date.now() + 86400000 * 5).toISOString();

const mockBooking = {
  id: 'b-101',
  userId: 'u1',
  eventId: 'evt-1',
  tickets: 2,
  totalPrice: 1400,
  bookedAt: new Date().toISOString(),
  status: 'CONFIRMED' as const,
  event: {
    id: 'evt-1',
    eventCode: 'EVT-JAZZ-1',
    name: 'Blue Note Jazz Festival',
    venue: 'Jazz Hall',
    city: 'Mumbai',
    category: 'Music',
    dateTime: futureDate,
    ticketPrice: 700,
    totalSeats: 100,
    availableSeats: 50,
    status: 'ACTIVE' as const,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  payments: [
    {
      id: 'p1',
      bookingId: 'b-101',
      amount: 1400,
      currency: 'INR',
      paymentMethod: 'UPI_QR',
      provider: 'MOCK_SANDBOX',
      orderId: 'order_1',
      paymentStatus: 'SUCCESS' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
};

function renderMyBookings() {
  return render(
    <AuthContext.Provider
      value={{
        user: {
          id: 'u1',
          name: 'Alex',
          email: 'alex@example.com',
          role: 'USER',
          createdAt: new Date().toISOString(),
        },
        token: 'fake-token',
        isLoading: false,
        login: vi.fn(),
        register: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <MemoryRouter>
        <MyBookingsPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('MyBookingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.URL.createObjectURL = vi.fn(() => 'blob:pdf');
    window.URL.revokeObjectURL = vi.fn();
  });

  it('displays booking history, downloads PDF, and cancels an eligible booking', async () => {
    const user = userEvent.setup();
    vi.mocked(bookingsApi.myBookings).mockResolvedValue([mockBooking]);
    vi.mocked(bookingsApi.downloadTicketPdf).mockResolvedValue(
      new Blob(['%PDF-1.4'], { type: 'application/pdf' }),
    );
    vi.mocked(bookingsApi.cancel).mockResolvedValue({
      ...mockBooking,
      status: 'CANCELLED',
    });

    renderMyBookings();

    expect(await screen.findByText('Blue Note Jazz Festival')).toBeInTheDocument();
    expect(screen.getByText(/₹1,400\.00/)).toBeInTheDocument();
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /download pdf/i }));
    await waitFor(() => {
      expect(bookingsApi.downloadTicketPdf).toHaveBeenCalledWith('b-101');
    });

    const cancelBtn = screen.getByRole('button', { name: /cancel booking/i });
    await user.click(cancelBtn);

    await waitFor(() => {
      expect(bookingsApi.cancel).toHaveBeenCalledWith('b-101');
    });

    expect(await screen.findByText('CANCELLED')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /download pdf/i })).not.toBeInTheDocument();
  });
});
