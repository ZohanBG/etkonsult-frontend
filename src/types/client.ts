export interface ClientDocument {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
  path: string;
  rotation: number;
}

export interface ClientDirectory {
  id: string;
  name: string;
  updatedAt: string;
  documents?: ClientDocument[];
  _count?: { documents: number };
}

export interface ClientWithDirectories {
  id: string;
  identifier: string;
  name: string;
  address: string;
  phone: string | null;
  email: string | null;
  createdAt: string;
  updatedAt: string;
  clientDirectories: ClientDirectory[];
}

export interface ClientListResponse {
  data: ClientWithDirectories[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreateClientPayload {
  identifier: string;
  name: string;
  address: string;
  phone?: string;
  email?: string;
}
