'use client';

import React, { useState, useEffect } from 'react';
import { Users, Timer, Target, ArrowRight, ShieldCheck, ShoppingBag, CheckCircle2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

type Address = { name: string; phone: string; street: string; city: string; state: string; pincode: string };

function PledgeModal({ deal, existing, onClose, onDone }: { deal: any; existing?: any; onClose: () => void; onDone: () => void }) {
  const { user } = useAuth();
  const [quantity, setQuantity] = useState<number>(existing?.quantity ?? 1);
  const [addr, setAddr] = useState<Address>(() => ({
    name: existing?.shippingAddress?.name ?? user?.fullName ?? '',
    phone: existing?.shippingAddress?.phone ?? '',
    street: existing?.shippingAddress?.street ?? '',
    city: existing?.shippingAddress?.city ?? '',
    state: existing?.shippingAddress?.state ?? 'Karnataka',
    pincode: existing?.shippingAddress?.pincode ?? '',
  }));
  const [saving, setSaving] = useState(false);
  const set = (k: keyof Address) => (e: React.ChangeEvent<HTMLInputElement>) => setAddr((a) => ({ ...a, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/marketplace/community/deals/${deal.id}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ quantity, shippingAddress: addr }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not join this deal');
      toast.success(existing ? 'Pledge updated' : 'You joined the group buy!');
      onDone();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  }

  const input = 'w-full px-4 py-3 rounded-xl border border-[#eae6de] focus:border-brand-green outline-none text-sm';
  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="bg-white rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-text-muted">Group buy</p>
            <h3 className="text-lg font-serif font-bold text-text-dark">{deal.title}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-2 rounded-full hover:bg-[#f8f7f4]"><X className="w-5 h-5 text-text-muted" /></button>
        </div>
        <label className="block text-sm font-bold text-text-dark">
          Quantity
          <input type="number" min={1} max={10000} required value={quantity} onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))} className={`${input} mt-1`} />
        </label>
        <p className="text-sm text-text-muted">
          At the deal price you pay <strong className="text-brand-green">₹{((deal.dealPricePaise * quantity) / 100).toLocaleString('en-IN')}</strong>{' '}
          — only if the group reaches {deal.targetQuantity} units by {new Date(deal.endsAt).toLocaleDateString('en-IN')}.
        </p>
        <fieldset className="space-y-3">
          <legend className="text-sm font-bold text-text-dark mb-1">Delivery address</legend>
          <input required placeholder="Full name" value={addr.name} onChange={set('name')} className={input} />
          <input required placeholder="Mobile number" inputMode="tel" value={addr.phone} onChange={set('phone')} className={input} />
          <input required placeholder="House / street / village" value={addr.street} onChange={set('street')} className={input} />
          <div className="grid grid-cols-2 gap-3">
            <input required placeholder="Town / city" value={addr.city} onChange={set('city')} className={input} />
            <input required placeholder="PIN code" inputMode="numeric" pattern="\d{6}" value={addr.pincode} onChange={set('pincode')} className={input} />
          </div>
        </fieldset>
        <button disabled={saving} className="w-full py-3 rounded-xl bg-brand-green text-white font-bold text-sm disabled:opacity-60">
          {saving ? 'Saving…' : existing ? 'Update pledge' : 'Pledge to join'}
        </button>
        <p className="text-[11px] text-text-muted">No payment now. If the deal unlocks, an order appears in My Orders for you to pay.</p>
      </form>
    </div>
  );
}

