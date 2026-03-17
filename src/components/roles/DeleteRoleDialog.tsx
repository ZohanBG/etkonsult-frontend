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
import type { Role } from '@/types/rbac';

interface DeleteRoleDialogProps {
  role: Role | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function DeleteRoleDialog({ role, onClose, onSuccess }: DeleteRoleDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!role) return;

    setError(null);
    setIsLoading(true);

    try {
      const fingerprint = await getFingerprint();
      await apiClient.delete(`/roles/${role.id}`, {
        headers: { 'X-Fingerprint': fingerprint },
      });
      onSuccess();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Грешка при изтриване на ролята');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AlertDialog open={!!role} onOpenChange={() => onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Изтриване на роля</AlertDialogTitle>
          <AlertDialogDescription>
            Сигурни ли сте, че искате да изтриете ролята &quot;{role?.name}&quot;?
            Това действие е необратимо.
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
