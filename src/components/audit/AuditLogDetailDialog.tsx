'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Loader2, FileText, Clock, User, Globe, Monitor } from 'lucide-react';
import type { AuditLog } from '@/types/audit';
import { apiClient } from '@/lib/api-client';

interface AuditLogDetailDialogProps {
  logId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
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
};

export function AuditLogDetailDialog({
  logId,
  open,
  onOpenChange,
}: AuditLogDetailDialogProps) {
  const [log, setLog] = useState<AuditLog | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (logId && open) {
      loadLog(logId);
    }
  }, [logId, open]);

  const loadLog = async (id: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiClient.get<AuditLog>(`/audit-logs/${id}`);
      setLog(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Грешка при зареждане');
    } finally {
      setIsLoading(false);
    }
  };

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

  const renderJsonDiff = (oldValue: unknown, newValue: unknown) => {
    if (!oldValue && !newValue) {
      return <p className="text-slate-500">Няма данни за промени</p>;
    }

    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {oldValue ? (
          <div>
            <h4 className="text-sm font-medium text-slate-700 mb-2">Стара стойност</h4>
            <pre className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs overflow-auto max-h-60">
              {JSON.stringify(oldValue, null, 2)}
            </pre>
          </div>
        ) : null}
        {newValue ? (
          <div>
            <h4 className="text-sm font-medium text-slate-700 mb-2">Нова стойност</h4>
            <pre className="bg-green-50 border border-green-200 rounded-lg p-3 text-xs overflow-auto max-h-60">
              {JSON.stringify(newValue, null, 2)}
            </pre>
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Детайли за записа в одит лога
          </DialogTitle>
        </DialogHeader>

        {isLoading && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
          </div>
        )}

        {error && (
          <div className="text-center py-12 text-red-500">{error}</div>
        )}

        {log && !isLoading && (
          <div className="space-y-6">
            {/* Header info */}
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-slate-400" />
                <span className="text-sm text-slate-600">Дата и час:</span>
                <span className="font-mono text-sm">{formatDate(log.timestamp)}</span>
              </div>

              <div className="flex items-center gap-2">
                <Badge className={actionColors[log.action] || 'bg-slate-100 text-slate-800'}>
                  {actionLabels[log.action] || log.action}
                </Badge>
                <span className="text-slate-600">
                  {entityLabels[log.entityType] || log.entityType}
                </span>
              </div>
            </div>

            {/* User info */}
            <div className="border-t pt-4">
              <h3 className="text-sm font-medium text-slate-700 mb-3 flex items-center gap-2">
                <User className="h-4 w-4" />
                Потребител
              </h3>
              <div className="bg-slate-50 rounded-lg p-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Email:</span>
                  <span className="font-medium">{log.user?.email || 'Система'}</span>
                </div>
                {log.userId && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">ID:</span>
                    <span className="font-mono text-xs">{log.userId}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Entity info */}
            <div className="border-t pt-4">
              <h3 className="text-sm font-medium text-slate-700 mb-3">Обект</h3>
              <div className="bg-slate-50 rounded-lg p-3 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Тип:</span>
                  <span className="font-medium">{entityLabels[log.entityType] || log.entityType}</span>
                </div>
                {log.entityId && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">ID:</span>
                    <span className="font-mono text-xs">{log.entityId}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Request info */}
            <div className="border-t pt-4">
              <h3 className="text-sm font-medium text-slate-700 mb-3 flex items-center gap-2">
                <Globe className="h-4 w-4" />
                Информация за заявката
              </h3>
              <div className="bg-slate-50 rounded-lg p-3 space-y-2 text-sm">
                {log.ipAddress && (
                  <div className="flex justify-between">
                    <span className="text-slate-600">IP адрес:</span>
                    <span className="font-mono">{log.ipAddress}</span>
                  </div>
                )}
                {log.userAgent && (
                  <div>
                    <span className="text-slate-600 flex items-center gap-1 mb-1">
                      <Monitor className="h-3 w-3" />
                      User Agent:
                    </span>
                    <p className="font-mono text-xs text-slate-500 break-all">
                      {log.userAgent}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Changes */}
            <div className="border-t pt-4">
              <h3 className="text-sm font-medium text-slate-700 mb-3">Промени</h3>
              {renderJsonDiff(log.oldValue, log.newValue)}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
