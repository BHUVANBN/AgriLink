'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import useSWR from 'swr';
import toast from 'react-hot-toast';
import { Star, MessageSquare, CheckCircle, Flag, User, Quote, Send } from 'lucide-react';
import SupplierSidebar from '@/components/SupplierSidebar';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';
const fetcher = (url: string) => fetch(url, { credentials: 'include' }).then(r => r.json()).then(d => d.data);

type Filter = 'all' | 5 | 4 | 3 | 'critical' | 'unanswered';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All reviews' },
  { key: 5, label: '5 stars' },
  { key: 4, label: '4 stars' },
  { key: 3, label: '3 stars' },
  { key: 'critical', label: '1–2 stars' },
  { key: 'unanswered', label: 'Not replied yet' },
];

function matches(rev: any, f: Filter) {
  if (f === 'all') return true;
  if (f === 'critical') return rev.rating <= 2;
  if (f === 'unanswered') return !rev.supplierReply;
  return rev.rating === f;
}

function ReviewCard({ rev, index, onChanged }: { rev: any; index: number; onChanged: () => void }) {
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState(rev.supplierReply ?? '');
  const [busy, setBusy] = useState(false);

  async function sendReply() {
    if (text.trim().length < 2) return toast.error('Write a reply first');
    setBusy(true);
    try {
      const res = await fetch(`${API}/marketplace/reviews/${rev.id}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ reply: text.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error ?? 'Could not save reply');
      toast.success('Reply posted — the farmer has been notified');
      setReplying(false);
      onChanged();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function flag() {
    const reason = window.prompt('Why should an admin look at this review? (e.g. abusive, fake, wrong product)');
    if (!reason?.trim()) return;
    try {
      const res = await fetch(`${API}/marketplace/reviews/${rev.id}/flag`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ isFlagged: true, flagReason: reason.trim().slice(0, 300) }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error ?? 'Could not report review');
      toast.success('Reported — hidden until an admin reviews it');
      onChanged();
    } catch (err: any) {
      toast.error(err.message);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 6) * 0.05 }}
      className="bg-white border border-[#eae6de] rounded-[2.5rem] p-8 lg:p-10 shadow-soft hover:shadow-xl transition-all relative group"
    >
      <div className="flex items-start justify-between gap-4 mb-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#f8f7f4] flex items-center justify-center text-text-muted shadow-sm">
            <User className="w-6 h-6" />
          </div>
          <div>
            <p className="text-text-dark font-serif font-bold text-lg leading-none mb-1.5">Farmer</p>
            <div className="flex items-center gap-1.5">
              {rev.isVerified && (
                <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-[8px] font-black uppercase tracking-widest border border-emerald-100">
                  <CheckCircle className="w-2.5 h-2.5" /> Verified purchase
                </div>
              )}
              <span className="text-[9px] text-slate-400 font-bold">{new Date(rev.createdAt).toLocaleDateString('en-IN')}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1" aria-label={`${rev.rating} out of 5 stars`}>
          {Array.from({ length: 5 }).map((_, j) => (
            <Star key={j} className={`w-3.5 h-3.5 ${j < rev.rating ? 'text-brand-orange fill-brand-orange' : 'text-slate-200'}`} />
          ))}
        </div>
      </div>

      <div className="relative mb-6">
        <Quote className="absolute -top-4 -left-4 w-12 h-12 text-[#f8f7f4] -z-10" />
        <h4 className="text-sm font-black text-text-dark uppercase tracking-tight mb-3">{rev.title}</h4>
        <p className="text-text-muted text-sm leading-relaxed font-medium">&ldquo;{rev.body}&rdquo;</p>
      </div>

      {rev.supplierReply && !replying && (
        <div className="mb-6 p-5 rounded-2xl bg-[#f8f7f4] border border-[#eae6de]">
          <p className="text-[10px] font-black uppercase tracking-widest text-brand-green mb-2">Your reply</p>
          <p className="text-sm text-text-dark leading-relaxed">{rev.supplierReply}</p>
        </div>
      )}

      {replying && (
        <div className="mb-6 space-y-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Thank the farmer or explain how you'll fix the problem. Replies are public."
            className="w-full px-4 py-3 rounded-2xl border border-[#eae6de] text-sm"
          />
          <div className="flex gap-3">
            <button onClick={() => { setReplying(false); setText(rev.supplierReply ?? ''); }} className="px-5 py-2.5 border border-[#eae6de] rounded-xl text-[10px] font-black uppercase tracking-widest text-text-muted">
              Cancel
            </button>
            <button onClick={sendReply} disabled={busy} className="px-5 py-2.5 bg-brand-green text-white rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 disabled:opacity-50">
              <Send className="w-3.5 h-3.5" /> {busy ? 'Posting…' : 'Post reply'}
            </button>
          </div>
        </div>
      )}

      <div className="pt-6 border-t border-[#f8f7f4] flex items-center justify-between">
        {!replying ? (
          <button onClick={() => setReplying(true)} className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-[#929285] hover:text-brand-green transition-all">
            <MessageSquare className="w-4 h-4" /> {rev.supplierReply ? 'Edit reply' : 'Reply'}
          </button>
        ) : <span />}
        <button onClick={flag} title="Report to admin" aria-label="Report review to admin" className="p-3 bg-[#f8f7f4] rounded-xl text-text-muted hover:text-brand-orange transition-all">
          <Flag className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  );
}

export default function SupplierReviewsPage() {
  const { data: profile } = useSWR(`${API}/supplier/profile`, fetcher);
  const { data: reviews, isLoading, mutate } = useSWR(
    profile ? `${API}/marketplace/reviews?supplierId=${profile.id}&limit=200` : null,
    fetcher,
  );
  const [filter, setFilter] = useState<Filter>('all');

  const reviewList: any[] = reviews ?? [];
  const visible = useMemo(() => reviewList.filter((r) => matches(r, filter)), [reviewList, filter]);
  const averageRating = reviewList.length > 0
    ? (reviewList.reduce((acc, r) => acc + r.rating, 0) / reviewList.length).toFixed(1)
    : '0.0';
  const unanswered = reviewList.filter((r) => !r.supplierReply).length;

  return (
    <div className="min-h-screen bg-brand-bg font-sans">
      <SupplierSidebar pageTitle="Reviews" />

      <main className="lg:ml-72 p-6 lg:p-12">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-8 mb-16">
            <div>
              <h2 className="text-4xl font-bold text-text-dark font-serif tracking-tighter">Customer reviews</h2>
              <p className="text-text-muted text-sm mt-1">What farmers say about your products. Replies are shown publicly.</p>
            </div>

            <div className="flex items-center gap-6 bg-white p-6 rounded-3xl border border-[#eae6de] shadow-soft">
              <div className="text-center px-4 border-r border-[#f8f7f4]">
                <p className="text-[9px] text-text-muted font-black uppercase tracking-widest leading-none mb-2">Average rating</p>
                <p className="text-2xl font-black text-text-dark font-serif">{averageRating} <span className="text-xs text-brand-orange">★</span></p>
              </div>
              <div className="text-center px-4 border-r border-[#f8f7f4]">
                <p className="text-[9px] text-text-muted font-black uppercase tracking-widest leading-none mb-2">Reviews</p>
                <p className="text-2xl font-black text-text-dark font-serif">{reviewList.length}</p>
              </div>
              <div className="text-center px-4">
                <p className="text-[9px] text-text-muted font-black uppercase tracking-widest leading-none mb-2">Awaiting reply</p>
                <p className="text-2xl font-black text-text-dark font-serif">{unanswered}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 items-start">
            <div className="space-y-6">
              <h3 className="text-[10px] text-text-muted font-black uppercase tracking-widest px-4">Filter reviews</h3>
              <div className="bg-white p-2 rounded-[2rem] border border-[#eae6de] space-y-2 shadow-soft">
                {FILTERS.map((f) => {
                  const count = reviewList.filter((r) => matches(r, f.key)).length;
                  return (
                    <button
                      key={String(f.key)}
                      onClick={() => setFilter(f.key)}
                      aria-pressed={filter === f.key}
                      className={`w-full flex justify-between text-left px-6 py-4 rounded-2xl text-[11px] font-bold uppercase tracking-wider transition-all ${filter === f.key ? 'bg-text-dark text-white' : 'text-text-muted hover:bg-[#f8f7f4] hover:text-text-dark'}`}
                    >
                      <span>{f.label}</span>
                      <span className="opacity-60">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-2 space-y-8">
              {isLoading || !profile ? (
                <div className="space-y-6">
                  {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-48 bg-white border border-[#eae6de] rounded-[2.5rem] animate-pulse" />)}
                </div>
              ) : visible.length === 0 ? (
                <div className="bg-white border border-[#eae6de] rounded-[2.5rem] p-24 text-center shadow-soft">
                  <Quote className="w-12 h-12 text-slate-200 mx-auto mb-6 opacity-30" />
                  <h3 className="text-text-dark font-black text-lg">{reviewList.length === 0 ? 'No reviews yet' : 'No reviews match this filter'}</h3>
                  <p className="text-text-muted text-xs mt-2 font-medium">
                    {reviewList.length === 0 ? 'Farmers can review a product once their order is delivered.' : 'Try another filter.'}
                  </p>
                </div>
              ) : (
                visible.map((rev, i) => <ReviewCard key={rev.id} rev={rev} index={i} onChanged={() => mutate()} />)
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
