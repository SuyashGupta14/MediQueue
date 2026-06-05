// src/pages/tracking/TokenTrackingPage.jsx

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { RefreshCw, Clock, User, Building2, CheckCircle, XCircle, AlertCircle, Star } from 'lucide-react';
import axiosInstance from '../../utils/axios';
import { useTrackingSocket } from '../../hooks/useTrackingSocket';

// Status badge component
const StatusBadge = ({ status }) => {
    const styles = {
        WAITING: 'bg-yellow-100 text-yellow-800 border-yellow-300',
        IN_PROGRESS: 'bg-blue-100 text-blue-800 border-blue-300',
        COMPLETED: 'bg-green-100 text-green-800 border-green-300',
        CANCELLED: 'bg-red-100 text-red-800 border-red-300',
    };

    const icons = {
        WAITING: <Clock className="w-4 h-4" />,
        IN_PROGRESS: <RefreshCw className="w-4 h-4 animate-spin" />,
        COMPLETED: <CheckCircle className="w-4 h-4" />,
        CANCELLED: <XCircle className="w-4 h-4" />,
    };

    const labels = {
        WAITING: 'Waiting',
        IN_PROGRESS: 'In Progress',
        COMPLETED: 'Completed',
        CANCELLED: 'Cancelled',
    };

    return (
        <span className={`inline-flex items-center gap-2 px-4 py-2 rounded-full border text-sm font-medium ${styles[status] || 'bg-gray-100'}`}>
            {icons[status]}
            {labels[status] || status}
        </span>
    );
};

