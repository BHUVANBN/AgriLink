/**
 * Farmer Service — RTC land extent parsing (1 acre = 40 guntas = 640 annas)
 */
import { describe, it, expect } from 'vitest';
import { parseExtentToAcres } from '../../src/utils/logic.js';

describe('parseExtentToAcres()', () => {
  it('parses worded acres + guntas from OCR', () => {
    expect(parseExtentToAcres('2 Acre 10 Gunta')).toBe(2.25);
    expect(parseExtentToAcres('1 Acre 20 Gunta')).toBe(1.5);
    expect(parseExtentToAcres('3 acres 0 guntas')).toBe(3);
  });

  it('parses guntas or annas alone', () => {
    expect(parseExtentToAcres('20 Guntas')).toBe(0.5);
    expect(parseExtentToAcres('1 acre 10 guntas 8 annas')).toBeCloseTo(1.2625, 2);
  });

  it('parses Kannada words and digits', () => {
    expect(parseExtentToAcres('೨ ಎಕರೆ ೧೦ ಗುಂಟೆ')).toBe(2.25);
  });

  it('keeps the Bhoomi A-G-A and hectare formats', () => {
    expect(parseExtentToAcres('2-34-0')).toBe(2.85);
    expect(parseExtentToAcres('2.34.0')).toBe(2.85);
    expect(parseExtentToAcres('1.012 Ha')).toBe(2.501);
  });

  it('returns 0 for empty input', () => {
    expect(parseExtentToAcres('')).toBe(0);
  });
});
