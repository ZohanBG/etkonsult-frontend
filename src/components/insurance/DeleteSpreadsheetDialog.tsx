'use client';

import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, AlertCircle } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getFingerprint } from '@/lib/fingerprint';

interface Spreadsheet {
  id: string;
  label: string;
  year: number;
  _count: { policies: number };
}

interface DeleteSpreadsheetDialogProps {
  item: Spreadsheet | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function DeleteSpreadsheetDialog({ item, onClose, onSuccess }: DeleteSpreadsheetDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!item) return;
    setError(null);
    setIsLoading(true);

    try {
      const fingerprint = await getFingerprint();
      await apiClient.delete(`/insurance/spreadsheets/${item.id}`, {
        headers: { 'X-Fingerprint': fingerprint },
      });
      onSuccess();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Грешка при изтриване');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AlertDialog open={!!item} onOpenChange={() => onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Изтриване на таблица</AlertDialogTitle>
          <AlertDialogDescription>
            Сигурни ли сте, че искате да изтриете &quot;{item?.label}&quot;?
            {item && item._count.policies > 0 && (
              <> Това ще изтрие и <strong>{item._count.policies}</strong> полици от базата данни.</>
            )}
            {' '}Това действие е необратимо.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <AlertDialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Отказ
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Изтриване...
              </>
            ) : (
              'Изтрий'
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
