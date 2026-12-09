// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AdminDashboardPage from './AdminDashboardPage.jsx';

const mocks = vi.hoisted(() => ({ apiRequest: vi.fn() }));
vi.mock('../services/api.js', () => ({ apiRequest: mocks.apiRequest }));

const analytics = {
  data: {
    periodDays: 30,
    kpis: {
      companies: 24, highIntentAccounts: 6, leads: 12, convertedLeads: 3,
      conversionRate: 25, openTasks: 8, overdueTasks: 2, activeCampaigns: 2,
      campaigns: 4, attributedRevenue: 125000, pipelineValue: 450000
    },
    leadPipeline: [
      { stage: 'Qualified', count: 5, value: 250000 },
      { stage: 'Proposal', count: 2, value: 200000 }
    ]
  }
};
const userDirectory = {
  data: [
    { _id: 'user-1', name: 'Asha Patel', email: 'asha@example.test', role: 'Sales Manager', active: true },
    { _id: 'user-2', name: 'Dev Shah', email: 'dev@example.test', role: 'Sales Representative', active: false }
  ],
  meta: { total: 2 }
};

describe('AdminDashboardPage', () => {
  beforeEach(() => {
    mocks.apiRequest.mockReset();
    mocks.apiRequest.mockImplementation((path) => Promise.resolve(
      path.startsWith('/analytics') ? analytics : userDirectory
    ));
  });

  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it('shows workspace KPIs, commercial performance and recent users from the API', async () => {
    render(<AdminDashboardPage token="admin-token" onNavigate={vi.fn()} />);

    expect(await screen.findByText('Admin dashboard')).toBeInTheDocument();
    expect(screen.getByText('24')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('₹1,25,000')).toBeInTheDocument();
    expect(screen.getByText('₹4,50,000')).toBeInTheDocument();
    expect(screen.getByText('Asha Patel')).toBeInTheDocument();
    expect(screen.getByText('Dev Shah')).toBeInTheDocument();
    expect(mocks.apiRequest).toHaveBeenCalledWith('/analytics/overview?period=30', { token: 'admin-token' });
    expect(mocks.apiRequest).toHaveBeenCalledWith('/users?limit=100', { token: 'admin-token' });
  });

  it('navigates to the selected administration module', async () => {
    const onNavigate = vi.fn();
    render(<AdminDashboardPage token="admin-token" onNavigate={onNavigate} />);

    await userEvent.click(await screen.findByRole('button', { name: /Manage users & roles/ }));
    expect(onNavigate).toHaveBeenCalledWith('Users');
  });

  it('shows an API error instead of presenting fabricated metrics', async () => {
    mocks.apiRequest.mockRejectedValue(new Error('Analytics service unavailable'));
    render(<AdminDashboardPage token="admin-token" onNavigate={vi.fn()} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Analytics service unavailable');
    expect(screen.queryByText('24')).not.toBeInTheDocument();
  });
});
