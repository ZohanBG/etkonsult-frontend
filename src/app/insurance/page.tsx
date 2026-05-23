'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Loader2,
  AlertCircle,
  Search,
  X,
  History,
  CalendarClock,
  Eye,
  Plus,
  UserCircle,
  Link2Off,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  FilePlus,
  Info,
  Settings,
  Star,
} from 'lucide-react';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getFingerprint } from '@/lib/fingerprint';
import { InsuranceHistoryDialog } from '@/components/insurance/InsuranceHistoryDialog';
import { VehicleDetailDialog } from '@/components/vehicles/VehicleDetailDialog';
import { VehicleQuickInsertDialog } from '@/components/insurance/VehicleQuickInsertDialog';
import { CreateRequestDialog } from '@/components/insurance/CreateRequestDialog';
import { VehicleDocumentDialog } from '@/components/insurance/VehicleDocumentDialog';
import { FavouriteAgentsDialog } from '@/components/insurance/FavouriteAgentsDialog';
import { Pagination } from '@/components/ui/pagination';
import { useAuth } from '@/contexts/AuthContext';
import { PERMISSIONS } from '@/types/rbac';

// =================== Types ===================

export interface VehicleDocSnapshot {
  id: string | null;
  validFrom: string | null;
  validTo: string | null;
  status: 'expired' | 'recently_expired' | 'expiring_soon' | 'active' | 'unknown';
}

interface ExpiryItem {
  registrationNumber: string;
  ownerName: string | null;
  policyNumber: string | null;
  company: string | null;
  startDate: string | null;
  expiryDate: string | null;
  agent: string | null;
  status: 'expired' | 'recently_expired' | 'expiring_soon' | 'active' | 'unknown';
  vehicleId: string | null;
  installmentHint: string | null;
  gtp: VehicleDocSnapshot | null;
  vignette: VehicleDocSnapshot | null;
}

export type DocType = 'INSURANCE' | 'GTP' | 'VIGNETTE';

interface ExpiryListResponse {
  data: ExpiryItem[];
  total: number;
  page: number;
  totalPages: number;
}

interface ExpiryStats {
  total: number;
  expired: number;
  recentlyExpired: number;
  expiringSoon: number;
  active: number;
  unknown: number;
}

interface AgentUser {
  id: string;
  email: string;
  username: string | null;
}

