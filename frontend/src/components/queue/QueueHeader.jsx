import React from 'react';
import { RefreshCw, Filter, Calendar } from 'lucide-react';
import { Button } from '../common/Button';
import { Select } from '../common/Select';

export const QueueHeader = ({
  title,
  subtitle,
  lastRefresh,
  onRefresh,
  refreshing = false,
  showFilters = false,
  filters = {},
  onFilterChange,
  className = ''
}) => {
  return (
    <div className={`mb-6 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{title}</h1>
          {subtitle && (
            <p className="text-gray-600 mt-1">{subtitle}</p>
          )}
        </div>
        <div className="flex items-center space-x-4">
          {lastRefresh && (
            <div className="text-sm text-gray-500">
              Last updated: {lastRefresh.toLocaleTimeString()}
            </div>
          )}
          {onRefresh && (
            <Button
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={refreshing}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          )}
        </div>
      </div>
      
      {showFilters && (
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="flex items-center space-x-2 mb-3">
            <Filter className="w-4 h-4 text-gray-500" />
            <h3 className="text-sm font-medium text-gray-700">Filters</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {filters.doctor && (
              <Select
                label="Doctor"
                value={filters.doctor}
                onChange={(e) => onFilterChange?.('doctor', e.target.value)}
                options={filters.doctorOptions || []}
                placeholder="All Doctors"
              />
            )}
            {filters.date && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Date
                </label>
                <input
                  type="date"
                  value={filters.date}
                  onChange={(e) => onFilterChange?.('date', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />
              </div>
            )}
            {filters.status && (
              <Select
                label="Status"
                value={filters.status}
                onChange={(e) => onFilterChange?.('status', e.target.value)}
                options={filters.statusOptions || []}
                placeholder="All Statuses"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

