'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Pencil,
  Search,
  Loader2,
  Folder,
  AlertCircle,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Card,
  CardContent,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Pagination } from '@/components/ui/pagination';
import { cn } from '@/lib/utils';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/contexts/AuthContext';
import { PERMISSIONS } from '@/types/rbac';
import { AddClientDialog } from '@/components/clients/AddClientDialog';
import { EditClientDocumentsDialog } from '@/components/clients/EditClientDocumentsDialog';
import { DocumentViewer } from '@/components/clients/DocumentViewer';
import { getFingerprint } from '@/lib/fingerprint';
import type { ClientListResponse, ClientWithDirectories, ClientDocument } from '@/types/client';

type DocStatus = 'all' | 'with' | 'without';

const DOC_STATUS_OPTIONS: { value: DocStatus; dot: string; label: string; desc: string }[] = [
  { value: 'all',     dot: '',                label: 'Всички клиенти', desc: 'Всички записани клиенти, независимо дали имат документи.' },
  { value: 'with',    dot: 'bg-emerald-500',  label: 'С документи',    desc: 'Само клиенти, които имат поне една директория.' },
  { value: 'without', dot: 'bg-slate-300',    label: 'Без документи',  desc: 'Само клиенти без директории — кандидати за добавяне.' },
];

function DocStatusDropdown({ value, onChange }: { value: DocStatus; onChange: (v: DocStatus) => void }) {
  const [open, setOpen] = useState(false);
  const selected = DOC_STATUS_OPTIONS.find((o) => o.value === value) ?? DOC_STATUS_OPTIONS[0];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="h-10 flex items-center gap-2 rounded-md border border-input bg-background px-3 text-sm min-w-[180px] hover:bg-slate-50 transition-colors"
        >
          {selected.dot && <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${selected.dot}`} />}
          <span className="flex-1 text-left">{selected.label}</span>
          <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="start" className="w-72 p-0 text-sm">
        <div className="divide-y">
          {DOC_STATUS_OPTIONS.map((opt) => (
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
                <p className="text-xs text-slate-400 mt-0.5">{opt.desc}</p>
              </div>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function AdvFilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-[10px] text-slate-500 font-semibold uppercase tracking-wide">{label}</Label>
      {children}
    </div>
  );
}

export default function ClientDocumentsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.CLIENT_DOCUMENTS_MANAGE);

  const [clients, setClients] = useState<ClientWithDirectories[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [docStatus, setDocStatus] = useState<DocStatus>('all');
  const [advancedOpen, setAdvancedOpen] = useState(false);

  // Advanced filters (committed values used in API call)
  const [nameFilter, setNameFilter] = useState('');
  const [identifierFilter, setIdentifierFilter] = useState('');
  const [phoneFilter, setPhoneFilter] = useState('');
  const [emailFilter, setEmailFilter] = useState('');
  const [addressFilter, setAddressFilter] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [editOwnerId, setEditOwnerId] = useState<string | null>(null);
  const [fingerprint, setFingerprint] = useState<string>('');
  const [viewer, setViewer] = useState<{ documents: ClientDocument[]; index: number } | null>(null);
  const [openingDirId, setOpeningDirId] = useState<string | null>(null);

  useEffect(() => {
    getFingerprint().then(setFingerprint).catch(() => setFingerprint(''));
  }, []);

  const openDirectoryViewer = useCallback(async (ownerId: string, dirId: string) => {
    setOpeningDirId(dirId);
    try {
      const data = await apiClient.get<ClientWithDirectories>(`/client-documents/${ownerId}`);
      const dir = data.clientDirectories.find((d) => d.id === dirId);
      if (!dir || !dir.documents || dir.documents.length === 0) {
        setError('Директорията няма документи');
        return;
      }
      setViewer({ documents: dir.documents, index: 0 });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при отваряне');
    } finally {
      setOpeningDirId(null);
    }
  }, []);

  const advancedActiveCount = [nameFilter, identifierFilter, phoneFilter, emailFilter, addressFilter]
    .filter((v) => v.trim()).length;

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const params: Record<string, string> = {
        page: String(page),
        limit: '20',
        withDocuments: docStatus,
      };
      if (search.trim()) params.search = search.trim();
      if (nameFilter.trim()) params.name = nameFilter.trim();
      if (identifierFilter.trim()) params.identifier = identifierFilter.trim();
      if (phoneFilter.trim()) params.phone = phoneFilter.trim();
      if (emailFilter.trim()) params.email = emailFilter.trim();
      if (addressFilter.trim()) params.address = addressFilter.trim();

      const res = await apiClient.get<ClientListResponse>('/client-documents', { params });
      setClients(res.data);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при зареждане');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [page, search, docStatus, nameFilter, identifierFilter, phoneFilter, emailFilter, addressFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleStatusChange = (next: DocStatus) => {
    setPage(1);
    setDocStatus(next);
  };

  const handleReset = () => {
    setPage(1);
    setSearchInput('');
    setSearch('');
    setDocStatus('all');
    setNameFilter('');
    setIdentifierFilter('');
    setPhoneFilter('');
    setEmailFilter('');
    setAddressFilter('');
  };

  const hasAnyFilter = !!search || docStatus !== 'all' || advancedActiveCount > 0;

  const submitAdvanced = () => { setPage(1); load(); };

  return (
    <div className="p-6 overflow-auto h-full space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Документи на клиенти</h1>
          <p className="text-gray-500 mt-1">Клиенти и техните директории с документи</p>
        </div>
        {canManage && (
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Добави клиент
          </Button>
        )}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-0">
        <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-2 sm:gap-3 sm:items-center">
          <DocStatusDropdown value={docStatus} onChange={handleStatusChange} />

          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Търси по име или ЕГН/ЕИК..."
              className="pl-10 h-10 w-full"
            />
          </div>

          <div className="flex gap-2 items-center flex-wrap">
            <Button type="submit" className="h-10 px-6">Търси</Button>
            {hasAnyFilter && (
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

        {advancedOpen && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
            <div>
              <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-50 to-blue-50/40 border-b border-blue-100">
                <SlidersHorizontal className="h-3.5 w-3.5 text-blue-600" />
                <span className="text-xs font-semibold text-blue-900 uppercase tracking-wide">Данни за клиент</span>
              </div>
              <div className="p-4 grid grid-cols-2 md:grid-cols-3 gap-3">
                <AdvFilterField label="Име">
                  <Input
                    value={nameFilter}
                    onChange={(e) => setNameFilter(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && submitAdvanced()}
                    placeholder="Иван Иванов..."
                    className="h-8 text-sm"
                  />
                </AdvFilterField>
                <AdvFilterField label="ЕГН / ЕИК / ЛНЧ">
                  <Input
                    value={identifierFilter}
                    onChange={(e) => setIdentifierFilter(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && submitAdvanced()}
                    placeholder="напр. 8901011234"
                    className="h-8 text-sm font-mono"
                  />
                </AdvFilterField>
                <AdvFilterField label="Телефон">
                  <Input
                    value={phoneFilter}
                    onChange={(e) => setPhoneFilter(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && submitAdvanced()}
                    placeholder="напр. 0888..."
                    className="h-8 text-sm"
                  />
                </AdvFilterField>
                <AdvFilterField label="Имейл">
                  <Input
                    value={emailFilter}
                    onChange={(e) => setEmailFilter(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && submitAdvanced()}
                    placeholder="example@..."
                    className="h-8 text-sm"
                  />
                </AdvFilterField>
                <AdvFilterField label="Адрес">
                  <Input
                    value={addressFilter}
                    onChange={(e) => setAddressFilter(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && submitAdvanced()}
                    placeholder="напр. София, ул...."
                    className="h-8 text-sm"
                  />
                </AdvFilterField>
              </div>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      ) : clients.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-gray-500">
            <Folder className="h-10 w-10 mx-auto mb-3 text-gray-400" />
            <p className="text-lg font-medium text-gray-700 mb-1">
              {hasAnyFilter ? 'Няма намерени клиенти' : 'Няма клиенти'}
            </p>
            <p className="text-sm">
              {hasAnyFilter
                ? 'Опитайте да промените филтрите.'
                : canManage
                  ? 'Добавете нов клиент, за да започнете.'
                  : 'Очаквайте администраторите да добавят клиенти.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <p className="text-sm text-slate-500">
            Показани {clients.length} от {total} {total === 1 ? 'клиент' : 'клиента'}
          </p>
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Клиент</TableHead>
                    <TableHead>ЕГН/ЕИК</TableHead>
                    <TableHead>Категории документи</TableHead>
                    <TableHead className="text-right">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {clients.map((client) => (
                    <TableRow key={client.id}>
                      <TableCell className="font-medium">{client.name}</TableCell>
                      <TableCell className="font-mono text-xs">{client.identifier}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          {client.clientDirectories.length === 0 ? (
                            <span className="text-xs text-slate-400">—</span>
                          ) : (
                            client.clientDirectories.map((dir) => {
                              const count = dir._count?.documents ?? 0;
                              const isLoading = openingDirId === dir.id;
                              const isClickable = count > 0;
                              return (
                                <button
                                  key={dir.id}
                                  type="button"
                                  disabled={!isClickable || isLoading}
                                  onClick={() => openDirectoryViewer(client.id, dir.id)}
                                  title={isClickable ? 'Преглед на документите' : 'Няма документи'}
                                  className={cn(
                                    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-normal transition-colors',
                                    isClickable
                                      ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 cursor-pointer'
                                      : 'border-slate-200 bg-slate-50 text-slate-400 cursor-default',
                                  )}
                                >
                                  {isLoading ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : null}
                                  <span>{dir.name}</span>
                                  <span className="text-slate-500">({count})</span>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {canManage && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditOwnerId(client.id)}
                          >
                            <Pencil className="h-3.5 w-3.5 mr-1" />
                            Редакция
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            total={total}
            itemsOnPage={clients.length}
          />
        </>
      )}

      <AddClientDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onCreated={() => load()}
      />
      <EditClientDocumentsDialog
        ownerId={editOwnerId}
        open={editOwnerId !== null}
        onOpenChange={(o) => { if (!o) setEditOwnerId(null); }}
        onChanged={() => load(true)}
      />

      {viewer && fingerprint && (
        <DocumentViewer
          documents={viewer.documents}
          index={viewer.index}
          fingerprint={fingerprint}
          onIndexChange={(i) => setViewer((v) => (v ? { ...v, index: i } : v))}
          onClose={() => setViewer(null)}
          onRotationChange={async (documentId, rotation) => {
            // Optimistic update
            setViewer((v) => v
              ? { ...v, documents: v.documents.map((d) => (d.id === documentId ? { ...d, rotation } : d)) }
              : v);
            try {
              await apiClient.patch(`/client-documents/files/${documentId}/rotation`, { rotation });
            } catch (err) {
              setError(err instanceof ApiClientError ? err.message : 'Грешка при завъртане');
              // Refetch to revert on error — simplest correctness path
              load(true);
            }
          }}
        />
      )}
    </div>
  );
}
