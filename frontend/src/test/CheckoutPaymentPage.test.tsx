import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import CheckoutPaymentPage from '../pages/CheckoutPaymentPage';
import { bookingsApi, paymentsApi } from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
  return {
    ...actual,
    bookingsApi: {
      getById: vi.fn(),
    },
    paymentsApi: {
      createOrder: vi.fn(),
      sandboxCallback: vi.fn(),
      verify: vi.fn(),
    },
  };
});

const mockBooking = {
  id: 'bk-101',
  userId: 'u1',
  eventId: 'evt-1',
  tickets: 2,
  totalPrice: 1798,
  bookedAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 600_000).toISOString(),
  status: 'PENDING' as const,
  event: {
    id: 'evt-1',
    eventCode: 'EVT-MUS-02',
    name: 'Indie Monsoon Acoustic Tour',
    venue: 'Phoenix Courtyard',
    city: 'Bengaluru',
    category: 'Music',
    dateTime: new Date(Date.now() + 86400000 * 5).toISOString(),
    ticketPrice: 899,
    totalSeats: 180,
    availableSeats: 178,
    status: 'ACTIVE' as const,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
};

function renderCheckout() {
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
      <MemoryRouter initialEntries={['/checkout/bk-101']}>
        <Routes>
          <Route path="/checkout/:bookingId" element={<CheckoutPaymentPage />} />
          <Route path="/bookings/:bookingId/confirmed" element={<div>Confirmed Landing</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('CheckoutPaymentPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays mock sandbox UPI checkout, validates UPI ID, and verifies successful payment', async () => {
    const user = userEvent.setup();
    vi.mocked(bookingsApi.getById).mockResolvedValue(mockBooking);
    vi.mocked(paymentsApi.createOrder).mockResolvedValue({
      mode: 'MOCK_SANDBOX',
      booking: mockBooking,
      upiUri: 'upi://pay?pa=stagepulse@upi&am=1798.00&cu=INR',
      payment: {
        id: 'pay-1',
        bookingId: 'bk-101',
        amount: 1798,
        currency: 'INR',
        paymentMethod: 'UPI_ID',
        provider: 'MOCK_SANDBOX',
        orderId: 'order_mock_123',
        paymentStatus: 'PENDING',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
    vi.mocked(paymentsApi.sandboxCallback).mockResolvedValue({
      paymentId: 'pay-1',
      orderId: 'order_mock_123',
      transactionReference: 'UTR123456',
      signature: 'valid-hmac',
      outcome: 'SUCCESS',
    });
    vi.mocked(paymentsApi.verify).mockResolvedValue({
      verified: true,
      booking: { ...mockBooking, status: 'CONFIRMED' },
      payment: {
        id: 'pay-1',
        bookingId: 'bk-101',
        amount: 1798,
        currency: 'INR',
        paymentMethod: 'UPI_ID',
        provider: 'MOCK_SANDBOX',
        orderId: 'order_mock_123',
        transactionReference: 'UTR123456',
        paymentStatus: 'SUCCESS',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });

    renderCheckout();

    expect(await screen.findByText(/mock \/ sandbox payment mode/i)).toBeInTheDocument();
    expect(screen.getByText(/₹1,798\.00/)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/upi id/i), 'priya@okaxis');
    await user.click(screen.getByRole('button', { name: /simulate successful upi payment/i }));

    await waitFor(() => {
      expect(paymentsApi.createOrder).toHaveBeenCalledWith({
        bookingId: 'bk-101',
        paymentMethod: 'UPI_ID',
        upiId: 'priya@okaxis',
      });
      expect(paymentsApi.verify).toHaveBeenCalled();
    });

    expect(await screen.findByText('Confirmed Landing')).toBeInTheDocument();
  });

  it('shows failed payment status and allows retry when sandbox payment fails', async () => {
    const user = userEvent.setup();
    vi.mocked(bookingsApi.getById).mockResolvedValue(mockBooking);
    vi.mocked(paymentsApi.createOrder).mockResolvedValue({
      mode: 'MOCK_SANDBOX',
      booking: mockBooking,
      upiUri: 'upi://pay?pa=stagepulse@upi&am=1798.00&cu=INR',
      payment: {
        id: 'pay-2',
        bookingId: 'bk-101',
        amount: 1798,
        currency: 'INR',
        paymentMethod: 'GPAY',
        provider: 'MOCK_SANDBOX',
        orderId: 'order_mock_456',
        paymentStatus: 'PENDING',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });
    vi.mocked(paymentsApi.sandboxCallback).mockResolvedValue({
      paymentId: 'pay-2',
      orderId: 'order_mock_456',
      transactionReference: 'UTRFAIL1',
      signature: 'valid-hmac',
      outcome: 'FAILED',
    });
    vi.mocked(paymentsApi.verify).mockRejectedValue(
      new Error('UPI payment failed. You can retry payment before your seat hold expires.'),
    );

    renderCheckout();

    await screen.findByText(/mock \/ sandbox payment mode/i);
    await user.click(screen.getByRole('button', { name: /google pay/i }));
    await user.click(screen.getByRole('button', { name: /simulate failed payment/i }));

    expect(
      await screen.findByText(/upi payment failed/i),
    ).toBeInTheDocument();
  });
});
