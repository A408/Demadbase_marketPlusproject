// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import TrackingSetupPage from './TrackingSetupPage.jsx';

describe('TrackingSetupPage', () => {
  it('explains consent-first setup and origin registration', () => {
    render(<TrackingSetupPage />);
    expect(screen.getByRole('heading', { name: 'Tracking installation' })).toBeInTheDocument();
    expect(screen.getByText(/call grantConsent only from your existing cookie or privacy manager after the visitor accepts/i)).toBeInTheDocument();
    expect(screen.getByText(/exact website origin in the backend CORS_ORIGINS/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy snippet' })).toBeInTheDocument();
  });

  it('documents the consent callback and supported tracking events in the snippet', () => {
    render(<TrackingSetupPage />);
    expect(document.body.textContent).toContain('MarketPulseTracking');
    expect(document.body.textContent).toContain('homepage, product, pricing, brochure, contact');
    expect(document.body.textContent).toContain('revokeConsent');
  });
});