// =================== Helpers ===================

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('bg-BG', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

const STATUS_CONFIG = {
  expired: { label: 'Изтекла', className: 'bg-red-100 text-red-700 border-red-200' },
  recently_expired: { label: 'Изтекла наскоро', className: 'bg-orange-100 text-orange-700 border-orange-200' },
  expiring_soon: { label: 'Изтича скоро', className: 'bg-amber-100 text-amber-700 border-amber-200' },
  active: { label: 'Активна', className: 'bg-green-100 text-green-700 border-green-200' },
  unknown: { label: 'Няма дата', className: 'bg-slate-100 text-slate-500 border-slate-200' },
} as const;

function StatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.unknown;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${config.className}`}>
      {config.label}
    </span>
  );
}

// =================== Filter field helper ===================

function AdvFilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">{label}</Label>
      {children}
    </div>
  );
}

// =================== Status filter dropdown ===================

const STATUS_OPTIONS = [
  { value: 'all',              dot: '',               label: 'Всички статуси',  desc: '' },
  { value: 'expired',         dot: 'bg-red-500',     label: 'Изтекли',         desc: 'Датата на изтичане е в миналото и е преди повече от 15 дни.' },
  { value: 'recently_expired',dot: 'bg-orange-400',  label: 'Изтекли наскоро', desc: 'Изтекла в последните 15 дни.' },
  { value: 'expiring_soon',   dot: 'bg-yellow-400',  label: 'Изтичащи скоро',  desc: 'Изтича днес или в следващите 7 дни.' },
  { value: 'active',          dot: 'bg-green-500',   label: 'Активни',         desc: 'Валидна застраховка — изтича след повече от 7 дни.' },
  { value: 'unknown',         dot: 'bg-slate-300',   label: 'Без дата',        desc: 'Няма въведена дата на изтичане в системата.' },
];

function StatusFilterDropdown({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const selected = STATUS_OPTIONS.find((o) => o.value === value) ?? STATUS_OPTIONS[0];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="h-10 flex items-center gap-2 rounded-md border border-input bg-background px-3 text-sm min-w-[170px] hover:bg-slate-50 transition-colors"
        >
          {selected.dot && <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${selected.dot}`} />}
          <span className="flex-1 text-left">{selected.label}</span>
          <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="start" className="w-72 p-0 text-sm">
        <div className="divide-y">
          {STATUS_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={cn(
                'w-full flex items-start gap-3 px-4 py-2.5 text-left hover:bg-slate-50 transition-colors',
                value === opt.value && 'bg-blue-50',
              )}
              onClick={() => { onChange(opt.value); setOpen(false); }}
            >
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${opt.dot || 'bg-transparent'}`} />
              <div>
                <p className={cn('font-medium text-slate-800', value === opt.value && 'text-blue-700')}>{opt.label}</p>
                {opt.desc && <p className="text-xs text-slate-400 mt-0.5">{opt.desc}</p>}
              </div>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

// =================== Page ===================

export default function InsurancePage() {
  const { hasPermission } = useAuth();

  const isAdmin = hasPermission(PERMISSIONS.INSURANCE_MANAGE);
  const isAgentOnly = hasPermission(PERMISSIONS.INSURANCE_AGENT_VIEW) && !isAdmin;
  const canCreateRequest = hasPermission(PERMISSIONS.REQUEST_CREATE);
  const canViewHistory = hasPermission(PERMISSIONS.INSURANCE_READ) && !isAgentOnly;
  const canCreateVehicle = hasPermission(PERMISSIONS.VEHICLE_CREATE);

  const [stats, setStats] = useState<ExpiryStats | null>(null);
  const [items, setItems] = useState<ExpiryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Agent selector (admin + staff)
  const [agentUsers, setAgentUsers] = useState<AgentUser[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [agentsLoaded, setAgentsLoaded] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState('expiring_soon');
  const [search, setSearch] = useState('');
  const [companyFilter, setCompanyFilter] = useState('');
  const [agentNameFilter, setAgentNameFilter] = useState('');
  const [regNumberFilter, setRegNumberFilter] = useState('');
  const [policyNumberFilter, setPolicyNumberFilter] = useState('');
  const [ownerNameFilter, setOwnerNameFilter] = useState('');
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [docType, setDocType] = useState<DocType>('INSURANCE');

  // Vehicle-document edit dialog state
  const [editDocKind, setEditDocKind] = useState<'GTP' | 'VIGNETTE' | null>(null);
  const [editDocReg, setEditDocReg] = useState<string>('');
  const canManageVehicleDocs = hasPermission(PERMISSIONS.VEHICLE_DOCUMENTS_MANAGE);

  // Favourite agents — stored in localStorage per device
  const FAV_STORAGE_KEY = 'insurance_favourite_agents';
  const [favouriteAgents, setFavouriteAgents] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(FAV_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch { return []; }
  });
  const [favouritesActive, setFavouritesActive] = useState(false);
  const [favouritesDialogOpen, setFavouritesDialogOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try { localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favouriteAgents)); } catch { /* ignore */ }
  }, [favouriteAgents]);

  // Active-request map: regNumber → { status, createdAt } (non-cancelled only)
  const [requestStatusMap, setRequestStatusMap] = useState<Record<string, { status: string; createdAt: string }>>({});

  // Dialogs
  const [historyRegNumber, setHistoryRegNumber] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [vehicleDetailId, setVehicleDetailId] = useState<string | null>(null);
  const [vehicleDetailOpen, setVehicleDetailOpen] = useState(false);
  const [insertRegNumber, setInsertRegNumber] = useState('');
  const [insertOwnerName, setInsertOwnerName] = useState<string | null>(null);
  const [insertDialogOpen, setInsertDialogOpen] = useState(false);
  const [createRequestItem, setCreateRequestItem] = useState<ExpiryItem | null>(null);
  const [createRequestOpen, setCreateRequestOpen] = useState(false);

  // Count active advanced filters for badge
  const advancedActiveCount = [
    !isAgentOnly && selectedAgentId,
    companyFilter,
    agentNameFilter,
    regNumberFilter,
    policyNumberFilter,
    ownerNameFilter,
  ].filter(Boolean).length;

  useEffect(() => {
    if (isAgentOnly) { setAgentsLoaded(true); return; }
    (async () => {
      try {
        const fingerprint = await getFingerprint();
        const data = await apiClient.get<AgentUser[]>('/insurance/agent-mappings/users', {
          headers: { 'X-Fingerprint': fingerprint },
        });
        setAgentUsers(data);
      } catch { /* ignore */ } finally {
        setAgentsLoaded(true);
      }
    })();
  }, [isAgentOnly]);

  const getBasePath = useCallback(() => {
    if (isAgentOnly) return '/insurance/by-agent';
    if (selectedAgentId) return `/insurance/by-agent/${selectedAgentId}`;
    return '/insurance';
  }, [isAgentOnly, selectedAgentId]);

  const loadData = useCallback(async (
    currentStatus: string,
    currentSearch: string,
    currentPage: number,
    currentCompany: string,
    currentAgentName: string,
    currentRegNumber: string = '',
    currentPolicyNumber: string = '',
    currentOwnerName: string = '',
    options: { silent?: boolean } = {},
  ) => {
    if (!options.silent) setIsLoading(true);
    setError(null);
    try {
      const fingerprint = await getFingerprint();
      const headers = { 'X-Fingerprint': fingerprint };
      const basePath = getBasePath();

      const params: Record<string, string> = { page: String(currentPage), limit: '20' };
      if (currentStatus && currentStatus !== 'all') params.status = currentStatus;
      if (currentSearch.trim()) params.search = currentSearch.trim();
      if (currentCompany.trim()) params.company = currentCompany.trim();
      if (currentAgentName.trim()) params.agentName = currentAgentName.trim();
      if (currentRegNumber.trim()) params.registrationNumber = currentRegNumber.trim();
      if (currentPolicyNumber.trim()) params.policyNumber = currentPolicyNumber.trim();
      if (currentOwnerName.trim()) params.ownerName = currentOwnerName.trim();
      if (docType !== 'INSURANCE') params.docType = docType;

      // Favourites filter — only attach when there are actually any favourites.
      // If the toggle is on but the list is empty, short-circuit on the frontend.
      if (favouritesActive) {
        if (favouriteAgents.length === 0) {
          setRequestStatusMap({});
          setItems([]);
          setTotal(0);
          setTotalPages(1);
          setStats({ total: 0, expired: 0, recentlyExpired: 0, expiringSoon: 0, active: 0, unknown: 0 });
          if (!options.silent) setIsLoading(false);
          return;
        }
        params.agentNames = favouriteAgents.join(',');
      }

      const statsParams: Record<string, string> = {};
      if (docType !== 'INSURANCE') statsParams.docType = docType;

      const [listResponse, statsResponse] = await Promise.all([
        apiClient.get<ExpiryListResponse>(`${basePath}/expiries`, { params, headers }),
        apiClient.get<ExpiryStats>(`${basePath}/stats`, { params: statsParams, headers }),
      ]);

      // Fetch active-request map for all reg numbers on this page.
      // Always fetched (agents have REQUEST_READ_OWN); the result is used
      // to disable the Заяви button without needing canCreateRequest here.
      let reqMap: Record<string, { status: string; createdAt: string }> = {};
      if (listResponse.data.length > 0) {
        const regs = listResponse.data.map((d) => d.registrationNumber).join(',');
        try {
          reqMap = await apiClient.get<Record<string, { status: string; createdAt: string }>>(
            `/requests/check-by-reg`,
            { params: { regs }, headers },
          );
        } catch { /* non-critical */ }
      }

      // All data ready — single setState batch, table renders once with correct disabled state
      setRequestStatusMap(reqMap);
      setItems(listResponse.data);
      setTotal(listResponse.total);
      setTotalPages(listResponse.totalPages);
      setStats(statsResponse);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при зареждане на данните');
    } finally {
      if (!options.silent) setIsLoading(false);
    }
  }, [getBasePath, docType, favouritesActive, favouriteAgents]);

  useEffect(() => {
    if (!agentsLoaded) return;
    loadData(statusFilter, search, page, companyFilter, agentNameFilter, regNumberFilter, policyNumberFilter, ownerNameFilter);
  }, [agentsLoaded, selectedAgentId, docType, favouritesActive, favouriteAgents]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadData(statusFilter, search, 1, companyFilter, agentNameFilter, regNumberFilter, policyNumberFilter, ownerNameFilter);
  };

  const handleReset = () => {
    setStatusFilter('all');
    setSearch('');
    setCompanyFilter('');
    setAgentNameFilter('');
    setRegNumberFilter('');
    setPolicyNumberFilter('');
    setOwnerNameFilter('');
    setSelectedAgentId(null);
    setPage(1);
    loadData('all', '', 1, '', '', '', '', '');
  };

  const handleStatusChange = (newStatus: string) => {
    setStatusFilter(newStatus);
    setPage(1);
    loadData(newStatus, search, 1, companyFilter, agentNameFilter, regNumberFilter, policyNumberFilter, ownerNameFilter);
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    loadData(statusFilter, search, newPage, companyFilter, agentNameFilter, regNumberFilter, policyNumberFilter, ownerNameFilter);
  };

  const handleAgentChange = (userId: string) => {
    setSelectedAgentId(userId || null);
    setPage(1);
    setItems([]);
    setStats(null);
  };

  // Determines if the Заяви button should be disabled for a given reg number.
  // Rules:
  //   - ZAYAVENA / OBRABOTENA / PRIETA_OFERTA → blocked indefinitely (still in progress)
  //   - ZAVURSHENA → blocked for 7 days from createdAt, then re-enabled
  //   - OTKAZANA / OTKAZANA_OFERTA → not in map (filtered out by API), so always enabled
  function getRequestBlock(regNumber: string): { blocked: boolean; reason: string } {
    const entry = requestStatusMap[regNumber];
    if (!entry) return { blocked: false, reason: '' };

    const activeStatuses = ['ZAYAVENA', 'OBRABOTENA', 'PRIETA_OFERTA'];
    if (activeStatuses.includes(entry.status)) {
      return { blocked: true, reason: 'Има активна заявка за това МПС' };
    }

    if (entry.status === 'ZAVURSHENA') {
      const createdAt = new Date(entry.createdAt);
      const now = new Date();
      const thirtyDays = 30 * 24 * 60 * 60 * 1000;
      if (now.getTime() - createdAt.getTime() < thirtyDays) {
        return { blocked: true, reason: 'Заявката е завършена — изчакайте 30 дни преди следваща' };
      }
    }

    return { blocked: false, reason: '' };
  }

  // Always show agent column for admin/staff (not for agents)
  const showAgentColumn = !isAgentOnly;

  const handleDocTypeChange = (next: DocType) => {
    if (next === docType) return;
    setPage(1);
    setStatusFilter('expiring_soon');
    setDocType(next);
  };

  const docTypeOptions: { value: DocType; label: string }[] = [
    { value: 'INSURANCE', label: 'Застраховка' },
    { value: 'GTP', label: 'ГТП' },
    { value: 'VIGNETTE', label: 'Винетка' },
  ];

  return (
    <div className="p-6 overflow-auto h-full space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Падежи</h1>
          <p className="text-gray-500 mt-1">
            {isAgentOnly ? 'Моите застрахователни падежи' : 'Преглед на застрахователни падежи'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {!isAgentOnly && (
            <>
              <button
                type="button"
                onClick={() => { setPage(1); setFavouritesActive((v) => !v); }}
                title={favouritesActive ? 'Изключи филтъра' : 'Покажи само любими агенти'}
                className={cn(
                  'h-10 inline-flex items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors',
                  favouritesActive
                    ? 'border-amber-300 bg-amber-50 text-amber-800 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                )}
              >
                <Star className={cn('h-4 w-4', favouritesActive && 'fill-amber-500 text-amber-500')} />
                Любими
                {favouriteAgents.length > 0 && (
                  <span className={cn(
                    'inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full text-[10px] font-bold px-1',
                    favouritesActive ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-600',
                  )}>
                    {favouriteAgents.length}
                  </span>
                )}
              </button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setFavouritesDialogOpen(true)}
                className="h-10"
                title="Редактирай любими агенти"
              >
                <Settings className="h-4 w-4 mr-1.5" />
                Редактирай
              </Button>
            </>
          )}
          {!isAgentOnly && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-white shadow-sm p-1">
              {docTypeOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleDocTypeChange(opt.value)}
                  className={cn(
                    'px-4 py-1.5 text-sm font-medium rounded-md transition-colors',
                    docType === opt.value
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-3 md:grid-cols-5 gap-2">
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-slate-400 bg-white shadow-sm px-3 py-1.5">
          <p className="text-xs text-slate-500">Общо</p>
          <p className="text-lg font-bold text-slate-700">{stats?.total ?? '—'}</p>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-red-500 bg-white shadow-sm px-3 py-1.5">
          <p className="text-xs text-red-600">Изтекли</p>
          <p className="text-lg font-bold text-red-600">{stats?.expired ?? '—'}</p>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-orange-500 bg-white shadow-sm px-3 py-1.5">
          <p className="text-xs text-orange-600">Изтекли наскоро</p>
          <p className="text-lg font-bold text-orange-600">{stats?.recentlyExpired ?? '—'}</p>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-amber-500 bg-white shadow-sm px-3 py-1.5">
          <p className="text-xs text-amber-600">Изтичащи скоро</p>
          <p className="text-lg font-bold text-amber-600">{stats?.expiringSoon ?? '—'}</p>
        </div>
        <div className="rounded-xl border border-slate-200 border-l-4 border-l-green-500 bg-white shadow-sm px-3 py-1.5">
          <p className="text-xs text-green-600">Активни</p>
          <p className="text-lg font-bold text-green-600">{stats?.active ?? '—'}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-0">
        {/* Main search bar */}
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2 sm:gap-3 sm:items-center">
          <div className="flex gap-2 items-center">
            <StatusFilterDropdown value={statusFilter} onChange={handleStatusChange} />
          </div>

          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Търси по рег. номер или собственик..."
              className="pl-10 h-10 w-full"
            />
          </div>

          <div className="flex gap-2 items-center flex-wrap">
            <Button type="submit" className="h-10 px-6">
              Търси
            </Button>
            {(search || statusFilter !== 'all' || companyFilter || agentNameFilter || regNumberFilter || policyNumberFilter || ownerNameFilter || selectedAgentId) && (
              <Button type="button" variant="outline" onClick={handleReset} className="h-10">
                <X className="h-4 w-4 mr-1" />
                Изчисти
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={() => setAdvancedOpen((v) => !v)}
              className={cn('h-10', advancedOpen && 'bg-slate-100')}
            >
              <SlidersHorizontal className="h-4 w-4 mr-1.5" />
              <span className="hidden sm:inline">Разширени филтри</span>
              <span className="sm:hidden">Филтри</span>
              {advancedActiveCount > 0 && (
                <span className="ml-1.5 bg-blue-500 text-white text-[10px] font-bold rounded-full h-4 w-4 flex items-center justify-center">
                  {advancedActiveCount}
                </span>
              )}
              {advancedOpen ? <ChevronUp className="h-4 w-4 ml-1" /> : <ChevronDown className="h-4 w-4 ml-1" />}
            </Button>
          </div>
        </form>

        {/* Advanced filters panel */}
        {advancedOpen && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">

            {/* Section: Полица */}
            <div>
              <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-50 to-blue-50/40 border-b border-blue-100">
                <CalendarClock className="h-3.5 w-3.5 text-blue-600" />
                <span className="text-xs font-semibold text-blue-900 uppercase tracking-wide">Данни за полица</span>
              </div>
              <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                <AdvFilterField label="Рег. номер">
                  <Input
                    value={regNumberFilter}
                    onChange={(e) => setRegNumberFilter(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (setPage(1), loadData(statusFilter, search, 1, companyFilter, agentNameFilter, regNumberFilter, policyNumberFilter, ownerNameFilter))}
                    placeholder="напр. СА1234АВ"
                    className="h-8 text-sm font-mono"
                  />
                </AdvFilterField>
                <AdvFilterField label="Полица №">
                  <Input
                    value={policyNumberFilter}
                    onChange={(e) => setPolicyNumberFilter(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (setPage(1), loadData(statusFilter, search, 1, companyFilter, agentNameFilter, regNumberFilter, policyNumberFilter, ownerNameFilter))}
                    placeholder="напр. BG/12/4500..."
                    className="h-8 text-sm font-mono"
                  />
                </AdvFilterField>
                <AdvFilterField label="Компания">
                  <Input
                    value={companyFilter}
                    onChange={(e) => setCompanyFilter(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (setPage(1), loadData(statusFilter, search, 1, companyFilter, agentNameFilter, regNumberFilter, policyNumberFilter, ownerNameFilter))}
                    placeholder="напр. ЛЕВ ИНС, БУЛСТРАД..."
                    className="h-8 text-sm"
                  />
                </AdvFilterField>
                <AdvFilterField label="Собственик">
                  <Input
                    value={ownerNameFilter}
                    onChange={(e) => setOwnerNameFilter(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (setPage(1), loadData(statusFilter, search, 1, companyFilter, agentNameFilter, regNumberFilter, policyNumberFilter, ownerNameFilter))}
                    placeholder="Иван Иванов..."
                    className="h-8 text-sm"
                  />
                </AdvFilterField>
              </div>
            </div>

            {/* Section: Агент — admin/staff only */}
            {!isAgentOnly && (
              <div>
                <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-emerald-50 to-emerald-50/40 border-b border-emerald-100 border-t">
                  <UserCircle className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="text-xs font-semibold text-emerald-900 uppercase tracking-wide">Данни за агент</span>
                </div>
                <div className="p-4 grid grid-cols-2 md:grid-cols-3 gap-3">
                  {!isAgentOnly && (
                    <AdvFilterField label="Агент (акаунт)">
                      <select
                        value={selectedAgentId || ''}
                        onChange={(e) => handleAgentChange(e.target.value)}
                        className="w-full h-8 text-sm rounded-md border border-input bg-background px-3 focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        <option value="">Всички агенти</option>
                        {agentUsers.map((u) => (
                          <option key={u.id} value={u.id}>{u.username || u.email}</option>
                        ))}
                      </select>
                    </AdvFilterField>
                  )}
                  <AdvFilterField label="Агент (име в таблица)">
                    <Input
                      value={agentNameFilter}
                      onChange={(e) => setAgentNameFilter(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (setPage(1), loadData(statusFilter, search, 1, companyFilter, agentNameFilter, regNumberFilter, policyNumberFilter, ownerNameFilter))}
                      placeholder="напр. СТЕФИ, БОБАН..."
                      className="h-8 text-sm"
                    />
                  </AdvFilterField>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-gray-500">
            {isAgentOnly && stats?.total === 0 ? (
              <>
                <Link2Off className="h-10 w-10 mx-auto mb-3 text-gray-400" />
                <p className="text-lg font-medium text-gray-700 mb-1">Няма свързани имена на агенти</p>
                <p className="text-sm">Обърнете се към администратор, за да свържат имената ви от таблиците.</p>
              </>
            ) : (
              <>
                <CalendarClock className="h-10 w-10 mx-auto mb-3 text-gray-400" />
                <p className="text-lg font-medium text-gray-700 mb-1">
                  {docType === 'GTP' ? 'Няма намерени ГТП записи'
                    : docType === 'VIGNETTE' ? 'Няма намерени винетки'
                    : 'Няма намерени полици'}
                </p>
                <p className="text-sm">
                  {docType === 'INSURANCE'
                    ? 'Проверете филтрите или добавете таблици от "Управление падежи".'
                    : 'Проверете филтрите или добавете записи от "Управление" в колоната с действия.'}
                </p>
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table className="[&_th]:!text-xs [&_th]:h-8 [&_th]:px-1.5 [&_td]:!text-xs [&_td]:px-1.5 [&_td]:py-1.5">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Рег. номер</TableHead>
                      <TableHead>Собственик</TableHead>
                      <TableHead>Полица</TableHead>
                      <TableHead>Компания</TableHead>
                      <TableHead>Създадена</TableHead>
                      <TableHead>Падеж</TableHead>
                      <TableHead>ГТП</TableHead>
                      <TableHead>Винетка</TableHead>
                      <TableHead className="text-center">Вноска</TableHead>
                      {showAgentColumn && <TableHead>Агент</TableHead>}
                      <TableHead className="text-center">МПС</TableHead>
                      <TableHead>Статус</TableHead>
                      <TableHead className="text-right">Действия</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item, i) => (
                      <TableRow key={i}>
                        <TableCell>
                          <span className="font-mono font-medium text-sm bg-slate-100 px-2 py-0.5 rounded">
                            {item.registrationNumber}
                          </span>
                        </TableCell>
                        <TableCell className="text-sm">{item.ownerName || '—'}</TableCell>
                        <TableCell className="text-sm font-mono">{item.policyNumber || '—'}</TableCell>
                        <TableCell className="text-sm">{item.company || '—'}</TableCell>
                        <TableCell className="text-sm">{formatDate(item.startDate)}</TableCell>
                        <TableCell className="text-sm">{formatDate(item.expiryDate)}</TableCell>
                        <TableCell className="text-sm">
                          {item.gtp?.validTo ? (
                            <span className={cn(
                              docType === 'GTP' && 'font-semibold',
                            )}>{formatDate(item.gtp.validTo)}</span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">
                          {item.vignette?.validTo ? (
                            <span className={cn(
                              docType === 'VIGNETTE' && 'font-semibold',
                            )}>{formatDate(item.vignette.validTo)}</span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {item.installmentHint ? (
                            <span
                              className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-mono font-medium bg-slate-100 text-slate-500 border border-slate-200"
                              title={
                                item.installmentHint === '1/1' ? 'Годишна полица' :
                                item.installmentHint.endsWith('/?') ? 'Вноска 1 — общият брой зависи от бъдещи данни' :
                                'Вноска (по брой записи с еднакъв номер на полица)'
                              }
                            >
                              {item.installmentHint === '1/1' || item.installmentHint.endsWith('/?')
                                ? item.installmentHint
                                : `~${item.installmentHint}`}
                            </span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </TableCell>
                        {showAgentColumn && <TableCell className="text-sm">{item.agent || '—'}</TableCell>}
                        <TableCell className="text-center">
                          {item.vehicleId ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                              onClick={() => handleOpenVehicleDetail(item.vehicleId!)}
                              title="Преглед на МПС"
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                          ) : canCreateVehicle ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50"
                              onClick={() => handleOpenInsertDialog(item.registrationNumber, item.ownerName)}
                              title="Добави МПС"
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          ) : null}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={item.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {canCreateRequest && (() => {
                              const { blocked, reason } = getRequestBlock(item.registrationNumber);
                              return (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={blocked}
                                  title={reason || undefined}
                                  className={cn(
                                    'h-7 text-xs',
                                    blocked
                                      ? 'border-slate-200 text-slate-400 cursor-not-allowed'
                                      : 'border-purple-200 text-purple-700 hover:bg-purple-50 hover:text-purple-800',
                                  )}
                                  onClick={() => { if (!blocked) { setCreateRequestItem(item); setCreateRequestOpen(true); } }}
                                >
                                  <FilePlus className="h-3.5 w-3.5 mr-1" />
                                  Заяви
                                </Button>
                              );
                            })()}
                            {canViewHistory && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs"
                                onClick={() => handleOpenHistory(item.registrationNumber)}
                              >
                                <History className="h-3.5 w-3.5 mr-1" />
                                История
                              </Button>
                            )}
                            {canManageVehicleDocs && (
                              <Popover>
                                <PopoverTrigger asChild>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 text-xs border-slate-200 text-slate-700 hover:bg-slate-50"
                                    title="Управление на ГТП / Винетка"
                                  >
                                    <Settings className="h-3.5 w-3.5 mr-1" />
                                    Управление
                                    <ChevronDown className="h-3 w-3 ml-1" />
                                  </Button>
                                </PopoverTrigger>
                                <PopoverContent align="end" className="w-64 p-1">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditDocKind('GTP');
                                      setEditDocReg(item.registrationNumber);
                                    }}
                                    className="w-full flex items-center justify-between px-3 py-2 rounded-md text-sm hover:bg-emerald-50 transition-colors text-left"
                                  >
                                    <span className="flex items-center gap-2">
                                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                      <span className="font-medium text-slate-800">ГТП</span>
                                    </span>
                                    <span className="text-xs text-slate-500">
                                      {item.gtp?.validTo ? formatDate(item.gtp.validTo) : 'Няма'}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditDocKind('VIGNETTE');
                                      setEditDocReg(item.registrationNumber);
                                    }}
                                    className="w-full flex items-center justify-between px-3 py-2 rounded-md text-sm hover:bg-amber-50 transition-colors text-left"
                                  >
                                    <span className="flex items-center gap-2">
                                      <span className="h-2 w-2 rounded-full bg-amber-500" />
                                      <span className="font-medium text-slate-800">Винетка</span>
                                    </span>
                                    <span className="text-xs text-slate-500">
                                      {item.vignette?.validTo ? formatDate(item.vignette.validTo) : 'Няма'}
                                    </span>
                                  </button>
                                </PopoverContent>
                              </Popover>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <Pagination page={page} totalPages={totalPages} onPageChange={handlePageChange} total={total} itemsOnPage={items.length} />
        </>
      )}

      <InsuranceHistoryDialog regNumber={historyRegNumber} open={historyOpen} onOpenChange={setHistoryOpen} />
      <VehicleDetailDialog vehicleId={vehicleDetailId} open={vehicleDetailOpen} onOpenChange={setVehicleDetailOpen} />
      <VehicleQuickInsertDialog
        open={insertDialogOpen}
        onOpenChange={setInsertDialogOpen}
        registrationNumber={insertRegNumber}
        ownerName={insertOwnerName}
        onCreated={() => loadData(statusFilter, search, page, companyFilter, agentNameFilter, regNumberFilter, policyNumberFilter, ownerNameFilter, { silent: true })}
      />
      <CreateRequestDialog
        open={createRequestOpen}
        onClose={() => setCreateRequestOpen(false)}
        onSuccess={(reg) => {
          setRequestStatusMap((prev) => ({
            ...prev,
            [reg]: { status: 'ZAYAVENA', createdAt: new Date().toISOString() },
          }));
        }}
        item={createRequestItem}
      />
      {editDocKind && (
        <VehicleDocumentDialog
          open={editDocKind !== null}
          onOpenChange={(o) => { if (!o) setEditDocKind(null); }}
          kind={editDocKind}
          registrationNumber={editDocReg}
          onSaved={() => loadData(statusFilter, search, page, companyFilter, agentNameFilter, regNumberFilter, policyNumberFilter, ownerNameFilter, { silent: true })}
        />
      )}
      <FavouriteAgentsDialog
        open={favouritesDialogOpen}
        onOpenChange={setFavouritesDialogOpen}
        favourites={favouriteAgents}
        onChange={setFavouriteAgents}
      />
    </div>
  );

  function handleOpenVehicleDetail(vehicleId: string) { setVehicleDetailId(vehicleId); setVehicleDetailOpen(true); }
  function handleOpenInsertDialog(regNumber: string, ownerName: string | null) { setInsertRegNumber(regNumber); setInsertOwnerName(ownerName); setInsertDialogOpen(true); }
  function handleOpenHistory(regNumber: string) { setHistoryRegNumber(regNumber); setHistoryOpen(true); }
}
