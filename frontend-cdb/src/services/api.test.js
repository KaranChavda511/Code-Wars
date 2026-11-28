import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError } from 'axios';
import { toast } from 'sonner';
import API from './api.js';
import { SESSION_EXPIRED_EVENT, getToken, setToken } from './session.js';

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

/** Replace the network with a fake that answers every request with `status`. */
const respondWith = (status, data = {}) => {
  API.defaults.adapter = async (config) => {
    const response = { status, data, headers: {}, config, statusText: '' };
    if (status >= 400) {
      throw new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, null, response);
    }
    return response;
  };
};

describe('API client', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    delete API.defaults.adapter;
  });

  it('sends the stored token as a Bearer header', async () => {
    setToken('abc');
    respondWith(200, { ok: true });
    const { config } = await API.get('/users/me');
    expect(config.headers.Authorization).toBe('Bearer abc');
  });

  it('sends no Authorization header when signed out', async () => {
    respondWith(200);
    const { config } = await API.get('/challenges');
    expect(config.headers.Authorization).toBeUndefined();
  });

  it('on 401 with a session: clears the token, announces expiry, marks the error handled', async () => {
    setToken('expired');
    respondWith(401, { message: 'Authorization failed' });
    const onExpired = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);

    const error = await API.get('/users/me').catch((e) => e);

    window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
    expect(getToken()).toBeNull();
    expect(onExpired).toHaveBeenCalledOnce();
    expect(error.handled).toBe(true);
    expect(toast.error).toHaveBeenCalledOnce();
  });

  it('on 401 without a session: leaves reporting to the caller', async () => {
    respondWith(401, { message: 'Invalid authorization format' });
    const error = await API.post('/code/run').catch((e) => e);
    expect(error.handled).toBeUndefined();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('does not toast ordinary API errors itself', async () => {
    respondWith(404, { message: 'Challenge not found' });
    const error = await API.get('/challenges/x').catch((e) => e);
    expect(error.response.status).toBe(404);
    expect(error.handled).toBeUndefined();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
