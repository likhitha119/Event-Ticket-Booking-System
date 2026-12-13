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
    },
  };
});

const futureDate = new Date(Date.now() + 86400000 * 5).toISOString();

const mockBooking = {
  id: 'b-101',
  userId: 'u1',
  eventId: 'evt-1',
  tickets: 2,
  totalPrice: 140,
  bookedAt: new Date().toISOString(),
  status: 'CONFIRMED' as const,
  event: {
    id: 'evt-1',
    eventCode: 'EVT-JAZZ-1',
    name: 'Blue Note Jazz Festival',
    venue: 'Jazz Hall',
    category: 'Music',
    dateTime: futureDate,
    ticketPrice: 70,
    totalSeats: 100,
    availableSeats: 50,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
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
  });

  it('displays booking history and cancels an eligible booking', async () => {
    const user = userEvent.setup();
    vi.mocked(bookingsApi.myBookings).mockResolvedValue([mockBooking]);
    vi.mocked(bookingsApi.cancel).mockResolvedValue({
      ...mockBooking,
      status: 'CANCELLED',
    });

    renderMyBookings();

    expect(await screen.findByText('Blue Note Jazz Festival')).toBeInTheDocument();
    expect(screen.getByText(/\$140\.00/)).toBeInTheDocument();
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument();

    const cancelBtn = screen.getByRole('button', { name: /cancel booking/i });
    await user.click(cancelBtn);

    await waitFor(() => {
      expect(bookingsApi.cancel).toHaveBeenCalledWith('b-101');
    });

    expect(await screen.findByText('CANCELLED')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument();
  });
});
