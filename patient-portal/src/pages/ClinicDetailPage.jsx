import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  MapPin, Phone, Clock, Star, User, Calendar,
  ChevronLeft, X, AlertCircle, CheckCircle, Loader2,
  Image as ImageIcon, Stethoscope
} from 'lucide-react';
import patientAxios from '../utils/axios';
import { usePatientAuth } from '../contexts/PatientAuthContext';
import toast from 'react-hot-toast';



const StarRating = ({ rating }) => (
  <div className="flex items-center gap-0.5">
    {[1, 2, 3, 4, 5].map(i => (
      <Star
        key={i}
        className={`w-4 h-4 ${i <= Math.round(rating) ? 'text-amber-400 fill-amber-400' : 'text-gray-200 fill-gray-200'}`}
      />
    ))}
  </div>
);

// ── Booking Modal ──────────────────────────────────────────────────────────────
const BookingModal = ({ clinic, doctors, onClose, onSuccess }) => {
  // Get slots from clinic config, fallback to defaults
  const clinicSlots = clinic.bookingSettings?.slots?.length > 0
    ? clinic.bookingSettings.slots
    : [{ label: 'Morning', start: '09:00', end: '13:00' }, { label: 'Evening', start: '16:00', end: '20:00' }];

  const [form, setForm] = useState({
    doctorId: '',
    preferredDate: '',
    preferredSlot: clinicSlots[0]?.label || 'Morning',
    reason: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Date limits: today to tomorrow
  const todayStr = new Date().toISOString().split('T')[0];
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const maxDateStr = tomorrow.toISOString().split('T')[0];

  // Check if a slot has passed (only relevant for today)
  const isSlotPast = (slot) => {
    if (form.preferredDate !== todayStr) return false;
    if (!slot.end) return false;
    const now = new Date();
    const [endH, endM] = slot.end.split(':').map(Number);
    const slotEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), endH, endM, 0);
    return now >= slotEnd;
  };

  // When date changes, auto-select first available slot
  const handleDateChange = (newDate) => {
    const updatedForm = { ...form, preferredDate: newDate };
    // Check if current slot is past for the new date
    if (newDate === todayStr) {
      const currentSlotConfig = clinicSlots.find(s => s.label === form.preferredSlot);
      if (currentSlotConfig && isSlotPastForDate(currentSlotConfig, newDate)) {
        const firstAvailable = clinicSlots.find(s => !isSlotPastForDate(s, newDate));
        if (firstAvailable) updatedForm.preferredSlot = firstAvailable.label;
      }
    }
    setForm(updatedForm);
  };

  const isSlotPastForDate = (slot, dateStr) => {
    if (dateStr !== todayStr) return false;
    if (!slot.end) return false;
    const now = new Date();
    const [endH, endM] = slot.end.split(':').map(Number);
    const slotEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), endH, endM, 0);
    return now >= slotEnd;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.preferredDate) return setError('Please select a preferred date');
    setLoading(true);
    try {
      const { data } = await patientAxios.post('/api/appointments/request', {
        clinicId: clinic._id,
        doctorId: form.doctorId || undefined,
        preferredDate: form.preferredDate,
        slot: { label: form.preferredSlot },
        reason: form.reason,
      });
      if (data.success) {
        toast.success('Appointment requested! You\'ll be notified once confirmed.');
        onSuccess();
      } else {
        setError(data.message || 'Failed to book');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      {/* Sheet / Modal */}
      <div className="relative w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Handle bar (mobile) */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="w-10 h-1 rounded-full bg-gray-300" />
        </div>

        <div className="p-6">
          {/* Header */}
          <div className="flex items-start justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-gray-900">Book Appointment</h2>
              <p className="text-sm text-gray-500 mt-0.5">{clinic.name}</p>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors">
              <X className="w-5 h-5 text-gray-400" />
            </button>
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 text-red-600 rounded-xl text-sm mb-4 border border-red-200">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Doctor */}
            {doctors?.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Preferred Doctor <span className="text-gray-400 font-normal">(optional)</span>
                </label>
                <select
                  value={form.doctorId}
                  onChange={e => setForm({ ...form, doctorId: e.target.value })}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
                >
                  <option value="">Any available doctor</option>
                  {doctors.map(d => (
                    <option key={d._id} value={d._id}>{d.username}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Preferred Date <span className="text-red-400">*</span>
              </label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="date"
                  min={todayStr}
                  max={maxDateStr}
                  value={form.preferredDate}
                  onChange={e => handleDateChange(e.target.value)}
                  required
                  className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            {/* Time Slot */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Preferred Time</label>
              <div className={`grid gap-2`} style={{ gridTemplateColumns: `repeat(${clinicSlots.length}, 1fr)` }}>
                {clinicSlots.map(slot => {
                  const past = isSlotPast(slot);
                  return (
                    <button
                      key={slot.label}
                      type="button"
                      disabled={past}
                      onClick={() => setForm({ ...form, preferredSlot: slot.label })}
                      className={`py-2.5 rounded-xl text-sm font-medium border transition-all ${
                        past
                          ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed line-through'
                          : form.preferredSlot === slot.label
                            ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                            : 'bg-white text-gray-600 border-gray-300 hover:border-teal-400 hover:text-teal-600'
                      }`}
                      title={past ? `${slot.label} slot ended at ${slot.end}` : `${slot.start} – ${slot.end}`}
                    >
                      {slot.label}
                      {past && <span className="block text-xs font-normal">Ended</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Reason */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Reason for Visit <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <textarea
                value={form.reason}
                onChange={e => setForm({ ...form, reason: e.target.value })}
                placeholder="Briefly describe your symptoms or reason..."
                rows={3}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-teal-600 text-white font-semibold rounded-xl hover:bg-teal-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Requesting...</> : 'Request Appointment'}
            </button>
          </form>

          <p className="text-center text-xs text-gray-400 mt-4">
            You'll receive a confirmation once the clinic approves your request.
          </p>
        </div>
      </div>
    </div>
  );
};

// ── Main Page ──────────────────────────────────────────────────────────────────
export const ClinicDetailPage = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { patient } = usePatientAuth();

  const [clinic, setClinic] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showBooking, setShowBooking] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [bookingDone, setBookingDone] = useState(false);

  useEffect(() => {
    const fetchClinic = async () => {
      try {
        const [clinicRes, reviewRes] = await Promise.allSettled([
          patientAxios.get(`/api/discover/clinics/${slug}`),
          patientAxios.get(`/api/discover/clinics/${slug}/reviews`),
        ]);
        if (clinicRes.status === 'fulfilled' && clinicRes.value.data.success) {
          const resData = clinicRes.value.data.data;
          // API returns { clinic, doctors } — merge doctors into clinic object
          setClinic({ ...resData.clinic, doctors: resData.doctors || [] });
        }
        if (reviewRes.status === 'fulfilled' && reviewRes.value.data.success) {
          const revData = reviewRes.value.data.data;
          setReviews(revData.reviews || revData || []);
        }
      } catch {
        // handled by empty state
      } finally {
        setLoading(false);
      }
    };
    fetchClinic();
  }, [slug]);

  const handleBookingSuccess = () => {
    setShowBooking(false);
    setBookingDone(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
      </div>
    );
  }

  if (!clinic) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center text-center px-4">
        <AlertCircle className="w-12 h-12 text-gray-300 mb-4" />
        <h2 className="text-xl font-semibold text-gray-700 mb-2">Clinic not found</h2>
        <button onClick={() => navigate('/clinics')} className="mt-4 text-teal-600 hover:underline text-sm">
          ← Back to search
        </button>
      </div>
    );
  }

  // Images can be {url, key} objects or plain strings
  const rawImages = clinic.images || [];
  const images = rawImages.map(img => typeof img === 'string' ? img : img.url);
  const doctors = clinic.doctors || [];
  const avgRating = clinic.ratingsCache?.averageRating;
  const totalReviews = clinic.ratingsCache?.totalReviews || 0;
  const acceptsBooking = clinic.bookingSettings?.acceptOnlineBookings;

  return (
    <div className="max-w-4xl mx-auto">
      {/* Back */}
      <div className="px-4 pt-6 pb-2">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-teal-700 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" /> Back to results
        </button>
      </div>

      {/* Image Gallery */}
      <div className="px-4 mb-6">
        {images.length > 0 ? (
          <div className="space-y-2">
            <div className="rounded-2xl overflow-hidden h-52 sm:h-72 bg-gray-100">
              <img src={images[activeImage]} alt="Clinic" className="w-full h-full object-cover" />
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImage(i)}
                    className={`shrink-0 w-16 h-16 rounded-xl overflow-hidden border-2 transition-all ${
                      activeImage === i ? 'border-teal-500' : 'border-transparent'
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl h-52 bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center">
            <ImageIcon className="w-12 h-12 text-white/40" />
          </div>
        )}
      </div>

      <div className="px-4 pb-32 sm:pb-8">
        {/* Header */}
        <div className="bg-white rounded-2xl border border-gray-200 p-5 mb-4 shadow-sm">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <h1 className="text-xl font-bold text-gray-900">{clinic.name}</h1>
              {clinic.address?.city && (
                <p className="text-sm text-gray-400 flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {[clinic.address.street, clinic.address.city].filter(Boolean).join(', ')}
                </p>
              )}
            </div>
            {avgRating > 0 && (
              <div className="text-center shrink-0">
                <p className="text-2xl font-bold text-gray-900">{avgRating.toFixed(1)}</p>
                <StarRating rating={avgRating} />
                <p className="text-xs text-gray-400 mt-0.5">{totalReviews} reviews</p>
              </div>
            )}
          </div>

          {clinic.phone && (
            <a href={`tel:${clinic.phone}`} className="flex items-center gap-2 text-sm text-teal-700 mt-3 hover:underline">
              <Phone className="w-4 h-4" /> {clinic.phone}
            </a>
          )}

          {clinic.timings && (
            <p className="flex items-center gap-2 text-sm text-gray-500 mt-1.5">
              <Clock className="w-4 h-4" /> {clinic.timings}
            </p>
          )}

          {/* Treatments */}
          {clinic.treatments?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {clinic.treatments.map(t => (
                <span key={t} className="bg-teal-50 text-teal-700 text-xs px-2.5 py-1 rounded-full border border-teal-100">
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Description */}
        {clinic.description && (
          <div className="bg-white rounded-2xl border border-gray-200 p-5 mb-4 shadow-sm">
            <h2 className="font-semibold text-gray-900 mb-2">About</h2>
            <p className="text-sm text-gray-600 leading-relaxed">{clinic.description}</p>
          </div>
        )}

        {/* Doctors */}
        {doctors.length > 0 && (
          <div className="bg-white rounded-2xl border border-gray-200 p-5 mb-4 shadow-sm">
            <h2 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-teal-600" />
              Our Doctors
            </h2>
            <div className="space-y-3">
              {doctors.map(doc => (
                <div key={doc._id} className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl">
                  <div className="w-10 h-10 bg-teal-100 rounded-full flex items-center justify-center shrink-0">
                    <User className="w-5 h-5 text-teal-600" />
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 text-sm">{doc.username}</p>
                    {doc.specialization && (
                      <p className="text-xs text-gray-400">{doc.specialization}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Reviews */}
        {reviews.length > 0 && (
          <div className="bg-white rounded-2xl border border-gray-200 p-5 mb-4 shadow-sm">
            <h2 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-400" />
              Patient Reviews
            </h2>
            <div className="space-y-4">
              {reviews.slice(0, 5).map((r, i) => (
                <div key={i} className="border-b border-gray-100 pb-4 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-medium text-gray-800">{r.patientId?.username || 'Patient'}</p>
                    <StarRating rating={r.rating} />
                  </div>
                  {r.comment && <p className="text-sm text-gray-500 leading-relaxed">{r.comment}</p>}
                  <p className="text-xs text-gray-300 mt-1">{new Date(r.createdAt).toLocaleDateString()}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Booking Success Banner */}
      {bookingDone && (
        <div className="fixed bottom-20 sm:bottom-6 left-1/2 -translate-x-1/2 z-40 bg-green-600 text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-2 text-sm font-medium">
          <CheckCircle className="w-4 h-4" />
          Appointment requested! Check My Appointments.
        </div>
      )}

      {/* Sticky Book Button (mobile bottom bar) */}
      <div className="fixed bottom-0 left-0 right-0 sm:hidden bg-white border-t border-gray-200 p-4 z-30">
        {acceptsBooking ? (
          <button
            onClick={() => patient ? setShowBooking(true) : navigate('/login')}
            className="w-full py-3.5 bg-teal-600 text-white font-semibold rounded-2xl hover:bg-teal-700 transition-colors shadow-lg"
          >
            {patient ? 'Book Appointment' : 'Login to Book'}
          </button>
        ) : (
          <p className="text-center text-sm text-gray-400">Online booking not available for this clinic</p>
        )}
      </div>

      {/* Desktop Book Button (inside page) */}
      <div className="hidden sm:block px-4 pb-8 -mt-4">
        {acceptsBooking ? (
          <button
            onClick={() => patient ? setShowBooking(true) : navigate('/login')}
            className="w-full py-3.5 bg-teal-600 text-white font-semibold rounded-2xl hover:bg-teal-700 transition-colors shadow-lg"
          >
            {patient ? 'Book Appointment' : 'Login to Book'}
          </button>
        ) : (
          <div className="text-center py-4 bg-gray-50 rounded-2xl border border-gray-200">
            <p className="text-sm text-gray-400">Online booking not available for this clinic</p>
          </div>
        )}
      </div>

      {/* Booking Modal */}
      {showBooking && (
        <BookingModal
          clinic={clinic}
          doctors={doctors}
          onClose={() => setShowBooking(false)}
          onSuccess={handleBookingSuccess}
        />
      )}
    </div>
  );
};
