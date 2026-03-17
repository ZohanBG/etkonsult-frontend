'use client';

import { useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { VisuallyHidden } from 'radix-ui';
import { VehicleInsertForm } from '@/components/vehicles/VehicleInsertForm';

interface VehicleQuickInsertDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  registrationNumber: string;
  ownerName?: string | null;
  onCreated?: (vehicleId: string) => void;
}

export function VehicleQuickInsertDialog({
  open,
  onOpenChange,
  registrationNumber,
  ownerName,
  onCreated,
}: VehicleQuickInsertDialogProps) {
  const handleSaved = useCallback((vehicleId: string) => {
    onCreated?.(vehicleId);
    setTimeout(() => onOpenChange(false), 1000);
  }, [onCreated, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[95vw] w-full sm:w-[1400px] h-[85vh] p-0 gap-0 overflow-hidden" showCloseButton={false}>
        <VisuallyHidden.Root>
          <DialogTitle>Въвеждане на МПС</DialogTitle>
        </VisuallyHidden.Root>
        <VehicleInsertForm
          initialRegNumber={registrationNumber}
          initialOwnerName={ownerName || ''}
          onSaved={handleSaved}
          resetOnSuccess={false}
        />
      </DialogContent>
    </Dialog>
  );
}
