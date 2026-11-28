import { describe, expect, it } from 'vitest';
import { isProfileDirty, profileErrorsFrom, profileInitial, profileUpdateBody, validateProfile } from './profileForm.js';

const saved = profileInitial({ username: 'demo_player', email: 'demo@demo.codewars.dev' });

describe('isProfileDirty', () => {
  it('is clean for the saved values and for whitespace or email case only', () => {
    expect(isProfileDirty(saved, saved)).toBe(false);
    expect(isProfileDirty({ ...saved, username: ' demo_player ' }, saved)).toBe(false);
    expect(isProfileDirty({ ...saved, email: 'Demo@demo.codewars.dev' }, saved)).toBe(false);
  });

  it('is dirty for a changed name or email, or any password text', () => {
    expect(isProfileDirty({ ...saved, username: 'demo_2' }, saved)).toBe(true);
    expect(isProfileDirty({ ...saved, email: 'x@y.dev' }, saved)).toBe(true);
    expect(isProfileDirty({ ...saved, password: 'a' }, saved)).toBe(true);
    expect(isProfileDirty({ ...saved, confirm: 'a' }, saved)).toBe(true);
  });
});

describe('validateProfile', () => {
  it('accepts saved values with a blank password', () => {
    expect(validateProfile(saved)).toEqual({});
  });

  it('flags each field', () => {
    expect(validateProfile({ username: 'ab', email: 'bad', password: 'short', confirm: 'x' })).toEqual({
      username: '3 to 30 characters',
      email: 'Enter a valid email',
      password: '8 to 128 characters',
      confirm: 'Passwords do not match',
    });
    expect(validateProfile({ ...saved, email: ' ' }).email).toBe('Enter your email');
    expect(validateProfile({ ...saved, confirm: 'stray' }).confirm).toBe('Passwords do not match');
  });
});

describe('profileUpdateBody', () => {
  it('trims and sends the password only when set', () => {
    expect(profileUpdateBody({ ...saved, username: ' new_name ' })).toEqual({ username: 'new_name', email: saved.email });
    expect(profileUpdateBody({ ...saved, password: 'longenough', confirm: 'longenough' }).password).toBe('longenough');
  });
});

describe('profileErrorsFrom', () => {
  const err = (status, data) => ({ response: { status, data } });

  it('maps a 400 errors[] by path', () => {
    expect(profileErrorsFrom(err(400, { errors: [{ path: 'username', msg: 'Username must be 3-30 characters' }] }))).toEqual({
      username: 'Username must be 3-30 characters',
    });
  });

  it('puts a 409 conflict on the field it names', () => {
    expect(profileErrorsFrom(err(409, { message: 'username already in use' }))).toEqual({ username: 'That username is taken' });
    expect(profileErrorsFrom(err(409, { message: 'email already in use' }))).toEqual({ email: 'That email is already in use' });
  });

  it('returns nothing for other failures', () => {
    expect(profileErrorsFrom(err(500, { message: 'boom' }))).toEqual({});
    expect(profileErrorsFrom(new Error('network'))).toEqual({});
  });
});
