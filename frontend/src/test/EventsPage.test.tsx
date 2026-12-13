import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import EventsPage from '../pages/EventsPage';
import { eventsApi } from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
  return {
    ...actual,
    eventsApi: {
      listUpcoming: vi.fn(),
      search: vi.fn(),
    },
  };
});

const mockEvents = [
  {
    id: 'evt-1',
    eventCode: 'EVT-MUS-1',
    name: 'Indie Rock Live',
    venue: 'Starlight Arena',
    city: 'Mumbai',
    category: 'Music',
    dateTime: new Date(Date.now() + 86400000 * 5).toISOString(),
    ticketPrice: 650,
    totalSeats: 100,
    availableSeats: 42,
    status: 'ACTIVE' as const,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'evt-2',
    eventCode: 'EVT-TECH-1',
    name: 'Cloud Engineering Summit',
    venue: 'Convention Center',
    city: 'Bengaluru',
    category: 'Technology',
    dateTime: new Date(Date.now() + 86400000 * 10).toISOString(),
    ticketPrice: 1500,
    totalSeats: 200,
    availableSeats: 120,
    status: 'ACTIVE' as const,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

function renderEventsPage() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <EventsPage />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('EventsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists upcoming events with price, venue, category, and available seats', async () => {
    vi.mocked(eventsApi.listUpcoming).mockResolvedValue(mockEvents);

    renderEventsPage();

    expect(await screen.findByText('Indie Rock Live')).toBeInTheDocument();
    expect(screen.getByText('Cloud Engineering Summit')).toBeInTheDocument();
    expect(screen.getByText(/42 seats left/i)).toBeInTheDocument();
    expect(screen.getByText(/₹650\.00/)).toBeInTheDocument();
  });

  it('filters events using search form', async () => {
    const user = userEvent.setup();
    vi.mocked(eventsApi.listUpcoming).mockResolvedValue(mockEvents);
    vi.mocked(eventsApi.search).mockResolvedValue([mockEvents[1]]);

    renderEventsPage();
    await screen.findByText('Indie Rock Live');

    await user.type(screen.getByPlaceholderText(/search event name/i), 'Cloud');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Cloud' }),
      );
    });

    expect(await screen.findByText('Cloud Engineering Summit')).toBeInTheDocument();
    expect(screen.queryByText('Indie Rock Live')).not.toBeInTheDocument();
  });
});
