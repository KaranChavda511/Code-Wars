// Only follow in-app paths ("/x"), never "//host" or full URLs.
export const safeRedirect = (path) =>
  typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') ? path : '/';
