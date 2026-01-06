import React from 'react';
import { Clock, User, Calendar } from 'lucide-react';
import { Badge } from '../common/Badge';
import { TOKEN_STATUS } from '../../utils/constants';

export const QueueItem = ({
  token,
  position,
  estimatedWaitTime,
  onClick,
  className = ''
}) => {
  const getStatusVariant = (status) => {
    switch (status) {
      case TOKEN_STATUS.WAITING:
        return 'warning';
      case TOKEN_STATUS.IN_PROGRESS:
        return 'info';
      case TOKEN_STATUS.COMPLETED:
        return 'success';
      case TOKEN_STATUS.CANCELLED:
        return 'danger';
      default:
        return 'default';
    }
  };
  
  const formatTime = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };
  
  return (
    <div
      className={`
        p-4 bg-white rounded-lg border border-gray-200 hover:shadow-md transition-shadow
        ${onClick ? 'cursor-pointer' : ''}
        ${className}
      `}
      onClick={onClick}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center space-x-3">
          <div className="flex items-center justify-center w-10 h-10 bg-teal-100 rounded-lg">
            <span className="text-lg font-bold text-teal-600">
              #{token.tokenNumber}
            </span>
          </div>
          <div>
            <h4 className="font-semibold text-gray-900">
              {token.patientName || token.doctorName || 'Unknown'}
            </h4>
            <Badge variant={getStatusVariant(token.status)} size="sm" className="mt-1">
              {token.status}
            </Badge>
          </div>
        </div>
        {position && (
          <div className="text-right">
            <p className="text-xs text-gray-500">Position</p>
            <p className="text-lg font-bold text-gray-900">#{position}</p>
          </div>
        )}
      </div>
      
      <div className="space-y-2 text-sm">
        {token.tokenDate && (
          <div className="flex items-center space-x-2 text-gray-600">
            <Calendar className="w-4 h-4" />
            <span>
              {new Date(token.tokenDate).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric'
              })}
            </span>
          </div>
        )}
        
        {token.expectedStartTime && (
          <div className="flex items-center space-x-2 text-gray-600">
            <Clock className="w-4 h-4" />
            <span>Expected: {formatTime(token.expectedStartTime)}</span>
          </div>
        )}
        
        {estimatedWaitTime && position && position > 1 && (
          <div className="flex items-center space-x-2 text-yellow-600 font-medium">
            <Clock className="w-4 h-4" />
            <span>~{estimatedWaitTime} min wait</span>
          </div>
        )}
      </div>
    </div>
  );
};

