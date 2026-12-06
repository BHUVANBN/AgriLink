'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { Link2, MapPin, User, CheckCircle, AlertTriangle, ArrowRight, X, Shield, FileText, Calendar, Percent, Briefcase } from 'lucide-react';
import useSWR from 'swr';
import toast from 'react-hot-toast';
import FarmerSidebar from '@/components/FarmerSidebar';
import { useRequireAuth } from '@/hooks/useRequireAuth';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';
const fetcher = (url: string) => fetch(url, { credentials: 'include' }).then(r => r.json()).then(d => d.data);

function AgreementModal({ partner, myProfile, onClose, onProposed }: { partner: any; myProfile: any; onClose: () => void; onProposed: () => void }) {
  const [submitting, setSubmitting] = useState(false);
  const [myShare, setMyShare] = useState(50);
  const [duration, setDuration] = useState(12);
  const [showPreview, setShowPreview] = useState(false);

  const [password, setPassword] = useState('');

  // Mirrors the document the blockchain service generates (services/blockchain
  // buildAgreementDocument); the final text uses KYC-verified records.
  const start = new Date();
  const end = new Date(start);
  end.setMonth(end.getMonth() + duration);
  const ymd = (d: Date) => d.toISOString().slice(0, 10);
  const agreementText = `LAND INTEGRATION & PROFIT SHARING AGREEMENT

PARTY 1
  Name: ${myProfile.nameEnglish || myProfile.nameDisplay}
  AgriLink ID: ${myProfile.userId}
  Land: Survey No. ${myProfile.surveyNumber}${myProfile.hissaNumber ? `/${myProfile.hissaNumber}` : ''} — ${Number(myProfile.totalExtentAcres ?? 0).toFixed(2)} acres

PARTY 2
  Name: ${partner.nameEnglish || partner.nameDisplay}
  AgriLink ID: ${partner.userId}
  Land: Survey No. ${partner.surveyNumber}${partner.hissaNumber ? `/${partner.hissaNumber}` : ''} — ${Number(partner.totalExtentAcres ?? 0).toFixed(2)} acres

TERMS
  1. Period: ${ymd(start)} to ${ymd(end)}.
  2. Profit share: Party 1 ${myShare}% / Party 2 ${100 - myShare}% of net proceeds.
  3. Crop selection and inputs are decided jointly.
  4. Either party may revoke before expiry; revocation is recorded on-chain.

VERIFICATION
  This document is pinned to IPFS. Its content identifier (CID) is stored in the
  LandAgreementRegistry smart contract on Polygon together with both parties' signatures.

(Preview — the final document uses your KYC-verified Aadhaar and RTC records.)`;

  async function propose() {
    if (!password) return toast.error('Enter your password to sign');

    setSubmitting(true);
    try {
      // The server builds the legal document from KYC-verified records,
      // pins it to IPFS and writes it on-chain — the browser only sends terms.
      const contractPayload = {
        farmer2UserId: partner.userId,
        farmer1SharePercent: myShare,
        durationMonths: duration,
        password,
      };

      const res = await fetch(`${API}/blockchain/agreements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(contractPayload),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Failed to create agreement');

      toast.success('Contract generated and secured on-chain! ✓');
      onProposed();
    } catch (err: any) {
      console.error('Blockchain Propose Error:', err);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2f2d29]/60 backdrop-blur-md">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-[2.5rem] w-full max-w-2xl overflow-hidden flex flex-col max-h-[95vh] shadow-[0_20px_50px_rgba(0,0,0,0.3)] border border-[#eae6de]">
        <div className="p-6 border-b border-[#f8f7f4] flex items-center justify-between bg-[#fdfcfb]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-green/10 flex items-center justify-center">
              <Shield className="w-6 h-6 text-brand-green" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-text-dark font-serif">Land Agreement</h3>
              <p className="text-[10px] font-black text-text-muted uppercase tracking-widest">Smart Contract Generator</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-[#f8f7f4] rounded-full transition-colors"><X className="w-5 h-5 text-text-muted" /></button>
        </div>

        <div className="p-8 space-y-6 overflow-y-auto bg-white">
          {!showPreview ? (
            <div className="space-y-6">
              <div className="p-6 rounded-3xl bg-[#f8f7f4] border border-[#eae6de]">
                <p className="text-[10px] text-brand-orange font-black uppercase tracking-widest mb-4">Partner Details</p>
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-brand-green text-white flex items-center justify-center text-2xl font-bold font-serif shadow-lg shadow-brand-green/20">
                    {partner.nameDisplay?.[0]}
                  </div>
                  <div>
                    <p className="text-lg font-bold text-text-dark">{partner.nameDisplay}</p>
                    <p className="text-text-muted text-sm font-medium">Village: {partner.village} | Survey: {partner.surveyNumber}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] text-text-muted font-black uppercase tracking-widest block ml-1">Your Revenue Share (%)</label>
                  <input type="number" value={myShare} onChange={e => setMyShare(Math.min(99, Math.max(1, parseInt(e.target.value) || 0)))} className="input-field py-4" />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] text-text-muted font-black uppercase tracking-widest block ml-1">Partner Share (%)</label>
                  <input readOnly value={100 - myShare} className="input-field py-4 bg-[#f8f7f4]/50 opacity-60" />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] text-text-muted font-black uppercase tracking-widest block ml-1">Contract Duration (Months)</label>
                <select value={duration} onChange={e => setDuration(parseInt(e.target.value))} className="input-field py-4 appearance-none">
                  <option value="6">6 Months (Short Term)</option>
                  <option value="12">12 Months (Full Season)</option>
                  <option value="24">24 Months (Strategic)</option>
                </select>
              </div>
            </div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <div className="bg-[#fcfcfc] border-2 border-[#eae6de] border-dashed rounded-3xl p-8 font-mono text-[13px] leading-relaxed text-text-dark shadow-inner max-h-[400px] overflow-y-auto">
                <pre className="whitespace-pre-wrap">{agreementText}</pre>
              </div>
              <div className="flex items-start gap-3 p-4 bg-blue-50 border border-blue-100 rounded-2xl">
                <CheckCircle className="w-5 h-5 text-blue-500 mt-0.5" />
                <p className="text-blue-800 text-xs font-medium">Please review all terms. This document will be permanently stored on IPFS and indexed on the Polygon blockchain.</p>
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Your AgriLink password (to sign)"
                className="input-field py-4"
              />
            </motion.div>
          )}
        </div>

        <div className="p-8 border-t border-[#f8f7f4] bg-[#fdfcfb] flex gap-4">
          {!showPreview ? (
            <button onClick={() => setShowPreview(true)} className="btn-primary w-full py-4 text-xs font-black uppercase tracking-widest">
              Review Legal Document
            </button>
          ) : (
            <>
              <button onClick={() => setShowPreview(false)} className="px-6 py-4 border border-[#eae6de] rounded-2xl text-xs font-black uppercase tracking-widest text-text-muted hover:bg-white transition-all">
                Back to Edit
              </button>
              <button onClick={propose} disabled={submitting || !password} className="btn-primary flex-1 py-4 text-xs font-black uppercase tracking-widest shadow-xl shadow-brand-green/20">
                {submitting ? 'Recording on Polygon…' : 'Sign & send proposal'}
              </button>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}

const STATUS_LABEL: Record<number, { label: string; cls: string }> = {
  0: { label: 'Draft', cls: 'bg-slate-100 text-slate-600' },
  1: { label: 'Awaiting signature', cls: 'bg-amber-100 text-amber-700' },
  2: { label: 'Active', cls: 'bg-green-100 text-green-700' },
  3: { label: 'Expired', cls: 'bg-slate-100 text-slate-600' },
  4: { label: 'Revoked', cls: 'bg-red-100 text-red-700' },
};

const EVENT_LABEL: Record<string, string> = {
  AgreementCreated: 'Created',
  AgreementSigned: 'Signed',
  AgreementRevoked: 'Revoked',
};

const fmtDate = (ts: number) =>
  ts ? new Date(ts * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

function AgreementDetailsModal({ agreement, myUserId, onClose, onChanged }: {
  agreement: any; myUserId: string; onClose: () => void; onChanged: () => void;
}) {
  const id = agreement.agreementId;
  const { data: doc, error: docError, isLoading: docLoading } = useSWR(`${API}/blockchain/agreements/${id}/document`, fetcher);
  const { data: txData } = useSWR(`${API}/blockchain/agreements/${id}/transactions`, fetcher);

  const [action, setAction] = useState<'sign' | 'revoke' | null>(null);
  const [password, setPassword] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const iAmFarmer1 = agreement.farmer1UserId === myUserId;
  const mySignedAt = iAmFarmer1 ? agreement.farmer1SignedAt : agreement.farmer2SignedAt;
  const myShare = iAmFarmer1 ? agreement.farmer1SharePercent : agreement.farmer2SharePercent;
  const canSign = agreement.status === 1 && !mySignedAt;
  const canRevoke = agreement.status === 1 || agreement.status === 2;
  const status = STATUS_LABEL[agreement.status] ?? STATUS_LABEL[0];
  const txs: any[] = txData?.transactions ?? [];

  async function submit() {
    if (!action || !password) return;
    if (action === 'revoke' && !reason.trim()) return toast.error('Please give a reason for revoking');
    setBusy(true);
    try {
      const res = await fetch(`${API}/blockchain/agreements/${id}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(action === 'sign' ? { password } : { password, reason: reason.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error ?? 'Request failed');
      toast.success(action === 'sign' ? 'Signed — recorded on Polygon' : 'Agreement revoked — recorded on Polygon');
      setPassword('');
      onChanged();
      onClose();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2f2d29]/60 backdrop-blur-md">
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-white rounded-[2.5rem] w-full max-w-2xl overflow-hidden flex flex-col max-h-[95vh] shadow-2xl border border-[#eae6de]">
        <div className="p-6 border-b border-[#f8f7f4] flex items-center justify-between bg-[#fdfcfb]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-green/10 flex items-center justify-center">
              <FileText className="w-6 h-6 text-brand-green" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-text-dark font-serif">Land agreement</h3>
              <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${status.cls}`}>{status.label}</span>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-2 hover:bg-[#f8f7f4] rounded-full transition-colors"><X className="w-5 h-5 text-text-muted" /></button>
        </div>

        <div className="p-8 space-y-6 overflow-y-auto bg-white">
          <div className="p-6 rounded-3xl bg-[#f8f7f4] border border-[#eae6de] grid grid-cols-2 gap-4 text-sm font-medium text-text-dark">
            <div>
              <p className="text-text-muted text-[10px] uppercase font-bold mb-1">Party 1 (proposer)</p>
              <p>{agreement.farmer1Name} · {agreement.farmer1SharePercent}%</p>
              <p className="text-[11px] text-text-muted">{agreement.farmer1SignedAt ? `Signed ${fmtDate(agreement.farmer1SignedAt)}` : 'Not signed'}</p>
            </div>
            <div>
              <p className="text-text-muted text-[10px] uppercase font-bold mb-1">Party 2</p>
              <p>{agreement.farmer2Name} · {agreement.farmer2SharePercent}%</p>
              <p className="text-[11px] text-text-muted">{agreement.farmer2SignedAt ? `Signed ${fmtDate(agreement.farmer2SignedAt)}` : 'Not signed'}</p>
            </div>
            <div>
              <p className="text-text-muted text-[10px] uppercase font-bold mb-1">Period</p>
              <p>{fmtDate(agreement.startTimestamp)} – {fmtDate(agreement.endTimestamp)}</p>
            </div>
            <div>
              <p className="text-text-muted text-[10px] uppercase font-bold mb-1">Your share</p>
              <p>{myShare}% of net proceeds</p>
            </div>
          </div>

          <div>
            <p className="text-[10px] text-brand-orange font-black uppercase tracking-widest mb-3">Full agreement text (stored on IPFS)</p>
            <div className="bg-[#fcfcfc] border-2 border-[#eae6de] border-dashed rounded-3xl p-6 shadow-inner min-h-[160px]">
              {docLoading ? (
                <p className="text-xs text-text-muted">Loading the signed document…</p>
              ) : doc?.text ? (
                <pre className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-text-dark">{doc.text}</pre>
              ) : (
                <p className="text-xs text-red-600">
                  Could not load the document{docError ? '' : ' right now'}. You can open it directly on{' '}
                  <a className="underline" href={agreement.documentUrl} target="_blank" rel="noreferrer">IPFS</a>. Do not sign until you have read it.
                </p>
              )}
            </div>
            <p className="text-[10px] text-text-muted mt-2 break-all">IPFS CID: {agreement.documentCid}</p>
          </div>

          <div>
            <p className="text-[10px] text-brand-orange font-black uppercase tracking-widest mb-3">On-chain record</p>
            <ul className="space-y-2 text-xs">
              {txs.length === 0 && <li className="text-text-muted">Transactions are being looked up on Polygon…</li>}
              {txs.map((t) => (
                <li key={`${t.event}-${t.txHash}`} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#f8f7f4]">
                  <span className="font-bold text-text-dark">{EVENT_LABEL[t.event] ?? t.event}</span>
                  {t.url ? (
                    <a href={t.url} target="_blank" rel="noreferrer" className="font-mono text-brand-green hover:underline truncate">
                      {t.txHash.slice(0, 10)}…{t.txHash.slice(-6)} ↗
                    </a>
                  ) : (
                    <span className="font-mono text-text-muted truncate">{t.txHash.slice(0, 10)}…</span>
                  )}
                </li>
              ))}
            </ul>
            {(txData?.contractUrl ?? agreement.contractUrl) && (
              <a href={txData?.contractUrl ?? agreement.contractUrl} target="_blank" rel="noreferrer" className="inline-block mt-3 text-[11px] font-bold text-brand-green hover:underline">
                View the AgriLink registry contract on Polygonscan ↗
              </a>
            )}
          </div>

          {action && (
            <div className="p-6 rounded-3xl border border-[#eae6de] space-y-3">
              <p className="text-sm font-bold text-text-dark">
                {action === 'sign' ? 'Confirm your signature' : 'Revoke this agreement'}
              </p>
              {action === 'revoke' && (
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={200}
                  placeholder="Reason (recorded on-chain)"
                  className="w-full px-4 py-3 rounded-xl border border-[#eae6de] text-sm"
                />
              )}
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Your AgriLink password"
                className="w-full px-4 py-3 rounded-xl border border-[#eae6de] text-sm"
                onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
              />
              <p className="text-[11px] text-text-muted">
                {action === 'sign'
                  ? 'Your signature is written permanently to the Polygon blockchain.'
                  : 'Revocation is permanent and visible to both parties on-chain.'}
              </p>
            </div>
          )}
        </div>

        <div className="p-8 border-t border-[#f8f7f4] bg-[#fdfcfb] flex flex-wrap gap-4">
          <button onClick={action ? () => { setAction(null); setPassword(''); } : onClose} className="px-6 py-4 border border-[#eae6de] rounded-2xl text-xs font-black uppercase tracking-widest text-text-muted hover:bg-white transition-all">
            {action ? 'Back' : 'Close'}
          </button>
          {!action && canRevoke && (
            <button onClick={() => setAction('revoke')} className="px-6 py-4 border border-red-200 text-red-600 rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-red-50 transition-all">
              Revoke
            </button>
          )}
          {!action && canSign && (
            <button
              onClick={() => setAction('sign')}
              disabled={!doc?.text}
              title={doc?.text ? undefined : 'Read the agreement before signing'}
              className="btn-primary flex-1 py-4 text-xs font-black uppercase tracking-widest shadow-xl shadow-brand-green/20 disabled:opacity-50"
            >
              Sign agreement
            </button>
          )}
          {action && (
            <button
              onClick={submit}
              disabled={busy || !password}
              className={`flex-1 py-4 rounded-2xl text-xs font-black uppercase tracking-widest text-white disabled:opacity-50 ${action === 'revoke' ? 'bg-red-600 hover:bg-red-700' : 'bg-brand-green hover:bg-brand-green-hover'}`}
            >
              {busy ? 'Recording on Polygon…' : action === 'sign' ? 'Sign now' : 'Revoke now'}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
}

export default function IntegrationPage() {
  const { isLoading: authLoading } = useRequireAuth('farmer');
  const { data: stats, isLoading: statsLoading, mutate: mutateStats } = useSWR(`${API}/farmer/stats`, fetcher);
  const { data: profile, isLoading: profileLoading } = useSWR(`${API}/farmer/profile`, fetcher);

  const { data: partnerResult, mutate: mutatePartners, isLoading: partnersLoading } = useSWR(
    stats?.readyToIntegrate ? `${API}/farmer/land/eligible-partners` : null,
    fetcher
  );

  const { data: agreementsResult, mutate: mutateAgreements, isLoading: agreementsLoading } = useSWR(
    profile?.userId ? `${API}/blockchain/agreements/me` : null,
    fetcher
  );

  const partners = partnerResult ?? [];
  const myAgreements = agreementsResult?.agreements ?? [];

  const [enabling, setEnabling] = useState(false);
  const [selectedPartner, setSelectedPartner] = useState<any>(null);
  const [viewingAgreement, setViewingAgreement] = useState<any>(null);

  if (authLoading || statsLoading || profileLoading) {
    return (
      <div className="min-h-screen bg-brand-bg flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-brand-green/20 border-t-brand-green rounded-full animate-spin" />
      </div>
    );
  }

  const kycApproved = stats?.kycStatus === 'approved';
  const readyToIntegrate = stats?.readyToIntegrate;

  async function toggleIntegration(ready: boolean) {
    setEnabling(true);
    try {
      const res = await fetch(`${API}/farmer/land/ready-to-integrate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ ready })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? 'Failed');
      toast.success(ready ? 'Your profile is now live!' : 'You are now offline');

      // Update local state without waiting for re-fetch
      await mutateStats();
      if (ready) await mutatePartners();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setEnabling(false);
    }
  }

  return (
    <div className="min-h-screen bg-brand-bg font-sans">
      <FarmerSidebar pageTitle="Land Integration" />
      <main className="lg:ml-72 p-6 lg:p-8">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>

          {/* Header Section */}
          <div className="mb-12">
            <span className="text-brand-green font-bold text-xs uppercase tracking-wider mb-3 block">Blockchain Network</span>
            <h2 className="text-4xl font-bold text-text-dark font-serif tracking-tight">
              Land Integration Hub
            </h2>
            <p className="text-text-muted font-medium text-sm mt-2 max-w-2xl">
              Digitally merge your agricultural operations with trusted neighbors using smart contracts.
              Create immutable land-sharing agreements secured on the Polygon network.
            </p>
          </div>

          <div className="space-y-6 mb-12">
            {/* Status & Requirements */}
            {!kycApproved && (
              <div className="bg-[#fee2e2] border border-[#ef4444]/20 p-6 rounded-2xl flex items-start gap-4 shadow-sm">
                <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-red-600 shadow-sm flex-shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-[#991b1b] font-bold text-sm uppercase tracking-wider">KYC Verification Required</h3>
                  <p className="text-[#991b1b]/80 text-sm mt-1 leading-relaxed">
                    Your identity and land records must be verified by our administration team before you can propose or sign integration agreements.
                  </p>
                  <Link href="/dashboard/farmer/kyc" className="inline-flex items-center gap-2 text-xs font-black uppercase text-[#991b1b] mt-3 hover:underline">
                    Complete Verification <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            )}

            {/* How It Works - Cards */}
            <div className="bg-white rounded-3xl border border-[#eae6de] p-8 shadow-sm">
              <h3 className="text-lg font-bold text-text-dark font-serif mb-6">Integration Pipeline</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {[
                  { icon: CheckCircle, title: 'Verified Identity', desc: 'Secure KYC validation of Aadhaar & RTC records.', color: 'green' },
                  { icon: Link2, title: 'Network Visibility', desc: 'Enable your profile to find neighbors in your village.', color: 'blue' },
                  { icon: Shield, title: 'Smart Contract', desc: 'Immutable agreement signed on the blockchain.', color: 'purple' },
                ].map((item, i) => (
                  <div key={i} className="relative">
                    <div className="w-10 h-10 rounded-xl bg-[#f8f7f4] flex items-center justify-center mb-4 text-brand-green">
                      <item.icon className="w-5 h-5" />
                    </div>
                    <h4 className="text-text-dark font-bold text-sm font-serif mb-1">{item.title}</h4>
                    <p className="text-text-muted text-xs leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Toggle Readiness */}
            {kycApproved && (
              <div className={`p-8 rounded-3xl border transition-all duration-300 ${readyToIntegrate ? 'bg-[#f0f9ff] border-blue-200' : 'bg-white border-[#eae6de] shadow-sm'}`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div>
                    <h3 className="text-lg font-bold text-text-dark font-serif">Participation Status</h3>
                    <p className="text-text-muted text-sm mt-1">
                      {readyToIntegrate
                        ? 'Your farm is currently visible to potential partners in your district.'
                        : 'Enable integration to discover neighbors and propose crop-sharing agreements.'}
                    </p>
                  </div>
                  <button
                    onClick={() => toggleIntegration(!readyToIntegrate)}
                    disabled={enabling}
                    className={`${readyToIntegrate ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50' : 'bg-brand-green text-white hover:bg-brand-green-hover'} px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-widest shadow-sm transition-all flex items-center gap-2`}
                  >
                    {enabling ? 'Processing...' : readyToIntegrate ? 'Go Offline' : 'Enable Network'}
                    {!enabling && !readyToIntegrate && <ArrowRight className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Discovery Section */}
          {readyToIntegrate && (
            <div className="space-y-8">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold text-text-dark font-serif">Discovery Results</h3>
                  <p className="text-text-muted text-sm mt-1">Found {partners.length} verified farmers matching your land profile.</p>
                </div>
                <div className="h-px bg-[#eae6de] flex-1 ml-8" />
              </div>

              {partners.length === 0 ? (
                <div className="bg-white rounded-3xl border border-[#eae6de] p-16 text-center shadow-sm">
                  <div className="w-16 h-16 rounded-3xl bg-[#f8f7f4] flex items-center justify-center mx-auto mb-6">
                    <MapPin className="w-8 h-8 text-slate-300" />
                  </div>
                  <h4 className="text-text-dark font-bold text-xl font-serif">No partners found nearby</h4>
                  <p className="text-text-muted text-sm mt-2 max-w-sm mx-auto">
                    We couldn't find any other farmers in {profile?.district} who have enabled integration yet. Check back later!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {partners.map((p: any, i: number) => (
                    <motion.div
                      key={p.userId}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="bg-white rounded-3xl border border-[#eae6de] p-6 shadow-sm hover:border-brand-green/30 transition-all group"
                    >
                      <div className="flex items-center gap-4 mb-6">
                        <div className="w-12 h-12 rounded-2xl bg-[#f8f7f4] text-brand-green flex items-center justify-center text-xl font-bold font-serif group-hover:bg-brand-green group-hover:text-white transition-all">
                          {p.nameDisplay?.[0] ?? '?'}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-text-dark font-bold truncate group-hover:text-brand-green transition-colors">{p.nameDisplay || 'Verified Farmer'}</h4>
                          <p className="text-text-muted text-xs truncate flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {p.village}, {p.district}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 mb-6">
                        <div className="p-3 bg-[#f8f7f4] rounded-xl border border-[#eae6de]">
                          <p className="text-[9px] font-black text-text-muted uppercase tracking-wider mb-1">Land Size</p>
                          <p className="text-sm font-bold text-text-dark">{p.totalExtentAcres ?? '—'} Acres</p>
                        </div>
                        <div className="p-3 bg-[#f8f7f4] rounded-xl border border-[#eae6de]">
                          <p className="text-[9px] font-black text-text-muted uppercase tracking-wider mb-1">Status</p>
                          <div className="flex items-center gap-1.5">
                            <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
                            <p className="text-sm font-bold text-text-dark text-[11px]">Ready</p>
                          </div>
                        </div>
                      </div>

                      {(() => {
                        const existing = myAgreements?.find((a: any) =>
                          (a.status === 1 || a.status === 2) &&
                          (a.farmer1UserId === p.userId || a.farmer2UserId === p.userId)
                        );
                        
                        if (existing) {
                          return (
                            <div className="flex items-center gap-2 px-6 py-3 bg-[#f8f7f4] rounded-2xl border border-[#eae6de]">
                              <div className={`w-2 h-2 rounded-full ${existing.status === 2 ? 'bg-brand-green' : 'bg-brand-orange animate-pulse'}`} />
                              <span className="text-[10px] font-black text-text-muted uppercase tracking-widest">
                                {existing.status === 2 ? 'Active Partner' : 'Proposal Pending'}
                              </span>
                            </div>
                          );
                        }

                        return (
                          <button
                            onClick={() => setSelectedPartner(p)}
                            className="w-full py-3 bg-[#f6f3eb] text-brand-green border border-[#eae6de] rounded-xl text-xs font-black uppercase tracking-widest hover:bg-brand-green hover:text-white transition-all shadow-sm flex items-center justify-center gap-2"
                          >
                            Propose Agreement <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        );
                      })()}
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Active Agreements */}
          {myAgreements.length > 0 && (
            <div className="mt-12 space-y-8">
              <div className="flex items-center justify-between">
                <h3 className="text-2xl font-bold text-text-dark font-serif">Integrations & Governance</h3>
                <div className="h-px bg-[#eae6de] flex-1 ml-8" />
              </div>

              <div className="space-y-4">
                {myAgreements.map((agr: any) => {
                  const isInitiator = agr.farmer1UserId === profile?.userId;
                  const partnerName = isInitiator ? agr.farmer2Name : agr.farmer1Name;
                  const isActive = agr.status === 2;
                  const needsMySignature = agr.status === 1 && (isInitiator ? !agr.farmer1SignedAt : !agr.farmer2SignedAt);
                  const badge = STATUS_LABEL[agr.status] ?? STATUS_LABEL[0];

                  return (
                    <div key={agr.agreementId} className="bg-white rounded-3xl border border-[#eae6de] p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                      <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner ${isActive ? 'bg-green-50 text-green-600' : 'bg-amber-50 text-amber-600'}`}>
                          <FileText className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className="text-text-dark font-bold font-serif">Integration with {partnerName}</h4>
                          <div className="flex items-center gap-3 mt-1">
                            <span className="text-[10px] font-black text-text-muted uppercase tracking-widest">ID: {agr.agreementId.slice(0, 8)}</span>
                            <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${badge.cls}`}>
                              {badge.label}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 border-t sm:border-t-0 pt-4 sm:pt-0">
                        <button
                          onClick={() => setViewingAgreement(agr)}
                          className={needsMySignature
                            ? 'px-6 py-2 bg-brand-green text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-brand-green-hover transition-all shadow-md shadow-brand-green/20 flex items-center gap-2'
                            : 'text-xs font-bold text-brand-green hover:underline flex items-center gap-2'}
                        >
                          {needsMySignature ? 'Review & Sign' : 'View agreement'} <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </motion.div>
      </main>

      {/* Modals */}
      <AnimatePresence>
        {selectedPartner && (
          <AgreementModal 
            partner={selectedPartner} 
            myProfile={profile} 
            onClose={() => setSelectedPartner(null)} 
            onProposed={() => {
              setSelectedPartner(null);
              mutateAgreements();
            }} 
          />
        )}

        {viewingAgreement && (
          <AgreementDetailsModal
            agreement={viewingAgreement}
            myUserId={profile?.userId}
            onClose={() => setViewingAgreement(null)}
            onChanged={() => mutateAgreements()}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
