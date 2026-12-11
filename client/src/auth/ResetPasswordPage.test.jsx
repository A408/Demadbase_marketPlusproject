// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ResetPasswordPage from './ResetPasswordPage.jsx';
import { apiRequest } from '../services/api.js';

vi.mock('../services/api.js', () => ({ apiRequest: vi.fn() }));

describe('ResetPasswordPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('accepts an eight-character password in both fields', async () => {
    apiRequest.mockResolvedValue({});
    render(<ResetPasswordPage onBack={vi.fn()} token="reset-token" />);

    const password = screen.getByLabelText('New password');
    const confirmation = screen.getByLabelText('Confirm new password');
    expect(password).toHaveAttribute('minLength', '8');
    expect(confirmation).toHaveAttribute('minLength', '8');

    fireEvent.change(password, { target: { value: 'Pass1234' } });
    fireEvent.change(confirmation, { target: { value: 'Pass1234' } });
    fireEvent.click(screen.getByRole('button', { name: /save new password/i }));

    await waitFor(() => expect(apiRequest).toHaveBeenCalledWith('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token: 'reset-token', newPassword: 'Pass1234' })
    }));
    expect(await screen.findByText('PASSWORD UPDATED')).toBeInTheDocument();
  });

  it('rejects mismatched passwords before calling the API', async () => {
    render(<ResetPasswordPage onBack={vi.fn()} token="reset-token" />);
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'Pass1234' } });
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'Pass5678' } });
    fireEvent.click(screen.getByRole('button', { name: /save new password/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Your passwords do not match.');
    expect(apiRequest).not.toHaveBeenCalled();
  });
});
