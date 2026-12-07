import { describe, it, expect } from 'vitest';
import { addressText } from '../../src/utils/documents.js';

describe('addressText()', () => {
  it('returns the text of a sign-up placeholder address', () => {
    expect(addressText({ text: 'Pending full entry' })).toBe('Pending full entry');
  });

  it('joins structured address parts, skipping blanks and repeats', () => {
    expect(addressText({ street: 'B.M. Road', area: 'Hunsur', city: 'Hunsur', district: 'Mysuru', state: 'Karnataka', pincode: '571105' }))
      .toBe('B.M. Road, Hunsur, Mysuru, Karnataka, 571105');
  });

  it('returns an empty string for an empty object', () => {
    expect(addressText({})).toBe('');
  });
});
