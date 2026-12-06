'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { 
  ShieldCheck, 
  Search, 
  ExternalLink, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Eye,
  Filter,
  ArrowRight,
  MoreVertical,
  ChevronRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';
const fetcher = (url: string) => fetch(url, { credentials: 'include' }).then(r => r.json()).then(d => d.data);

export default function KycQueuePage() {
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const query = new URLSearchParams({ ...(search.trim() ? { search: search.trim() } : {}), ...(role ? { role } : {}) });
  const { data: queue, mutate, isLoading } = useSWR(`${API}/auth/admin/kyc-queue?${query}`, fetcher);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [deciding, setDeciding] = useState(false);
  const [reason, setReason] = useState('');

  const handleDecision = async (decision: 'approved' | 'rejected') => {
    if (!selectedUser) return;
    setDeciding(true);
    try {
      const res = await fetch(`${API}/auth/admin/kyc/${selectedUser.id}/decide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ decision, reason }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`KYC ${decision} for ${selectedUser.fullName || selectedUser.email}`);
        mutate();
        setSelectedUser(null);
        setReason('');
      } else {
        toast.error(data.error || 'Failed to process decision');
      }
    } catch (err) {
      toast.error('Network error');
    } finally {
      setDeciding(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Search & Filter Header */}
      <div className="bg-white p-6 rounded-[2rem] border border-slate-200 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
         <div className="relative flex-1 w-full max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input 
              type="text" 
              placeholder="Search by name, email, company or phone..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-12 pr-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-bold focus:ring-2 focus:ring-slate-900/5 focus:bg-white outline-none transition-all"
            />
         </div>
         <div className="flex items-center gap-3 w-full md:w-auto">
            <label className="flex-1 md:flex-none flex items-center gap-2 px-5 py-2 bg-white border border-slate-200 rounded-2xl text-xs font-black uppercase tracking-widest text-slate-600">
               <Filter className="w-4 h-4" />
               <select aria-label="Filter by role" value={role} onChange={(e) => setRole(e.target.value)} className="bg-transparent py-2 outline-none uppercase tracking-widest">
                 <option value="">All</option>
                 <option value="farmer">Farmers</option>
                 <option value="supplier">Suppliers</option>
               </select>
            </label>
            <div className="px-6 py-4 bg-slate-900 text-white rounded-2xl text-xs font-black uppercase tracking-widest shadow-xl shadow-slate-900/10">
               Queue Size: {queue?.total || 0}
            </div>
         </div>
      </div>

      {/* Queue Table */}
      <div className="bg-white rounded-[2.5rem] border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/50 border-b border-slate-100">
              <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Applicant</th>
              <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Role</th>
              <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Submission Date</th>
              <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Docs</th>
              <th className="px-8 py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td colSpan={5} className="px-8 py-6 h-20 bg-slate-50/20" />
                </tr>
              ))
            ) : queue?.users?.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-8 py-20 text-center">
                   <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-slate-200">
                      <ShieldCheck className="w-8 h-8" />
                   </div>
                   <p className="text-sm font-black text-slate-400 uppercase tracking-widest">KYC Queue is Empty</p>
                </td>
              </tr>
            ) : (
              queue.users.map((user: any) => (
                <tr key={user.id} className="hover:bg-slate-50/50 transition-all group">
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-4">
                       <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-900 font-black text-xs">
                          {user.fullName?.[0] || user.email[0].toUpperCase()}
                       </div>
                       <div>
                          <p className="text-sm font-bold text-slate-900">{user.fullName || 'Unnamed Applicant'}</p>
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">{user.email}</p>
                       </div>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <span className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest ${
                      user.role === 'farmer' ? 'bg-green-100 text-green-700' : 'bg-brand-orange/10 text-brand-orange'
                    }`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 uppercase">
                       <Clock className="w-3.5 h-3.5" />
                       {new Date(user.kycSubmittedAt).toLocaleDateString()}
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <button onClick={() => setSelectedUser(user)} className="flex items-center gap-2 text-blue-500 hover:text-blue-700 transition-colors text-[10px] font-black uppercase tracking-widest">
                       <Eye className="w-4 h-4" /> View Docs
                    </button>
                  </td>
                  <td className="px-8 py-6 text-right">
                    <button 
                      onClick={() => setSelectedUser(user)}
                      className="px-5 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-lg shadow-slate-900/10"
                    >
                      Review
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Review Modal */}
      <AnimatePresence>
        {selectedUser && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedUser(null)}
              className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100]"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white rounded-[3rem] shadow-2xl z-[101] border border-slate-200"
            >
              <div className="p-12">
                 <div className="flex justify-between items-start mb-10">
                    <div className="flex items-center gap-6">
                       <div className="w-16 h-16 bg-slate-900 rounded-[1.5rem] flex items-center justify-center text-white text-2xl font-black">
                          {selectedUser.fullName?.[0] || 'U'}
                       </div>
                       <div>
                          <div className="flex items-center gap-3 mb-1">
                             <h2 className="text-3xl font-black text-slate-900 tracking-tight">{selectedUser.fullName || 'Unnamed'}</h2>
                             <span className="px-3 py-1 bg-slate-100 rounded-lg text-[10px] font-black uppercase tracking-widest text-slate-500">{selectedUser.role}</span>
                          </div>
                          <p className="text-slate-400 font-bold uppercase text-[10px] tracking-[0.2em]">{selectedUser.email} • {selectedUser.phone || 'No Phone'}</p>
                       </div>
                    </div>
                    <button onClick={() => setSelectedUser(null)} className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 hover:text-slate-900 transition-all">
                       <XCircle className="w-6 h-6" />
                    </button>
                 </div>

                 <KycDocuments user={selectedUser} />

                 <div className="space-y-4 mb-10">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Administrative Note / Rejection Reason</label>
                    <textarea 
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Enter details for approval or reason for rejection (this will be sent to the user)..."
                      className="w-full p-6 bg-slate-50 border border-slate-100 rounded-3xl text-sm font-medium focus:ring-2 focus:ring-slate-900/5 focus:bg-white outline-none transition-all min-h-[120px]"
                    />
                 </div>

                 <div className="flex flex-col sm:flex-row gap-4 pt-10 border-t border-slate-50">
                    <button 
                      onClick={() => handleDecision('rejected')}
                      disabled={deciding}
                      className="flex-1 py-6 rounded-2xl bg-white border-2 border-red-100 text-red-500 font-black uppercase tracking-[0.2em] text-[10px] hover:bg-red-50 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                    >
                      <XCircle className="w-5 h-5" />
                      Reject Application
                    </button>
                    <button 
                      onClick={() => handleDecision('approved')}
                      disabled={deciding}
                      className="flex-1 py-6 rounded-2xl bg-slate-900 text-white font-black uppercase tracking-[0.2em] text-[10px] hover:bg-slate-800 transition-all shadow-2xl shadow-slate-900/20 flex items-center justify-center gap-3 disabled:opacity-50"
                    >
                      {deciding ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <CheckCircle2 className="w-5 h-5 text-green-400" />
                          Approve KYC
                        </>
                      )}
                    </button>
                 </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

function DocTile({ label, url }: { label: string; url?: string | null }) {
  const [broken, setBroken] = useState(false);
  const isPdf = !!url && /\.pdf(\?|$)/i.test(url);
  return (
    <div className="space-y-3">
      <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{label}</p>
      <div className="aspect-[4/3] bg-slate-100 rounded-3xl overflow-hidden relative border border-slate-200 flex items-center justify-center">
        {!url ? (
          <p className="text-xs font-bold text-red-500">Not uploaded</p>
        ) : isPdf || broken ? (
          <a href={url} target="_blank" rel="noreferrer" className="px-6 py-3 bg-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2 border border-slate-200">
            <ExternalLink className="w-4 h-4" /> Open document
          </a>
        ) : (
          <a href={url} target="_blank" rel="noreferrer" className="block w-full h-full group" title="Open full size">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={label} onError={() => setBroken(true)} className="w-full h-full object-contain bg-white" />
            <span className="absolute bottom-3 right-3 px-3 py-1 bg-white/90 rounded-lg text-[10px] font-black uppercase tracking-widest border border-slate-200 flex items-center gap-1">
              <ExternalLink className="w-3 h-3" /> Full view
            </span>
          </a>
        )}
      </div>
    </div>
  );
}

function Fact({ k, v, warn }: { k: string; v?: React.ReactNode; warn?: boolean }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-xs border-b border-slate-100">
      <span className="text-slate-400 font-bold uppercase tracking-widest">{k}</span>
      <span className={`font-bold text-right ${warn ? 'text-red-600' : 'text-slate-900'}`}>{v || '—'}</span>
    </div>
  );
}

