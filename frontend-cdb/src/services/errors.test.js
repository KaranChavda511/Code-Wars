import { describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { describeLoadError, getErrorMessage, notifyError } from './errors.js';

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

const apiError = (data) => ({ response: { status: 400, data } });

describe('getErrorMessage', () => {
  it('prefers the message the server sent', () => {
    expect(getErrorMessage(apiError({ message: 'Invalid email or password' }), 'x')).toBe(
      'Invalid email or password'
    );
  });

  it('accepts a short plain-text body (e.g. a rate-limit reply)', () => {
    expect(getErrorMessage(apiError('Too many requests'), 'x')).toBe('Too many requests');
  });

  it('falls back when there is no usable message', () => {
    expect(getErrorMessage(apiError({}), 'Login failed')).toBe('Login failed');
    expect(getErrorMessage(apiError('<html>' + 'x'.repeat(300)), 'Login failed')).toBe('Login failed');
    expect(getErrorMessage(new Error('boom'), 'Login failed')).toBe('Login failed');
    expect(getErrorMessage(undefined)).toBe('Something went wrong');
  });
});

describe('notifyError', () => {
  it('toasts the resolved message', () => {
    notifyError(apiError({ message: 'Room not found' }), 'Failed');
    expect(toast.error).toHaveBeenCalledWith('Room not found');
  });

  it('skips errors the API interceptor already reported', () => {
    notifyError({ handled: true, response: { data: { message: 'x' } } }, 'Failed');
    expect(toast.error).not.toHaveBeenCalled();
  });
});

describe('describeLoadError', () => {
  it('names the real cause of a failed load', () => {
    expect(describeLoadError({ response: { status: 429, data: 'Too many requests' } })).toMatch(/Too many requests/);
    expect(describeLoadError(new Error('Network Error'))).toMatch(/didn't respond/);
    expect(describeLoadError(apiError({ message: 'Challenge not found' }))).toBe('Challenge not found');
    expect(describeLoadError(apiError({}), 'Failed to load')).toBe('Failed to load');
  });
});
