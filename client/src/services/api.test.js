import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from './api.js';

describe('apiRequest', () => {
  let fetchMock;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends a bearer token and JSON content type when a body is provided', async () => {
    fetchMock.mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({ data: { saved: true } })
    });

    const result = await apiRequest('/companies', {
      token: 'test-access-token',
      method: 'POST',
      body: JSON.stringify({ name: 'Acme' })
    });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toContain('/api/v1/companies');
    expect(options.method).toBe('POST');
    expect(options.headers).toMatchObject({
      Authorization: 'Bearer test-access-token',
      'Content-Type': 'application/json'
    });
    expect(result).toEqual({ data: { saved: true } });
  });

  it('returns null for a 204 response without parsing a body', async () => {
    fetchMock.mockResolvedValue({ status: 204, ok: true });

    await expect(apiRequest('/notifications/read-all')).resolves.toBeNull();
  });

  it('surfaces the API error message for unsuccessful responses', async () => {
    fetchMock.mockResolvedValue({
      status: 401,
      ok: false,
      json: async () => ({ error: { message: 'Session expired' } })
    });

    await expect(apiRequest('/auth/me')).rejects.toThrow('Session expired');
  });

  it('uses a safe fallback when an error response has no JSON message', async () => {
    fetchMock.mockResolvedValue({
      status: 500,
      ok: false,
      json: async () => { throw new Error('invalid JSON'); }
    });

    await expect(apiRequest('/health')).rejects.toThrow('The request could not be completed');
  });

  it('preserves caller-provided headers', async () => {
    fetchMock.mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({ data: [] })
    });

    await apiRequest('/companies', {
      headers: { 'X-Request-ID': 'request-123' }
    });

    expect(fetchMock.mock.calls[0][1].headers['X-Request-ID']).toBe('request-123');
  });
});
