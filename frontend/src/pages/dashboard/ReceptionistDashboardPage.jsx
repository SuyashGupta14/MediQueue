// src/pages/dashboard/ReceptionistDashboardPage.jsx (With Debug Logging)

import React, { useState, useEffect, useCallback } from "react";
import { RefreshCw, Plus, Calendar, User, AlertCircle } from "lucide-react";
import { queueService } from "../../services/queueService";
import { tokenService } from "../../services/tokenService";
import { userService } from "../../services/userService";
import { Layout } from "../../components/layout/Layout";
import { Card } from "../../components/common/Card";
import { Button } from "../../components/common/Button";
import { Loading } from "../../components/common/Loading";
import { Modal } from "../../components/common/Modal";
import { TokenCard } from "../../components/queue/TokenCard";
import { QueueStats } from "../../components/queue/QueueStats";

export const ReceptionistDashboardPage = () => {
  const [queueData, setQueueData] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selectedDoctor, setSelectedDoctor] = useState("");
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newToken, setNewToken] = useState({ doctorId: "", patientId: "" });
  const [actionLoading, setActionLoading] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(new Date());

  // Error display state
  const [errorDetails, setErrorDetails] = useState(null);
  const [showErrorModal, setShowErrorModal] = useState(false);

  const user = JSON.parse(localStorage.getItem("user"));

  const fetchDoctorsAndPatients = useCallback(async () => {
    try {
      console.log("🔍 Fetching doctors and patients...");

      const [doctorsRes, patientsRes] = await Promise.all([
        userService.getUsersByRole("DOCTOR"),
        userService.getUsersByRole("PATIENT"),
      ]);

      console.log("✅ Doctors response:", doctorsRes);
      console.log("✅ Patients response:", patientsRes);

      if (doctorsRes.success) {
        setDoctors(doctorsRes.data || []);
        console.log(`✅ Found ${doctorsRes.data?.length || 0} doctors`);
      } else {
        console.error("❌ Failed to fetch doctors:", doctorsRes);
      }

      if (patientsRes.success) {
        setPatients(patientsRes.data || []);
        console.log(`✅ Found ${patientsRes.data?.length || 0} patients`);
      } else {
        console.error("❌ Failed to fetch patients:", patientsRes);
      }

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
    if (!selectedDoctor || !selectedDate) {
      console.warn("⚠️ Cannot fetch queue - missing doctor or date");
      return;
    }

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
    fetchDoctorsAndPatients();
  }, []);

  useEffect(() => {
    if (selectedDoctor) {
      fetchQueue();

      // Auto-refresh every 30 seconds
      const interval = setInterval(fetchQueue, 30000);
      return () => clearInterval(interval);
    }
  }, [selectedDoctor, selectedDate, fetchQueue]);

  const handleCreateToken = async () => {
    if (actionLoading) return;

    console.log("🎫 Creating token with:", newToken);

    // Validation
    if (!newToken.doctorId || !newToken.patientId) {
      const errorMsg = "Please select both doctor and patient";
      console.error("❌ Validation failed:", errorMsg);
      alert(errorMsg);
      return;
    }

    setActionLoading(true);

    try {
      console.log("📤 Sending create token request...");
      console.log("Doctor ID:", newToken.doctorId);
      console.log("Patient ID:", newToken.patientId);

      const response = await tokenService.createToken(
        newToken.doctorId,
        newToken.patientId
      );

      console.log("✅ Create token response:", response);

      if (response.success) {
        console.log("✅ Token created successfully:", response.data);
        setShowCreateModal(false);
        setNewToken({ doctorId: "", patientId: "" });
        await fetchQueue();

        // Show success message
        alert(
          `✅ Token created successfully! Token #${response.data?.token?.tokenNumber}`
        );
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
  
  console.log('🚫 Cancelling token:', tokenId);
  
  const reason = prompt('Enter cancellation reason (optional):');
  if (reason === null) {
    console.log('ℹ️ User cancelled the cancellation');
    return;
  }
  
  setActionLoading(true);
  
  try {
    console.log('📤 Sending cancel request...');
    // Since this is the receptionist dashboard, the role is always RECEPTIONIST
    const response = await tokenService.cancelToken(tokenId, 'RECEPTIONIST', reason);
    console.log('✅ Cancel response:', response);
    
    if (response.success) {
      console.log('✅ Token cancelled successfully');
      await fetchQueue();
      alert('✅ Token cancelled successfully');
    }
  } catch (err) {
    console.error('❌ Cancel token error:', err);
    console.error('Error details:', {
      message: err.message,
      response: err.response?.data,
      status: err.response?.status
    });
    
    alert(err.response?.data?.message || 'Failed to cancel token');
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
          <Button variant="primary" onClick={() => setShowCreateModal(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Create Token
          </Button>
        </div>

        {/* Debug Info Card */}
        {errorDetails && (
          <Card className="mb-6 bg-red-50 border-red-200">
            <div className="flex items-start space-x-3">
              <AlertCircle className="w-5 h-5 text-red-600 mt-0.5" />
              <div className="flex-1">
                <h3 className="font-semibold text-red-900">Last Error</h3>
                <p className="text-sm text-red-700 mt-1">
                  {errorDetails.message}
                </p>
                <button
                  onClick={() => setShowErrorModal(true)}
                  className="text-sm text-red-600 underline mt-2"
                >
                  View Full Error Details
                </button>
              </div>
            </div>
          </Card>
        )}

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
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {queueData.waiting.map((token) => (
                  <div key={token.tokenId}>
                    <TokenCard token={token} />
                    <Button
                      variant="danger"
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
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {queueData.completed.map((token) => (
                  <TokenCard key={token.tokenId} token={token} />
                ))}
              </div>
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
                {queueData.cancelled.map((token) => (
                  <TokenCard key={token.tokenId} token={token} />
                ))}
              </div>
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
              Select Patient ({patients.length} available)
            </label>
            <select
              value={newToken.patientId}
              onChange={(e) => {
                console.log("Modal - Selected patient:", e.target.value);
                setNewToken({ ...newToken, patientId: e.target.value });
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            >
              <option value="">Choose a patient...</option>
              {patients.map((patient) => (
                <option
                  key={patient._id || patient.id}
                  value={patient._id || patient.id}
                >
                  {patient.username} - {patient.email}
                </option>
              ))}
            </select>
            {patients.length === 0 && (
              <p className="text-xs text-red-600 mt-1">
                ⚠️ No patients available. Please contact admin.
              </p>
            )}
          </div>

          {/* Debug Info */}
          <div className="bg-gray-50 p-3 rounded text-xs font-mono">
            <p className="font-semibold mb-1">Debug Info:</p>
            <p>Doctor ID: {newToken.doctorId || "(not selected)"}</p>
            <p>Patient ID: {newToken.patientId || "(not selected)"}</p>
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
                actionLoading || !newToken.doctorId || !newToken.patientId
              }
            >
              {actionLoading ? "Creating..." : "Create Token"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Error Details Modal */}
      <Modal
        isOpen={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Error Details"
        size="lg"
      >
        <div className="space-y-4">
          <div>
            <h4 className="font-semibold text-red-900">
              {errorDetails?.title}
            </h4>
            <p className="text-red-700 mt-1">{errorDetails?.message}</p>
          </div>

          {errorDetails?.status && (
            <div>
              <p className="text-sm font-medium text-gray-700">Status Code:</p>
              <p className="text-sm text-gray-900">{errorDetails.status}</p>
            </div>
          )}

          {errorDetails?.endpoint && (
            <div>
              <p className="text-sm font-medium text-gray-700">Endpoint:</p>
              <p className="text-sm text-gray-900 font-mono">
                {errorDetails.method} {errorDetails.endpoint}
              </p>
            </div>
          )}

          {errorDetails?.requestData && (
            <div>
              <p className="text-sm font-medium text-gray-700">Request Data:</p>
              <pre className="text-xs bg-gray-100 p-2 rounded overflow-auto max-h-32">
                {JSON.stringify(errorDetails.requestData, null, 2)}
              </pre>
            </div>
          )}

          {errorDetails?.responseData && (
            <div>
              <p className="text-sm font-medium text-gray-700">
                Response Data:
              </p>
              <pre className="text-xs bg-gray-100 p-2 rounded overflow-auto max-h-48">
                {JSON.stringify(errorDetails.responseData, null, 2)}
              </pre>
            </div>
          )}

          <div>
            <p className="text-xs text-gray-500">
              Timestamp: {errorDetails?.timestamp}
            </p>
          </div>

          <Button
            variant="primary"
            fullWidth
            onClick={() => setShowErrorModal(false)}
          >
            Close
          </Button>
        </div>
      </Modal>
    </Layout>
  );
};
