import { toast } from 'sonner';

/** The message to show for a failed API call: the server's own message when it sent one. */
export const getErrorMessage = (error, fallback = 'Something went wrong') => {
  const data = error?.response?.data;
  if (typeof data?.message === 'string' && data.message) return data.message;
  // e.g. a plain-text rate-limit reply
  if (typeof data === 'string' && data && data.length <= 200) return data;
  return fallback;
};

/**
 * Toast an API error once. Errors the axios interceptor already reported (expired session,
 * network down) are marked `handled` and skipped, so the user never gets two toasts.
 */
export const notifyError = (error, fallback) => {
  if (error?.handled) return;
  toast.error(getErrorMessage(error, fallback));
};

/**
 * Why a load failed, in words for an inline error card (pages that show a card do not toast too):
 * rate limit, no response, or the server's own message.
 */
export const describeLoadError = (error, fallback = 'Something went wrong. Please try again.') => {
  const status = error?.response?.status;
  if (status === 429) return 'Too many requests. Please wait a minute, then retry.';
  if (error && !error.response) return "The server didn't respond. Check that the backend is running, then retry.";
  return getErrorMessage(error, fallback);
};
