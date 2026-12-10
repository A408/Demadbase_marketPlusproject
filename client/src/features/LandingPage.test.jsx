// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LandingPage from './LandingPage.jsx';

describe('public MarketPulse landing page', () => {
  it('explains the platform and opens the sign-in flow', async () => {
    const onSignIn = vi.fn();
    const user = userEvent.setup();
    render(<LandingPage onSignIn={onSignIn} />);

    expect(screen.getByRole('heading', { name: /Know your accounts/i })).toBeInTheDocument();
    expect(screen.getByText('Account intelligence')).toBeInTheDocument();
    expect(screen.getByText('Illustrative preview')).toBeInTheDocument();

    await user.click(screen.getAllByRole('button', { name: /Sign in/i })[0]);
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });
});
