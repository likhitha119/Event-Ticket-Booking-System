import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import BookingConfirmationPage from '../pages/BookingConfirmationPage';
import { bookingsApi } from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
  return {
    ...actual,
    bookingsApi: {
      getById: vi.fn(),
      downloadTicketPdf: vi.fn(),
    },
  };
});

const confirmedBooking = {
  id: 'bk-999',
  userId: 'u1',
  eventId: 'evt-1',
  tickets: 2,
  totalPrice: 2998,
  bookedAt: new Date().toISOString(),
  confirmedAt: new Date().toISOString(),
  status: 'CONFIRMED' as const,
  user: {
    id: 'u1',
    name: 'Priya Sharma',
    email: 'priya@example.com',
  },
  event: {
    id: 'evt-1',
    eventCode: 'EVT-MUS-2026',
    name: 'Midnight Symphony & Electronic Live',
    venue: 'Jio World Amphitheatre',
    city: 'Mumbai',
    category: 'Music',
    dateTime: new Date(Date.now() + 86400000 * 9).toISOString(),
    ticketPrice: 1499,
    totalSeats: 240,
    availableSeats: 238,
    status: 'ACTIVE' as const,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  payments: [
    {
      id: 'pay-1',
      bookingId: 'bk-999',
      amount: 2998,
      currency: 'INR',
      paymentMethod: 'UPI_QR',
      provider: 'MOCK_SANDBOX',
      orderId: 'order_mock_999',
      transactionReference: 'UTR999999',
      paymentStatus: 'SUCCESS' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  issuedTickets: [
    {
      id: 't1',
      bookingId: 'bk-999',
      ticketNumber: 'TKT-BK999-1-AA11',
      verificationToken: 'STG-token1',
      unitIndex: 1,
      status: 'VALID' as const,
      createdAt: new Date().toISOString(),
    },
    {
      id: 't2',
      bookingId: 'bk-999',
      ticketNumber: 'TKT-BK999-2-BB22',
      verificationToken: 'STG-token2',
      unitIndex: 2,
      status: 'VALID' as const,
      createdAt: new Date().toISOString(),
    },
  ],
};

function renderConfirmation() {
  return render(
    <AuthContext.Provider
      value={{
        user: {
          id: 'u1',
          name: 'Priya Sharma',
          email: 'priya@example.com',
          role: 'USER',
          createdAt: new Date().toISOString(),
        },
        token: 'jwt-token',
        isLoading: false,
        login: vi.fn(),
        register: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <MemoryRouter initialEntries={['/bookings/bk-999/confirmed']}>
        <Routes>
          <Route path="/bookings/:bookingId/confirmed" element={<BookingConfirmationPage />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('BookingConfirmationPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.URL.createObjectURL = vi.fn(() => 'blob:mock-pdf');
    window.URL.revokeObjectURL = vi.fn();
    window.print = vi.fn();
  });

  it('displays confirmed tickets with QR codes and supports PDF download and printing', async () => {
    const user = userEvent.setup();
    vi.mocked(bookingsApi.getById).mockResolvedValue(confirmedBooking);
    vi.mocked(bookingsApi.downloadTicketPdf).mockResolvedValue(
      new Blob(['%PDF-1.4'], { type: 'application/pdf' }),
    );

    renderConfirmation();

    expect(await screen.findByText(/booking confirmed! your tickets are ready\./i)).toBeInTheDocument();
    expect(screen.getByText('TKT-BK999-1-AA11')).toBeInTheDocument();
    expect(screen.getByText('TKT-BK999-2-BB22')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /download pdf ticket/i }));
    await waitFor(() => {
      expect(bookingsApi.downloadTicketPdf).toHaveBeenCalledWith('bk-999');
    });

    await user.click(screen.getByRole('button', { name: /print ticket/i }));
    expect(window.print).toHaveBeenCalled();

    expect(screen.getByRole('link', { name: /view booking details/i })).toHaveAttribute(
      'href',
      '/bookings',
    );
    expect(screen.getByRole('link', { name: /return to home/i })).toHaveAttribute('href', '/');
  });
});
