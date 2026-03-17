'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Loader2,
  Plus,
  RefreshCw,
  Archive,
  Trash2,
  AlertCircle,
  FileSpreadsheet,
  Clock,
  Database,
} from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getFingerprint } from '@/lib/fingerprint';
import { AddSpreadsheetDialog } from '@/components/insurance/AddSpreadsheetDialog';
import { DeleteSpreadsheetDialog } from '@/components/insurance/DeleteSpreadsheetDialog';

interface Spreadsheet {
  id: string;
  year: number;
  spreadsheetId: string;
  label: string;
  isArchived: boolean;
  lastSyncedAt: string | null;
  createdAt: string;
  _count: { policies: number };
}

interface YearGroup {
  year: number;
  active: Spreadsheet[];
  archived: Spreadsheet[];
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return 'Никога';
  const date = new Date(dateStr);
  return date.toLocaleString('bg-BG', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function SpreadsheetManagement() {
  const [spreadsheets, setSpreadsheets] = useState<Spreadsheet[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});
  const [syncLoading, setSyncLoading] = useState(false);

  // Dialog states
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [deleteItem, setDeleteItem] = useState<Spreadsheet | null>(null);

  const fetchSpreadsheets = useCallback(async () => {
    try {
      const fingerprint = await getFingerprint();
      const data = await apiClient.get<Spreadsheet[]>('/insurance/spreadsheets', {
        headers: { 'X-Fingerprint': fingerprint },
      });
      setSpreadsheets(data);
      setError(null);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Грешка при зареждане на таблиците');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSpreadsheets();
  }, [fetchSpreadsheets]);

  // Group spreadsheets by year
  const yearGroups: YearGroup[] = (() => {
    const groupMap = new Map<number, YearGroup>();

    // Ensure current year is always present
    const currentYear = new Date().getFullYear();
    groupMap.set(currentYear, { year: currentYear, active: [], archived: [] });

    for (const sheet of spreadsheets) {
      if (!groupMap.has(sheet.year)) {
        groupMap.set(sheet.year, { year: sheet.year, active: [], archived: [] });
      }
      const group = groupMap.get(sheet.year)!;
      if (sheet.isArchived) {
        group.archived.push(sheet);
      } else {
        group.active.push(sheet);
      }
    }

    return Array.from(groupMap.values()).sort((a, b) => b.year - a.year);
  })();

  const handleArchive = async (sheet: Spreadsheet) => {
    setActionLoading((prev) => ({ ...prev, [sheet.id]: true }));
    try {
      const fingerprint = await getFingerprint();
      await apiClient.post(`/insurance/spreadsheets/${sheet.id}/archive`, {}, {
        headers: { 'X-Fingerprint': fingerprint },
      });
      await fetchSpreadsheets();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Грешка при архивиране');
      }
    } finally {
      setActionLoading((prev) => ({ ...prev, [sheet.id]: false }));
    }
  };

  const handleRefresh = async (sheet: Spreadsheet) => {
    setActionLoading((prev) => ({ ...prev, [sheet.id]: true }));
    try {
      const fingerprint = await getFingerprint();
      await apiClient.post(`/insurance/spreadsheets/${sheet.id}/refresh`, {}, {
        headers: { 'X-Fingerprint': fingerprint },
      });
      await fetchSpreadsheets();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Грешка при обновяване');
      }
    } finally {
      setActionLoading((prev) => ({ ...prev, [sheet.id]: false }));
    }
  };

