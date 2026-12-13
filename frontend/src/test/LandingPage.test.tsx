import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import LandingPage from '../pages/LandingPage';
import { eventsApi } from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
  return {
    ...actual,
    eventsApi: {
      listUpcoming: vi.fn(),
    },
  };
});

describe('LandingPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders hero, categories, and featured events from API', async () => {
    vi.mocked(eventsApi.listUpcoming).mockResolvedValue([
      {
        id: 'evt-1',
        eventCode: 'EVT-HERO-1',
        name: 'FutureStack AI Summit',
        venue: 'Moscone Center',
        city: 'Bengaluru',
        category: 'Technology',
        dateTime: new Date(Date.now() + 86400000 * 5).toISOString(),
        ticketPrice: 1490,
        totalSeats: 200,
        availableSeats: 150,
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]);

    render(
      <MemoryRouter>
        <AuthProvider>
          <LandingPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/discover live events that move you/i)).toBeInTheDocument();
    expect(screen.getByText('Browse by Category')).toBeInTheDocument();
    expect((await screen.findAllByText('FutureStack AI Summit')).length).toBeGreaterThanOrEqual(1);
  });
});
