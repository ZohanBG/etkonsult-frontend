'use client';

import { VehicleInsertForm } from '@/components/vehicles/VehicleInsertForm';
import { useAuth } from '@/contexts/AuthContext';
import { PERMISSIONS } from '@/types/rbac';
import { ShieldOff } from 'lucide-react';

export default function InsertVehiclePage() {
  const { hasPermission } = useAuth();

  if (!hasPermission(PERMISSIONS.VEHICLE_CREATE)) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-400">
        <ShieldOff className="h-10 w-10" />
        <p className="text-sm font-medium">Нямате достъп до тази страница</p>
      </div>
    );
  }

  return <VehicleInsertForm resetOnSuccess />;
}
