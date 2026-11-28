// Where the backend lives. Leave both unset in development: Vite proxies `/api` and
// `/socket.io` to the backend (vite.config.js), so the app talks to its own origin.
// Set them only when the built app is served from a different origin than the API.
export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

// `undefined` makes socket.io-client connect to the page's own origin.
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined;
