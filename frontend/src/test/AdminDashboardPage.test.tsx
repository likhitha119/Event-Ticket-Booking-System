import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import AdminDashboardPage from '../pages/AdminDashboardPage';
import { eventsApi } from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
  return {
    ...actual,
    eventsApi: {
      adminOverview: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      addSeats: vi.fn(),
    },
  };
});

const initialOverview = {
  summary: {
    totalEvents: 1,
    totalBookings: 2,
    totalAvailableSeats: 80,
    totalRevenue: 400,
  },
  events: [
    {
      id: 'evt-1',
      eventCode: 'EVT-ADM-01',
      name: 'DevOps Conf',
      venue: 'Expo Center',
      category: 'Technology',
      dateTime: new Date(Date.now() + 86400000 * 10).toISOString(),
      ticketPrice: 100,
      totalSeats: 100,
      availableSeats: 80,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  bookings: [],
};

function renderAdminDashboard() {
  return render(
    <AuthContext.Provider
      value={{
        user: {
          id: 'admin-1',
          name: 'System Admin',
          email: 'admin@eventhub.local',
          role: 'ADMIN',
          createdAt: new Date().toISOString(),
        },
        token: 'admin-token',
        isLoading: false,
        login: vi.fn(),
        register: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <MemoryRouter>
        <AdminDashboardPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('AdminDashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays metrics and creates, adds seats to, and deletes events', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.adminOverview).mockResolvedValue(initialOverview);
    vi.mocked(eventsApi.create).mockResolvedValue({
      ...initialOverview.events[0],
      id: 'evt-2',
      eventCode: 'EVT-NEW-02',
      name: 'AI Expo',
    });
    vi.mocked(eventsApi.addSeats).mockResolvedValue({
      ...initialOverview.events[0],
      totalSeats: 120,
      availableSeats: 100,
    });
    vi.mocked(eventsApi.delete).mockResolvedValue({ message: 'Event deleted successfully' });

    renderAdminDashboard();

    expect(await screen.findByText('DevOps Conf')).toBeInTheDocument();
    expect(screen.getByText('Total Events')).toBeInTheDocument();
    expect(screen.getByText('Total Bookings')).toBeInTheDocument();
    expect(screen.getByText('Available Seats')).toBeInTheDocument();

    // Create a new event
    await user.type(screen.getByLabelText(/event code/i), 'EVT-NEW-02');
    await user.type(screen.getByLabelText(/event name/i), 'AI Expo');
    await user.type(screen.getByLabelText(/venue/i), 'Tech Arena');
    await user.type(screen.getByLabelText(/date & time/i), '2027-05-10T18:00');
    await user.type(screen.getByLabelText(/ticket price/i), '95');
    await user.type(screen.getByLabelText(/total seats/i), '150');
    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(eventsApi.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventCode: 'EVT-NEW-02',
          name: 'AI Expo',
          venue: 'Tech Arena',
        }),
      );
    });

    // Add seats to existing event
    await user.click(screen.getByRole('button', { name: /\+10 seats/i }));
    await waitFor(() => {
      expect(eventsApi.addSeats).toHaveBeenCalledWith('evt-1', 10);
    });

    // Delete event
    await user.click(screen.getByRole('button', { name: /delete devops conf/i }));
    await waitFor(() => {
      expect(eventsApi.delete).toHaveBeenCalledWith('evt-1');
    });
  });
});
