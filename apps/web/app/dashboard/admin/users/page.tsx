'use client';

import React, { useState } from 'react';
import useSWR from 'swr';
import { 
  Users, 
  Search, 
  ShieldAlert, 
  CheckCircle2, 
  Ban, 
  RotateCcw,
  Mail,
  Phone,
  Calendar,
  Filter
} from 'lucide-react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';
const fetcher = (url: string) => fetch(url, { credentials: 'include' }).then(r => r.json()).then(d => d.data);

export default function UserDirectoryPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [profileId, setProfileId] = useState<string | null>(null);
  const query = new URLSearchParams({ page: String(page), search, ...(role ? { role } : {}) });
  const { data, mutate, isLoading } = useSWR(`${API}/auth/admin/users?${query}`, fetcher);

  const toggleUserStatus = async (user: any) => {
    const action = user.isActive ? 'suspend' : 'reactivate';
    let reason = '';
    if (user.isActive) {
      reason = window.prompt(`Reason for suspending ${user.fullName || user.email} (shown in the audit log):`)?.trim() ?? '';
      if (!reason) return;
    }

    try {
      const res = await fetch(`${API}/auth/admin/users/${user.id}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ reason }),
      });
      const resData = await res.json();
      if (resData.success) {
        toast.success(`User ${action === 'suspend' ? 'suspended' : 'reactivated'} successfully`);
        mutate();
      } else {
        toast.error(resData.error || 'Failed to update user status');
      }
    } catch (err) {
      toast.error('Network error');
    }
  };

  return (
    <div className="space-y-8">
      {/* Directory Header */}
      <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 shadow-sm flex flex-col md:flex-row items-center justify-between gap-8">
         <div className="relative flex-1 w-full max-w-xl">
            <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input 
              type="text" 
              placeholder="Search directory by name, email, or phone..." 
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full pl-16 pr-8 py-5 bg-slate-50 border border-slate-100 rounded-3xl text-sm font-bold focus:ring-2 focus:ring-slate-900/5 focus:bg-white outline-none transition-all"
            />
         </div>
         <div className="flex items-center gap-4 w-full md:w-auto">
            <label className="flex-1 md:flex-none flex items-center gap-3 px-6 py-3 bg-white border border-slate-200 rounded-[1.5rem] text-xs font-black uppercase tracking-widest text-slate-600">
               <Filter className="w-4 h-4" />
               <select
                 aria-label="Filter by role"
                 value={role}
                 onChange={(e) => { setRole(e.target.value); setPage(1); }}
                 className="bg-transparent py-2 outline-none uppercase tracking-widest"
               >
                 <option value="">All roles</option>
                 <option value="farmer">Farmers</option>
                 <option value="supplier">Suppliers</option>
                 <option value="admin">Admins</option>
               </select>
            </label>
         </div>
      </div>

      {/* User Cards Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-64 bg-white rounded-[2.5rem] animate-pulse border border-slate-100" />
          ))
        ) : data?.users?.length === 0 ? (
          <div className="col-span-full py-32 text-center bg-white rounded-[3rem] border border-slate-100">
             <Users className="w-16 h-16 text-slate-200 mx-auto mb-6" />
             <p className="text-sm font-black text-slate-400 uppercase tracking-widest italic">No matching users found in the registry</p>
          </div>
        ) : (
          data.users.map((user: any) => (
            <motion.div 
              key={user.id}
              whileHover={{ y: -4 }}
              className={`bg-white rounded-[2.5rem] border p-8 transition-all relative overflow-hidden ${!user.isActive ? 'border-red-100 bg-red-50/10' : 'border-slate-200 hover:shadow-xl hover:shadow-slate-200/50'}`}
            >
              {!user.isActive && (
                <div className="absolute top-0 right-0 px-6 py-2 bg-red-500 text-white text-[10px] font-black uppercase tracking-widest rounded-bl-3xl">
                   Suspended
                </div>
              )}

              <div className="flex items-start justify-between mb-8">
                 <div className="flex gap-6">
                    <div className={`w-16 h-16 rounded-[1.5rem] flex items-center justify-center text-2xl font-black ${
                      user.role === 'farmer' ? 'bg-green-100 text-green-700' : 'bg-brand-orange/10 text-brand-orange'
                    }`}>
                       {user.fullName?.[0] || user.email[0].toUpperCase()}
                    </div>
                    <div>
                       <div className="flex items-center gap-3 mb-1">
                          <h3 className="text-xl font-black text-slate-900 tracking-tight">{user.fullName || 'Anonymous User'}</h3>
                          <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest ${
                            user.role === 'farmer' ? 'bg-green-100 text-green-700' : 'bg-brand-orange/10 text-brand-orange'
                          }`}>
                            {user.role}
                          </span>
                       </div>
                       <p className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em]">{user.companyName || 'Individual Account'}</p>
                    </div>
                 </div>
              </div>

              <div className="grid grid-cols-2 gap-6 mb-8">
                 <div className="flex items-center gap-3 text-slate-600">
                    <Mail className="w-4 h-4 opacity-40" />
                    <span className="text-xs font-bold truncate max-w-full">{user.email}</span>
                 </div>
                 <div className="flex items-center gap-3 text-slate-600">
                    <Phone className="w-4 h-4 opacity-40" />
                    <span className="text-xs font-bold">{user.phone || 'No phone'}</span>
                 </div>
                 <div className="flex items-center gap-3 text-slate-600">
                    <Calendar className="w-4 h-4 opacity-40" />
                    <span className="text-xs font-bold">Joined {new Date(user.createdAt).toLocaleDateString()}</span>
                 </div>
                 <div className="flex items-center gap-3 text-slate-600">
                    <ShieldAlert className="w-4 h-4 opacity-40" />
                    <span className={`text-xs font-bold uppercase ${
                      user.kycStatus === 'approved' ? 'text-green-500' : user.kycStatus === 'pending' ? 'text-amber-500' : 'text-slate-400'
                    }`}>
                      KYC: {user.kycStatus}
                    </span>
                 </div>
              </div>

              <div className="flex gap-4 pt-8 border-t border-slate-50">
                 <button onClick={() => setProfileId(user.id)} className="flex-1 py-4 bg-slate-50 text-slate-900 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-100 transition-all">
                    View Full Profile
                 </button>
                 <button 
                   onClick={() => toggleUserStatus(user)}
                   className={`flex-1 py-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                     user.isActive 
                       ? 'border border-red-100 text-red-500 hover:bg-red-50' 
                       : 'bg-green-500 text-white shadow-lg shadow-green-500/20 hover:bg-green-600'
                   }`}
                 >
                    {user.isActive ? (
                      <div className="flex items-center justify-center gap-2">
                        <Ban className="w-4 h-4" /> Suspend
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-2">
                        <RotateCcw className="w-4 h-4" /> Reactivate
                      </div>
                    )}
                 </button>
              </div>
            </motion.div>
          ))
        )}
      </div>

      {/* Pagination */}
      {data?.pagination?.pages > 1 && (
        <div className="flex justify-center gap-2 py-8">
           {Array.from({ length: data.pagination.pages }).map((_, i) => (
             <button 
               key={i}
               onClick={() => setPage(i + 1)}
               className={`w-10 h-10 rounded-xl text-xs font-black transition-all ${
                 page === i + 1 ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-400 hover:bg-slate-50'
               }`}
             >
               {i + 1}
             </button>
           ))}
        </div>
      )}

      {profileId && <UserProfileModal id={profileId} onClose={() => setProfileId(null)} />}
    </div>
  );
}

