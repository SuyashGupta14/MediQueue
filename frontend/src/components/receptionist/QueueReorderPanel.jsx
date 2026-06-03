import React, { useState, useRef, useCallback } from 'react';
import { GripVertical, RotateCcw, AlertTriangle, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { bookingService } from '../../services/bookingService';
import { Button } from '../common/Button';

/**
 * Queue Reorder Panel — drag-and-drop reordering using native HTML5 Drag API.
 * 
 * Replaces the plain waiting token grid when reorder mode is active.
 */
export const QueueReorderPanel = ({
    waitingTokens = [],
    selectedDoctor,
    selectedDate,
    onReorderSuccess,
    onCancelToken,
    actionLoading,
}) => {
    const [items, setItems] = useState(waitingTokens);
    const [dragIndex, setDragIndex] = useState(null);
    const [overIndex, setOverIndex] = useState(null);
    const [saving, setSaving] = useState(false);
    const [resetting, setResetting] = useState(false);
    const dragItemRef = useRef(null);

    // Sync with parent when waitingTokens prop changes
    React.useEffect(() => {
        setItems(waitingTokens);
    }, [waitingTokens]);

    // ── Drag handlers ────────────────────────────────────────────────

    const handleDragStart = useCallback((e, index) => {
        dragItemRef.current = index;
        setDragIndex(index);
        e.dataTransfer.effectAllowed = 'move';
        // Needed for Firefox
        e.dataTransfer.setData('text/plain', index.toString());
    }, []);

    const handleDragOver = useCallback((e, index) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setOverIndex(index);
    }, []);

    const handleDragLeave = useCallback(() => {
        setOverIndex(null);
    }, []);

    const handleDrop = useCallback(async (e, dropIndex) => {
        e.preventDefault();
        const fromIndex = dragItemRef.current;
        if (fromIndex === null || fromIndex === dropIndex) {
            setDragIndex(null);
            setOverIndex(null);
            return;
        }

        const token = items[fromIndex];
        const newPosition = dropIndex + 1; // 1-indexed for backend

        // Optimistic reorder
        const reordered = [...items];
        const [moved] = reordered.splice(fromIndex, 1);
        reordered.splice(dropIndex, 0, moved);
        setItems(reordered);
        setDragIndex(null);
        setOverIndex(null);

        // Call backend
        setSaving(true);
        try {
            const res = await bookingService.reorderQueue(
                token.tokenId,
                newPosition,
                selectedDoctor,
                selectedDate
            );
            if (res.success) {
                toast.success('Queue reordered');
                if (onReorderSuccess) onReorderSuccess();
            } else {
                throw new Error(res.message);
            }
        } catch (err) {
            // Revert on error
            setItems(waitingTokens);
            toast.error(err.response?.data?.message || err.message || 'Failed to reorder');
        } finally {
            setSaving(false);
        }
    }, [items, waitingTokens, selectedDoctor, selectedDate, onReorderSuccess]);

    const handleDragEnd = useCallback(() => {
        setDragIndex(null);
        setOverIndex(null);
    }, []);

    // ── Reset order ──────────────────────────────────────────────────

    const handleReset = async () => {
        setResetting(true);
        try {
            const res = await bookingService.resetQueueOrder(selectedDoctor, selectedDate);
            if (res.success) {
                toast.success('Queue order reset to original');
                if (onReorderSuccess) onReorderSuccess();
            }
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to reset order');
        } finally {
            setResetting(false);
        }
    };

    // ── Empty state ──────────────────────────────────────────────────

    if (items.length === 0) {
        return (
            <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
                <p className="text-gray-500">No patients waiting</p>
            </div>
        );
    }

    return (
        <div>
            {/* Header with reset button */}
            <div className="flex items-center justify-between mb-3">
                <p className="text-sm text-gray-500">
                    Drag tokens to reorder the queue
                    {saving && <Loader2 className="inline w-4 h-4 ml-2 animate-spin text-teal-500" />}
                </p>
                <button
                    onClick={handleReset}
                    disabled={resetting}
                    className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 disabled:opacity-50 transition-colors"
                >
                    {resetting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                        <RotateCcw className="w-4 h-4" />
                    )}
                    Reset Order
                </button>
            </div>

            {/* Draggable list */}
            <div className="space-y-2">
                {items.map((token, index) => {
                    const isDragging = dragIndex === index;
                    const isOver = overIndex === index;
                    const isShuffled = token.position && token.tokenNumber && token.position !== index + 1;

                    return (
                        <div
                            key={token.tokenId}
                            draggable
                            onDragStart={(e) => handleDragStart(e, index)}
                            onDragOver={(e) => handleDragOver(e, index)}
                            onDragLeave={handleDragLeave}
                            onDrop={(e) => handleDrop(e, index)}
                            onDragEnd={handleDragEnd}
                            className={`
                                flex items-center gap-3 p-3 rounded-lg border shadow-sm transition-all duration-200 select-none
                                ${token.isEmergency ? 'bg-red-50 border-red-300' : 'bg-white border-gray-200'}
                                ${isDragging ? 'opacity-50 scale-95' : ''}
                                ${isOver && !isDragging ? 'border-teal-400 border-2 bg-teal-50/30' : ''}
                                ${!isDragging ? 'hover:shadow-md' : ''}
                            `}
                        >
                            {/* Drag handle */}
                            <div className="text-gray-400 cursor-grab active:cursor-grabbing shrink-0">
                                <GripVertical className="w-5 h-5" />
                            </div>

                            {/* Position */}
                            <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center text-sm font-bold shrink-0">
                                {index + 1}
                            </div>

                            {/* Token info */}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                    <span className="font-semibold text-gray-900">
                                        #{token.tokenNumber}
                                    </span>
                                    <span className="text-gray-600 truncate">
                                        {token.patientName || 'Walk-in'}
                                    </span>
                                    {token.isEmergency && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs font-medium border border-red-200">
                                            <AlertTriangle className="w-3 h-3" />
                                            Emergency
                                        </span>
                                    )}
                                </div>

                                {/* Shuffle indicator */}
                                {isShuffled && (
                                    <p className="text-xs text-amber-600 mt-0.5">
                                        Originally #{token.tokenNumber} → Now #{index + 1}
                                    </p>
                                )}
                            </div>

                            {/* Cancel button */}
                            <Button
                                variant="softDanger"
                                size="sm"
                                className="shrink-0"
                                onClick={() => onCancelToken?.(token.tokenId)}
                                disabled={actionLoading}
                            >
                                Cancel
                            </Button>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
