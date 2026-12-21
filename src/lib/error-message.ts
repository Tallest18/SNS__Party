import { ApiError } from './api';

/** A message that's safe and useful to show: the API's own message, or a friendly fallback. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    // Wrong promo / access codes: the API says how long to wait, or asks for the bot check.
    if (isCodeGuessingError(error) || error.code === 'TURNSTILE_FAILED') return error.message;
    if (error.status === 429) return 'Too many requests. Please wait a minute and try again.';
    if (error.status === 401) return 'Your session has ended. Please sign in again.';
    if (error.status === 403) return "You don't have permission to do that.";
    return error.message;
  }
  return 'Could not reach SNS. Check your connection and try again.';
}

/** Too many wrong promo or access codes (backend promo/code-guard.ts): 403 bot check or 429 wait. */
export function isCodeGuessingError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 403 || error.status === 429) &&
    (error.details as { reason?: unknown } | undefined)?.reason === 'CODE_GUESSING'
  );
}

/** The API wants a fresh Turnstile token before it checks another code. */
export function needsCodeCheckTurnstile(error: unknown): boolean {
  return isCodeGuessingError(error) && (error as ApiError).status === 403;
}