export default function CommunityBuyingPage() {
  const [deals, setDeals] = useState<any[]>([]);
  const [mine, setMine] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState<string | null>(null);
  const [pledging, setPledging] = useState<any | null>(null);

  useEffect(() => {
    fetchDeals();
  }, []);

  const fetchDeals = async () => {
    try {
      const [res, mineRes] = await Promise.all([
        fetch(`${API_URL}/marketplace/community/deals`, { credentials: 'include' }).then((r) => r.json()),
        fetch(`${API_URL}/marketplace/community/deals/mine`, { credentials: 'include' }).then((r) => r.json()).catch(() => null),
      ]);
      if (res.success) setDeals(res.data);
      if (mineRes?.success) setMine(Object.fromEntries(mineRes.data.map((p: any) => [p.dealId, p])));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const joinDeal = (dealId: string) => setPledging(deals.find((d) => d.id === dealId) ?? null);

  const withdraw = async (dealId: string) => {
    if (!window.confirm('Withdraw your pledge from this deal?')) return;
    setJoining(dealId);
    try {
      const res = await fetch(`${API_URL}/marketplace/community/deals/${dealId}/join`, { method: 'DELETE', credentials: 'include' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Could not withdraw');
      toast.success('Pledge withdrawn');
      fetchDeals();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setJoining(null);
    }
  };

  if (loading) return null;

  return (
    <div className="space-y-12">
      <section className="bg-gradient-to-br from-brand-orange/20 via-brand-green/10 to-transparent p-12 rounded-[3rem] border border-white/50 relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <span className="px-4 py-1.5 bg-brand-orange text-white text-[10px] font-black uppercase tracking-widest rounded-full mb-6 inline-block">
            Power in Unity
          </span>
          <h1 className="text-5xl font-serif font-bold text-text-dark leading-tight mb-6">
            Join the Community Buying Hub
          </h1>
          <p className="text-text-muted text-lg leading-relaxed mb-8">
            Pool orders with neighboring farmers to unlock deep discounts on premium agri-inputs. When the target is met, everyone wins.
          </p>
          {deals.length > 0 && (() => {
            const farmers = deals.reduce((n, d) => n + (d._count?.participants ?? 0), 0);
            const maxSaving = Math.max(0, ...deals.map((d) =>
              d.originalPricePaise > 0 ? Math.round((1 - d.dealPricePaise / d.originalPricePaise) * 100) : 0));
            return (
              <p className="text-xs font-bold text-text-dark">
                {deals.length} open group {deals.length === 1 ? 'deal' : 'deals'}
                {farmers > 0 ? ` · ${farmers} ${farmers === 1 ? 'pledge' : 'pledges'} so far` : ''}
                {maxSaving > 0 ? ` · save up to ${maxSaving}%` : ''}
              </p>
            );
          })()}
        </div>
        <Users className="absolute top-1/2 right-12 -translate-y-1/2 w-64 h-64 text-brand-green/5 -rotate-12" />
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {deals.length === 0 ? (
           <div className="lg:col-span-3 text-center py-20 bg-white rounded-[2.5rem] border border-dashed border-[#eae6de]">
              <Target className="w-16 h-16 text-slate-200 mx-auto mb-4" />
              <p className="text-text-muted font-bold italic">No active group deals in your sector. Check back soon!</p>
           </div>
        ) : (
          deals.map((deal) => {
            const progress = (deal.currentQuantity / deal.targetQuantity) * 100;
            const isFull = progress >= 100;

            return (
              <motion.div
                key={deal.id}
                whileHover={{ y: -5 }}
                className="bg-white rounded-[2.5rem] border border-[#eae6de] overflow-hidden shadow-sm hover:shadow-2xl hover:shadow-brand-green/10 transition-all flex flex-col"
              >
                <div className="p-8 space-y-6">
                  <div className="flex justify-between items-start">
                    <div className="w-12 h-12 bg-[#f8f7f4] rounded-2xl flex items-center justify-center text-brand-green">
                      <ShoppingBag className="w-6 h-6" />
                    </div>
                    <div className="flex items-center gap-1.5 px-3 py-1 bg-brand-orange/10 text-brand-orange rounded-lg text-[10px] font-black uppercase tracking-widest">
                      <Timer className="w-3 h-3" /> 2d 14h left
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xl font-serif font-bold text-text-dark mb-2">{deal.title}</h3>
                    <p className="text-xs text-text-muted leading-relaxed line-clamp-2">{deal.description}</p>
                  </div>

                  <div className="space-y-3">
                    <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-text-muted">
                      <span>Progress</span>
                      <span className={isFull ? 'text-brand-green' : 'text-brand-orange'}>
                        {deal.currentQuantity} / {deal.targetQuantity} units
                      </span>
                    </div>
                    <div className="h-3 bg-[#f8f7f4] rounded-full overflow-hidden border border-[#eae6de]">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, progress)}%` }}
                        className={`h-full ${isFull ? 'bg-brand-green' : 'bg-brand-orange'}`}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4">
                     <div>
                        <p className="text-[10px] font-black text-text-muted uppercase tracking-widest mb-1">Deal Price</p>
                        <div className="flex items-center gap-2">
                          <span className="text-2xl font-bold text-brand-green">₹{deal.dealPricePaise / 100}</span>
                          <span className="text-xs text-text-muted line-through font-medium">₹{deal.originalPricePaise / 100}</span>
                        </div>
                     </div>
                     <div className="text-right">
                        <p className="text-[10px] font-black text-brand-orange uppercase tracking-widest">Saving</p>
                        <p className="text-sm font-bold text-brand-orange">₹{(deal.originalPricePaise - deal.dealPricePaise) / 100} / unit</p>
                     </div>
                  </div>
                </div>

                {mine[deal.id] && (
                  <div className="px-6 py-3 bg-brand-green/5 border-t border-brand-green/10 flex items-center justify-between text-xs">
                    <span className="font-bold text-brand-green">Your pledge: {mine[deal.id].quantity} units</span>
                    <button onClick={() => withdraw(deal.id)} className="text-red-600 font-bold hover:underline">Withdraw</button>
                  </div>
                )}
                <button
                  onClick={() => joinDeal(deal.id)}
                  disabled={joining === deal.id}
                  className={`w-full py-6 font-black uppercase tracking-[0.2em] text-xs flex items-center justify-center gap-3 transition-all ${
                    isFull 
                      ? 'bg-brand-green text-white hover:bg-brand-green-hover' 
                      : 'bg-brand-orange text-white hover:opacity-90'
                  }`}
                >
                  {joining === deal.id ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      {mine[deal.id] ? 'Change pledge' : isFull ? 'Join (target reached)' : 'Join Group Buy'}
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </motion.div>
            );
          })
        )}
      </div>

      {pledging && (
        <PledgeModal
          deal={pledging}
          existing={mine[pledging.id]}
          onClose={() => setPledging(null)}
          onDone={() => { setPledging(null); fetchDeals(); }}
        />
      )}

      <section className="grid grid-cols-1 md:grid-cols-3 gap-8 py-12 border-t border-[#eae6de]">
         <div className="flex gap-4">
            <div className="w-12 h-12 rounded-2xl bg-brand-green/10 flex items-center justify-center text-brand-green shrink-0">
               <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
               <h4 className="font-bold text-text-dark text-sm mb-1">Guaranteed Quality</h4>
               <p className="text-xs text-text-muted leading-relaxed">Direct from factory-verified suppliers in Karnataka hub.</p>
            </div>
         </div>
         <div className="flex gap-4">
            <div className="w-12 h-12 rounded-2xl bg-brand-green/10 flex items-center justify-center text-brand-green shrink-0">
               <Users className="w-6 h-6" />
            </div>
            <div>
               <h4 className="font-bold text-text-dark text-sm mb-1">Community Verified</h4>
               <p className="text-xs text-text-muted leading-relaxed">Every deal is vetted by community leaders for fair pricing.</p>
            </div>
         </div>
         <div className="flex gap-4">
            <div className="w-12 h-12 rounded-2xl bg-brand-green/10 flex items-center justify-center text-brand-green shrink-0">
               <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
               <h4 className="font-bold text-text-dark text-sm mb-1">Automatic Refund</h4>
               <p className="text-xs text-text-muted leading-relaxed">If target isn't met, your commitment is released instantly.</p>
            </div>
         </div>
      </section>
    </div>
  );
}
