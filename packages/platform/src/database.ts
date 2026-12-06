/**
 * Prisma connection URL with timeouts that survive serverless Postgres cold
 * starts. Neon's free tier suspends an idle database; waking it can take
 * longer than Prisma's defaults (connect 5 s, pool wait 10 s), so the first
 * request after a quiet spell failed with "Timed out fetching a new connection
 * from the connection pool". Values already present in the URL win.
 */
export function databaseUrl(url: string | undefined): string | undefined {
  if (!url) return url;
  try {
    const u = new URL(url);
    if (!u.searchParams.has('connect_timeout')) u.searchParams.set('connect_timeout', '30');
    if (!u.searchParams.has('pool_timeout')) u.searchParams.set('pool_timeout', '30');
    return u.toString();
  } catch {
    return url; // not a URL we understand: leave it to Prisma
  }
}
