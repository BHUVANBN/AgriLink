'use client';

import type { CheckoutQuote } from '@/lib/marketplace/quote';
import { inr } from '@/lib/marketplace/format';

/** Totals as the server will charge them. Shows a placeholder until priced. */
export default function CheckoutSummary({
  quote,
  error,
  loading,
}: {
  quote: CheckoutQuote | null;
  error: string | null;
  loading: boolean;
}) {
  if (error) {
    return <p className="text-sm font-bold text-red-600 bg-red-50 border border-red-100 rounded-2xl p-4">{error}</p>;
  }
  if (!quote) {
    return <p className="text-sm text-text-muted">{loading ? 'Calculating total…' : '—'}</p>;
  }

  const suppliers = quote.groups.length;
  const allInclusive = quote.groups.every((g) => g.taxInclusive);
  const row = 'flex justify-between text-sm';
  const label = 'text-text-muted font-bold uppercase tracking-wider text-[10px]';

  return (
    <div className={`space-y-4 ${loading ? 'opacity-60' : ''}`}>
      <div className={row}>
        <span className={label}>Items</span>
        <span className="text-text-dark font-bold">{inr(quote.subtotalPaise + (allInclusive ? quote.taxPaise : 0))}</span>
      </div>
      <div className={row}>
        <span className={label}>GST {allInclusive ? '(included in price)' : ''}</span>
        <span className="text-text-dark font-bold">{allInclusive ? inr(quote.taxPaise) : `+ ${inr(quote.taxPaise)}`}</span>
      </div>
      <div className={row}>
        <span className={label}>
          Shipping{suppliers > 1 ? ` (${suppliers} suppliers)` : ''}
        </span>
        <span className="text-text-dark font-bold">{inr(quote.shippingPaise)}</span>
      </div>
      {suppliers > 1 && (
        <p className="text-[11px] text-text-muted leading-relaxed">
          Items from {suppliers} suppliers ship separately, so each order has its own shipping charge.
        </p>
      )}
      <div className="pt-4 border-t border-[#f8f7f4] flex justify-between items-center">
        <span className="text-text-dark font-serif font-bold text-lg">Total Amount</span>
        <span className="text-brand-green font-bold text-2xl">{inr(quote.totalPaise)}</span>
      </div>
    </div>
  );
}
