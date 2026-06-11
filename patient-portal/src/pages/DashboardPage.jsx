import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, CalendarCheck, Clock, Search,
  User, AlertCircle, MapPin, ArrowRight, CheckCircle
} from 'lucide-react';
import { usePatientAuth } from '../contexts/PatientAuthContext';
import patientAxios from '../utils/axios';

const statusColors = {
  PENDING: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  APPROVED: 'bg-blue-100 text-blue-700 border-blue-200',
  READY: 'bg-orange-100 text-orange-700 border-orange-200',
  CONVERTED: 'bg-green-100 text-green-700 border-green-200',
  REJECTED: 'bg-red-100 text-red-700 border-red-200',
  EXPIRED: 'bg-gray-100 text-gray-500 border-gray-200',
};

export const DashboardPage = () => {
  const { patient } = usePatientAuth();
  const [activeToken, setActiveToken] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [tokenRes, apptRes] = await Promise.allSettled([
          patientAxios.get('/api/appointments/my-token'),
          patientAxios.get('/api/appointments/my-requests'),
        ]);
        if (tokenRes.status === 'fulfilled' && tokenRes.value.data.success) {
          const tokenData = tokenRes.value.data.data;
          if (tokenData && tokenData.token) {
            setActiveToken({
              ...tokenData.token,
              queuePosition: tokenData.queuePosition,
              waitingAhead: tokenData.queuePosition ? Math.max(0, tokenData.queuePosition - 1) : 0,
              estimatedWaitMinutes: tokenData.token.status === 'WAITING' && tokenData.queuePosition
                ? Math.max(0, tokenData.queuePosition - 1) * 10
                : null
            });
          } else {
            setActiveToken(null);
          }
        }
        if (apptRes.status === 'fulfilled' && apptRes.value.data.success) {
          setAppointments(apptRes.value.data.data || []);
        }
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const upcoming = appointments.filter(a => ['PENDING', 'APPROVED', 'READY'].includes(a.status));

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-teal-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Welcome */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          Hello, {patient?.username || 'Patient'} 👋
        </h1>
        <p className="text-gray-500 mt-1">Here's your health activity today</p>
      </div>

      {/* Active Token Card */}
      {activeToken ? (
        <div className="bg-gradient-to-r from-teal-600 to-teal-700 rounded-2xl p-6 text-white mb-8 shadow-lg">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-teal-100 text-sm mb-1">Active Token</p>
              <p className="text-4xl font-bold">#{activeToken.tokenNumber}</p>
              <p className="text-teal-100 mt-2 text-sm">
                {activeToken.status === 'WAITING'
                  ? `${activeToken.waitingAhead ?? 0} patient(s) ahead of you`
                  : activeToken.status === 'IN_PROGRESS'
                  ? '🟢 Your consultation has started!'
                  : activeToken.status}
              </p>
            </div>
            <div className="text-right">
              <div className="bg-white/20 rounded-xl p-3">
                <Activity className="w-8 h-8" />
              </div>
              {activeToken.estimatedWaitMinutes != null && (
                <p className="text-teal-100 text-xs mt-2">
                  ~{activeToken.estimatedWaitMinutes} min wait
                </p>
              )}
            </div>
          </div>
          {activeToken.trackingSlug && (
            <a
              href={`http://localhost:5173/track/${activeToken.trackingSlug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 mt-4 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-xl text-sm font-medium transition-colors"
            >
              Live Tracking <ArrowRight className="w-4 h-4" />
            </a>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-8 flex items-center justify-between shadow-sm">
          <div>
            <p className="font-semibold text-gray-800">No active token today</p>
            <p className="text-gray-400 text-sm mt-1">Book an appointment to get a queue token</p>
          </div>
          <Link to="/clinics" className="flex items-center gap-2 px-4 py-2 bg-teal-600 text-white text-sm rounded-xl hover:bg-teal-700 transition-colors">
            <Search className="w-4 h-4" /> Find Clinic
          </Link>
        </div>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
        {[
          { icon: Search, label: 'Find Clinics', to: '/clinics', color: 'bg-blue-50 text-blue-600' },
          { icon: CalendarCheck, label: 'My Appointments', to: '/appointments', color: 'bg-teal-50 text-teal-600' },
          { icon: User, label: 'My Profile', to: '/profile', color: 'bg-purple-50 text-purple-600' },
        ].map(({ icon: Icon, label, to, color }) => (
          <Link
            key={label}
            to={to}
            className="bg-white border border-gray-200 rounded-xl p-4 flex flex-col items-center gap-2 hover:shadow-md transition-shadow text-center"
          >
            <div className={`w-10 h-10 rounded-xl ${color} flex items-center justify-center`}>
              <Icon className="w-5 h-5" />
            </div>
            <span className="text-sm font-medium text-gray-700">{label}</span>
          </Link>
        ))}
      </div>

      {/* Upcoming Appointments */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Upcoming Appointments</h2>
          <Link to="/appointments" className="text-sm text-teal-600 hover:underline">View all</Link>
        </div>
        {upcoming.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
            <CalendarCheck className="w-10 h-10 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 text-sm">No upcoming appointments</p>
            <Link to="/clinics" className="inline-block mt-3 text-teal-600 text-sm hover:underline">Book one now →</Link>
          </div>
        ) : (
          <div className="space-y-3">
            {upcoming.slice(0, 3).map((appt) => (
              <div key={appt._id} className="bg-white border border-gray-200 rounded-xl p-4 flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-teal-100 rounded-xl flex items-center justify-center">
                    <CalendarCheck className="w-5 h-5 text-teal-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-800 text-sm">{appt.clinicId?.name || 'Clinic'}</p>
                    <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(appt.preferredDate).toLocaleDateString()} · {appt.slot?.label || appt.preferredSlot}
                    </p>
                  </div>
                </div>
                <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${statusColors[appt.status]}`}>
                  {appt.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
