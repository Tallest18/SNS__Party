import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { errorMessage, isCodeGuessingError, needsCodeCheckTurnstile } from './error-message';

const guessing = (status: number, message: string) =>
  new ApiError(status, status === 429 ? 'RATE_LIMITED' : 'TURNSTILE_FAILED', message, {
    reason: 'CODE_GUESSING',
  });

describe('errorMessage', () => {
  it('passes on what the API says about wrong codes (wait time, bot check)', () => {
    const blocked = guessing(429, 'Too many wrong codes. Please wait 12 minutes and try again.');
    const check = guessing(403, 'Too many wrong codes. Complete the bot check, then try the code again.');
    expect(errorMessage(blocked)).toBe(blocked.message);
    expect(errorMessage(check)).toBe(check.message);
    expect(isCodeGuessingError(blocked) && isCodeGuessingError(check)).toBe(true);
    expect(needsCodeCheckTurnstile(check)).toBe(true);
    expect(needsCodeCheckTurnstile(blocked)).toBe(false);
  });

  it('shows the bot-check message instead of "no permission"', () => {
    const error = new ApiError(
      403,
      'TURNSTILE_FAILED',
      'Bot check failed. Please refresh the page and try again.',
    );
    expect(errorMessage(error)).toBe(error.message);
  });

  it('keeps the generic wording for other 403 and 429 errors', () => {
    expect(errorMessage(new ApiError(403, 'FORBIDDEN', 'raw'))).toBe("You don't have permission to do that.");
    expect(errorMessage(new ApiError(429, 'RATE_LIMITED', 'raw'))).toMatch(/Too many requests/);
    expect(isCodeGuessingError(new ApiError(429, 'RATE_LIMITED', 'raw'))).toBe(false);
    expect(needsCodeCheckTurnstile(new Error('x'))).toBe(false);
  });
});
