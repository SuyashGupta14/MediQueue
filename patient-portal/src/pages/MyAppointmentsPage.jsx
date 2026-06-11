import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck, Clock, MapPin, AlertCircle,
  CheckCircle, X, Loader2, ChevronDown, ChevronUp,
  Navigation
} from 'lucide-react';
import patientAxios from '../utils/axios';
import toast from 'react-hot-toast';

const STATUS_CONFIG = {
  PENDING:     { label: 'Pending',      color: 'bg-yellow-50 text-yellow-700 border-yellow-200', dot: 'bg-yellow-400' },
  APPROVED:    { label: 'Approved',     color: 'bg-blue-50 text-blue-700 border-blue-200',       dot: 'bg-blue-400' },
  READY:       { label: 'On The Way',   color: 'bg-orange-50 text-orange-700 border-orange-200', dot: 'bg-orange-400' },
  CONVERTED:   { label: 'Token Created', color: 'bg-green-50 text-green-700 border-green-200',  dot: 'bg-green-400' },
  REJECTED:    { label: 'Rejected',     color: 'bg-red-50 text-red-700 border-red-200',          dot: 'bg-red-400' },
  CANCELLED:   { label: 'Cancelled',    color: 'bg-gray-50 text-gray-500 border-gray-200',      dot: 'bg-gray-300' },
  EXPIRED:     { label: 'Expired',      color: 'bg-gray-50 text-gray-500 border-gray-200',      dot: 'bg-gray-300' },
  NOT_VISITED: { label: 'Not Visited',  color: 'bg-gray-50 text-gray-500 border-gray-200',      dot: 'bg-gray-300' },
};

