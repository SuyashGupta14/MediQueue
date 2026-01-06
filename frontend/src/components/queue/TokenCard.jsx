import React from 'react';
import { User, Clock, Calendar, Mail } from 'lucide-react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { TOKEN_STATUS } from '../../utils/constants';

export const TokenCard = ({
  token,
  showActions = false,
  onStart,
  onEnd,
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
  
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };
  
  const formatTime = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };
  
  return (
    <Card className={`hover:shadow-lg transition-shadow ${className}`}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className="flex items-center justify-center w-12 h-12 bg-teal-100 rounded-lg">
            <span className="text-xl font-bold text-teal-600">
              #{token.tokenNumber}
            </span>
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">
              Token #{token.tokenNumber}
            </h3>
            <Badge variant={getStatusVariant(token.status)} size="sm" className="mt-1">
              {token.status}
            </Badge>
          </div>
        </div>
      </div>
      
      <div className="space-y-3">
        {token.patientName && (
          <div className="flex items-start space-x-2 text-sm">
            <User className="w-4 h-4 text-gray-500 mt-0.5 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-gray-500">Patient</p>
              <p className="font-medium text-gray-900 truncate">
                {token.patientName}
              </p>
              {token.patientEmail && (
                <p className="text-gray-600 text-xs truncate">
                  {token.patientEmail}
                </p>
              )}
            </div>
          </div>
        )}
        
        {token.doctorName && (
          <div className="flex items-start space-x-2 text-sm">
            <User className="w-4 h-4 text-gray-500 mt-0.5 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-gray-500">Doctor</p>
              <p className="font-medium text-gray-900 truncate">
                {token.doctorName}
              </p>
              {token.doctorEmail && (
                <p className="text-gray-600 text-xs truncate">
                  {token.doctorEmail}
                </p>
              )}
            </div>
          </div>
        )}
        
        {token.tokenDate && (
          <div className="flex items-start space-x-2 text-sm">
            <Calendar className="w-4 h-4 text-gray-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-gray-500">Date</p>
              <p className="font-medium text-gray-900">
                {formatDate(token.tokenDate)}
              </p>
            </div>
          </div>
        )}
        
        {token.expectedStartTime && (
          <div className="flex items-start space-x-2 text-sm">
            <Clock className="w-4 h-4 text-gray-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-gray-500">Expected Time</p>
              <p className="font-medium text-gray-900">
                {formatTime(token.expectedStartTime)}
              </p>
            </div>
          </div>
        )}
        
        {token.actualStartTime && (
          <div className="flex items-start space-x-2 text-sm">
            <Clock className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-gray-500">Started At</p>
              <p className="font-medium text-blue-900">
                {formatTime(token.actualStartTime)}
              </p>
            </div>
          </div>
        )}
        
        {token.actualEndTime && (
          <div className="flex items-start space-x-2 text-sm">
            <Clock className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-gray-500">Ended At</p>
              <p className="font-medium text-green-900">
                {formatTime(token.actualEndTime)}
              </p>
            </div>
          </div>
        )}
        
        {token.cancellationReason && (
          <div className="p-2 bg-red-50 rounded border border-red-200">
            <p className="text-xs font-medium text-red-800">Cancellation Reason</p>
            <p className="text-xs text-red-700 mt-1">
              {token.cancellationReason}
            </p>
          </div>
        )}
      </div>
      
      {showActions && (
        <div className="mt-4 pt-4 border-t border-gray-200 space-y-2">
          {onStart && token.status === TOKEN_STATUS.WAITING && (
            <Button
              variant="primary"
              size="sm"
              fullWidth
              onClick={() => onStart(token.tokenId)}
            >
              Start Consultation
            </Button>
          )}
          {onEnd && token.status === TOKEN_STATUS.IN_PROGRESS && (
            <Button
              variant="danger"
              size="sm"
              fullWidth
              onClick={() => onEnd(token.tokenId)}
            >
              End Consultation
            </Button>
          )}
        </div>
      )}
    </Card>
  );
};

