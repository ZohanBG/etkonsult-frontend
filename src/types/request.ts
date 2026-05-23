export type RequestStatus =
  | 'ZAYAVENA'
  | 'OBRABOTENA'
  | 'OTKAZANA'
  | 'OTKAZANA_OT_AGENT'
  | 'PRIETA_OFERTA'
  | 'OTKAZANA_OFERTA'
  | 'ZAVURSHENA';

export type RequestType = 'NOVA_POLICA' | 'VNOSKA';

export const STATUS_LABELS: Record<RequestStatus, string> = {
  ZAYAVENA: 'Заявена',
  OBRABOTENA: 'Обработена',
  OTKAZANA: 'Отказана',
  OTKAZANA_OT_AGENT: 'Отказана от агент',
  PRIETA_OFERTA: 'Приета оферта',
  OTKAZANA_OFERTA: 'Отказана оферта',
  ZAVURSHENA: 'Завършена',
};

export const STATUS_COLORS: Record<RequestStatus, string> = {
  ZAYAVENA: 'bg-yellow-100 text-yellow-800',
  OBRABOTENA: 'bg-blue-100 text-blue-800',
  OTKAZANA: 'bg-red-100 text-red-800',
  OTKAZANA_OT_AGENT: 'bg-red-100 text-red-800',
  PRIETA_OFERTA: 'bg-green-100 text-green-800',
  OTKAZANA_OFERTA: 'bg-red-100 text-red-800',
  ZAVURSHENA: 'bg-emerald-100 text-emerald-800',
};

export const REQUEST_TYPE_LABELS: Record<RequestType, string> = {
  NOVA_POLICA: 'Нова полица',
  VNOSKA: 'Вноска',
};

export interface RequestImage {
  id: string;
  requestId: string;
  path: string;
  originalName: string;
  mimeType: string;
  size: number;
  imageType: 'photo' | 'offer' | 'document';
  uploadedAt: string;
  rotation: number;
}

export interface AgentRequest {
  id: string;
  status: RequestStatus;
  requestType: RequestType;
  talonNumber: string | null;
  registrationNumber: string;
  engineCapacity: string | null;
  powerKW: string | null;
  purpose: string;
  rightHandDrive: boolean;
  ownerIdentifier?: string;
  ownerName?: string;
  ownerAddress?: string;
  ownerPhone?: string;
  ownerEmail?: string;
  stickerNumber?: string;
  greenCardNumber?: string;
  insuranceNumber?: string;
  installments?: number[];
  installmentAmount?: string;
  offerDetails?: string;
  agentNote?: string;
  offerNote?: string;
  cancellationNote?: string;
  createdAt: string;
  updatedAt: string;
  agentId: string;
  agent: {
    id: string;
    email: string;
    username?: string | null;
  };
  processedById?: string;
  processedBy?: {
    id: string;
    email: string;
    username?: string | null;
  };
  images: RequestImage[];
}

export interface RequestsResponse {
  items: AgentRequest[];
  total: number;
  page: number;
  totalPages: number;
}
