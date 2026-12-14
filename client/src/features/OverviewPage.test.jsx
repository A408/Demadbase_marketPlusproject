// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import OverviewPage from './OverviewPage.jsx';
import { apiRequest } from '../services/api.js';

vi.mock('../services/api.js', () => ({ apiRequest: vi.fn() }));

const emptyOverview = {
  kpis: { companies: 0, contacts: 0, leads: 0, websiteEvents: 0, highIntentAccounts: 0, activeCampaigns: 0 },
  activityTrend: []
};

describe('OverviewPage getting-started experience', () => {
  beforeEach(() => apiRequest.mockResolvedValue({ data: emptyOverview }));
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it('shows role-relevant setup steps and navigates to the selected workspace page', async () => {
    const onNavigate = vi.fn();
    const user = userEvent.setup();
    render(<OverviewPage token="token" user={{ role: 'Sales Representative' }} onNavigate={onNavigate} />);

    expect(await screen.findByRole('heading', { name: 'Your first steps with MarketPulse' })).toBeInTheDocument();
    expect(screen.getByText('0/4')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Start', exact: false })[0]);
    expect(onNavigate).toHaveBeenCalledWith('Accounts');
  });

  it('does not show sales-only contact and lead steps to marketing managers', async () => {
    render(<OverviewPage token="token" user={{ role: 'Marketing Manager' }} onNavigate={vi.fn()} />);
    expect(await screen.findByRole('heading', { name: 'Your first steps with MarketPulse' })).toBeInTheDocument();
    expect(screen.getByText('0/2')).toBeInTheDocument();
    expect(screen.queryByText('Add a key contact')).not.toBeInTheDocument();
    expect(screen.queryByText('Create your first lead')).not.toBeInTheDocument();
  });

  it('hides onboarding once all available setup milestones are present', async () => {
    apiRequest.mockResolvedValue({ data: {
      kpis: { companies: 2, contacts: 3, leads: 1, websiteEvents: 8 },
      activityTrend: []
    } });
    render(<OverviewPage token="token" user={{ role: 'Sales Representative' }} onNavigate={vi.fn()} />);
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Your first steps with MarketPulse' })).not.toBeInTheDocument());
  });
});
