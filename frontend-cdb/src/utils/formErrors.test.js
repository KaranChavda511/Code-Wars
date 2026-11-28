import { describe, expect, it } from 'vitest';
import { fieldErrorsFrom, validateLogin, validateSignup } from './formErrors.js';

describe('fieldErrorsFrom', () => {
  it('maps API errors[] onto fields, first message per field', () => {
    const error = {
      response: {
        data: {
          errors: [
            { path: 'username', msg: 'Username must be 3-30 characters' },
            { path: 'email', msg: 'Invalid email' },
            { path: 'email', msg: 'Email taken' },
          ],
        },
      },
    };
    expect(fieldErrorsFrom(error)).toEqual({ username: 'Username must be 3-30 characters', email: 'Invalid email' });
  });

  it('returns nothing for errors without fields', () => {
    expect(fieldErrorsFrom({ response: { data: { message: 'Invalid email or password' } } })).toEqual({});
    expect(fieldErrorsFrom(undefined)).toEqual({});
  });
});

describe('validateLogin', () => {
  it('asks for both fields and a real email', () => {
    expect(validateLogin({ email: '', password: '' })).toEqual({ email: 'Enter your email', password: 'Enter your password' });
    expect(validateLogin({ email: 'demo@', password: 'x' })).toEqual({ email: 'Enter a valid email' });
    expect(validateLogin({ email: ' demo@demo.codewars.dev ', password: 'x' })).toEqual({});
  });
});

describe('validateSignup', () => {
  const ok = { username: 'demo_player', email: 'a@b.dev', password: 'CodeWars@2026', confirm: 'CodeWars@2026' };

  it('accepts a valid form', () => {
    expect(validateSignup(ok)).toEqual({});
  });

  it('checks the API limits and that the passwords match', () => {
    expect(validateSignup({ ...ok, username: 'ab' }).username).toBe('3 to 30 characters');
    expect(validateSignup({ ...ok, username: 'x'.repeat(31) }).username).toBe('3 to 30 characters');
    expect(validateSignup({ ...ok, password: 'short', confirm: 'short' }).password).toBe('8 to 128 characters');
    expect(validateSignup({ ...ok, confirm: 'different' }).confirm).toBe('Passwords do not match');
    expect(validateSignup({ ...ok, email: 'nope' }).email).toBe('Enter a valid email');
  });
});
