// Inline field validation for the auth forms, and mapping of API `errors[]` onto fields.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * API validation errors (`{ errors: [{ path, msg }] }`) as `{ field: message }` (first message per
 * field). Returns {} when the response has none.
 */
export const fieldErrorsFrom = (error) => {
  const list = error?.response?.data?.errors;
  if (!Array.isArray(list)) return {};
  const out = {};
  for (const e of list) {
    const key = e?.path ?? e?.param;
    if (key && !out[key]) out[key] = e.msg ?? 'Check this field';
  }
  return out;
};

/** @param {{ email: string, password: string }} v */
export const validateLogin = (v) => {
  const errors = {};
  if (!v.email.trim()) errors.email = 'Enter your email';
  else if (!EMAIL.test(v.email.trim())) errors.email = 'Enter a valid email';
  if (!v.password) errors.password = 'Enter your password';
  return errors;
};

/** @param {{ username: string, email: string, password: string, confirm: string }} v */
export const validateSignup = (v) => {
  const errors = {};
  const name = v.username.trim();
  if (name.length < 3 || name.length > 30) errors.username = '3 to 30 characters';
  if (!v.email.trim()) errors.email = 'Enter your email';
  else if (!EMAIL.test(v.email.trim())) errors.email = 'Enter a valid email';
  if (v.password.length < 8 || v.password.length > 128) errors.password = '8 to 128 characters';
  if (v.confirm !== v.password) errors.confirm = 'Passwords do not match';
  return errors;
};
