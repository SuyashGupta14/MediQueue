import React from 'react';
import { Clock, AlertCircle } from 'lucide-react';
import { Card } from '../common/Card';
import { Badge } from '../common/Badge';

export const WaitTimeDisplay = ({
  queuePosition,
  estimatedWaitTime,
  status,
  className = ''
}) => {
  if (!queuePosition && status !== 'WAITING') {
    return null;
  }
  
  const getWaitTimeColor = (position) => {
    if (position === 1) return 'text-green-600 bg-green-50 border-green-200';
    if (position <= 3) return 'text-yellow-600 bg-yellow-50 border-yellow-200';
    return 'text-orange-600 bg-orange-50 border-orange-200';
  };
  
  return (
    <Card className={`${getWaitTimeColor(queuePosition)} border-2 ${className}`}>
      <div className="flex items-center space-x-4">
        <div className="flex items-center justify-center w-16 h-16 bg-white rounded-lg">
          <Clock className="w-8 h-8 text-current" />
        </div>
        <div className="flex-1">
          {queuePosition === 1 ? (
            <div>
              <p className="text-lg font-bold mb-1">You're Next!</p>
              <p className="text-sm opacity-90">
                Please proceed to the consultation room
              </p>
            </div>
          ) : (
            <div>
              <p className="text-sm font-medium mb-1">Queue Position</p>
              <p className="text-3xl font-bold mb-1">#{queuePosition}</p>
              <p className="text-sm opacity-90">
                {queuePosition - 1} patient(s) ahead of you
              </p>
            </div>
          )}
        </div>
        {estimatedWaitTime && queuePosition > 1 && (
          <div className="text-right">
            <p className="text-sm font-medium mb-1">Estimated Wait</p>
            <p className="text-2xl font-bold">{estimatedWaitTime}</p>
            <p className="text-xs opacity-90">minutes</p>
          </div>
        )}
      </div>
      
      {queuePosition > 5 && (
        <div className="mt-4 pt-4 border-t border-current border-opacity-20">
          <div className="flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <p className="text-sm opacity-90">
              There are several patients ahead of you. Please wait patiently.
            </p>
          </div>
        </div>
      )}
    </Card>
  );
};

