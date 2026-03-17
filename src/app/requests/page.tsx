'use client';

import { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/contexts/AuthContext';
import { useNotifications } from '@/contexts/NotificationContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DatePicker } from '@/components/ui/date-picker';
import { Pagination } from '@/components/ui/pagination';
import {
  Loader2,
  Eye,
  AlertTriangle,
  X,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  User,
  Calendar,
  FileText,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type {
  AgentRequest,
  RequestsResponse,
  RequestStatus,
  RequestType,
} from '@/types/request';
import { STATUS_LABELS, STATUS_COLORS, REQUEST_TYPE_LABELS } from '@/types/request';
import { RequestDetailModal, RowGallery, DocRowGallery } from './my/page';
import { env } from '@/lib/env';

const API_URL = env.apiUrl;


interface UserOption {
  id: string;
  username: string;
  email: string;
}

interface UsersResponse {
  data: UserOption[];
}

const selectClass =
  'w-full h-8 text-sm rounded-md border border-input bg-background px-3 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-0';

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">
        {label}
      </Label>
      {children}
    </div>
  );
}

function AllRequestsPageInner() {
  const searchParams = useSearchParams();
  const { subscribeToRequestEvents } = useNotifications();
  const [requests, setRequests] = useState<AgentRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [selectedRequest, setSelectedRequest] = useState<AgentRequest | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState<RequestStatus | ''>('');
  const [typeFilter, setTypeFilter] = useState<RequestType | ''>('');
  const [agentFilter, setAgentFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Agents list for dropdown
  const [agents, setAgents] = useState<UserOption[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  // Load agents on mount
  useEffect(() => {
    apiClient
      .get<UsersResponse>('/users?limit=200')
      .then((data) => setAgents(data.data))
      .catch(() => {/* non-critical */});
  }, []);

  // Auto-open request from notification deep-link (?requestId=...)
  useEffect(() => {
    const requestId = searchParams.get('requestId');
    if (!requestId) return;
    apiClient.get<AgentRequest>(`/requests/${requestId}`)
      .then(setSelectedRequest)
      .catch(() => {});
  }, [searchParams]);

  const loadRequests = useCallback(async () => {
    // Cancel any in-flight request
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (statusFilter) params.set('status', statusFilter);
      if (typeFilter) params.set('requestType', typeFilter);
      if (agentFilter) params.set('agentId', agentFilter);
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      const data = await apiClient.get<RequestsResponse>(`/requests?${params}`, { signal: controller.signal });
      setRequests(data.items);
      setTotal(data.total);
      setTotalPages(data.totalPages);
      setError(null);
    } catch (err) {
      if ((err as { name?: string }).name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Грешка при зареждане');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [page, statusFilter, typeFilter, agentFilter, dateFrom, dateTo]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    return subscribeToRequestEvents(() => { loadRequests(); });
  }, [subscribeToRequestEvents, loadRequests]);

  const handleSelectRequest = async (req: AgentRequest) => {
    try {
      const fresh = await apiClient.get<AgentRequest>(`/requests/${req.id}`);
      setSelectedRequest(fresh);
    } catch {
      setSelectedRequest(req);
    }
  };

  const activeFilterCount = [statusFilter, typeFilter, agentFilter, dateFrom, dateTo].filter(Boolean).length;

  const clearFilters = () => {
    setStatusFilter('');
    setTypeFilter('');
    setAgentFilter('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Top bar */}
      <div className="flex items-center gap-3 px-4 py-3 bg-white border-b shrink-0">
        <h1 className="text-lg font-semibold text-slate-900">Всички заявки</h1>
        <Badge variant="secondary">{total}</Badge>

        <div className="ml-auto flex items-center gap-2">
          {activeFilterCount > 0 && (
            <Button variant="outline" size="sm" onClick={clearFilters} className="h-8 gap-1 text-slate-500">
              <X className="h-3.5 w-3.5" />
              Изчисти
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className={cn('h-8 gap-1.5', showFilters && 'bg-slate-100')}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Филтри
            {activeFilterCount > 0 && (
              <span className="bg-blue-500 text-white text-[10px] font-bold rounded-full h-4 w-4 flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
            {showFilters ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <div className="shrink-0 border-b bg-white">
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden mx-4 my-3">

            {/* Section: Тип и статус */}
            <div>
              <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-50 to-blue-50/40 border-b border-blue-100">
                <FileText className="h-3.5 w-3.5 text-blue-600" />
                <span className="text-xs font-semibold text-blue-900 uppercase tracking-wide">Тип и статус</span>
              </div>
              <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                <FilterField label="Тип заявка">
                  <select
                    value={typeFilter}
                    onChange={(e) => { setTypeFilter(e.target.value as RequestType | ''); setPage(1); }}
                    className={selectClass}
                  >
                    <option value="">Всички типове</option>
                    <option value="NOVA_POLICA">Нова полица</option>
                    <option value="VNOSKA">Вноска</option>
                  </select>
                </FilterField>
                <FilterField label="Статус">
                  <select
                    value={statusFilter}
                    onChange={(e) => { setStatusFilter(e.target.value as RequestStatus | ''); setPage(1); }}
                    className={selectClass}
                  >
                    <option value="">Всички статуси</option>
                    {(Object.keys(STATUS_LABELS) as RequestStatus[]).map((s) => (
                      <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                    ))}
                  </select>
                </FilterField>
              </div>
            </div>

            {/* Section: Агент */}
            <div>
              <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-50 to-emerald-50/40 border-b border-emerald-100 border-t">
                <User className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-xs font-semibold text-emerald-900 uppercase tracking-wide">Агент</span>
              </div>
              <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                <FilterField label="Агент">
                  <select
                    value={agentFilter}
                    onChange={(e) => { setAgentFilter(e.target.value); setPage(1); }}
                    className={selectClass}
                  >
                    <option value="">Всички агенти</option>
                    {agents.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.username || a.email}
                      </option>
                    ))}
                  </select>
                </FilterField>
              </div>
            </div>

            {/* Section: Период */}
            <div>
              <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-50 to-amber-50/40 border-b border-amber-100 border-t">
                <Calendar className="h-3.5 w-3.5 text-amber-600" />
                <span className="text-xs font-semibold text-amber-900 uppercase tracking-wide">Период на създаване</span>
              </div>
              <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                <FilterField label="От дата">
                  <DatePicker
                    value={dateFrom}
                    onChange={(v) => { setDateFrom(v || ''); setPage(1); }}
                    placeholder="Начална дата"
                  />
                </FilterField>
                <FilterField label="До дата">
                  <DatePicker
                    value={dateTo}
                    onChange={(v) => { setDateTo(v || ''); setPage(1); }}
                    placeholder="Крайна дата"
                  />
                </FilterField>
              </div>
            </div>

          </div>
        </div>
      )}

      {error && (
        <div className="px-4 py-2 shrink-0">
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        </div>
      )}

      {/* Table */}
      <div className="flex-1 overflow-auto">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
          </div>
        ) : requests.length === 0 ? (
          <div className="text-center py-12 text-slate-400">Няма заявки</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b sticky top-0">
              <tr>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Дата</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Тип</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Агент</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Рег. номер</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Талон №</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Оферта</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Документи</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Статус</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Действия</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((req) => {
                const offerImgs = req.images.filter((img) => img.imageType === 'offer');
                const docImgs = req.images.filter((img) => img.imageType === 'document');
                return (
                  <tr key={req.id} className="border-b hover:bg-slate-50">
                    <td className="px-4 py-2 text-slate-500">
                      {new Date(req.createdAt).toLocaleDateString('bg-BG')}
                    </td>
                    <td className="px-4 py-2">
                      <span className="text-xs font-medium">{REQUEST_TYPE_LABELS[req.requestType]}</span>
                    </td>
                    <td className="px-4 py-2 text-slate-700">
                      {req.agent.username || req.agent.email}
                    </td>
                    <td className="px-4 py-2 font-mono font-semibold">{req.registrationNumber}</td>
                    <td className="px-4 py-2 font-mono text-sm text-slate-600">{req.talonNumber || '-'}</td>
                    <td className="px-4 py-2">
                      <RowGallery images={offerImgs} />
                    </td>
                    <td className="px-4 py-2">
                      <DocRowGallery images={docImgs} />
                    </td>
                    <td className="px-4 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_COLORS[req.status] ?? 'bg-slate-100 text-slate-700'}`}>
                        {STATUS_LABELS[req.status] ?? req.status}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      <Button size="sm" variant="ghost" onClick={() => handleSelectRequest(req)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} className="px-4 py-2 border-t bg-white shrink-0" />

      {selectedRequest && (
        <RequestDetailModal
          request={selectedRequest}
          onClose={() => setSelectedRequest(null)}
          onUpdated={() => { loadRequests(); setSelectedRequest(null); }}
          onRefresh={async () => {
            try {
              const fresh = await apiClient.get<AgentRequest>(`/requests/${selectedRequest.id}`);
              setSelectedRequest(fresh);
            } catch { /* keep existing */ }
          }}
          isAgent={false}
        />
      )}
    </div>
  );
}

export default function AllRequestsPage() {
  return (
    <Suspense>
      <AllRequestsPageInner />
    </Suspense>
  );
}
