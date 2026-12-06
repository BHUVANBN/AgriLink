'use client';

import { useEffect, useState } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

export interface QuoteGroup {
  supplierId: string;
  supplierName: string | null;
  taxRate: number;
  taxInclusive: boolean;
  subtotalPaise: number;
  taxPaise: number;
  shippingPaise: number;
  totalPaise: number;
}

export interface CheckoutQuote {
  groups: QuoteGroup[];
  subtotalPaise: number;
  taxPaise: number;
  shippingPaise: number;
  totalPaise: number;
}

/**
 * Server-side price of the cart, computed exactly as POST /marketplace/orders
 * will charge it (one order per supplier, each with its own GST and shipping).
 * The browser never computes totals itself.
 */
export function useCheckoutQuote(items: { productId: string; quantity: number }[]) {
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const key = items.map((i) => `${i.productId}:${i.quantity}`).join(',');

  useEffect(() => {
    if (!key) {
      setQuote(null);
      setError(null);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_URL}/marketplace/orders/quote`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          signal: ctrl.signal,
          body: JSON.stringify({ items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })) }),
        });
        const json = await res.json();
        if (json.success) {
          setQuote(json.data);
          setError(null);
        } else {
          const unavailable = (json.details ?? []).map((d: any) => d.name ?? d.productId).join(', ');
          setQuote(null);
          setError(unavailable ? `No longer available: ${unavailable}` : (json.error ?? 'Could not price your cart'));
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') setError('Could not price your cart');
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { quote, error, loading };
}
