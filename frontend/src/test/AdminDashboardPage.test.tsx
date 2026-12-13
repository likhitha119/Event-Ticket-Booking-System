import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import AdminDashboardPage from '../pages/AdminDashboardPage';
import { eventsApi, ticketsApi } from '../services/api';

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
    ticketsApi: {
      verify: vi.fn(),
      checkIn: vi.fn(),
    },
  };
});

const initialOverview = {
  summary: {
    totalEvents: 1,
    totalBookings: 2,
    totalConfirmedBookings: 1,
    totalPendingBookings: 1,
    totalCancelledBookings: 0,
    totalExpiredBookings: 0,
    pendingPayments: 1,
    totalAvailableSeats: 80,
    totalRevenue: 4000,
  },
  events: [
    {
      id: 'evt-1',
      eventCode: 'EVT-ADM-01',
      name: 'DevOps Conf',
      venue: 'Expo Center',
      city: 'Bengaluru',
      category: 'Technology',
      dateTime: new Date(Date.now() + 86400000 * 10).toISOString(),
      ticketPrice: 1000,
      totalSeats: 100,
      availableSeats: 80,
      status: 'ACTIVE' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  bookings: [],
  payments: [],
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

  it('displays enhanced metrics, manages events, and verifies ticket QR codes', async () => {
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
    vi.mocked(ticketsApi.verify).mockResolvedValue({
      valid: true,
      status: 'VALID',
      reason: 'Valid confirmed ticket',
      ticket: {
        id: 't-1',
        ticketNumber: 'TKT-12345-1-AA',
        unitIndex: 1,
        totalTickets: 2,
        status: 'VALID',
        customerName: 'Priya Sharma',
      },
      event: {
        id: 'evt-1',
        eventCode: 'EVT-ADM-01',
        name: 'DevOps Conf',
        category: 'Technology',
        venue: 'Expo Center',
        city: 'Bengaluru',
        dateTime: initialOverview.events[0].dateTime,
      },
    });

    vi.mocked(ticketsApi.checkIn).mockResolvedValue({
      checkedIn: true,
      status: 'USED',
      ticketNumber: 'TKT-12345-1-AA',
      customerName: 'Priya Sharma',
      eventName: 'DevOps Conf',
    });

    renderAdminDashboard();

    expect(await screen.findByText('DevOps Conf')).toBeInTheDocument();
    expect(screen.getByText('Total Events')).toBeInTheDocument();
    expect(screen.getByText('Confirmed Bookings')).toBeInTheDocument();
    expect(screen.getByText('Pending Payments')).toBeInTheDocument();
    expect(screen.getByText('Verified Revenue')).toBeInTheDocument();

    // Verify and check in a ticket QR code
    await user.type(screen.getByLabelText(/ticket qr verification id/i), 'STG-validtoken');
    await user.click(screen.getByRole('button', { name: /verify ticket/i }));
    expect(await screen.findByText('VALID CONFIRMED TICKET')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /mark as checked-in/i }));
    await waitFor(() => {
      expect(ticketsApi.checkIn).toHaveBeenCalledWith('STG-validtoken');
    });

    // Create a new event
    await user.type(screen.getByLabelText(/event code/i), 'EVT-NEW-02');
    await user.type(screen.getByLabelText(/event name/i), 'AI Expo');
    await user.type(screen.getByLabelText(/venue/i), 'Tech Arena');
    await user.type(screen.getByLabelText(/date & time/i), '2027-05-10T18:00');
    await user.type(screen.getByLabelText(/ticket price/i), '950');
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
