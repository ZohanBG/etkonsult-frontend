'use client';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Eye, ClipboardList } from 'lucide-react';
import { Pagination } from '@/components/ui/pagination';
import type { AuditLog } from '@/types/audit';

interface AuditLogTableProps {
  logs: AuditLog[];
  total: number;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onViewDetails: (logId: string) => void;
  isLoading?: boolean;
}

const actionColors: Record<string, string> = {
  CREATE: 'bg-green-100 text-green-800',
  UPDATE: 'bg-blue-100 text-blue-800',
  DELETE: 'bg-red-100 text-red-800',
};

const actionLabels: Record<string, string> = {
  CREATE: 'Създаване',
  UPDATE: 'Редакция',
  DELETE: 'Изтриване',
};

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

export function AuditLogTable({
  logs,
  total,
  page,
  totalPages,
  onPageChange,
  onViewDetails,
  isLoading,
}: AuditLogTableProps) {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('bg-BG', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  if (isLoading) {
    return (
      <div className="border rounded-lg p-8 text-center text-slate-500">
        Зареждане...
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <div className="border rounded-lg p-8 text-center text-slate-500">
        Няма намерени записи
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-slate-50 to-white border-b border-slate-100">
          <div className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-slate-500" />
            <span className="font-semibold text-slate-800 text-sm">Записи</span>
          </div>
          <span className="text-xs text-slate-500">
            Показани {logs.length} от {total}
          </span>
        </div>
        <Table className="table-fixed w-full">
          <TableHeader>
            <TableRow className="bg-slate-50/50">
              <TableHead className="w-[170px]">Дата и час</TableHead>
              <TableHead className="w-[200px]">Потребител</TableHead>
              <TableHead className="w-[220px]">Действие</TableHead>
              <TableHead className="w-[120px]">Обект</TableHead>
              <TableHead className="w-[110px]">ID на обект</TableHead>
              <TableHead className="w-[60px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((log) => (
              <TableRow key={log.id} className="cursor-pointer hover:bg-slate-50/60">
                <TableCell className="font-mono text-sm">
                  {formatDate(log.timestamp)}
                </TableCell>
                <TableCell className="truncate" title={log.user?.email}>
                  {log.user ? (
                    log.user.email
                  ) : (
                    <span className="text-slate-400">Система</span>
                  )}
                </TableCell>
                <TableCell>
                  <Badge className={actionColors[log.action] || 'bg-slate-100 text-slate-800'} title={log.action}>
                    <span className="block truncate">{actionLabels[log.action] || log.action}</span>
                  </Badge>
                </TableCell>
                <TableCell title={entityLabels[log.entityType] || log.entityType}>
                  {entityLabels[log.entityType] || log.entityType}
                </TableCell>
                <TableCell className="font-mono text-sm text-slate-600">
                  {log.entityId ? (
                    <span title={log.entityId}>
                      {log.entityId.substring(0, 8)}...
                    </span>
                  ) : (
                    <span className="text-slate-400">-</span>
                  )}
                </TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onViewDetails(log.id)}
                  >
                    <Eye className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {/* Pagination inside the panel */}
        <Pagination page={page} totalPages={totalPages} onPageChange={onPageChange} total={total} className="px-4 py-3 border-t border-slate-100" />
      </div>
    </div>
  );
}
