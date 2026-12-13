import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import EventDetailsPage from '../pages/EventDetailsPage';
import { bookingsApi, eventsApi } from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
  return {
    ...actual,
    eventsApi: {
      getById: vi.fn(),
    },
    bookingsApi: {
      book: vi.fn(),
    },
  };
});

const mockEvent = {
  id: 'evt-1',
  eventCode: 'EVT-LIVE-01',
  name: 'Symphony Live Gala',
  venue: 'Grand Theater',
  city: 'Mumbai',
  category: 'Music',
  description: 'A night of classical and modern orchestral arrangements.',
  dateTime: new Date(Date.now() + 86400000 * 7).toISOString(),
  ticketPrice: 500,
  totalSeats: 100,
  availableSeats: 10,
  status: 'ACTIVE' as const,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

function renderEventDetails() {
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
      <MemoryRouter initialEntries={['/events/evt-1']}>
        <Routes>
          <Route path="/events/:id" element={<EventDetailsPage />} />
          <Route path="/checkout/:bookingId" element={<div>UPI Checkout Route</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('EventDetailsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('calculates total price dynamically in INR and continues to UPI payment checkout', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.getById).mockResolvedValue(mockEvent);
    vi.mocked(bookingsApi.book).mockResolvedValue({
      id: 'b-1',
      userId: 'u1',
      eventId: 'evt-1',
      tickets: 3,
      totalPrice: 1500,
      bookedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      status: 'PENDING',
      event: { ...mockEvent, availableSeats: 7 },
    });

    renderEventDetails();

    expect(await screen.findByText('Symphony Live Gala')).toBeInTheDocument();
    expect(screen.getByTestId('total-amount')).toHaveTextContent('₹500.00');

    const incrementBtn = screen.getByRole('button', { name: /increase tickets/i });
    await user.click(incrementBtn);
    await user.click(incrementBtn);

    expect(screen.getByTestId('total-amount')).toHaveTextContent('₹1,500.00');

    await user.click(screen.getByRole('button', { name: /continue to payment/i }));

    await waitFor(() => {
      expect(bookingsApi.book).toHaveBeenCalledWith('evt-1', 3);
    });

    expect(await screen.findByText('UPI Checkout Route')).toBeInTheDocument();
  });
});
