// The profile edit form: initial values, dirty detection, validation, and mapping the API's
// errors (400 errors[], 409 "already in use") onto fields.
import { fieldErrorsFrom } from './formErrors.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** @typedef {{ username: string, email: string, password: string, confirm: string }} ProfileValues */

/**
 * @param {{ username?: string, email?: string } | null | undefined} user
 * @returns {ProfileValues}
 */
export const profileInitial = (user) => ({ username: user?.username ?? '', email: user?.email ?? '', password: '', confirm: '' });

/**
 * True when the form differs from what is saved (surrounding spaces in names do not count).
 * @param {ProfileValues} values
 * @param {ProfileValues} initial
 */
export const isProfileDirty = (values, initial) =>
  values.username.trim() !== initial.username.trim() ||
  values.email.trim().toLowerCase() !== initial.email.trim().toLowerCase() ||
  values.password !== '' ||
  values.confirm !== '';

/**
 * Field errors, empty when valid. The password is optional (blank keeps the current one).
 * @param {ProfileValues} v
 * @returns {Partial<Record<keyof ProfileValues, string>>}
 */
export const validateProfile = (v) => {
  /** @type {Partial<Record<keyof ProfileValues, string>>} */
  const errors = {};
  const name = v.username.trim();
  if (name.length < 3 || name.length > 30) errors.username = '3 to 30 characters';
  if (!v.email.trim()) errors.email = 'Enter your email';
  else if (!EMAIL.test(v.email.trim())) errors.email = 'Enter a valid email';
  if (v.password && (v.password.length < 8 || v.password.length > 128)) errors.password = '8 to 128 characters';
  if ((v.password || v.confirm) && v.confirm !== v.password) errors.confirm = 'Passwords do not match';
  return errors;
};

/**
 * The PUT /users/profile body: username and email, plus the password only when set.
 * @param {ProfileValues} v
 */
export const profileUpdateBody = (v) => ({
  username: v.username.trim(),
  email: v.email.trim(),
  ...(v.password ? { password: v.password } : {}),
});

/**
 * API errors as field errors: 400 `errors[]` by path, and a 409 conflict ("username already in
 * use") on the field it names. {} when the error names no field.
 * @param {any} error
 * @returns {Record<string, string>}
 */
export const profileErrorsFrom = (error) => {
  const fields = fieldErrorsFrom(error);
  if (Object.keys(fields).length) return fields;
  const status = error?.response?.status;
  const message = String(error?.response?.data?.message ?? '');
  if (status === 409 && /user\s*name/i.test(message)) return { username: 'That username is taken' };
  if (status === 409 && /e-?mail/i.test(message)) return { email: 'That email is already in use' };
  return {};
};