  const handleSyncAll = async () => {
    setSyncLoading(true);
    try {
      const fingerprint = await getFingerprint();
      await apiClient.post('/insurance/sync', {}, {
        headers: { 'X-Fingerprint': fingerprint },
      });
      await fetchSpreadsheets();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Грешка при синхронизация');
      }
    } finally {
      setSyncLoading(false);
    }
  };

  const handleAddSuccess = () => {
    setIsAddOpen(false);
    fetchSpreadsheets();
  };

  const handleDeleteSuccess = () => {
    setDeleteItem(null);
    fetchSpreadsheets();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Actions */}
      <div className="flex gap-2 justify-end flex-wrap">
        <Button variant="outline" onClick={handleSyncAll} disabled={syncLoading}>
          {syncLoading ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4 mr-2" />
          )}
          Синхронизирай всички
        </Button>
        <Button onClick={() => setIsAddOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Добави таблица
        </Button>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Year Sections */}
      {yearGroups.map((group) => (
        <div key={group.year} className="space-y-4">
          <h2 className="text-lg font-semibold text-gray-800 border-b pb-2">
            {group.year}
          </h2>

          {/* Active Spreadsheets */}
          {group.active.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-blue-700 uppercase tracking-wide flex items-center gap-2">
                <RefreshCw className="h-4 w-4" />
                Активни (автоматичен синхрон на 5 мин.)
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {group.active.map((sheet) => (
                  <SpreadsheetCard
                    key={sheet.id}
                    sheet={sheet}
                    isLoading={!!actionLoading[sheet.id]}
                    onArchive={() => handleArchive(sheet)}
                    onRefresh={() => handleRefresh(sheet)}
                    onDelete={() => setDeleteItem(sheet)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Archived Spreadsheets */}
          {group.archived.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wide flex items-center gap-2">
                <Archive className="h-4 w-4" />
                Архивирани
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {group.archived.map((sheet) => (
                  <SpreadsheetCard
                    key={sheet.id}
                    sheet={sheet}
                    isLoading={!!actionLoading[sheet.id]}
                    onRefresh={() => handleRefresh(sheet)}
                    onDelete={() => setDeleteItem(sheet)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Empty state for year with no spreadsheets */}
          {group.active.length === 0 && group.archived.length === 0 && (
            <Card>
              <CardContent className="py-8 text-center text-gray-500">
                <FileSpreadsheet className="h-8 w-8 mx-auto mb-2 text-gray-400" />
                <p>Няма добавени таблици за {group.year}</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => setIsAddOpen(true)}
                >
                  <Plus className="h-4 w-4 mr-1" />
                  Добави таблица
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      ))}

      {/* Dialogs */}
      <AddSpreadsheetDialog
        open={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSuccess={handleAddSuccess}
      />
      <DeleteSpreadsheetDialog
        item={deleteItem}
        onClose={() => setDeleteItem(null)}
        onSuccess={handleDeleteSuccess}
      />
    </div>
  );
}

// =================== SpreadsheetCard Component ===================

interface SpreadsheetCardProps {
  sheet: Spreadsheet;
  isLoading: boolean;
  onArchive?: () => void;
  onRefresh: () => void;
  onDelete: () => void;
}

function SpreadsheetCard({ sheet, isLoading, onArchive, onRefresh, onDelete }: SpreadsheetCardProps) {
  return (
    <Card className={sheet.isArchived ? 'border-gray-200 bg-gray-50' : 'border-blue-200'}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="min-w-0 flex-1">
            <CardTitle className="text-base truncate">{sheet.label}</CardTitle>
            <CardDescription className="text-xs mt-1 font-mono truncate">
              {sheet.spreadsheetId}
            </CardDescription>
          </div>
          <Badge variant={sheet.isArchived ? 'secondary' : 'default'} className="ml-2 shrink-0">
            {sheet.isArchived ? 'Архив' : 'Активна'}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <div className="flex items-center gap-4 text-sm text-gray-600 mb-3">
          <span className="flex items-center gap-1">
            <Database className="h-3.5 w-3.5" />
            {sheet._count.policies} полици
          </span>
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {formatDate(sheet.lastSyncedAt)}
          </span>
        </div>
        <div className="flex gap-2">
          {!sheet.isArchived && onArchive && (
            <Button
              variant="outline"
              size="sm"
              onClick={onArchive}
              disabled={isLoading}
            >
              {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Archive className="h-3.5 w-3.5 mr-1" />}
              Архивирай
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isLoading}
          >
            {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5 mr-1" />}
            Обнови
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={onDelete}
            disabled={isLoading}
            className="text-red-600 hover:text-red-700 hover:bg-red-50 ml-auto"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
