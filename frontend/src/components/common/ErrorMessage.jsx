import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from './Button';
import { Card } from './Card';

export const ErrorMessage = ({ 
  message = 'Something went wrong', 
  onRetry,
  className = '' 
}) => {
  return (
    <Card className={`text-center py-12 ${className}`}>
      <div className="flex flex-col items-center">
        <div className="flex items-center justify-center w-16 h-16 bg-red-100 rounded-full mb-4">
          <AlertCircle className="w-8 h-8 text-red-600" />
        </div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          Error
        </h3>
        <p className="text-gray-600 mb-6 max-w-md">
          {message}
        </p>
        {onRetry && (
          <Button
            variant="primary"
            onClick={onRetry}
            className="flex items-center"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Try Again
          </Button>
        )}
      </div>
    </Card>
  );
};

