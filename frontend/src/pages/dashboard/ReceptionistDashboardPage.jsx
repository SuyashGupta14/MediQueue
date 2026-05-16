import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Plus, Calendar, User, Key, ChevronLeft, ChevronRight } from 'lucide-react';
import { useQueueSocket } from '../../hooks/useQueueSocket';

const PAGE_SIZE = 12;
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
import { useAuth } from '../../contexts/AuthContext';
import { ROUTES } from '../../utils/constants';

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
    new Date().toISOString().split("T")[0]
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newToken, setNewToken] = useState({ doctorId: '', patientName: '', patientPhone: '', patientEmail: '' });
  const [actionLoading, setActionLoading] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [waitingPage, setWaitingPage] = useState(1);
  const [completedPage, setCompletedPage] = useState(1);
  const [cancelledPage, setCancelledPage] = useState(1);

  // Real-time queue updates via Socket.io
  useQueueSocket({
    onTokenCreated: (payload) => {
      setQueueData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          waiting: [...(prev.waiting || []), payload.data],
          summary: {
            ...prev.summary,
            totalTokens: (prev.summary?.totalTokens || 0) + 1,
            waitingCount: (prev.summary?.waitingCount || 0) + 1,
          },
        };
      });
    },
    onConsultationStarted: (payload) => {
      setQueueData((prev) => {
        if (!prev) return prev;
        const { startedToken } = payload.data;
        return {
          ...prev,
          inProgress: startedToken,
          waiting: (prev.waiting || []).filter((t) => t.tokenId !== startedToken.tokenId),
          summary: {
            ...prev.summary,
            inProgressCount: 1,
            waitingCount: Math.max(0, (prev.summary?.waitingCount || 0) - 1),
          },
        };
      });
    },
    onConsultationEnded: (payload) => {
      setQueueData((prev) => {
        if (!prev) return prev;
        const { completedToken, nextToken } = payload.data;
        return {
          ...prev,
          inProgress: nextToken || null,
          completed: [...(prev.completed || []), completedToken],
          waiting: nextToken
            ? (prev.waiting || []).filter((t) => t.tokenId !== nextToken.tokenId)
            : prev.waiting,
          summary: {
            ...prev.summary,
            inProgressCount: nextToken ? 1 : 0,
            completedCount: (prev.summary?.completedCount || 0) + 1,
            waitingCount: nextToken
              ? Math.max(0, (prev.summary?.waitingCount || 0) - 1)
              : prev.summary?.waitingCount || 0,
          },
        };
      });
    },
    onTokenCancelled: (payload) => {
      setQueueData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          waiting: (prev.waiting || []).filter((t) => t.tokenId !== payload.data.tokenId),
          cancelled: [...(prev.cancelled || []), payload.data],
          summary: {
            ...prev.summary,
            totalTokens: Math.max(0, (prev.summary?.totalTokens || 0) - 1),
            waitingCount: Math.max(0, (prev.summary?.waitingCount || 0) - 1),
          },
        };
      });
    },
    onMetricsUpdated: (payload) => {
      setQueueData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          summary: { ...prev.summary, ...payload.data },
        };
      });
    },
  });

  const fetchDoctors = useCallback(async () => {
    try {
      const doctorsRes = await userService.getUsersByRole('DOCTOR');

      if (doctorsRes.success) setDoctors(doctorsRes.data || []);

      // Set first doctor as default
      if (doctorsRes.data && doctorsRes.data.length > 0 && !selectedDoctor) {
        const firstDoctorId = doctorsRes.data[0]._id || doctorsRes.data[0].id;
        setSelectedDoctor(firstDoctorId);
        console.log("✅ Selected first doctor:", firstDoctorId);
      }
    } catch (err) {
      console.error("❌ Failed to fetch users:", err);
      console.error("Error details:", {
        message: err.message,
        response: err.response?.data,
        status: err.response?.status,
      });

      setErrorDetails({
        title: "Failed to Load Users",
        message: err.response?.data?.message || err.message,
        details: JSON.stringify(err.response?.data || err, null, 2),
        timestamp: new Date().toISOString(),
      });
    }
  }, [selectedDoctor]);

  const fetchQueue = useCallback(async () => {
    if (!selectedDoctor || !selectedDate) return;

    try {
      console.log("🔍 Fetching queue for:", { selectedDoctor, selectedDate });
      setLoading(true);
      setError("");

      const response = await queueService.getReceptionistQueue(
        selectedDoctor,
        selectedDate
      );

      console.log("✅ Queue response:", response);

      if (response.success) {
        setQueueData(response.data);
        setLastRefresh(new Date());
        console.log("✅ Queue data loaded successfully");
      } else {
        console.error("❌ Queue fetch failed:", response);
        setError(response.message || "Failed to fetch queue");
      }
    } catch (err) {
      console.error("❌ Queue fetch error:", err);
      console.error("Error details:", {
        message: err.message,
        response: err.response?.data,
        status: err.response?.status,
      });

      setError(err.response?.data?.message || "Failed to fetch queue data");
      setErrorDetails({
        title: "Failed to Load Queue",
        message: err.response?.data?.message || err.message,
        details: JSON.stringify(err.response?.data || err, null, 2),
        timestamp: new Date().toISOString(),
      });
    } finally {
      setLoading(false);
    }
  }, [selectedDoctor, selectedDate]);

  useEffect(() => {
    fetchDoctors();
  }, []);

  // Reset pagination when doctor or date changes
  useEffect(() => {
    setWaitingPage(1);
    setCompletedPage(1);
    setCancelledPage(1);
  }, [selectedDoctor, selectedDate]);

  useEffect(() => {
    if (selectedDoctor) {
      fetchQueue();
      // Socket.io will handle real-time updates, no need for polling
    }
  }, [selectedDoctor, selectedDate, fetchQueue]);

  // Show first-login reminder
  useEffect(() => {
    if (user?.isFirstLogin) {
      toast('🔐 Please change your temporary password for security!', {
        duration: 8000,
        icon: '⚠️'
      });
    }
  }, [user]);

  const handleCreateToken = async () => {
    if (actionLoading) return;

    if (!newToken.doctorId || !newToken.patientName) {
      alert('Please select doctor and enter patient name');
      return;
    }

    setActionLoading(true);

    try {
      console.log("📤 Sending create token request...");
      console.log("Doctor ID:", newToken.doctorId);
      console.log("Patient ID:", newToken.patientId);

      const response = await tokenService.createToken(
        newToken.doctorId,
        { name: newToken.patientName, phone: newToken.patientPhone, email: newToken.patientEmail }
      );

      console.log("✅ Create token response:", response);

      if (response.success) {
        console.log("✅ Token created successfully:", response.data);
        setShowCreateModal(false);
        setNewToken({ doctorId: '', patientName: '', patientPhone: '', patientEmail: '' });
        toast.success(`Token #${response.data.token.tokenNumber} created!`);
        // ✅ No fetchQueue() needed — the `token:created` socket event will
        // update both this dashboard and the Doctor dashboard in real time.
      } else {
        console.error("❌ Token creation failed:", response);
        throw new Error(response.message || "Token creation failed");
      }
    } catch (err) {
      console.error("❌ Create token error:", err);
      console.error("Full error object:", {
        message: err.message,
        response: err.response?.data,
        status: err.response?.status,
        config: err.config,
      });

      // Detailed error information
      const errorInfo = {
        title: "Failed to Create Token",
        message: err.response?.data?.message || err.message,
        status: err.response?.status,
        endpoint: err.config?.url,
        method: err.config?.method,
        requestData: {
          doctorId: newToken.doctorId,
          patientId: newToken.patientId,
        },
        responseData: err.response?.data,
        timestamp: new Date().toISOString(),
      };

      console.error("📋 Error details:", errorInfo);

      setErrorDetails(errorInfo);
      setShowErrorModal(true);

      // Also show alert
      alert(`❌ Failed to create token: ${errorInfo.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelToken = async (tokenId) => {
    if (actionLoading) return;

    const reason = prompt('Enter cancellation reason (optional):');
    if (reason === null) return; // User cancelled

    setActionLoading(true);
    try {
      const response = await tokenService.cancelToken(tokenId, reason);
      if (!response.success) {
        throw new Error(response.message || 'Failed to cancel token');
      }
      // ✅ No fetchQueue() needed — the `token:cancelled` socket event will
      // update both this dashboard and the Doctor dashboard in real time.
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to cancel token');
      // Re-fetch to restore consistent state on error
      await fetchQueue();
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <Layout user={user}>
      <div className="mb-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Receptionist Dashboard
            </h1>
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

        <Card className="mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Doctor ({doctors.length} available)
              </label>
              <select
                value={selectedDoctor}
                onChange={(e) => {
                  console.log("Selected doctor:", e.target.value);
                  setSelectedDoctor(e.target.value);
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              >
                <option value="">Choose a doctor...</option>
                {doctors.map((doctor) => (
                  <option
                    key={doctor._id || doctor.id}
                    value={doctor._id || doctor.id}
                  >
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
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Select Date
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  console.log("Selected date:", e.target.value);
                  setSelectedDate(e.target.value);
                }}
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
                <RefreshCw
                  className={`w-4 h-4 mr-2 ${loading ? "animate-spin" : ""}`}
                />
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

      {loading && !queueData && <Loading text="Loading queue..." />}

      {!loading && !selectedDoctor && (
        <Card className="text-center py-12">
          <User className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600">
            Please select a doctor to view their queue
          </p>
        </Card>
      )}

      {queueData && selectedDoctor && (
        <>
          <QueueStats summary={queueData.summary} />

          {/* In Progress */}
          {queueData.inProgress && (
            <div className="mb-8">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">
                Current Consultation
              </h2>
              <div className="max-w-md">
                <TokenCard token={queueData.inProgress} />
              </div>
            </div>
          )}

          {/* Waiting Queue */}
          <div className="mb-8">
            <h2 className="text-xl font-semibold text-gray-900 mb-4">
              Waiting Queue ({queueData.waiting?.length || 0})
            </h2>
            {queueData.waiting && queueData.waiting.length > 0 ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {queueData.waiting
                    .slice((waitingPage - 1) * PAGE_SIZE, waitingPage * PAGE_SIZE)
                    .map((token) => (
                      <div key={token.tokenId}>
                        <TokenCard token={token} />
                        <Button
                          variant="softDanger"
                          size="sm"
                          fullWidth
                          className="mt-2"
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
                  onPrev={() => setWaitingPage(p => p - 1)}
                  onNext={() => setWaitingPage(p => p + 1)}
                />
              </>
            ) : (
              <Card>
                <p className="text-center text-gray-500 py-8">
                  No patients waiting
                </p>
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
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {queueData.completed
                    .slice((completedPage - 1) * PAGE_SIZE, completedPage * PAGE_SIZE)
                    .map((token) => (
                      <TokenCard key={token.tokenId} token={token} />
                    ))}
                </div>
                <Pagination
                  page={completedPage}
                  total={queueData.completed.length}
                  onPrev={() => setCompletedPage(p => p - 1)}
                  onNext={() => setCompletedPage(p => p + 1)}
                />
              </>
            ) : (
              <Card>
                <p className="text-center text-gray-500 py-8">
                  No completed consultations yet
                </p>
              </Card>
            )}
          </div>

          {/* Cancelled */}
          {queueData.cancelled && queueData.cancelled.length > 0 && (
            <div className="mb-8">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">
                Cancelled ({queueData.cancelled.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {queueData.cancelled
                  .slice((cancelledPage - 1) * PAGE_SIZE, cancelledPage * PAGE_SIZE)
                  .map((token) => (
                    <TokenCard key={token.tokenId} token={token} />
                  ))}
              </div>
              <Pagination
                page={cancelledPage}
                total={queueData.cancelled.length}
                onPrev={() => setCancelledPage(p => p - 1)}
                onNext={() => setCancelledPage(p => p + 1)}
              />
            </div>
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
              onChange={(e) => {
                console.log("Modal - Selected doctor:", e.target.value);
                setNewToken({ ...newToken, doctorId: e.target.value });
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            >
              <option value="">Choose a doctor...</option>
              {doctors.map((doctor) => (
                <option
                  key={doctor._id || doctor.id}
                  value={doctor._id || doctor.id}
                >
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
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Patient Phone
            </label>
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
              disabled={
                actionLoading || !newToken.doctorId || !newToken.patientName
              }
            >
              {actionLoading ? "Creating..." : "Create Token"}
            </Button>
          </div>
        </div>
      </Modal>
    </Layout>
  );
};
