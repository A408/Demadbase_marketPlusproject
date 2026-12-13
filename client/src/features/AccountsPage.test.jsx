// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AccountsPage from './AccountsPage.jsx';
import { apiRequest } from '../services/api.js';

vi.mock('../services/api.js', () => ({ apiRequest: vi.fn() }));

const account = { _id: '507f1f77bcf86cd799439011', name: 'Acme', industry: 'Software', lifecycle: 'Prospect', intentBand: 'High', intentScore: 75, ownerId: { name: 'Sales User' } };

describe('AccountsPage AI account intelligence', () => {
  beforeEach(() => {
    apiRequest.mockImplementation(async (path) => {
      if (path.startsWith('/companies?')) return { data: [account] };
      if (path === '/companies/' + account._id) return { data: { company: account, contacts: [], leads: [], summary: { contacts: 0, leads: 0 } } };
      if (path.startsWith('/ai/accounts/')) return { data: { insight: 'Pricing engagement increased. Confirm the signal with a discovery call.', model: 'test-model', reportingPeriodDays: 30 } };
      return { data: {} };
    });
  });
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it('requests and displays a scoped AI account brief from the account detail view', async () => {
    const user = userEvent.setup();
    render(<AccountsPage token="test-token" />);
    await user.click(await screen.findByRole('button', { name: /view/i }));
    expect(await screen.findByRole('heading', { name: 'Acme' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /generate ai brief/i }));
    expect(await screen.findByText(/Pricing engagement increased/)).toBeInTheDocument();
    expect(apiRequest).toHaveBeenCalledWith(
      '/ai/accounts/' + account._id + '/intelligence?periodDays=30',
      { token: 'test-token' }
    );
  });
});
