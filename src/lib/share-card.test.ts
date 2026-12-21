import { describe, expect, it } from 'vitest';
import {
  SHARE_KEY_PATTERN,
  cardDateLine,
  cloudinaryJpeg,
  countdownLabel,
  daysUntil,
  displayLink,
  isCardSize,
  isEventSlug,
  isStatusPackKind,
  isTicketId,
  localBrandFile,
  parseDaysParam,
  shareCardFileName,
  shareCardPath,
  statusPackPath,
} from './share-card';

describe('share card URLs', () => {
  const id = '6f1c2a54-3b0e-4a8e-9a3c-2d4f5e6a7b8c';
  const key = 'Ab_-0123456789abcdefghij';

  it('carries the share key (never the ticket key) and the optional first name', () => {
    expect(SHARE_KEY_PATTERN.test(key)).toBe(true);
    expect(shareCardPath(id, key, 'story')).toBe(`/share-card/${id}/story?k=${key}`);
    expect(shareCardPath(id, key, 'square', { name: true })).toBe(`/share-card/${id}/square?k=${key}&name=1`);
    expect(shareCardFileName('wet-and-wild', 'story')).toBe('sns-wet-and-wild-status.png');
  });

  it('validates every path part before calling the API', () => {
    expect(isTicketId(id)).toBe(true);
    expect(isTicketId('../../admin')).toBe(false);
    expect(isCardSize('story') && isCardSize('square')).toBe(true);
    expect(isCardSize('poster')).toBe(false);
    expect(isEventSlug('sns-wet-and-wild')).toBe(true);
    expect(isEventSlug('Wet And Wild')).toBe(false);
    expect(isEventSlug('../x')).toBe(false);
    expect(isStatusPackKind('countdown')).toBe(true);
    expect(isStatusPackKind('anything')).toBe(false);
    expect(SHARE_KEY_PATTERN.test('short')).toBe(false);
  });
});

describe('flyer sources (never an arbitrary URL)', () => {
  it('only reads our own /brand files', () => {
    expect(localBrandFile('/brand/sns-wet-and-wild-flyer.jpg')).toBe('sns-wet-and-wild-flyer.jpg');
    expect(localBrandFile('/brand/flyer.png')).toBe('flyer.png');
    for (const bad of [
      '/brand/../.env',
      '/brand/a/b.jpg',
      '/etc/passwd',
      'brand/x.jpg',
      '/brand/x.svg',
      '/brand/.jpg',
    ]) {
      expect(localBrandFile(bad)).toBeNull();
    }
  });

  it('turns a Cloudinary flyer into a sized JPEG and refuses other hosts', () => {
    expect(cloudinaryJpeg('https://res.cloudinary.com/sns/image/upload/v1/flyers/abc.webp', 1080)).toBe(
      'https://res.cloudinary.com/sns/image/upload/f_jpg,q_80,c_limit,w_1080/v1/flyers/abc.webp',
    );
    expect(cloudinaryJpeg('https://res.cloudinary.com/sns/image/upload/v1/a.jpg', 1080, 'other')).toBeNull();
    for (const bad of [
      'http://res.cloudinary.com/sns/image/upload/v1/a.jpg',
      'https://evil.example/sns/image/upload/v1/a.jpg',
      'https://user:pass@res.cloudinary.com/sns/image/upload/v1/a.jpg',
      'https://res.cloudinary.com:8443/sns/image/upload/v1/a.jpg',
      'https://res.cloudinary.com/sns/video/upload/v1/a.mp4',
      'not a url',
    ]) {
      expect(cloudinaryJpeg(bad, 1080)).toBeNull();
    }
  });
});

describe('status pack countdown', () => {
  const party = '2026-12-19T20:00:00.000Z'; // Sat 19 Dec, 9 PM Lagos

  it('counts calendar days in Lagos time', () => {
    expect(daysUntil(party, new Date('2026-12-16T12:00:00Z'))).toBe(3);
    // 11:30 PM UTC on the 18th is already 00:30 on the 19th in Lagos.
    expect(daysUntil(party, new Date('2026-12-18T23:30:00Z'))).toBe(0);
    expect(daysUntil(party, new Date('2026-12-18T22:30:00Z'))).toBe(1);
    expect(daysUntil(party, new Date('2026-12-20T10:00:00Z'))).toBe(-1);
  });

  it('words the countdown', () => {
    expect(countdownLabel(0)).toBe('Tonight');
    expect(countdownLabel(1)).toBe('Tomorrow night');
    expect(countdownLabel(3)).toBe('3 days to go');
    expect(countdownLabel(7)).toBe('One week to go');
    expect(countdownLabel(-1)).toBeNull();
  });

  it('accepts only 0–60 for ?days=', () => {
    expect(parseDaysParam('3')).toBe(3);
    expect(parseDaysParam('0')).toBe(0);
    for (const bad of [null, '', '-1', '61', '3.5', 'abc', '100']) expect(parseDaysParam(bad)).toBeNull();
  });

  it('builds the image paths', () => {
    expect(statusPackPath('wet-and-wild', 'countdown', 'story', 3)).toBe(
      '/status-pack/wet-and-wild/countdown/story?days=3',
    );
    expect(statusPackPath('wet-and-wild', 'flyer', 'square', 3)).toBe(
      '/status-pack/wet-and-wild/flyer/square',
    );
    expect(statusPackPath('wet-and-wild', 'countdown', 'story', null)).toBe(
      '/status-pack/wet-and-wild/countdown/story',
    );
  });

  it('prints the date in Lagos time and a short link', () => {
    expect(cardDateLine(party)).toBe('SAT 19 DEC · 9PM');
    expect(cardDateLine('2026-12-19T20:30:00.000Z')).toBe('SAT 19 DEC · 9:30PM');
    expect(displayLink('https://sns.ng/e/wet-and-wild?ref=ABC1234')).toBe(
      'sns.ng/e/wet-and-wild?ref=ABC1234',
    );
  });
});
