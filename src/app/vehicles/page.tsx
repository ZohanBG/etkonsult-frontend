'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { VehicleFiltersBar, VehicleTable, VehicleDetailDialog } from '@/components/vehicles';
import type { VehicleFilters } from '@/components/vehicles';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { PlusCircle } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { PERMISSIONS } from '@/types/rbac';

interface VehicleListItem {
  id: string;
  talonNumber: string;
  registrationNumber: string;
  engineCapacity: string;
  powerKW: string;
  purpose: string;
  rightHandDrive: boolean;
  createdAt: string;
  owner: {
    id: string;
    name: string;
    identifier: string;
    phone: string | null;
  } | null;
  images: { id: string; path: string }[];
  _count: {
    images: number;
  };
}

interface VehicleListResponse {
  data: VehicleListItem[];
  total: number;
  page: number;
  totalPages: number;
}

export default function VehiclesListPage() {
  const { hasPermission } = useAuth();
  const canInsert = hasPermission(PERMISSIONS.MENU_VEHICLE_INSERT);

  const [filters, setFilters] = useState<VehicleFilters>({});
  const [vehicles, setVehicles] = useState<VehicleListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const loadVehicles = useCallback(async (currentFilters: VehicleFilters, currentPage: number) => {
    setIsLoading(true);
    try {
      const params: Record<string, string | number | undefined> = {
        page: currentPage,
        limit: 20,
      };

      // Add filters
      if (currentFilters.search) params.search = currentFilters.search;
      if (currentFilters.registrationNumber) params.registrationNumber = currentFilters.registrationNumber;
      if (currentFilters.talonNumber) params.talonNumber = currentFilters.talonNumber;
      if (currentFilters.ownerName) params.ownerName = currentFilters.ownerName;
      if (currentFilters.ownerIdentifier) params.ownerIdentifier = currentFilters.ownerIdentifier;
      if (currentFilters.ownerPhone) params.ownerPhone = currentFilters.ownerPhone;
      if (currentFilters.purpose) params.purpose = currentFilters.purpose;
      if (currentFilters.rightHandDrive) params.rightHandDrive = currentFilters.rightHandDrive;
      if (currentFilters.createdFrom) params.createdFrom = currentFilters.createdFrom;
      if (currentFilters.createdTo) params.createdTo = currentFilters.createdTo;

      const response = await apiClient.get<VehicleListResponse>('/vehicles', { params });
      setVehicles(response.data);
      setTotal(response.total);
      setTotalPages(response.totalPages);
    } catch (err) {
      console.error('Error loading vehicles:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Initial load
  useEffect(() => {
    loadVehicles(filters, page);
  }, []);

  const handleSearch = () => {
    setPage(1);
    loadVehicles(filters, 1);
  };

  const handleReset = () => {
    setFilters({});
    setPage(1);
    loadVehicles({}, 1);
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    loadVehicles(filters, newPage);
  };

  const handleViewDetails = (vehicleId: string) => {
    setSelectedVehicleId(vehicleId);
    setDetailsOpen(true);
  };

  return (
    <div className="p-3 sm:p-6 overflow-auto h-full space-y-4 sm:space-y-6">
      <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Списък МПС</h1>
          <p className="mt-1 text-slate-600">
            Преглед и търсене на регистрирани превозни средства
          </p>
        </div>
        {canInsert && (
          <Button asChild>
            <Link href="/vehicles/insert">
              <PlusCircle className="h-4 w-4 mr-2" />
              Въвеждане МПС
            </Link>
          </Button>
        )}
      </div>

      <VehicleFiltersBar
        filters={filters}
        onFiltersChange={setFilters}
        onSearch={handleSearch}
        onReset={handleReset}
      />

      <VehicleTable
        vehicles={vehicles}
        total={total}
        page={page}
        totalPages={totalPages}
        onPageChange={handlePageChange}
        onViewDetails={handleViewDetails}
        isLoading={isLoading}
      />

      <VehicleDetailDialog
        vehicleId={selectedVehicleId}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        onUpdated={() => loadVehicles(filters, page)}
      />
    </div>
  );
}
