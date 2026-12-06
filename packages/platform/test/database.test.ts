import { describe, it, expect } from 'vitest';
import { databaseUrl } from '../src/database.js';

describe('databaseUrl()', () => {
  it('adds cold-start timeouts and keeps existing params', () => {
    const u = new URL(databaseUrl('postgresql://u:p@host.neon.tech/db?sslmode=require')!);
    expect(u.searchParams.get('sslmode')).toBe('require');
    expect(u.searchParams.get('connect_timeout')).toBe('30');
    expect(u.searchParams.get('pool_timeout')).toBe('30');
    expect(u.password).toBe('p');
  });

  it('never overrides values set in the URL', () => {
    const u = new URL(databaseUrl('postgresql://u:p@h/db?connect_timeout=5')!);
    expect(u.searchParams.get('connect_timeout')).toBe('5');
  });

  it('passes through empty or unparseable values', () => {
    expect(databaseUrl(undefined)).toBeUndefined();
    expect(databaseUrl('not a url')).toBe('not a url');
  });
});
