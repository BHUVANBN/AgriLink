'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, BarChart3, Search, AlertTriangle, Database } from 'lucide-react';
import toast from 'react-hot-toast';
import FarmerSidebar from '@/components/FarmerSidebar';
import masterData from '@/data/agmarknet-master.json';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';

export default function CropPricesPage() {
  const { isLoading: authLoading } = useRequireAuth('farmer');
  
  // State for dropdowns
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [selectedCommodityId, setSelectedCommodityId] = useState('');
  const [selectedDistrictId, setSelectedDistrictId] = useState('');
  const [selectedMarketId, setSelectedMarketId] = useState('');
  
  // Results
  const [predicting, setPredicting] = useState(false);
  const [prediction, setPrediction] = useState<any>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const recordsPerPage = 5;

  // Price history comes from our ML service (refreshed daily from data.gov.in);
  // the forecast is computed server-side on monthly averages.
  async function fetchPriceHistory() {
    if (!selectedCommodityId || !selectedDistrictId) {
      return toast.error('Please select commodity and district.');
    }

    setPredicting(true);
    try {
      const params = new URLSearchParams({ commodity_id: selectedCommodityId, district_id: selectedDistrictId });
      if (selectedMarketId) params.set('market_id', selectedMarketId);
      const response = await fetch(`${API}/ml/predict/history?${params}`, { credentials: 'include' });
      const data = await response.json().catch(() => ({}));

      if (response.ok && data.success && data.historicalData?.length) {
        setPrediction({
          historicalData: data.historicalData,
          forecast: data.forecast ?? [],
          basePrice: Math.round(data.basePrice ?? 0),
          lastUpdated: data.lastUpdated,
          showTable: true,
        });
        setCurrentPage(1);
      } else {
        setPrediction(null);
        toast.error(data.error ?? data.detail ?? 'No price data for this selection');
      }
    } catch {
      toast.error('Could not load prices — please try again');
    } finally {
      setPredicting(false);
    }
  }

  if (authLoading) return <div className="min-h-screen bg-[#0a0f1e]" />;

  return (
    <div className="min-h-screen bg-brand-bg font-sans">
      <FarmerSidebar pageTitle="Market AI" />
      <main className="lg:ml-72 p-6 lg:p-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            {/* Header */}
            <div className="mb-8 px-4">
              <div className="flex items-center gap-2 mb-1">
                <TrendingUp className="w-5 h-5 text-emerald-400" />
                <h2 className="text-3xl font-black">Market AI</h2>
              </div>
              <p className="text-text-muted text-sm">Monthly mandi prices for Karnataka markets (Agmarknet / data.gov.in) with a 4-month forecast</p>
            </div>

            {/* Selection Engine */}
            <div className="bg-white rounded-2xl border border-[#eae6de] shadow-sm mb-10 p-8 relative border border-white/10">
              <div className="absolute inset-0 bg-emerald-900/5 rounded-3xl pointer-events-none" />
              <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                {/* Category */}
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest pl-1">Category</label>
                    <select
                      value={selectedGroupId}
                      onChange={e => setSelectedGroupId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 h-12 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-none appearance-none"
                    >
                      <option value="">Select Category</option>
                      {masterData?.groups && Object.entries(masterData.groups).map(([id, info]: any) => (
                        <option key={id} value={id}>{info.name}</option>
                      ))}
                    </select>
                </div>

                {/* Commodity */}
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest pl-1">Commodity</label>
                    <select
                      value={selectedCommodityId}
                      onChange={e => setSelectedCommodityId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 h-12 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-none appearance-none disabled:opacity-50"
                      disabled={!selectedGroupId}
                    >
                      <option value="">Select Commodity</option>
                      {selectedGroupId && masterData?.groups[selectedGroupId] && Object.entries(masterData.groups[selectedGroupId].commodities).map(([cid, name]: any) => (
                        <option key={cid} value={cid}>{name}</option>
                      ))}
                    </select>
                </div>

                {/* District */}
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest pl-1">District</label>
                    <select
                      value={selectedDistrictId}
                      onChange={e => setSelectedDistrictId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 h-12 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-none appearance-none"
                    >
                      <option value="">Select District</option>
                      {masterData?.districts && Object.entries(masterData.districts).map(([id, info]: any) => (
                        <option key={id} value={id}>{info.name}</option>
                      ))}
                    </select>
                </div>

                {/* Market */}
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest pl-1">Market</label>
                    <select
                      value={selectedMarketId}
                      onChange={e => setSelectedMarketId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 h-12 text-sm font-medium text-slate-900 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all outline-none appearance-none disabled:opacity-50"
                      disabled={!selectedDistrictId}
                    >
                      <option value="">Select Market</option>
                      {selectedDistrictId && masterData?.districts[selectedDistrictId] && Object.entries(masterData.districts[selectedDistrictId].markets).map(([mid, name]: any) => (
                        <option key={mid} value={mid}>{name}</option>
                      ))}
                    </select>
                </div>

                {/* Fetch Button */}
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest pl-1">&nbsp;</label>
                  <button 
                    onClick={fetchPriceHistory} 
                    disabled={predicting || !selectedCommodityId || !selectedDistrictId} 
                    className="w-full btn-primary h-12 text-sm uppercase tracking-wider font-bold flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/20"
                  >
                    {predicting ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : <Database className="w-4 h-4" />}
                    {predicting ? 'Loading…' : 'Show prices'}
                  </button>
                </div>
              </div>
            </div>

            {/* Results Layout */}
            {prediction && (
              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
                {/* Historical Data Table */}
                {prediction.showTable && prediction.historicalData && (
                  <div className="bg-white rounded-2xl border border-[#eae6de] shadow-sm p-8 mb-8">
                    <div className="mb-6">
                      <h3 className="text-xl font-bold flex items-center gap-2">
                        <BarChart3 className="w-5 h-5 text-emerald-500" />
                        Monthly Average Prices (Last 3 Years)
                      </h3>
                      <p className="text-sm text-text-muted mt-1">
                        Agmarknet / data.gov.in mandi reports{prediction.lastUpdated ? ` · latest report ${new Date(prediction.lastUpdated).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}
                      </p>
                    </div>
                    
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-[#eae6de]">
                            <th className="text-left py-3 px-4 font-bold text-text-dark">Date</th>
                            <th className="text-left py-3 px-4 font-bold text-text-dark">Modal Price (₹/quintal)</th>
                            <th className="text-left py-3 px-4 font-bold text-text-dark">Min Price (₹/quintal)</th>
                            <th className="text-left py-3 px-4 font-bold text-text-dark">Max Price (₹/quintal)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {prediction.historicalData
                            .slice((currentPage - 1) * recordsPerPage, currentPage * recordsPerPage)
                            .map((record: any, i: number) => (
                              <tr key={i} className="border-b border-[#eae6de]/50 hover:bg-brand-bg/50">
                                <td className="py-3 px-4 text-text-muted">{record.rep_date}</td>
                                <td className="py-3 px-4 font-medium text-text-dark">₹{record.model_price_wt}</td>
                                <td className="py-3 px-4 text-text-muted">₹{record.min_price_wt || record.model_price_wt}</td>
                                <td className="py-3 px-4 text-text-muted">₹{record.max_price_wt || record.model_price_wt}</td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                    
                    {/* Pagination */}
                    <div className="mt-6 flex items-center justify-between">
                      <div className="text-sm text-text-muted">
                        Showing {((currentPage - 1) * recordsPerPage) + 1} to {Math.min(currentPage * recordsPerPage, prediction.historicalData.length)} of {prediction.historicalData.length} records
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                          disabled={currentPage === 1}
                          className="px-3 py-1 text-sm border border-[#eae6de] rounded-lg hover:bg-brand-bg/50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Previous
                        </button>
                        
                        <div className="flex items-center gap-1">
                          {Array.from({ length: Math.ceil(prediction.historicalData.length / recordsPerPage) }, (_, i) => i + 1).map(page => (
                            <button
                              key={page}
                              onClick={() => setCurrentPage(page)}
                              className={`px-3 py-1 text-sm border rounded-lg ${
                                currentPage === page
                                  ? 'bg-emerald-500 text-white border-emerald-500'
                                  : 'border-[#eae6de] hover:bg-brand-bg/50'
                              }`}
                            >
                              {page}
                            </button>
                          ))}
                        </div>
                        
                        <button
                          onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(prediction.historicalData.length / recordsPerPage)))}
                          disabled={currentPage === Math.ceil(prediction.historicalData.length / recordsPerPage)}
                          className="px-3 py-1 text-sm border border-[#eae6de] rounded-lg hover:bg-brand-bg/50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Prediction Chart */}
                {prediction.showTable && prediction.historicalData && prediction.historicalData.length > 0 && (
                  <div className="bg-white rounded-2xl border border-[#eae6de] shadow-sm p-8">
                    <div className="mb-6">
                      <h3 className="text-xl font-bold flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-emerald-500" />
                        Price Analysis & Prediction
                      </h3>
                      <p className="text-sm text-text-muted mt-1">Historical data with AI-powered price forecasting</p>
                    </div>

                    <div className="h-[400px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={prepareChartData()}>
                          <defs>
                            <linearGradient id="colorHistorical" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.1}/>
                            </linearGradient>
                            <linearGradient id="colorPrediction" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#10b981" stopOpacity={0.1}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                          <XAxis 
                            dataKey="date" 
                            stroke="#6b7280" 
                            fontSize={12} 
                            tickLine={false} 
                            axisLine={false}
                            angle={-45}
                            textAnchor="end"
                            height={60}
                          />
                          <YAxis 
                            stroke="#6b7280" 
                            fontSize={12} 
                            tickLine={false} 
                            axisLine={false}
                            tickFormatter={(v) => `₹${v}`}
                          />
                          <Tooltip 
                            contentStyle={{ 
                              backgroundColor: '#ffffff', 
                              border: '1px solid #e5e7eb', 
                              borderRadius: '8px',
                              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                            }}
                            itemStyle={{ color: '#111827', fontWeight: '600' }}
                            labelStyle={{ color: '#6b7280', marginBottom: '4px', fontSize: '12px' }}
                            formatter={(value: any, name: string) => [
                              `₹${value}`, 
                              name === 'historical' ? 'Historical Price' : 'Predicted Price'
                            ]}
                          />
                          <Area 
                            type="monotone" 
                            dataKey="historical" 
                            stroke="#3b82f6" 
                            strokeWidth={2} 
                            fill="url(#colorHistorical)" 
                            animationDuration={1000}
                          />
                          <Area 
                            type="monotone" 
                            dataKey="prediction" 
                            stroke="#10b981" 
                            strokeWidth={2} 
                            fill="url(#colorPrediction)" 
                            strokeDasharray="5 5"
                            animationDuration={1500}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Chart Legend */}
                    <div className="flex justify-center gap-8 mt-6">
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-blue-500 rounded"></div>
                        <span className="text-sm text-gray-600">Historical Data</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 bg-emerald-500 rounded"></div>
                        <span className="text-sm text-gray-600">AI Prediction</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.div>
      </main>
    </div>
  );

  // Helper function to prepare chart data
  function prepareChartData() {
    if (!prediction?.historicalData) return [];
    
    // Take last 20 historical records for better visualization
    const recentHistorical = prediction.historicalData.slice(-20);
    
    // Create historical data points with month grouping
    const monthlyData = new Map();
    
    recentHistorical.forEach((record: any) => {
      const date = new Date(record.rep_date);
      const monthKey = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      const price = parseFloat(record.model_price_wt) || 0;
      
      if (!monthlyData.has(monthKey)) {
        monthlyData.set(monthKey, []);
      }
      monthlyData.get(monthKey).push(price);
    });
    
    // Create monthly averages for historical data
    const historicalData = Array.from(monthlyData.entries()).map(([month, prices]) => ({
      date: month,
      historical: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
      prediction: null
    }));
    
    // Add forecast points to chart
    const predictions = prediction.forecast || [];
    const chartPredictions = predictions.map((pred: any) => ({
      date: pred.month,
      historical: null,
      prediction: pred.predictedPrice
    }));
    
    return [...historicalData, ...chartPredictions];
  }
}
