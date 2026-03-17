'use client';

import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, AlertCircle } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getFingerprint } from '@/lib/fingerprint';

interface PolicyHistoryItem {
  id: string;
  policyNumber: string | null;
  company: string | null;
  ownerName: string | null;
  startDate: string | null;
  expiryDate: string | null;
  agent: string | null;
  sheetMonth: string;
  spreadsheetLabel: string;
  spreadsheetYear: number;
}

interface InsuranceHistoryDialogProps {
  regNumber: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('bg-BG', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function InsuranceHistoryDialog({
  regNumber,
  open,
  onOpenChange,
}: InsuranceHistoryDialogProps) {
  const [policies, setPolicies] = useState<PolicyHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && regNumber) {
      setIsLoading(true);
      setError(null);
      setPolicies([]);

      (async () => {
        try {
          const fingerprint = await getFingerprint();
          const data = await apiClient.get<PolicyHistoryItem[]>(
            `/insurance/vehicle/${encodeURIComponent(regNumber)}/history`,
            { headers: { 'X-Fingerprint': fingerprint } },
          );
          setPolicies(data);
        } catch (err) {
          setError(
            err instanceof ApiClientError ? err.message : 'Грешка при зареждане на историята',
          );
        } finally {
          setIsLoading(false);
        }
      })();
    }
  }, [open, regNumber]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] !max-w-5xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            История на полици — <span className="font-mono">{regNumber}</span>
          </DialogTitle>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
          </div>
        ) : policies.length === 0 && !error ? (
          <p className="text-center text-slate-500 py-8">Няма намерени полици</p>
        ) : (
          <div className="border rounded-lg overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Полица №</TableHead>
                  <TableHead>Компания</TableHead>
                  <TableHead>Собственик</TableHead>
                  <TableHead>Начало</TableHead>
                  <TableHead>Край</TableHead>
                  <TableHead>Агент</TableHead>
                  <TableHead>Таблица</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {policies.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-sm">{p.policyNumber || '—'}</TableCell>
                    <TableCell className="text-sm">{p.company || '—'}</TableCell>
                    <TableCell className="text-sm">{p.ownerName || '—'}</TableCell>
                    <TableCell className="text-sm">{formatDate(p.startDate)}</TableCell>
                    <TableCell className="text-sm">{formatDate(p.expiryDate)}</TableCell>
                    <TableCell className="text-sm">{p.agent || '—'}</TableCell>
                    <TableCell className="text-sm text-slate-500">
                      {p.spreadsheetLabel} ({p.spreadsheetYear})
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
