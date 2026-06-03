import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Plus, User, Key, ChevronLeft, ChevronRight, CalendarCheck, ArrowUpDown } from 'lucide-react';
import toast from 'react-hot-toast';
import { queueService } from '../../services/queueService';
import { tokenService } from '../../services/tokenService';
import { userService } from '../../services/userService';
import { Layout } from '../../components/layout/Layout';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Loading } from '../../components/common/Loading';
import { Modal } from '../../components/common/Modal';
import { TokenCard } from '../../components/queue/TokenCard';
import { QueueStats } from '../../components/queue/QueueStats';
import { BookingRequestsTab } from '../../components/receptionist/BookingRequestsTab';
import { QueueReorderPanel } from '../../components/receptionist/QueueReorderPanel';
import { useAuth } from '../../contexts/AuthContext';
import { ROUTES } from '../../utils/constants';

const PAGE_SIZE = 12;
const POLL_INTERVAL_MS = 15000; // Auto-refresh every 15 seconds

const Pagination = ({ page, total, onPrev, onNext }) => {
  const totalPages = Math.ceil(total / PAGE_SIZE);
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between mt-4 px-1">
      <span className="text-sm text-gray-500">
        Page {page} of {totalPages} &nbsp;·&nbsp; {total} total
      </span>
      <div className="flex gap-2">
        <button
          onClick={onPrev}
          disabled={page === 1}
          className="flex items-center gap-1 px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" /> Prev
        </button>
        <button
          onClick={onNext}
          disabled={page >= totalPages}
          className="flex items-center gap-1 px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
        >
          Next <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export const ReceptionistDashboardPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [queueData, setQueueData] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [selectedDate, setSelectedDate] = useState(
    new Date().toLocaleDateString('en-CA')
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newToken, setNewToken] = useState({
    doctorId: '',
    patientName: '',
    patientPhone: '',
    patientEmail: '',
    isEmergency: false,
  });
  const [actionLoading, setActionLoading] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [waitingPage, setWaitingPage] = useState(1);
  const [completedPage, setCompletedPage] = useState(1);
  const pollingRef = useRef(null);
  const [cancelledPage, setCancelledPage] = useState(1);
  const [activeTab, setActiveTab] = useState('queue'); // 'queue' | 'bookings'
  const [reorderMode, setReorderMode] = useState(false);

  // ─── Data fetching ──────────────────────────────────────────────────────────

  const fetchDoctors = useCallback(async () => {
    try {
      const res = await userService.getUsersByRole('DOCTOR');
      if (res.success) {
        setDoctors(res.data || []);
        if (res.data?.length > 0 && !selectedDoctor) {
          setSelectedDoctor(res.data[0]._id || res.data[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to fetch doctors:', err);
    }
  }, [selectedDoctor]);

  const fetchQueue = useCallback(async (silent = false) => {
    if (!selectedDoctor || !selectedDate) return;
    try {
      if (!silent) setLoading(true);
      setError('');
      const response = await queueService.getReceptionistQueue(selectedDoctor, selectedDate);
      if (response.success) {
        setQueueData(response.data);
        setLastRefresh(new Date());
      } else {
        setError(response.message || 'Failed to fetch queue');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to fetch queue data');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [selectedDoctor, selectedDate]);

  useEffect(() => {
    fetchDoctors();
  }, []);

  useEffect(() => {
    setWaitingPage(1);
    setCompletedPage(1);
    setCancelledPage(1);
  }, [selectedDoctor, selectedDate]);

  useEffect(() => {
    if (selectedDoctor) fetchQueue();
  }, [selectedDoctor, selectedDate, fetchQueue]);

  // Auto-poll every 15 seconds (silent — no loading spinner)
  useEffect(() => {
    if (!selectedDoctor) return;
    pollingRef.current = setInterval(() => {
      fetchQueue(true);
    }, POLL_INTERVAL_MS);
    return () => clearInterval(pollingRef.current);
  }, [selectedDoctor, selectedDate, fetchQueue]);

  // Show first-login reminder
  useEffect(() => {
    if (user?.isFirstLogin) {
      toast('🔐 Please change your temporary password for security!', {
        duration: 8000,
        icon: '⚠️',
      });
    }
  }, [user]);

  // ─── Actions ─────────────────────────────────────────────────────────────────

  const handleCreateToken = async () => {
    if (actionLoading) return;
    if (!newToken.doctorId || !newToken.patientName) {
      alert('Please select a doctor and enter patient name');
      return;
    }

    setActionLoading(true);
    try {
      const response = await tokenService.createToken(newToken.doctorId, {
        name: newToken.patientName,
        phone: newToken.patientPhone,
        email: newToken.patientEmail,
        isEmergency: newToken.isEmergency,
      });

      if (response.success) {
        const created = response.data.token;

        // ✅ Directly push the new token into local state — instant, no refetch needed
        setQueueData((prev) => {
          if (!prev) return prev;

          // Only add to the visible list if the selected doctor matches
          if (newToken.doctorId !== selectedDoctor) return prev;

          const newEntry = {
            tokenId: created.tokenId,
            tokenNumber: created.tokenNumber,
            patientName: created.patientName,
            patientPhone: created.patientPhone,
            patientEmail: created.patientEmail,
            status: created.status,
            isEmergency: created.isEmergency,
            tokenDate: created.tokenDate,
            trackingSlug: created.trackingSlug,
            trackingLink: created.trackingLink,
            createdAt: created.createdAt,
          };

          const updatedWaiting = [...(prev.waiting || []), newEntry].sort((a, b) => {
            const aEmerg = a.isEmergency ? 1 : 0;
            const bEmerg = b.isEmergency ? 1 : 0;
            if (aEmerg !== bEmerg) {
              return bEmerg - aEmerg; // emergencies first
            }
            return new Date(a.createdAt) - new Date(b.createdAt); // oldest first
          });

          return {
            ...prev,
            waiting: updatedWaiting,
            summary: {
              ...prev.summary,
              totalTokens: (prev.summary?.totalTokens || 0) + 1,
              waitingCount: (prev.summary?.waitingCount || 0) + 1,
            },
          };
        });

        setLastRefresh(new Date());
        setShowCreateModal(false);
        setNewToken({ doctorId: '', patientName: '', patientPhone: '', patientEmail: '', isEmergency: false });
        toast.success(`Token #${created.tokenNumber} created!`);
      } else {
        throw new Error(response.message || 'Token creation failed');
      }
    } catch (err) {
      console.error('Create token error:', err);
      toast.error(err.response?.data?.message || err.message || 'Failed to create token');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelToken = async (tokenId) => {
    if (actionLoading) return;
    const reason = prompt('Enter cancellation reason (optional):');
    if (reason === null) return;

    setActionLoading(true);
    try {
      const response = await tokenService.cancelToken(tokenId, reason);
      if (!response.success) {
        throw new Error(response.message || 'Failed to cancel token');
      }

      // ✅ Directly remove the token from local state — instant, no refetch needed
      setQueueData((prev) => {
        if (!prev) return prev;
        const cancelled = prev.waiting?.find((t) => t.tokenId === tokenId);
        return {
          ...prev,
          waiting: (prev.waiting || []).filter((t) => t.tokenId !== tokenId),
          cancelled: cancelled
            ? [...(prev.cancelled || []), { ...cancelled, status: 'CANCELLED' }]
            : prev.cancelled || [],
          summary: {
            ...prev.summary,
            waitingCount: Math.max(0, (prev.summary?.waitingCount || 0) - 1),
            cancelledCount: (prev.summary?.cancelledCount || 0) + 1,
          },
        };
      });

      setLastRefresh(new Date());
      toast.success('Token cancelled');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to cancel token');
      await fetchQueue(); // Restore consistent state on error
    } finally {
      setActionLoading(false);
    }
  };

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <Layout user={user}>
      <div className="mb-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Receptionist Dashboard</h1>
            <p className="text-gray-600 mt-1">Manage appointments and queues</p>
          </div>
          <div className="flex space-x-2">
            <Button variant="outline" onClick={() => navigate(ROUTES.CHANGE_PASSWORD)}>
              <Key className="w-4 h-4 mr-2" />
              Change Password
            </Button>
            <Button variant="primary" onClick={() => setShowCreateModal(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create Token
            </Button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-1 mb-6 bg-gray-100 p-1 rounded-lg w-fit">
          <button
            onClick={() => setActiveTab('queue')}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === 'queue'
                ? 'bg-white text-teal-700 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <User className="w-4 h-4" />
            Queue
          </button>
          <button
            onClick={() => setActiveTab('bookings')}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === 'bookings'
                ? 'bg-white text-teal-700 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            Booking Requests
          </button>
        </div>

        <Card className="mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Doctor ({doctors.length} available)
              </label>
              <select
                value={selectedDoctor}
                onChange={(e) => setSelectedDoctor(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              >
                <option value="">Choose a doctor...</option>
                {doctors.map((doctor) => (
                  <option key={doctor._id || doctor.id} value={doctor._id || doctor.id}>
                    {doctor.username} - {doctor.email}
                  </option>
                ))}
              </select>
              {doctors.length === 0 && (
                <p className="text-xs text-red-600 mt-1">
                  ⚠️ No doctors found. Check console for errors.
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Select Date</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
            </div>

            <div className="flex items-end">
              <Button
                variant="outline"
                fullWidth
                onClick={fetchQueue}
                disabled={loading || !selectedDoctor}
              >
                <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                Refresh Queue
              </Button>
            </div>
          </div>

          {lastRefresh && selectedDoctor && (
            <div className="mt-4 text-sm text-gray-500">
              Last updated: {lastRefresh.toLocaleTimeString()}
            </div>
          )}
        </Card>
      </div>

      {/* ── Booking Requests Tab ──────────────────────────────────── */}
      {activeTab === 'bookings' && (
        <BookingRequestsTab doctors={doctors} />
      )}

      {/* ── Queue Tab ─────────────────────────────────────────────── */}
      {activeTab === 'queue' && (
        <>
          {loading && !queueData && <Loading text="Loading queue..." />}

          {error && !loading && (
            <Card className="mb-4">
              <p className="text-red-600 text-sm">{error}</p>
            </Card>
          )}

          {!loading && !selectedDoctor && (
            <Card className="text-center py-12">
              <User className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">Please select a doctor to view their queue</p>
            </Card>
          )}

          {queueData && selectedDoctor && (
            <>
              <QueueStats summary={queueData.summary} />

              {/* In Progress */}
              {queueData.inProgress && (
                <div className="mb-8">
                  <h2 className="text-xl font-semibold text-gray-900 mb-4">Current Consultation</h2>
                  <div className="max-w-md">
                    <TokenCard token={queueData.inProgress} />
                  </div>
                </div>
              )}

              {/* Waiting Queue */}
              <div className="mb-8">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-semibold text-gray-900">
                    Waiting Queue ({queueData.waiting?.length || 0})
                  </h2>
                  {queueData.waiting?.length > 1 && (
                    <button
                      onClick={() => setReorderMode(!reorderMode)}
                      className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-lg border transition-colors ${
                        reorderMode
                          ? 'bg-teal-50 text-teal-700 border-teal-300'
                          : 'text-gray-500 border-gray-300 hover:bg-gray-50'
                      }`}
                    >
                      <ArrowUpDown className="w-4 h-4" />
                      {reorderMode ? 'Exit Reorder' : 'Reorder'}
                    </button>
                  )}
                </div>

                {queueData.waiting && queueData.waiting.length > 0 ? (
                  reorderMode ? (
                    <QueueReorderPanel
                      waitingTokens={queueData.waiting}
                      selectedDoctor={selectedDoctor}
                      selectedDate={selectedDate}
                      onReorderSuccess={() => fetchQueue(true)}
                      onCancelToken={handleCancelToken}
                      actionLoading={actionLoading}
                    />
                  ) : (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                        {queueData.waiting
                          .slice((waitingPage - 1) * PAGE_SIZE, waitingPage * PAGE_SIZE)
                          .map((token) => (
                            <div key={token.tokenId} className="flex flex-col">
                              <TokenCard token={token} className="flex-1" />
                              <Button
                                variant="softDanger"
                                size="sm"
                                fullWidth
                                className="mt-2 shrink-0"
                                onClick={() => handleCancelToken(token.tokenId)}
                                disabled={actionLoading}
                              >
                                Cancel Token
                              </Button>
                            </div>
                          ))}
                      </div>
                      <Pagination
                        page={waitingPage}
                        total={queueData.waiting.length}
                        onPrev={() => setWaitingPage((p) => p - 1)}
                        onNext={() => setWaitingPage((p) => p + 1)}
                      />
                    </>
                  )
                ) : (
                  <Card>
                    <p className="text-center text-gray-500 py-8">No patients waiting</p>
                  </Card>
                )}
              </div>

              {/* Completed */}
              <div className="mb-8">
                <h2 className="text-xl font-semibold text-gray-900 mb-4">
                  Completed ({queueData.completed?.length || 0})
                </h2>
                {queueData.completed && queueData.completed.length > 0 ? (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                      {queueData.completed
                        .slice((completedPage - 1) * PAGE_SIZE, completedPage * PAGE_SIZE)
                        .map((token) => (
                          <TokenCard key={token.tokenId} token={token} />
                        ))}
                    </div>
                    <Pagination
                      page={completedPage}
                      total={queueData.completed.length}
                      onPrev={() => setCompletedPage((p) => p - 1)}
                      onNext={() => setCompletedPage((p) => p + 1)}
                    />
                  </>
                ) : (
                  <Card>
                    <p className="text-center text-gray-500 py-8">No completed consultations yet</p>
                  </Card>
                )}
              </div>

              {/* Cancelled */}
              {queueData.cancelled && queueData.cancelled.length > 0 && (
                <div className="mb-8">
                  <h2 className="text-xl font-semibold text-gray-900 mb-4">
                    Cancelled ({queueData.cancelled.length})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                    {queueData.cancelled
                      .slice((cancelledPage - 1) * PAGE_SIZE, cancelledPage * PAGE_SIZE)
                      .map((token) => (
                        <TokenCard key={token.tokenId} token={token} />
                      ))}
                  </div>
                  <Pagination
                    page={cancelledPage}
                    total={queueData.cancelled.length}
                    onPrev={() => setCancelledPage((p) => p - 1)}
                    onNext={() => setCancelledPage((p) => p + 1)}
                  />
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* Create Token Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create New Token"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select Doctor ({doctors.length} available)
            </label>
            <select
              value={newToken.doctorId}
              onChange={(e) => setNewToken({ ...newToken, doctorId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            >
              <option value="">Choose a doctor...</option>
              {doctors.map((doctor) => (
                <option key={doctor._id || doctor.id} value={doctor._id || doctor.id}>
                  {doctor.username} - {doctor.email}
                </option>
              ))}
            </select>
            {doctors.length === 0 && (
              <p className="text-xs text-red-600 mt-1">
                ⚠️ No doctors available. Please contact admin.
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Patient Name *
            </label>
            <input
              type="text"
              value={newToken.patientName}
              onChange={(e) => setNewToken({ ...newToken, patientName: e.target.value })}
              placeholder="Enter patient name"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Patient Phone</label>
            <input
              type="tel"
              value={newToken.patientPhone}
              onChange={(e) => setNewToken({ ...newToken, patientPhone: e.target.value })}
              placeholder="Enter phone number"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Patient Email (for tracking link)
            </label>
            <input
              type="email"
              value={newToken.patientEmail}
              onChange={(e) => setNewToken({ ...newToken, patientEmail: e.target.value })}
              placeholder="Enter email (optional)"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>

          <div className="flex items-center space-x-3 p-3 bg-red-50 border border-red-200 rounded-lg">
            <input
              type="checkbox"
              id="isEmergency"
              checked={newToken.isEmergency}
              onChange={(e) => setNewToken({ ...newToken, isEmergency: e.target.checked })}
              className="w-4 h-4 text-red-600 border-red-300 rounded focus:ring-red-500 focus:ring-2 focus:ring-offset-0 cursor-pointer"
            />
            <label htmlFor="isEmergency" className="text-sm font-medium text-red-800 cursor-pointer select-none">
              🚨 Mark as Emergency Priority (Jumps to position 1)
            </label>
          </div>

          <div className="flex space-x-3 pt-4">
            <Button
              variant="ghost"
              fullWidth
              onClick={() => setShowCreateModal(false)}
              disabled={actionLoading}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              fullWidth
              onClick={handleCreateToken}
              disabled={actionLoading || !newToken.doctorId || !newToken.patientName}
            >
              {actionLoading ? 'Creating...' : 'Create Token'}
            </Button>
          </div>
        </div>
      </Modal>
    </Layout>
  );
};
