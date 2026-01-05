import React, { useState, useEffect } from 'react';
import axios from '../utils/axios';
import '../styles/QueueDisplay.css';

const QueueDisplay = ({ tokens, role, userId, onTokenCancelled }) => {
  const [cancelling, setCancelling] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const canCancelToken = (token) => {
    // Only WAITING tokens can be cancelled
    if (token.status !== 'WAITING') return false;

    // Role-based permissions
    if (role === 'RECEPTIONIST') return true;
    if (role === 'PATIENT' && token.patientId === userId) return true;
    if (role === 'DOCTOR' && token.doctorId === userId) return true;

    return false;
  };

  const handleCancelClick = (tokenId) => {
    setCancelling(tokenId);
    setCancelReason('');
    setError('');
  };

  const handleCancelToken = async (tokenId) => {
    if (!tokenId) return;

    setLoading(true);
    setError('');

    try {
      const response = await axios.patch(
        `/api/${role}/tokens/${tokenId}/cancel`,
        { cancelReason: cancelReason || null }
      );

      if (response.data.success) {
        setCancelling(null);
        setCancelReason('');
        onTokenCancelled(tokenId);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel token');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'WAITING':
        return 'status-waiting';
      case 'IN_PROGRESS':
        return 'status-in-progress';
      case 'COMPLETED':
        return 'status-completed';
      case 'CANCELLED':
        return 'status-cancelled';
      default:
        return '';
    }
  };

  const formatTime = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (!tokens || tokens.length === 0) {
    return (
      <div className="queue-display">
        <div className="queue-empty">
          <p>No tokens available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="queue-display">
      <div className="queue-header">
        <h3>Today's Queue</h3>
        <span className="token-count">{tokens.length} tokens</span>
      </div>

      <div className="tokens-list">
        {tokens.map((token) => (
          <div key={token._id} className={`token-card ${getStatusColor(token.status)}`}>
            <div className="token-number">
              #{token.tokenNumber}
            </div>

            <div className="token-info">
              <div className="token-status">
                <span className="status-badge">{token.status}</span>
              </div>

              <div className="token-details">
                {token.status === 'WAITING' && token.expectedWaitMinutes && (
                  <div className="detail-row">
                    <span className="label">Expected Wait:</span>
                    <span className="value">{token.expectedWaitMinutes} min</span>
                  </div>
                )}

                {token.status === 'WAITING' && token.expectedStartTime && (
                  <div className="detail-row">
                    <span className="label">Expected Start:</span>
                    <span className="value">{formatTime(token.expectedStartTime)}</span>
                  </div>
                )}

                {token.status === 'IN_PROGRESS' && token.actualStartTime && (
                  <div className="detail-row">
                    <span className="label">Started:</span>
                    <span className="value">{formatTime(token.actualStartTime)}</span>
                  </div>
                )}

                {token.status === 'COMPLETED' && token.actualEndTime && (
                  <div className="detail-row">
                    <span className="label">Completed:</span>
                    <span className="value">{formatTime(token.actualEndTime)}</span>
                  </div>
                )}

                {token.status === 'CANCELLED' && token.cancelReason && (
                  <div className="detail-row">
                    <span className="label">Reason:</span>
                    <span className="value">{token.cancelReason}</span>
                  </div>
                )}
              </div>
            </div>

            {canCancelToken(token) && (
              <div className="token-actions">
                {cancelling === token._id ? (
                  <div className="cancel-modal">
                    <div className="cancel-form">
                      <p className="cancel-prompt">Cancel token #{token.tokenNumber}?</p>
                      
                      <textarea
                        className="cancel-reason-input"
                        placeholder="Reason for cancellation (optional)"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        disabled={loading}
                      />

                      {error && <div className="error-message">{error}</div>}

                      <div className="cancel-buttons">
                        <button
                          className="btn-confirm"
                          onClick={() => handleCancelToken(token._id)}
                          disabled={loading}
                        >
                          {loading ? 'Cancelling...' : 'Confirm'}
                        </button>
                        <button
                          className="btn-cancel"
                          onClick={() => setCancelling(null)}
                          disabled={loading}
                        >
                          Close
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    className="btn-cancel-token"
                    onClick={() => handleCancelClick(token._id)}
                    disabled={loading}
                  >
                    Cancel
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default QueueDisplay;
