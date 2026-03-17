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
import type { User } from '@/types/user';

interface DeleteUserDialogProps {
  user: User | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function DeleteUserDialog({ user, onClose, onSuccess }: DeleteUserDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDelete = async () => {
    if (!user) return;

    setError(null);
    setIsLoading(true);

    try {
      const fingerprint = await getFingerprint();
      await apiClient.delete(`/users/${user.id}`, {
        headers: { 'X-Fingerprint': fingerprint },
      });
      onSuccess();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Грешка при деактивиране на потребителя');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AlertDialog open={!!user} onOpenChange={() => onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Деактивиране на потребител</AlertDialogTitle>
          <AlertDialogDescription>
            Сигурни ли сте, че искате да деактивирате потребителя &quot;{user?.email}&quot;?
            Потребителят няма да може да влезе в системата, но данните му ще бъдат запазени.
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
                Деактивиране...
              </>
            ) : (
              'Деактивирай'
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
