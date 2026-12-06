'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';
const COOLDOWN = 60; // matches the auth service's resend cooldown

/** "Didn't receive code? Resend" with the server's 60-second cooldown. */
export default function ResendOtpButton({ userId }: { userId: string }) {
  const [wait, setWait] = useState(COOLDOWN);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function resend() {
    if (!userId || wait > 0 || sending) return;
    setSending(true);
    try {
      const res = await fetch(`${API}/auth/resend-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success('A new code has been sent');
        setWait(COOLDOWN);
      } else {
        toast.error(json.error ?? 'Could not resend the code — please try later');
        if (typeof json.retryAfter === 'number') setWait(json.retryAfter);
      }
    } catch {
      toast.error('Could not resend the code — check your connection');
    } finally {
      setSending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={resend}
      disabled={wait > 0 || sending}
      className="text-text-muted text-sm hover:text-text-dark transition-colors disabled:opacity-60 disabled:hover:text-text-muted"
    >
      {sending ? 'Sending…' : wait > 0 ? `Didn't receive code? Resend in ${wait}s` : "Didn't receive code? Resend"}
    </button>
  );
}
