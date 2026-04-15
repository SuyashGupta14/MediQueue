import React from 'react';
import { Users, Clock, CheckCircle, XCircle } from 'lucide-react';
import { Card } from '../common/Card';

export const QueueStats = ({ summary = {} }) => {
  const stats = [
    {
      label: 'Waiting',
      value: summary.waitingCount || 0,
      icon: Clock,
      color: 'text-yellow-600 bg-yellow-100',
      borderColor: 'border-yellow-300'
    },
    {
      label: 'In Progress',
      value: summary.inProgressCount || 0,
      icon: Users,
      color: 'text-blue-600 bg-blue-100',
      borderColor: 'border-blue-300'
    },
    {
      label: 'Completed',
      value: summary.completedCount || 0,
      icon: CheckCircle,
      color: 'text-green-600 bg-green-100',
      borderColor: 'border-green-300'
    },
    {
      label: 'Cancelled',
      value: summary.cancelledCount || 0,
      icon: XCircle,
      color: 'text-slate-500 bg-slate-100',
      borderColor: 'border-slate-200'
    }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.label} className={`border-2 ${stat.borderColor}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600 mb-1">
                  {stat.label}
                </p>
                <p className="text-3xl font-bold text-gray-900">
                  {stat.value}
                </p>
              </div>
              <div className={`p-3 rounded-lg ${stat.color}`}>
                <Icon className="w-6 h-6" />
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
};

