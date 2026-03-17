'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DatePicker } from '@/components/ui/date-picker';
import {
  Search,
  X,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  User,
  Activity,
  Calendar,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AuditLogFilters } from '@/types/audit';
import { apiClient } from '@/lib/api-client';

interface AuditLogFiltersProps {
  filters: AuditLogFilters;
  onFiltersChange: (filters: AuditLogFilters) => void;
  onSearch: () => void;
  onReset: () => void;
}

const entityLabels: Record<string, string> = {
  Vehicle: 'МПС',
  Owner: 'Собственик',
  User: 'Потребител',
  Role: 'Роля',
  AdminNotification: 'Известие',
  Request: 'Заявка',
  Error: 'Грешка',
  Insurance: 'Застраховка',
  Resource: 'Ресурс',
};

const actionLabels: Record<string, string> = {
  CREATE: 'Създаване',
  UPDATE: 'Редакция',
  DELETE: 'Изтриване',
  SERVER_ERROR: 'Сървър грешка',
  CLIENT_ERROR: 'Клиент грешка',
  BROADCAST_NOTIFICATION: 'Известие',
};

export function AuditLogFiltersBar({
  filters,
  onFiltersChange,
  onSearch,
  onReset,
}: AuditLogFiltersProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [entityTypes, setEntityTypes] = useState<string[]>([]);
  const [actions, setActions] = useState<string[]>([]);

  useEffect(() => {
    loadFilterOptions();
  }, []);

  const loadFilterOptions = async () => {
    try {
      const [types, actionsList] = await Promise.all([
        apiClient.get<string[]>('/audit-logs/entity-types'),
        apiClient.get<string[]>('/audit-logs/actions'),
      ]);
      setEntityTypes(types);
      setActions(actionsList);
    } catch (err) {
      console.error('Failed to load filter options:', err);
    }
  };

  const handleInputChange = (field: keyof AuditLogFilters, value: string | undefined) => {
    const actualValue = value === 'all' ? undefined : value;
    onFiltersChange({ ...filters, [field]: actualValue || undefined });
  };

  const hasActiveFilters = Object.values(filters).some((v) => v);

  const advancedFilterCount = Object.entries(filters).filter(
    ([key, value]) => key !== 'userId' && value
  ).length;

  return (
    <div className="space-y-0">
      {/* Main search bar */}
      <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 sm:items-center">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Търси по ID на потребител..."
            value={filters.userId || ''}
            onChange={(e) => handleInputChange('userId', e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onSearch()}
            className="pl-10 h-10 w-full"
          />
        </div>
        <div className="flex gap-2 items-center flex-wrap">
          <Button onClick={onSearch} className="h-10 px-6">
            Търси
          </Button>
          {hasActiveFilters && (
            <Button variant="outline" onClick={onReset} className="h-10">
              <X className="h-4 w-4 mr-1" />
              Изчисти
            </Button>
          )}
          <Button
            variant="ghost"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={cn('h-10', showAdvanced && 'bg-slate-100')}
          >
            <SlidersHorizontal className="h-4 w-4 mr-1.5" />
            Филтри
            {advancedFilterCount > 0 && (
              <span className="ml-1.5 bg-blue-500 text-white text-[10px] font-bold rounded-full h-4 w-4 flex items-center justify-center">
                {advancedFilterCount}
              </span>
            )}
            {showAdvanced ? (
              <ChevronUp className="h-4 w-4 ml-1" />
            ) : (
              <ChevronDown className="h-4 w-4 ml-1" />
            )}
          </Button>
        </div>
      </div>

      {/* Advanced filters panel */}
      {showAdvanced && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">

          {/* Section: Действие и обект */}
          <div>
            <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-50 to-blue-50/40 border-b border-blue-100">
              <Activity className="h-3.5 w-3.5 text-blue-600" />
              <span className="text-xs font-semibold text-blue-900 uppercase tracking-wide">Действие и обект</span>
            </div>
            <div className="p-4 grid grid-cols-2 gap-3">
              <FilterField label="Тип обект">
                <select
                  value={filters.entityType || 'all'}
                  onChange={(e) => handleInputChange('entityType', e.target.value)}
                  className="w-full h-8 text-sm rounded-md border border-input bg-background px-3 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-0"
                >
                  <option value="all">Всички</option>
                  {entityTypes.map((type) => (
                    <option key={type} value={type}>
                      {entityLabels[type] || type}
                    </option>
                  ))}
                </select>
              </FilterField>
              <FilterField label="Действие">
                <select
                  value={filters.action || 'all'}
                  onChange={(e) => handleInputChange('action', e.target.value)}
                  className="w-full h-8 text-sm rounded-md border border-input bg-background px-3 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-0"
                >
                  <option value="all">Всички</option>
                  {actions.map((action) => (
                    <option key={action} value={action}>
                      {actionLabels[action] || action}
                    </option>
                  ))}
                </select>
              </FilterField>
            </div>
          </div>

          {/* Section: Потребител */}
          <div>
            <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-50 to-emerald-50/40 border-b border-emerald-100 border-t">
              <User className="h-3.5 w-3.5 text-emerald-600" />
              <span className="text-xs font-semibold text-emerald-900 uppercase tracking-wide">Обект</span>
            </div>
            <div className="p-4">
              <FilterField label="ID на обект">
                <Input
                  value={filters.entityId || ''}
                  onChange={(e) => handleInputChange('entityId', e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && onSearch()}
                  placeholder="UUID на обекта"
                  className="h-8 text-sm font-mono"
                />
              </FilterField>
            </div>
          </div>

          {/* Section: Период */}
          <div>
            <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-50 to-amber-50/40 border-b border-amber-100 border-t">
              <Calendar className="h-3.5 w-3.5 text-amber-600" />
              <span className="text-xs font-semibold text-amber-900 uppercase tracking-wide">Период</span>
            </div>
            <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
              <FilterField label="От дата">
                <DatePicker
                  value={filters.startDate}
                  onChange={(v) => handleInputChange('startDate', v || '')}
                  placeholder="Начална дата"
                />
              </FilterField>
              <FilterField label="До дата">
                <DatePicker
                  value={filters.endDate}
                  onChange={(v) => handleInputChange('endDate', v || '')}
                  placeholder="Крайна дата"
                />
              </FilterField>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">
        {label}
      </Label>
      {children}
    </div>
  );
}
