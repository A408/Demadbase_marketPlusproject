// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import CopilotChat from './CopilotChat.jsx';
import { apiRequest } from '../services/api.js';
vi.mock('../services/api.js', () => ({ apiRequest: vi.fn() }));

describe('CopilotChat', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks(); });
  it('sends a workspace question with the session token and renders the assistant reply', async () => {
    apiRequest.mockResolvedValue({ data: { reply: 'Start with the overdue follow-ups.' } });
    render(<CopilotChat token="session-token" />);
    fireEvent.click(screen.getByRole('button', { name: /open marketpulse copilot/i }));
    fireEvent.click(screen.getByRole('button', { name: 'What should I focus on today?' }));
    await waitFor(() => expect(screen.getByText('Start with the overdue follow-ups.')).toBeInTheDocument());
    expect(apiRequest).toHaveBeenCalledWith('/copilot/chat', expect.objectContaining({
      token: 'session-token', method: 'POST', body: expect.stringContaining('What should I focus on today?')
    }));
  });
  it('shows a useful setup error returned by the API', async () => {
    apiRequest.mockRejectedValue(new Error('Copilot needs an API key'));
    render(<CopilotChat token="session-token" />);
    fireEvent.click(screen.getByRole('button', { name: /open marketpulse copilot/i }));
    fireEvent.click(screen.getByRole('button', { name: 'How can I improve my open pipeline?' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Copilot needs an API key'));
  });
});
