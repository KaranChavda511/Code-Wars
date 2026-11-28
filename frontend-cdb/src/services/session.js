// The one place that knows where the auth token is kept.
const TOKEN_KEY = 'token';

// Fired when the API rejects the stored token, so AuthContext can drop the user
// without a full page reload.
export const SESSION_EXPIRED_EVENT = 'cdb:session-expired';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);