/** The applicant's real documents (short-lived signed links) and extracted details. */
function KycDocuments({ user }: { user: any }) {
  const service = user.role === 'supplier' ? 'supplier' : 'farmer';
  const { data: p, isLoading, error } = useSWR(`${API}/${service}/${user.id}/kyc`, fetcher);

  if (isLoading) return <div className="h-64 mb-12 bg-slate-50 rounded-3xl animate-pulse" />;
  if (error || !p) {
    return <p className="mb-12 p-6 rounded-2xl bg-red-50 text-red-700 text-sm font-bold">Could not load this applicant&apos;s documents. Do not approve without reviewing them.</p>;
  }

  if (service === 'farmer') {
    const norm = (x?: string | null) => (x ?? '').toLowerCase().replace(/[^a-z]/g, '');
    const namesDiffer = !!p.nameEnglish && !!p.rtcOwnerName && norm(p.nameEnglish) !== norm(p.rtcOwnerName);
    return (
      <div className="mb-12 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <DocTile label="Aadhaar" url={p.aadhaarCloudUrl} />
          <DocTile label="RTC / land record" url={p.rtcCloudUrl} />
          <DocTile label="Land sketch" url={p.landSketchUrl} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-12">
          <div>
            <Fact k="Name on Aadhaar" v={p.nameEnglish ?? p.nameDisplay} />
            <Fact k="Owner on RTC" v={p.rtcOwnerName} warn={namesDiffer} />
            <Fact k="Aadhaar checksum" v={p.aadhaarVerified ? 'Valid' : 'Not verified'} warn={!p.aadhaarVerified} />
            <Fact k="Date of birth" v={p.dob} />
          </div>
          <div>
            <Fact k="Survey no." v={[p.surveyNumber, p.hissaNumber].filter(Boolean).join('/')} />
            <Fact k="Village" v={[p.village, p.hobli, p.taluk].filter(Boolean).join(', ')} />
            <Fact k="District" v={p.district} />
            <Fact k="Extent" v={p.totalExtentAcres != null ? `${Number(p.totalExtentAcres).toFixed(2)} acres` : p.totalExtentRaw} />
          </div>
        </div>
        {namesDiffer && (
          <p className="text-xs font-bold text-red-600">The Aadhaar name and the RTC owner name do not match — check the documents carefully.</p>
        )}
      </div>
    );
  }

  return (
    <div className="mb-12 space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DocTile label="Owner ID proof" url={p.ownerIdProofUrl} />
        <DocTile label="GST certificate" url={p.gstCertUrl} />
        <DocTile label="Trade licence" url={p.tradeLicenseUrl} />
        <DocTile label="Business certificate" url={p.businessCertUrl} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-12">
        <div>
          <Fact k="Company" v={p.companyName} />
          <Fact k="GSTIN" v={p.gstNumber} />
          <Fact k="Business type" v={p.businessType} />
        </div>
        <div>
          <Fact k="Years operating" v={p.yearsInOperation} />
          <Fact k="Phone" v={p.phone} />
          <Fact k="Categories" v={(p.productCategories ?? []).join(', ')} />
        </div>
      </div>
    </div>
  );
}