export const TokenTrackingPage = () => {
    const { slug } = useParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [errorType, setErrorType] = useState(''); // 'not_found' | 'server'
    const [lastRefresh, setLastRefresh] = useState(new Date());
    const [retryIn, setRetryIn] = useState(null); // countdown seconds
    const retryTimerRef = useRef(null);
    const retryCountdownRef = useRef(null);

    // Review states
    const [rating, setRating] = useState(0);
    const [hoverRating, setHoverRating] = useState(0);
    const [reviewText, setReviewText] = useState('');
    const [submittingReview, setSubmittingReview] = useState(false);
    const [reviewSuccess, setReviewSuccess] = useState(false);
    const [reviewError, setReviewError] = useState('');

    // Real-time tracking updates via Socket.io
    // Merges with existing data to preserve doctor/clinic fields the socket doesn't resend
    useTrackingSocket(slug, (trackingData) => {
        setData((prev) => {
            if (!prev) return trackingData;
            return {
                token: { ...prev.token, ...trackingData.token },
                queue: {
                    ...prev.queue,
                    ...trackingData.queue,
                    // Preserve real estimated wait time if socket sends null
                    estimatedWaitMinutes:
                        trackingData.queue.estimatedWaitMinutes ?? prev.queue.estimatedWaitMinutes,
                },
                doctor: trackingData.doctor?.name ? trackingData.doctor : prev.doctor,
                clinic: trackingData.clinic?.name ? trackingData.clinic : prev.clinic,
                review: trackingData.review ? { ...prev.review, ...trackingData.review } : (
                    prev.review ? {
                        ...prev.review,
                        canReview: prev.review.hasReviewed ? false : (trackingData.token?.status === 'COMPLETED' || prev.review.canReview),
                    } : {
                        canReview: trackingData.token?.status === 'COMPLETED',
                        hasReviewed: false,
                        existingReview: null
                    }
                )
            };
        });
        setLastRefresh(new Date());
    });

    const handleSubmitReview = async (e) => {
        e.preventDefault();
        if (rating < 1 || rating > 5) {
            setReviewError('Please select a rating between 1 and 5 stars.');
            return;
        }

        setSubmittingReview(true);
        setReviewError('');

        try {
            const response = await axiosInstance.post('/api/reviews', {
                trackingSlug: slug,
                rating,
                reviewText
            });

            if (response.data.success) {
                setReviewSuccess(true);
                setData(prev => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        review: {
                            canReview: false,
                            hasReviewed: true,
                            existingReview: response.data.data.review
                        }
                    };
                });
            }
        } catch (err) {
            console.error('Submit review error:', err);
            setReviewError(err.response?.data?.message || 'Failed to submit review. Please try again.');
        } finally {
            setSubmittingReview(false);
        }
    };

    const fetchStatus = useCallback(async () => {
        try {
            setLoading(true);
            setError('');
            setErrorType('');
            const response = await axiosInstance.get(`/api/track/${slug}`);
            if (response.data.success) {
                setData(response.data.data);
                setLastRefresh(new Date());
                // Clear any pending retry timers on success
                clearTimeout(retryTimerRef.current);
                clearInterval(retryCountdownRef.current);
                setRetryIn(null);
            }
        } catch (err) {
            const status = err.response?.status;
            if (status === 404) {
                setErrorType('not_found');
                setError('This tracking link is invalid or has expired.');
            } else {
                // Network / server error — auto-retry every 10s
                setErrorType('server');
                setError(err.response?.data?.message || 'Could not reach the server.');
                // Start 10-second countdown then retry
                setRetryIn(10);
                retryCountdownRef.current = setInterval(() => {
                    setRetryIn((s) => {
                        if (s <= 1) {
                            clearInterval(retryCountdownRef.current);
                            return null;
                        }
                        return s - 1;
                    });
                }, 1000);
                retryTimerRef.current = setTimeout(() => {
                    fetchStatus();
                }, 10000);
            }
        } finally {
            setLoading(false);
        }
    }, [slug]);

    // Clean up timers on unmount
    useEffect(() => {
        return () => {
            clearTimeout(retryTimerRef.current);
            clearInterval(retryCountdownRef.current);
        };
    }, []);

    useEffect(() => {
        fetchStatus();
        // Socket.io will handle real-time updates, no need for polling
    }, [fetchStatus]);

    // Loading state
    if (loading && !data) {
        return (
            <div className="min-h-screen bg-linear-to-br from-teal-50 to-cyan-50 flex items-center justify-center">
                <div className="text-center">
                    <RefreshCw className="w-12 h-12 text-teal-600 animate-spin mx-auto mb-4" />
                    <p className="text-gray-600">Loading your queue status...</p>
                </div>
            </div>
        );
    }

    // Error state — server down
    if (errorType === 'server' && !data) {
        return (
            <div className="min-h-screen bg-linear-to-br from-teal-50 to-cyan-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
                    <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <RefreshCw className="w-8 h-8 text-orange-500" />
                    </div>
                    <h1 className="text-2xl font-bold text-gray-900 mb-2">Server Unavailable</h1>
                    <p className="text-gray-600 mb-2">{error}</p>
                    <p className="text-gray-400 text-sm mb-6">
                        {retryIn !== null
                            ? `Retrying automatically in ${retryIn}s...`
                            : 'Retrying...'}
                    </p>
                    <button
                        onClick={() => {
                            clearTimeout(retryTimerRef.current);
                            clearInterval(retryCountdownRef.current);
                            setRetryIn(null);
                            fetchStatus();
                        }}
                        className="px-6 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg font-medium transition-colors"
                    >
                        Retry Now
                    </button>
                </div>
            </div>
        );
    }

    // Error state — token genuinely not found
    if (errorType === 'not_found' && !data) {
        return (
            <div className="min-h-screen bg-linear-to-br from-teal-50 to-cyan-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full text-center">
                    <AlertCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                    <h1 className="text-2xl font-bold text-gray-900 mb-2">Token Not Found</h1>
                    <p className="text-gray-600 mb-6">{error}</p>
                    <p className="text-sm text-gray-400">
                        Please check your tracking link or contact the reception.
                    </p>
                </div>
            </div>
        );
    }

    const { token, queue, doctor, clinic } = data;
    const isActive = token.status === 'WAITING' || token.status === 'IN_PROGRESS';

    return (
        <div className="min-h-screen bg-linear-to-br from-teal-50 to-cyan-50 py-8 px-4">
            {/* Header */}
            <div className="text-center mb-8">
                <h1 className="text-3xl font-bold text-teal-600 mb-2">MediQ</h1>
                <p className="text-gray-600">Queue Tracking</p>
            </div>

            {/* Main Card */}
            <div className="max-w-lg mx-auto">
                <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
                    {/* Token Number Header */}
                    <div className="bg-linear-to-r from-teal-500 to-cyan-500 p-6 text-center text-white">
                        <p className="text-teal-100 text-sm mb-1">Your Token Number</p>
                        <h2 className="text-6xl font-bold">#{token.tokenNumber}</h2>
                        <div className="mt-4">
                            <StatusBadge status={token.status} />
                        </div>
                    </div>

                    {/* Queue Position (if waiting) */}
                    {token.status === 'WAITING' && queue.position && (
                        <div className="p-6 bg-yellow-50 border-b border-yellow-100">
                            <div className="text-center">
                                <p className="text-yellow-700 text-sm font-medium mb-1">Your Position in Queue</p>
                                <p className="text-5xl font-bold text-yellow-600">{queue.position}</p>
                                {queue.waitingAhead > 0 && (
                                    <p className="text-yellow-700 mt-2">
                                        {queue.waitingAhead} patient{queue.waitingAhead > 1 ? 's' : ''} ahead of you
                                    </p>
                                )}
                                {queue.estimatedWaitMinutes !== null && (
                                    <div className="mt-4 p-3 bg-white rounded-lg border border-yellow-200">
                                        <p className="text-gray-600 text-sm">Estimated Wait Time</p>
                                        <p className="text-2xl font-bold text-teal-600">
                                            ~{queue.estimatedWaitMinutes} min
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* In Progress Message */}
                    {token.status === 'IN_PROGRESS' && (
                        <div className="p-6 bg-blue-50 border-b border-blue-100">
                            <div className="text-center">
                                <RefreshCw className="w-12 h-12 text-blue-500 animate-spin mx-auto mb-3" />
                                <p className="text-blue-700 font-semibold text-lg">Your consultation is in progress!</p>
                                <p className="text-blue-600 text-sm mt-1">Please proceed to the doctor's room</p>
                            </div>
                        </div>
                    )}

                    {/* Completed Message / Review Form */}
                    {token.status === 'COMPLETED' && (
                        <div className="p-6 bg-green-50/70 border-b border-green-100">
                            {/* If already reviewed or submitted in current session */}
                            {(reviewSuccess || data.review?.hasReviewed) ? (
                                <div className="text-center py-4">
                                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 border border-green-200 shadow-xs">
                                        <CheckCircle className="w-8 h-8 text-green-600 animate-bounce" />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-900 mb-2">Review Submitted!</h3>
                                    <p className="text-sm text-green-700 font-medium bg-green-100/50 inline-block px-4 py-1.5 rounded-full border border-green-200/50 mb-6">
                                        Thank you! Your review helps other patients.
                                    </p>
                                    
                                    {/* Display the submitted review details */}
                                    {(data.review?.existingReview || (reviewSuccess && rating > 0)) && (
                                        <div className="bg-white rounded-xl p-4 border border-gray-150 max-w-sm mx-auto text-left shadow-xs">
                                            <div className="flex items-center gap-1 mb-2">
                                                {[1, 2, 3, 4, 5].map((star) => {
                                                    const rVal = data.review?.existingReview?.rating || rating;
                                                    return (
                                                        <Star 
                                                            key={star} 
                                                            className={`w-4 h-4 ${star <= rVal ? 'text-amber-500 fill-amber-500' : 'text-gray-200'}`} 
                                                        />
                                                    );
                                                })}
                                                <span className="text-xs font-bold text-gray-500 ml-2">
                                                    {data.review?.existingReview?.rating || rating}/5
                                                </span>
                                            </div>
                                            {(data.review?.existingReview?.reviewText || (reviewSuccess && reviewText)) && (
                                                <p className="text-sm text-gray-700 italic border-l-2 border-teal-500 pl-3">
                                                    "{data.review?.existingReview?.reviewText || reviewText}"
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="py-2">
                                    {/* Success Message Banner */}
                                    <div className="text-center mb-6">
                                        <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                                            <CheckCircle className="w-6 h-6 text-green-600" />
                                        </div>
                                        <h3 className="text-lg font-bold text-green-900">Consultation Completed!</h3>
                                        <p className="text-xs text-green-700">Thank you for visiting.</p>
                                    </div>
                                    
                                    {/* Rate Your Visit Form */}
                                    <div className="bg-white rounded-xl p-5 border border-gray-150 shadow-sm">
                                        <h4 className="text-md font-bold text-gray-900 text-center mb-1">Rate your visit</h4>
                                        <p className="text-xs text-gray-500 text-center mb-4">
                                            How was your consultation with Dr. {doctor.name} at {clinic.name}?
                                        </p>
                                        
                                        <form onSubmit={handleSubmitReview} className="space-y-4">
                                            {/* Star Selector */}
                                            <div className="flex justify-center items-center gap-2 py-1">
                                                {[1, 2, 3, 4, 5].map((star) => (
                                                    <button
                                                        key={star}
                                                        type="button"
                                                        onClick={() => setRating(star)}
                                                        onMouseEnter={() => setHoverRating(star)}
                                                        onMouseLeave={() => setHoverRating(0)}
                                                        className="focus:outline-hidden transition-all active:scale-90 hover:scale-110 cursor-pointer p-0.5"
                                                    >
                                                        <Star
                                                            className={`w-9 h-9 transition-colors ${
                                                                star <= (hoverRating || rating)
                                                                    ? 'text-amber-400 fill-amber-400'
                                                                    : 'text-gray-200'
                                                            }`}
                                                        />
                                                    </button>
                                                ))}
                                            </div>
                                            
                                            {/* Text Area */}
                                            <div className="space-y-1">
                                                <div className="flex justify-between text-xs font-semibold text-gray-500">
                                                    <label htmlFor="reviewText">How was your experience? (Optional)</label>
                                                    <span className={reviewText.length >= 480 ? "text-red-500" : "text-gray-400"}>
                                                        {reviewText.length}/500
                                                    </span>
                                                </div>
                                                <textarea
                                                    id="reviewText"
                                                    value={reviewText}
                                                    onChange={(e) => setReviewText(e.target.value.slice(0, 500))}
                                                    maxLength={500}
                                                    rows={3}
                                                    placeholder="Share details of your consultation (max 500 characters)..."
                                                    className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-500 focus:border-transparent resize-none text-sm text-gray-800"
                                                />
                                            </div>
                                            
                                            {reviewError && (
                                                <div className="p-3 bg-red-50 text-red-600 rounded-lg text-xs font-medium border border-red-200">
                                                    {reviewError}
                                                </div>
                                            )}
                                            
                                            <button
                                                type="submit"
                                                disabled={rating === 0 || submittingReview}
                                                className="w-full flex items-center justify-center gap-2 py-3 bg-teal-600 hover:bg-teal-700 text-white rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                            >
                                                {submittingReview ? (
                                                    <>
                                                        <RefreshCw className="w-4 h-4 animate-spin" />
                                                        Submitting Review...
                                                    </>
                                                ) : (
                                                    'Submit Review'
                                                )}
                                            </button>
                                        </form>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Cancelled Message */}
                    {token.status === 'CANCELLED' && (
                        <div className="p-6 bg-red-50 border-b border-red-100">
                            <div className="text-center">
                                <XCircle className="w-12 h-12 text-red-500 mx-auto mb-3" />
                                <p className="text-red-700 font-semibold text-lg">Token Cancelled</p>
                                <p className="text-red-600 text-sm mt-1">Please contact the reception for assistance</p>
                            </div>
                        </div>
                    )}

                    {/* Details */}
                    <div className="p-6 space-y-4">
                        <div className="flex items-center gap-3 text-gray-700">
                            <User className="w-5 h-5 text-teal-500" />
                            <div>
                                <p className="text-sm text-gray-500">Patient</p>
                                <p className="font-medium">{token.patientName}</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 text-gray-700">
                            <User className="w-5 h-5 text-teal-500" />
                            <div>
                                <p className="text-sm text-gray-500">Doctor</p>
                                <p className="font-medium">{doctor.name}</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 text-gray-700">
                            <Building2 className="w-5 h-5 text-teal-500" />
                            <div>
                                <p className="text-sm text-gray-500">Clinic</p>
                                <p className="font-medium">{clinic.name}</p>
                            </div>
                        </div>
                    </div>

                    {/* Refresh Button */}
                    {isActive && (
                        <div className="p-4 bg-gray-50 border-t">
                            <button
                                onClick={fetchStatus}
                                disabled={loading}
                                className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-teal-600 hover:bg-teal-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
                            >
                                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                                Refresh Status
                            </button>
                            <p className="text-center text-gray-500 text-xs mt-2">
                                Live updates • Last: {lastRefresh.toLocaleTimeString()}
                            </p>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <p className="text-center text-gray-500 text-sm mt-6">
                    © 2026 MediQ. Healthcare Queue Management.
                </p>
            </div>
        </div>
    );
};
