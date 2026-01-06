import React from 'react';
import { Card } from '../common/Card';
import { TokenCard } from './TokenCard';

export const QueueSection = ({
  title,
  tokens = [],
  emptyMessage = 'No items in queue',
  showActions = false,
  onStart,
  onEnd,
  className = ''
}) => {
  return (
    <div className={`mb-8 ${className}`}>
      <h2 className="text-xl font-semibold text-gray-900 mb-4">
        {title} ({tokens.length})
      </h2>
      
      {tokens.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tokens.map((token) => (
            <TokenCard
              key={token.tokenId}
              token={token}
              showActions={showActions}
              onStart={onStart}
              onEnd={onEnd}
            />
          ))}
        </div>
      ) : (
        <Card>
          <p className="text-center text-gray-500 py-8">
            {emptyMessage}
          </p>
        </Card>
      )}
    </div>
  );
};

