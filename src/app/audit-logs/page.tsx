'use client';

import { useState, useEffect, useCallback } from 'react';
import { AuditLogFiltersBar, AuditLogTable, AuditLogDetailDialog } from '@/components/audit';
import type { AuditLogFilters, AuditLog, AuditLogListResponse } from '@/types/audit';
import { apiClient } from '@/lib/api-client';

export default function AuditLogsPage() {
  const [filters, setFilters] = useState<AuditLogFilters>({});
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const loadLogs = useCallback(async (currentFilters: AuditLogFilters, currentPage: number) => {
    setIsLoading(true);
    try {
      const params: Record<string, string | number | undefined> = {
        page: currentPage,
        limit: 50,
      };

      // Add filters
      if (currentFilters.userId) params.userId = currentFilters.userId;
      if (currentFilters.action) params.action = currentFilters.action;
      if (currentFilters.entityType) params.entityType = currentFilters.entityType;
      if (currentFilters.entityId) params.entityId = currentFilters.entityId;
      if (currentFilters.startDate) params.startDate = currentFilters.startDate;
      if (currentFilters.endDate) params.endDate = currentFilters.endDate;

      const response = await apiClient.get<AuditLogListResponse>('/audit-logs', { params });
      setLogs(response.data);
      setTotal(response.total);
      setTotalPages(response.totalPages);
    } catch (err) {
      console.error('Error loading audit logs:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    loadLogs(filters, page);
  }, []);

  const handleSearch = () => {
    setPage(1);
    loadLogs(filters, 1);
  };

  const handleReset = () => {
    setFilters({});
    setPage(1);
    loadLogs({}, 1);
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    loadLogs(filters, newPage);
  };

  const handleViewDetails = (logId: string) => {
    setSelectedLogId(logId);
    setDetailsOpen(true);
  };

  return (
    <div className="p-6 overflow-auto h-full space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Одит лог</h1>
        <p className="mt-1 text-slate-600">
          Преглед на всички действия в системата
        </p>
      </div>

      <AuditLogFiltersBar
        filters={filters}
        onFiltersChange={setFilters}
        onSearch={handleSearch}
        onReset={handleReset}
      />

      <AuditLogTable
        logs={logs}
        total={total}
        page={page}
        totalPages={totalPages}
        onPageChange={handlePageChange}
        onViewDetails={handleViewDetails}
        isLoading={isLoading}
      />

      <AuditLogDetailDialog
        logId={selectedLogId}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
      />
    </div>
  );
}