const AppointmentCard = ({ appt, onMarkReady, onCancel, actionId }) => {
  // Detect appointments whose date has passed but were never fulfilled
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const apptDate = new Date(appt.preferredDate);
  apptDate.setHours(0, 0, 0, 0);
  const datePassed = apptDate < todayStart;

  const displayStatus = datePassed && ['PENDING', 'APPROVED', 'READY'].includes(appt.status)
    ? 'NOT_VISITED'
    : appt.status;
  const cfg = STATUS_CONFIG[displayStatus] || STATUS_CONFIG.PENDING;
  const isLoading = actionId === appt._id;

  return (
    <div className={`bg-white rounded-2xl border shadow-sm overflow-hidden transition-all ${
      appt.status === 'READY' ? 'border-orange-300 ring-1 ring-orange-200' : 'border-gray-200'
    }`}>
      {/* Status bar */}
      <div className={`h-1 w-full ${cfg.dot}`} />

      <div className="p-4">
        {/* Header row */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex-1">
            <p className="font-semibold text-gray-900 text-sm leading-tight">
              {appt.clinicId?.name || 'Clinic'}
            </p>
            {appt.clinicId?.address?.city && (
              <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                <MapPin className="w-3 h-3" /> {appt.clinicId.address.city}
              </p>
            )}
          </div>
          <span className={`shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full border ${cfg.color}`}>
            {cfg.label}
          </span>
        </div>

        {/* Info grid */}
        <div className="grid grid-cols-2 gap-2 mb-3 text-xs text-gray-500">
          <div className="flex items-center gap-1.5">
            <CalendarCheck className="w-3.5 h-3.5 text-teal-500" />
            {new Date(appt.preferredDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-teal-500" />
            {appt.slot?.label || appt.preferredSlot}
          </div>
        </div>

        {appt.reason && (
          <p className="text-xs text-gray-400 bg-gray-50 rounded-lg px-3 py-2 mb-3 italic">
            "{appt.reason}"
          </p>
        )}

        {appt.rejectionReason && (
          <div className="flex items-start gap-2 bg-red-50 border border-red-100 rounded-lg px-3 py-2 mb-3 text-xs text-red-600">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            {appt.rejectionReason}
          </div>
        )}

        {/* READY special callout */}
        {appt.status === 'READY' && (
          <div className="bg-teal-50 border border-teal-200 rounded-xl px-3 py-2.5 mb-3 flex items-center gap-2">
            <Navigation className="w-4 h-4 text-teal-500 shrink-0" />
            <p className="text-xs text-teal-700 font-medium">
              Clinic notified! They'll create your token shortly. You'll receive a tracking link via email to track your queue position.
            </p>
          </div>
        )}

        {/* CONVERTED — token created */}
        {appt.status === 'CONVERTED' && (
          <div className="bg-green-50 border border-green-200 rounded-xl px-3 py-2.5 mb-3 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />
            <p className="text-xs text-green-700 font-medium">
              Token created! Check your email for the tracking link to see your queue position.
            </p>
          </div>
        )}

        {/* Actions — only show for current/future appointments */}
        {!datePassed && <div className="flex gap-2">
          {appt.status === 'APPROVED' && (
            <button
              onClick={() => onMarkReady(appt._id)}
              disabled={isLoading}
              className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-teal-600 text-white text-sm font-medium rounded-xl hover:bg-teal-700 transition-colors disabled:opacity-60"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Navigation className="w-4 h-4" />}
              I'm On My Way
            </button>
          )}
          {appt.status === 'PENDING' && (
            <button
              onClick={() => onCancel(appt._id)}
              disabled={isLoading}
              className="flex items-center justify-center gap-1.5 px-4 py-2 border border-gray-300 text-gray-600 text-sm rounded-xl hover:bg-gray-50 hover:border-red-300 hover:text-red-600 transition-all disabled:opacity-60"
            >
              {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
              Cancel
            </button>
          )}
        </div>}
      </div>
    </div>
  );
};

export const MyAppointmentsPage = () => {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [showPast, setShowPast] = useState(false);

  const fetchAppointments = async () => {
    try {
      const { data } = await patientAxios.get('/api/appointments/my-requests');
      if (data.success) {
        setAppointments(data.data || []);
      }
    } catch {
      toast.error('Failed to load appointments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAppointments(); }, []);

  const handleMarkReady = async (id) => {
    setActionId(id);
    try {
      const { data } = await patientAxios.patch(`/api/appointments/${id}/ready`);
      if (data.success) {
        toast.success('Clinic notified! You\'ll receive a tracking link via email once your token is created.');
        fetchAppointments();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update');
    } finally {
      setActionId(null);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this appointment request?')) return;
    setActionId(id);
    try {
      const { data } = await patientAxios.patch(`/api/appointments/${id}/cancel`);
      if (data.success) {
        toast.success('Appointment cancelled');
        fetchAppointments();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel');
    } finally {
      setActionId(null);
    }
  };

  // Appointments whose date has passed are always "past" regardless of status
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const active = appointments.filter(a => {
    if (['CONVERTED', 'REJECTED', 'EXPIRED', 'CANCELLED'].includes(a.status)) return false;
    // If the appointment date is before today, treat as expired/past
    const apptDate = new Date(a.preferredDate);
    apptDate.setHours(0, 0, 0, 0);
    if (apptDate < todayStart) return false;
    return true;
  });
  const past = appointments.filter(a => !active.includes(a));

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">My Appointments</h1>
        <p className="text-gray-500 text-sm mt-1">
          {active.length > 0 ? `${active.length} active request${active.length > 1 ? 's' : ''}` : 'No active requests'}
        </p>
      </div>

      {/* Active */}
      {active.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center mb-4 shadow-sm">
          <CalendarCheck className="w-12 h-12 text-gray-200 mx-auto mb-4" />
          <h3 className="font-semibold text-gray-700 mb-1">No upcoming appointments</h3>
          <p className="text-gray-400 text-sm mb-5">Find a clinic and book your first appointment</p>
          <Link
            to="/clinics"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-600 text-white text-sm font-medium rounded-xl hover:bg-teal-700 transition-colors"
          >
            Find Clinics →
          </Link>
        </div>
      ) : (
        <div className="space-y-3 mb-6">
          {active.map(appt => (
            <AppointmentCard
              key={appt._id}
              appt={appt}
              onMarkReady={handleMarkReady}
              onCancel={handleCancel}
              actionId={actionId}
            />
          ))}
        </div>
      )}

      {/* Past / History */}
      {past.length > 0 && (
        <div>
          <button
            onClick={() => setShowPast(!showPast)}
            className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors mb-3"
          >
            <span>Past Appointments ({past.length})</span>
            {showPast ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {showPast && (
            <div className="space-y-3">
              {past.map(appt => (
                <AppointmentCard
                  key={appt._id}
                  appt={appt}
                  onMarkReady={handleMarkReady}
                  onCancel={handleCancel}
                  actionId={actionId}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
