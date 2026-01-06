import React from 'react';
import { Card } from '../common/Card';
import { TokenCard } from './TokenCard';

export const QueueList = ({
  tokens = [],
  emptyMessage = 'No tokens available',
  showActions = false,
  onStart,
  onEnd,
  onCancel,
  className = ''
}) => {
  if (tokens.length === 0) {
    return (
      <Card className={className}>
        <p className="text-center text-gray-500 py-8">
          {emptyMessage}
        </p>
      </Card>
    );
  }
  
  return (
    <div className={`space-y-4 ${className}`}>
      {tokens.map((token) => (
        <div key={token.tokenId}>
          <TokenCard
            token={token}
            showActions={showActions}
            onStart={onStart}
            onEnd={onEnd}
          />
          {onCancel && token.status === 'WAITING' && (
            <div className="mt-2">
              <button
                onClick={() => onCancel(token.tokenId)}
                className="w-full text-sm text-red-600 hover:text-red-700 font-medium"
              >
                Cancel Token
              </button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

