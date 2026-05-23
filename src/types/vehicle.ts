export interface Owner {
  id: string;
  identifier: string; // ЕГН/ЕИК/ЛНЧ
  name: string;
  address: string;
  phone?: string;
  email?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleImage {
  id: string;
  vehicleId: string;
  path: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
  rotation: number;
}

export interface Vehicle {
  id: string;
  talonNumber: string;
  registrationNumber: string;
  engineCapacity: string;
  powerKW: string;
  purpose: string;
  rightHandDrive: boolean;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  createdById: string;
  ownerId?: string;
  owner?: Owner;
  images?: VehicleImage[];
  createdBy?: {
    id: string;
    email: string;
    username?: string | null;
  };
}

export interface CreateVehicleData {
  talonNumber: string;
  registrationNumber: string;
  engineCapacity: string;
  powerKW: string;
  purpose?: string;
  rightHandDrive?: boolean;
  notes?: string;
  ownerId?: string;
  owner?: CreateOwnerData;
}

export interface CreateOwnerData {
  identifier: string;
  name: string;
  address: string;
  phone?: string;
  email?: string;
}

export interface VehicleListResponse {
  data: Vehicle[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface OwnerSearchResult {
  id: string;
  name: string;
  identifier: string;
}
