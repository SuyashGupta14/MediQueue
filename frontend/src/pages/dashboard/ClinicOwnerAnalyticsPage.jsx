// frontend/src/pages/dashboard/ClinicOwnerAnalyticsPage.jsx

import React, { useState, useEffect, useCallback } from 'react';
import { Navbar } from '../../components/layout/Navbar';
import { OwnerTabNav } from '../../components/layout/OwnerTabNav';
import { useAuth } from '../../contexts/AuthContext';
import axios from '../../utils/axios';
import { 
    Users, 
    Clock, 
    Calendar, 
    Star, 
    ThumbsUp, 
    RefreshCw, 
    AlertCircle, 
    TrendingUp, 
    MessageSquare, 
    ArrowUpRight, 
    Activity, 
    ChevronRight,
    Sparkles
} from 'lucide-react';
import { 
    AreaChart, 
    Area, 
    XAxis, 
    YAxis, 
    CartesianGrid, 
    Tooltip, 
    ResponsiveContainer, 
    LineChart, 
    Line, 
    BarChart, 
    Bar, 
    PieChart, 
    Pie, 
    Cell, 
    Legend 
} from 'recharts';

export const ClinicOwnerAnalyticsPage = () => {
    const { user } = useAuth();
    const [range, setRange] = useState('30days');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [data, setData] = useState(null);

    // Color constants for charts
    const COLORS = {
        primary: '#0d9488',     // Teal
        secondary: '#6366f1',   // Indigo
        warning: '#f59e0b',     // Amber
        success: '#10b981',     // Emerald
        danger: '#ef4444',      // Red
        purple: '#a855f7',      // Purple
        gray: '#94a3b8',        // Slate
        grid: '#f1f5f9',        // Light border gray
        pieColors: ['#0d9488', '#6366f1', '#a855f7', '#f59e0b', '#10b981']
    };

    const fetchAnalytics = useCallback(async (selectedRange) => {
        setLoading(true);
        setError(null);
        try {
            const response = await axios.get('/api/analytics/dashboard', {
                params: { range: selectedRange }
            });
            if (response.data.success) {
                setData(response.data.data);
            } else {
                setError(response.data.message || 'Failed to retrieve analytics');
            }
        } catch (err) {
            console.error('Error fetching analytics:', err);
            setError(err.response?.data?.message || 'Failed to connect to analytics server');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAnalytics(range);
    }, [range, fetchAnalytics]);

    // Format dates for line chart representation
    const formatDateLabel = (dateStr) => {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    // Custom Tooltip component for premium feel
    const CustomChartTooltip = ({ active, payload, label, unit = '' }) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-white border border-gray-100 p-4 shadow-xl rounded-xl">
                    <p className="font-semibold text-gray-800 mb-2">{formatDateLabel(label) || label}</p>
                    <div className="space-y-1.5">
                        {payload.map((p, idx) => (
                            <div key={idx} className="flex items-center gap-4 text-sm justify-between">
                                <span className="flex items-center gap-1.5 text-gray-500">
                                    <span 
                                        className="w-2.5 h-2.5 rounded-full inline-block" 
                                        style={{ backgroundColor: p.color || p.fill }} 
                                    />
                                    {p.name}:
                                </span>
                                <span className="font-bold text-gray-900">
                                    {p.value} {unit}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            );
        }
        return null;
    };

    // Calculate overall stats derived or fetched
    const kpis = data?.kpis || {};
    const reviews = data?.reviews || {};

    const ranges = [
        { label: '7 Days', value: '7days' },
        { label: '30 Days', value: '30days' }
    ];

    return (
        <div className="min-h-screen bg-gray-50 text-gray-800 antialiased font-sans">
            <Navbar user={user} />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header Title Section */}
                <div className="mb-2 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
                            Clinic Dashboard
                        </h1>
                        <p className="text-gray-500 mt-1">Welcome back, {user?.username}. Here are your clinic operations statistics.</p>
                    </div>

                    {/* Range Filter Controls */}
                    <div className="flex items-center gap-2 self-start md:self-auto bg-white p-1 border border-gray-200 rounded-xl shadow-xs">
                        {ranges.map((r) => (
                            <button
                                key={r.value}
                                onClick={() => setRange(r.value)}
                                className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
                                    range === r.value
                                        ? 'bg-teal-600 text-white shadow-xs'
                                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                                }`}
                            >
                                {r.label}
                            </button>
                        ))}
                        <button
                            onClick={() => fetchAnalytics(range)}
                            title="Refresh Data"
                            disabled={loading}
                            className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-lg transition-colors border-l border-gray-100"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-teal-600' : ''}`} />
                        </button>
                    </div>
                </div>

                <OwnerTabNav />

                {/* Section Description */}
                <div className="flex items-center gap-3 mb-8">
                    <div className="bg-teal-50 p-2 rounded-xl border border-teal-100">
                        <TrendingUp className="w-5 h-5 text-teal-600" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-gray-950">Operations & Analytics</h2>
                        <p className="text-xs text-gray-500">Track queues performance, waiting times bottlenecks, patient booking channels, and customer reviews.</p>
                    </div>
                </div>

                {error && (
                    <div className="flex items-center gap-3 p-4 bg-rose-50 text-rose-600 rounded-xl mb-8 border border-rose-200">
                        <AlertCircle className="w-5 h-5 shrink-0" />
                        <p className="text-sm font-medium">{error}</p>
                    </div>
                )}

                {loading && !data ? (
                    // Beautiful Loading Skeleton
                    <div className="space-y-8 animate-pulse">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                            {[1, 2, 3, 4].map((i) => (
                                <div key={i} className="bg-white border border-gray-200 rounded-2xl p-6 h-28"></div>
                            ))}
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <div className="bg-white border border-gray-200 rounded-2xl p-6 h-80"></div>
                            <div className="bg-white border border-gray-200 rounded-2xl p-6 h-80"></div>
                        </div>
                        <div className="bg-white border border-gray-200 rounded-2xl p-6 h-60"></div>
                    </div>
                ) : (
                    data && (
                        <div className="space-y-8">
                            
                            {/* KPI SCORECARD GRID - Premium gradients & icons */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                
                                {/* CARD 1: Total Consultation Visits */}
                                <div className="bg-white border border-gray-100 rounded-2xl shadow-xs p-6 hover:shadow-md transition-all relative overflow-hidden group">
                                    <div className="absolute top-0 right-0 w-24 h-24 bg-teal-50/40 rounded-bl-full group-hover:scale-110 transition-transform pointer-events-none" />
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="bg-teal-50 p-3 rounded-xl border border-teal-100/50">
                                            <Calendar className="w-6 h-6 text-teal-600" />
                                        </div>
                                        <span className="text-[10px] font-bold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-0.5">
                                            Active
                                        </span>
                                    </div>
                                    <div>
                                        <p className="text-2xl font-black text-gray-950 tracking-tight">
                                            {kpis.totalVisits}
                                        </p>
                                        <p className="text-sm font-semibold text-gray-500 mt-1">Total Consultations</p>
                                        <div className="mt-3 flex items-center gap-1.5 text-xs">
                                            <span className="font-bold text-teal-600 flex items-center">
                                                {kpis.completedVisits} served
                                            </span>
                                            <span className="text-gray-300">•</span>
                                            <span className="text-rose-500 font-medium">{kpis.cancelledVisits} cancelled</span>
                                        </div>
                                    </div>
                                </div>

                                {/* CARD 2: Average Patient Wait Time */}
                                <div className="bg-white border border-gray-100 rounded-2xl shadow-xs p-6 hover:shadow-md transition-all relative overflow-hidden group">
                                    <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-50/40 rounded-bl-full group-hover:scale-110 transition-transform pointer-events-none" />
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="bg-indigo-50 p-3 rounded-xl border border-indigo-100/50">
                                            <Clock className="w-6 h-6 text-indigo-600" />
                                        </div>
                                        {kpis.avgWaitTime > 30 ? (
                                            <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-0.5">
                                                High Load
                                            </span>
                                        ) : (
                                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-0.5">
                                                Optimal
                                            </span>
                                        )}
                                    </div>
                                    <div>
                                        <p className="text-2xl font-black text-gray-950 tracking-tight flex items-baseline gap-1">
                                            {kpis.avgWaitTime}
                                            <span className="text-sm font-medium text-gray-500">mins</span>
                                        </p>
                                        <p className="text-sm font-semibold text-gray-500 mt-1">Avg Patient Wait Time</p>
                                        <div className="mt-3 flex items-center gap-1 text-xs text-gray-500">
                                            <TrendingUp className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                            <span>From registration to start</span>
                                        </div>
                                    </div>
                                </div>

                                {/* CARD 3: Average Service Duration */}
                                <div className="bg-white border border-gray-100 rounded-2xl shadow-xs p-6 hover:shadow-md transition-all relative overflow-hidden group">
                                    <div className="absolute top-0 right-0 w-24 h-24 bg-purple-50/40 rounded-bl-full group-hover:scale-110 transition-transform pointer-events-none" />
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="bg-purple-50 p-3 rounded-xl border border-purple-100/50">
                                            <Activity className="w-6 h-6 text-purple-600" />
                                        </div>
                                        <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-0.5">
                                            Capacity
                                        </span>
                                    </div>
                                    <div>
                                        <p className="text-2xl font-black text-gray-950 tracking-tight flex items-baseline gap-1">
                                            {kpis.avgServiceTime}
                                            <span className="text-sm font-medium text-gray-500">mins</span>
                                        </p>
                                        <p className="text-sm font-semibold text-gray-500 mt-1">Avg Consultation Length</p>
                                        <div className="mt-3 flex items-center gap-1 text-xs text-gray-500">
                                            <Sparkles className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                                            <span>In-session duration per patient</span>
                                        </div>
                                    </div>
                                </div>

                                {/* CARD 4: Patient Rating & Reviews */}
                                <div className="bg-white border border-gray-100 rounded-2xl shadow-xs p-6 hover:shadow-md transition-all relative overflow-hidden group">
                                    <div className="absolute top-0 right-0 w-24 h-24 bg-amber-50/40 rounded-bl-full group-hover:scale-110 transition-transform pointer-events-none" />
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="bg-amber-50 p-3 rounded-xl border border-amber-100/50">
                                            <Star className="w-6 h-6 text-amber-500 fill-amber-500" />
                                        </div>
                                        <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-0.5">
                                            Reviews
                                        </span>
                                    </div>
                                    <div>
                                        <p className="text-2xl font-black text-gray-950 tracking-tight flex items-baseline gap-1">
                                            {reviews.averageRating || '—'}
                                            <span className="text-sm font-medium text-gray-500">/ 5.0</span>
                                        </p>
                                        <p className="text-sm font-semibold text-gray-500 mt-1">Patient Satisfaction</p>
                                        <div className="mt-3 flex items-center gap-1.5 text-xs text-gray-500">
                                            <MessageSquare className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                            <span>{reviews.totalReviews || 0} reviews left by patients</span>
                                        </div>
                                    </div>
                                </div>

                            </div>

                            {/* PRIMARY CHARTS ROW - Volume and Durations */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                
                                {/* Visit Volume Area Chart */}
                                <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs">
                                    <div className="mb-4">
                                        <h3 className="text-lg font-bold text-gray-900 flex items-center justify-between">
                                            <span>Visit Volume Trend</span>
                                            <span className="text-[10px] text-gray-500 font-normal">Daily cumulative appointments</span>
                                        </h3>
                                        <p className="text-xs text-gray-400 mt-1">Breakdown of total appointments registered vs completed vs cancelled.</p>
                                    </div>
                                    <div className="h-72">
                                        {data.dailyTrends?.length > 0 ? (
                                            <ResponsiveContainer width="100%" height="100%">
                                                <AreaChart data={data.dailyTrends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                                    <defs>
                                                        <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                                                            <stop offset="5%" stopColor={COLORS.secondary} stopOpacity={0.15}/>
                                                            <stop offset="95%" stopColor={COLORS.secondary} stopOpacity={0}/>
                                                        </linearGradient>
                                                        <linearGradient id="colorCompleted" x1="0" y1="0" x2="0" y2="1">
                                                            <stop offset="5%" stopColor={COLORS.primary} stopOpacity={0.15}/>
                                                            <stop offset="95%" stopColor={COLORS.primary} stopOpacity={0}/>
                                                        </linearGradient>
                                                    </defs>
                                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
                                                    <XAxis 
                                                        dataKey="date" 
                                                        tickFormatter={formatDateLabel} 
                                                        stroke={COLORS.gray} 
                                                        fontSize={10} 
                                                        tickLine={false} 
                                                    />
                                                    <YAxis stroke={COLORS.gray} fontSize={10} tickLine={false} />
                                                    <Tooltip content={<CustomChartTooltip />} />
                                                    <Legend verticalAlign="top" height={36} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                                                    <Area 
                                                        type="monotone" 
                                                        name="Total Booked" 
                                                        dataKey="total" 
                                                        stroke={COLORS.secondary} 
                                                        strokeWidth={2}
                                                        fillOpacity={1} 
                                                        fill="url(#colorTotal)" 
                                                    />
                                                    <Area 
                                                        type="monotone" 
                                                        name="Completed" 
                                                        dataKey="completed" 
                                                        stroke={COLORS.primary} 
                                                        strokeWidth={2}
                                                        fillOpacity={1} 
                                                        fill="url(#colorCompleted)" 
                                                    />
                                                </AreaChart>
                                            </ResponsiveContainer>
                                        ) : (
                                            <div className="h-full flex items-center justify-center text-sm text-gray-400">No historical trends available.</div>
                                        )}
                                    </div>
                                </div>

                                {/* Patient Waiting vs Consultation Time (Line Chart) */}
                                <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs">
                                    <div className="mb-4">
                                        <h3 className="text-lg font-bold text-gray-900 flex items-center justify-between">
                                            <span>Wait Time vs Consultation Length</span>
                                            <span className="text-[10px] text-gray-500 font-normal">Operational efficiency</span>
                                        </h3>
                                        <p className="text-xs text-gray-400 mt-1">Compares the average minutes patients spent waiting in queue vs duration of consultation.</p>
                                    </div>
                                    <div className="h-72">
                                        {data.dailyTrends?.length > 0 ? (
                                            <ResponsiveContainer width="100%" height="100%">
                                                <LineChart data={data.dailyTrends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
                                                    <XAxis 
                                                        dataKey="date" 
                                                        tickFormatter={formatDateLabel} 
                                                        stroke={COLORS.gray} 
                                                        fontSize={10} 
                                                        tickLine={false} 
                                                    />
                                                    <YAxis stroke={COLORS.gray} fontSize={10} tickLine={false} />
                                                    <Tooltip content={<CustomChartTooltip unit="mins" />} />
                                                    <Legend verticalAlign="top" height={36} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                                                    <Line 
                                                        type="monotone" 
                                                        name="Avg Wait Time" 
                                                        dataKey="avgWaitTime" 
                                                        stroke={COLORS.secondary} 
                                                        strokeWidth={2} 
                                                        dot={false}
                                                        activeDot={{ r: 6 }}
                                                    />
                                                    <Line 
                                                        type="monotone" 
                                                        name="Avg Consultation Time" 
                                                        dataKey="avgServiceTime" 
                                                        stroke={COLORS.primary} 
                                                        strokeWidth={2} 
                                                        dot={false}
                                                        activeDot={{ r: 6 }}
                                                    />
                                                </LineChart>
                                            </ResponsiveContainer>
                                        ) : (
                                            <div className="h-full flex items-center justify-center text-sm text-gray-400">No time metrics history.</div>
                                        )}
                                    </div>
                                </div>

                            </div>

                            {/* SECONDARY CHARTS ROW - Booking source and Peak Load */}
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                                
                                {/* Patient Intake Source (Donut Chart) */}
                                <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs flex flex-col justify-between">
                                    <div className="mb-4">
                                        <h3 className="text-lg font-bold text-gray-900">Booking Channels</h3>
                                        <p className="text-xs text-gray-400 mt-1">Walk-in creations vs Online booking requests.</p>
                                    </div>
                                    <div className="h-56 relative flex items-center justify-center">
                                        {kpis.totalVisits > 0 ? (
                                            <ResponsiveContainer width="100%" height="100%">
                                                <PieChart>
                                                    <Pie
                                                        data={kpis.sourceRatio}
                                                        cx="50%"
                                                        cy="50%"
                                                        innerRadius={60}
                                                        outerRadius={80}
                                                        paddingAngle={4}
                                                        dataKey="value"
                                                    >
                                                        {kpis.sourceRatio.map((entry, index) => (
                                                            <Cell key={`cell-${index}`} fill={COLORS.pieColors[index % COLORS.pieColors.length]} />
                                                        ))}
                                                    </Pie>
                                                    <Tooltip formatter={(value) => [`${value} patients`, 'Intake']} />
                                                </PieChart>
                                            </ResponsiveContainer>
                                        ) : (
                                            <div className="text-sm text-gray-400">No intake data available.</div>
                                        )}
                                        {kpis.totalVisits > 0 && (
                                            <div className="absolute flex flex-col items-center justify-center">
                                                <span className="text-xs font-semibold text-gray-400">Online Rate</span>
                                                <span className="text-2xl font-extrabold text-gray-900">{kpis.onlineAdoptionRate}%</span>
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex justify-center gap-6 mt-2 text-xs">
                                        {kpis.sourceRatio?.map((item, index) => (
                                            <div key={item.name} className="flex items-center gap-1.5">
                                                <span 
                                                    className="w-3 h-3 rounded-full" 
                                                    style={{ backgroundColor: COLORS.pieColors[index % COLORS.pieColors.length] }} 
                                                />
                                                <span className="text-gray-500 font-medium">{item.name}</span>
                                                <span className="text-gray-900 font-bold">({item.value})</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Peak Activity Hours (Bar Chart) */}
                                <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs lg:col-span-2">
                                    <div className="mb-4">
                                        <h3 className="text-lg font-bold text-gray-900 flex items-center justify-between">
                                            <span>Peak Consultation Hours</span>
                                            <span className="text-[10px] text-gray-500 font-normal">Hourly patient load</span>
                                        </h3>
                                        <p className="text-xs text-gray-400 mt-1">Identifies hours of the day with the highest token registration volume.</p>
                                    </div>
                                    <div className="h-64">
                                        {data.hourlyActivity?.length > 0 ? (
                                            <ResponsiveContainer width="100%" height="100%">
                                                <BarChart data={data.hourlyActivity} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
                                                    <XAxis dataKey="hour" stroke={COLORS.gray} fontSize={9} tickLine={false} />
                                                    <YAxis stroke={COLORS.gray} fontSize={9} tickLine={false} />
                                                    <Tooltip cursor={{ fill: 'rgba(99, 102, 241, 0.04)' }} formatter={(value) => [`${value} patient arrivals`, 'Arrivals']} />
                                                    <Bar 
                                                        dataKey="count" 
                                                        name="Patient Arrivals" 
                                                        fill={COLORS.primary} 
                                                        radius={[4, 4, 0, 0]}
                                                        maxBarSize={30}
                                                    >
                                                        {data.hourlyActivity.map((entry, index) => (
                                                            <Cell 
                                                                key={`cell-${index}`} 
                                                                fill={entry.count === Math.max(...data.hourlyActivity.map(h => h.count)) ? COLORS.secondary : COLORS.primary} 
                                                            />
                                                        ))}
                                                    </Bar>
                                                </BarChart>
                                            </ResponsiveContainer>
                                        ) : (
                                            <div className="h-full flex items-center justify-center text-sm text-gray-400">No hourly activity log.</div>
                                        )}
                                    </div>
                                </div>

                            </div>

                            {/* DOCTORS COMPARATIVE PERFORMANCE TABLE */}
                            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-xs">
                                <div className="p-6 border-b border-gray-200">
                                    <h3 className="text-lg font-bold text-gray-900">Doctor Efficiency Comparison</h3>
                                    <p className="text-xs text-gray-400 mt-1">Compare patient loads, cancellation ratios, and average waiting/consultation durations across doctors.</p>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full border-collapse text-left text-sm text-gray-500">
                                        <thead className="bg-gray-50/50 border-b border-gray-200">
                                            <tr>
                                                <th scope="col" className="px-6 py-4 font-semibold text-gray-800 uppercase tracking-wider text-[10px]">Doctor</th>
                                                <th scope="col" className="px-6 py-4 font-semibold text-gray-800 uppercase tracking-wider text-[10px]">Specialty</th>
                                                <th scope="col" className="px-6 py-4 font-semibold text-gray-800 uppercase tracking-wider text-[10px] text-center">Consultations</th>
                                                <th scope="col" className="px-6 py-4 font-semibold text-gray-800 uppercase tracking-wider text-[10px] text-center">Completed</th>
                                                <th scope="col" className="px-6 py-4 font-semibold text-gray-800 uppercase tracking-wider text-[10px] text-center">Cancelled</th>
                                                <th scope="col" className="px-6 py-4 font-semibold text-gray-800 uppercase tracking-wider text-[10px] text-center">Avg Patient Wait</th>
                                                <th scope="col" className="px-6 py-4 font-semibold text-gray-800 uppercase tracking-wider text-[10px] text-center">Avg Consultation</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-150 border-t border-gray-200">
                                            {data.doctorStats?.length > 0 ? (
                                                data.doctorStats.map((doc) => (
                                                    <tr key={doc.doctorId} className="hover:bg-gray-50/50 transition-colors">
                                                        <td className="px-6 py-4 font-bold text-gray-950 flex items-center gap-3">
                                                            <div className="w-9 h-9 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center font-black">
                                                                {doc.doctorName?.substring(doc.doctorName.startsWith('Dr. ') ? 4 : 0, doc.doctorName.startsWith('Dr. ') ? 5 : 1)}
                                                            </div>
                                                            <div>
                                                                <span className="block text-gray-900 font-bold">{doc.doctorName}</span>
                                                                <span className="block text-xs font-normal text-gray-400">ID: {doc.doctorId?.substring(18)}</span>
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4 font-medium text-gray-700">{doc.specialty}</td>
                                                        <td className="px-6 py-4 text-center font-bold text-gray-900">{doc.totalTokens}</td>
                                                        <td className="px-6 py-4 text-center">
                                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700">
                                                                {doc.completedCount}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 text-center">
                                                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                                                                doc.cancelledCount > 0 ? 'bg-rose-50 text-rose-700' : 'bg-gray-100 text-gray-600'
                                                            }`}>
                                                                {doc.cancelledCount}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 text-center">
                                                            <span className={`font-bold ${doc.avgWaitTime > 30 ? 'text-amber-600' : 'text-gray-900'}`}>
                                                                {doc.avgWaitTime} mins
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 text-center font-bold text-gray-900">
                                                            {doc.avgServiceTime} mins
                                                        </td>
                                                    </tr>
                                                ))
                                            ) : (
                                                <tr>
                                                    <td colSpan="7" className="px-6 py-8 text-center text-gray-400">No active doctor records found in this date range.</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* CUSTOMER SATISFACTION FEEDBACK FEED & RATINGS BREAKDOWN */}
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 pb-12">
                                
                                {/* Satisfaction Rating Breakdown */}
                                <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs flex flex-col justify-between">
                                    <div>
                                        <h3 className="text-lg font-bold text-gray-900 flex items-center justify-between">
                                            <span>Clinic Ratings Summary</span>
                                            <ThumbsUp className="w-5 h-5 text-gray-400" />
                                        </h3>
                                        <p className="text-xs text-gray-400 mt-1">Review scoring distribution left by patients via visit tracking pages.</p>
                                    </div>
                                    <div className="flex items-center gap-6 my-6">
                                        <div className="bg-teal-50 border border-teal-100/50 p-6 rounded-2xl flex flex-col items-center justify-center shrink-0">
                                            <span className="text-4xl font-extrabold text-teal-600">{reviews.averageRating || '0.0'}</span>
                                            <div className="flex items-center gap-0.5 mt-1.5">
                                                {[1, 2, 3, 4, 5].map((star) => (
                                                    <Star 
                                                        key={star} 
                                                        className={`w-3.5 h-3.5 ${
                                                            star <= Math.round(reviews.averageRating || 0)
                                                                ? 'text-amber-500 fill-amber-500'
                                                                : 'text-gray-300'
                                                        }`} 
                                                    />
                                                ))}
                                            </div>
                                            <span className="text-[10px] text-gray-500 mt-2 font-medium">({reviews.totalReviews || 0} reviews)</span>
                                        </div>

                                        <div className="flex-1 space-y-2">
                                            {reviews.ratingBreakdown?.map((r) => {
                                                const pct = reviews.totalReviews > 0 ? (r.count / reviews.totalReviews) * 100 : 0;
                                                return (
                                                    <div key={r.star} className="flex items-center gap-2 text-xs">
                                                        <span className="w-8 text-gray-500 flex items-center gap-0.5 font-bold">
                                                            {r.star} <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                                                        </span>
                                                        <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                                                            <div 
                                                                className="h-full bg-teal-500 rounded-full" 
                                                                style={{ width: `${pct}%` }}
                                                            />
                                                        </div>
                                                        <span className="w-6 text-right font-medium text-gray-600">{r.count}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                    <div className="border-t border-gray-150 pt-4 text-xs text-gray-500">
                                        Reviews are tied to COMPLETED consultations.
                                    </div>
                                </div>

                                {/* Patient Feedback Timeline */}
                                <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs lg:col-span-2">
                                    <div className="mb-4">
                                        <h3 className="text-lg font-bold text-gray-900 flex items-center justify-between">
                                            <span>Recent Patient Comments</span>
                                            <span className="text-[10px] text-gray-500 font-normal">Real-time feedback</span>
                                        </h3>
                                        <p className="text-xs text-gray-400 mt-1">Review text logs from patient surveys sorted by date.</p>
                                    </div>
                                    <div className="space-y-4">
                                        {reviews.recentReviews?.length > 0 ? (
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {reviews.recentReviews.map((rev) => (
                                                    <div key={rev._id} className="p-4 bg-gray-50/50 rounded-xl border border-gray-100 flex flex-col justify-between">
                                                        <div>
                                                            <div className="flex items-center justify-between mb-2">
                                                                <span className="font-bold text-gray-800 text-xs">{rev.patientName}</span>
                                                                <div className="flex items-center gap-0.5">
                                                                    {[1, 2, 3, 4, 5].map((star) => (
                                                                        <Star 
                                                                            key={star} 
                                                                            className={`w-3 h-3 ${
                                                                                star <= rev.rating 
                                                                                    ? 'text-amber-500 fill-amber-500' 
                                                                                    : 'text-gray-300'
                                                                            }`} 
                                                                        />
                                                                    ))}
                                                                </div>
                                                            </div>
                                                            <p className="text-xs text-gray-600 italic leading-relaxed">
                                                                "{rev.reviewText || 'No comment left'}"
                                                            </p>
                                                        </div>
                                                        <span className="text-[9px] text-gray-400 mt-3 text-right">
                                                            {new Date(rev.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="h-32 flex items-center justify-center text-sm text-gray-400">No patient comments left in this date range.</div>
                                        )}
                                    </div>
                                </div>

                            </div>

                        </div>
                    )
                )}
            </div>
        </div>
    );
};
export default ClinicOwnerAnalyticsPage;