function UserProfileModal({ id, onClose }: { id: string; onClose: () => void }) {
  const { data: u, isLoading } = useSWR(`${API}/auth/admin/users/${id}`, fetcher);
  const when = (d?: string | null) => (d ? new Date(d).toLocaleString('en-IN') : '—');
  const rows: [string, React.ReactNode][] = u ? [
    ['Name', u.fullName || '—'],
    ['Company', u.companyName || '—'],
    ['Role', u.role],
    ['Email', <>{u.email} {u.emailVerified ? '(verified)' : '(not verified)'}</>],
    ['Phone', u.phone || '—'],
    ['Joined', when(u.createdAt)],
    ['KYC status', u.kycStatus],
    ['KYC submitted', when(u.kycSubmittedAt)],
    ['KYC reviewed', u.kycReviewedAt ? `${when(u.kycReviewedAt)}${u.kycReviewedBy ? ` by ${u.kycReviewedBy}` : ''}` : '—'],
    ...(u.kycRejectionReason ? [['Rejection reason', u.kycRejectionReason] as [string, React.ReactNode]] : []),
    ['Account', u.isActive ? 'Active' : 'Suspended'],
    ...(!u.isActive ? [
      ['Suspended', `${when(u.suspendedAt)}${u.suspendedBy ? ` by ${u.suspendedBy}` : ''}`] as [string, React.ReactNode],
      ['Suspension reason', u.suspendReason || '—'] as [string, React.ReactNode],
    ] : []),
    ['User ID', <span className="font-mono text-[11px]">{u.id}</span>],
  ] : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white rounded-[2rem] w-full max-w-lg max-h-[90vh] overflow-y-auto p-8 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-black text-slate-900">User profile</h3>
          <button onClick={onClose} className="text-xs font-black uppercase tracking-widest text-slate-400 hover:text-slate-900">Close</button>
        </div>
        {isLoading || !u ? (
          <div className="h-48 bg-slate-50 rounded-2xl animate-pulse" />
        ) : (
          <dl className="divide-y divide-slate-100">
            {rows.map(([k, v]) => (
              <div key={k} className="grid grid-cols-3 gap-4 py-3 text-sm">
                <dt className="text-slate-400 font-bold text-xs uppercase tracking-widest">{k}</dt>
                <dd className="col-span-2 text-slate-900 font-medium break-words">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}
