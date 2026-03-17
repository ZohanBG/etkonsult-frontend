'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Loader2,
  GripVertical,
  X,
  Search,
  AlertCircle,
  UserCircle,
  Link2Off,
  Trash2,
  Eye,
  EyeOff,
  RotateCcw,
} from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getFingerprint } from '@/lib/fingerprint';

const BIN_STORAGE_KEY = 'insurance_agent_bin';
const BIN_ID = '__bin__';

interface AgentMapping {
  id: string;
  agentName: string;
  userId: string;
  user: { id: string; email: string; username: string | null };
}

interface MappingUser {
  id: string;
  email: string;
  username: string | null;
}

// =================== Draggable Agent Chip ===================

function AgentChip({
  name,
  onDragStart,
  onBin,
  isSelected,
  onTap,
}: {
  name: string;
  onDragStart: (e: React.DragEvent, name: string) => void;
  onBin: (name: string) => void;
  isSelected: boolean;
  onTap: (name: string) => void;
}) {
  const suppressDrag = useRef(false);

  return (
    <div
      draggable
      onDragStart={(e) => {
        if (suppressDrag.current) { e.preventDefault(); return; }
        onDragStart(e, name);
      }}
      onClick={() => onTap(name)}
      className={`flex items-center gap-2 px-3 py-2 border rounded-lg shadow-sm cursor-grab active:cursor-grabbing transition-all select-none group ${
        isSelected
          ? 'bg-blue-50 border-blue-400 shadow-md ring-2 ring-blue-200'
          : 'bg-white border-gray-200 hover:border-blue-300 hover:shadow'
      }`}
    >
      <GripVertical className="h-4 w-4 text-gray-400 shrink-0" />
      <span className="text-sm font-medium text-gray-700 truncate flex-1">{name}</span>
      {isSelected && <span className="text-[10px] text-blue-600 font-semibold shrink-0">избрано</span>}
      <button
        onMouseDown={() => { suppressDrag.current = true; }}
        onMouseUp={() => { suppressDrag.current = false; }}
        onClick={(e) => { e.stopPropagation(); onBin(name); }}
        title="Премести в кошчето"
        className="shrink-0 opacity-0 group-hover:opacity-100 hover:bg-red-100 rounded p-0.5 transition-all text-gray-400 hover:text-red-500"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

// =================== Drop Zone (Bin or User) ===================

function DropZone({
  id,
  isBin,
  isOver,
  onDragOver,
  onDragLeave,
  onDrop,
  children,
}: {
  id: string;
  isBin?: boolean;
  isOver: boolean;
  onDragOver: (e: React.DragEvent, id: string) => void;
  onDragLeave: (e: React.DragEvent, id: string) => void;
  onDrop: (e: React.DragEvent, id: string) => void;
  children: React.ReactNode;
}) {
  if (isBin) {
    return (
      <div
        onDragOver={(e) => onDragOver(e, id)}
        onDragLeave={(e) => onDragLeave(e, id)}
        onDrop={(e) => onDrop(e, id)}
        className={`rounded-lg border-2 transition-all ${
          isOver
            ? 'border-red-400 bg-red-50 shadow-md'
            : 'border-red-200 bg-red-50/40 hover:border-red-300'
        }`}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => onDragOver(e, id)}
      onDragLeave={(e) => onDragLeave(e, id)}
      onDrop={(e) => onDrop(e, id)}
      className={`p-4 rounded-lg border-2 transition-all ${
        isOver
          ? 'border-blue-400 bg-blue-50 shadow-md'
          : 'border-gray-200 bg-white hover:border-gray-300'
      }`}
    >
      {children}
    </div>
  );
}

// =================== Main Component ===================

export function AgentManagement() {
  const [agentNames, setAgentNames] = useState<string[]>([]);
  const [mappings, setMappings] = useState<AgentMapping[]>([]);
  const [users, setUsers] = useState<MappingUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overTarget, setOverTarget] = useState<string | null>(null);
  const [unlinkLoading, setUnlinkLoading] = useState<Record<string, boolean>>({});
  const [selectedName, setSelectedName] = useState<string | null>(null);

  // Bin state — persisted in localStorage
  const [binnedNames, setBinnedNames] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set();
    try {
      const stored = localStorage.getItem(BIN_STORAGE_KEY);
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch {
      return new Set();
    }
  });
  const [showBinContents, setShowBinContents] = useState(false);

  // Search states
  const [nameSearch, setNameSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');

  const fingerprintRef = useRef<string>('');
  // Track drag leave properly (counter-based to handle child element re-entries)
  const dragCounterRef = useRef<Record<string, number>>({});

  const saveBin = (next: Set<string>) => {
    setBinnedNames(next);
    localStorage.setItem(BIN_STORAGE_KEY, JSON.stringify([...next]));
  };

  const fetchData = useCallback(async () => {
    try {
      const fingerprint = await getFingerprint();
      fingerprintRef.current = fingerprint;
      const headers = { 'X-Fingerprint': fingerprint };
      const [namesData, mappingsData, usersData] = await Promise.all([
        apiClient.get<string[]>('/insurance/agent-names', { headers }),
        apiClient.get<AgentMapping[]>('/insurance/agent-mappings', { headers }),
        apiClient.get<MappingUser[]>('/insurance/agent-mappings/users', { headers }),
      ]);
      setAgentNames(namesData);
      setMappings(mappingsData);
      setUsers(usersData);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при зареждане на данните');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Compute unlinked names (excluding binned)
  const linkedNameSet = new Set(mappings.map((m) => m.agentName));
  const unlinkedNames = agentNames.filter((name) => !linkedNameSet.has(name) && !binnedNames.has(name));
  const binnedList = agentNames.filter((name) => !linkedNameSet.has(name) && binnedNames.has(name));

  const filteredUnlinked = nameSearch
    ? unlinkedNames.filter((n) => n.toLowerCase().includes(nameSearch.toLowerCase()))
    : unlinkedNames;

  const filteredUsers = userSearch
    ? users.filter(
        (u) =>
          u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
          (u.username && u.username.toLowerCase().includes(userSearch.toLowerCase())),
      )
    : users;

  const mappingsByUser = new Map<string, AgentMapping[]>();
  for (const m of mappings) {
    if (!mappingsByUser.has(m.userId)) mappingsByUser.set(m.userId, []);
    mappingsByUser.get(m.userId)!.push(m);
  }

  // ---- Drag handlers ----

  const handleDragStart = (e: React.DragEvent, name: string) => {
    e.dataTransfer.setData('text/plain', name);
    e.dataTransfer.effectAllowed = 'move';
    // Reset counters
    dragCounterRef.current = {};
  };

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (overTarget !== targetId) setOverTarget(targetId);
  };

  const handleDragEnter = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    dragCounterRef.current[targetId] = (dragCounterRef.current[targetId] || 0) + 1;
    setOverTarget(targetId);
  };

  const handleDragLeave = (e: React.DragEvent, targetId: string) => {
    dragCounterRef.current[targetId] = (dragCounterRef.current[targetId] || 1) - 1;
    if (dragCounterRef.current[targetId] <= 0) {
      dragCounterRef.current[targetId] = 0;
      setOverTarget((prev) => (prev === targetId ? null : prev));
    }
  };

  const handleDrop = async (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    const agentName = e.dataTransfer.getData('text/plain');
    dragCounterRef.current = {};
    setOverTarget(null);

    if (!agentName) return;

    // Drop into bin
    if (targetId === BIN_ID) {
      saveBin(new Set([...binnedNames, agentName]));
      return;
    }

    // Drop onto user
    try {
      await apiClient.post(
        '/insurance/agent-mappings',
        { agentName, userId: targetId },
        { headers: { 'X-Fingerprint': fingerprintRef.current } },
      );
      // If it was in the bin, remove from bin too
      if (binnedNames.has(agentName)) {
        saveBin(new Set([...binnedNames].filter((n) => n !== agentName)));
      }
      await fetchData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при свързване');
    }
  };

  const handleUnlink = async (mappingId: string) => {
    setUnlinkLoading((prev) => ({ ...prev, [mappingId]: true }));
    try {
      await apiClient.delete(`/insurance/agent-mappings/${mappingId}`, {
        headers: { 'X-Fingerprint': fingerprintRef.current },
      });
      await fetchData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при премахване');
    } finally {
      setUnlinkLoading((prev) => ({ ...prev, [mappingId]: false }));
    }
  };

  const handleRestore = (name: string) => {
    saveBin(new Set([...binnedNames].filter((n) => n !== name)));
  };

  const handleTapChip = (name: string) => {
    setSelectedName((prev) => (prev === name ? null : name));
  };

  const handleTapTarget = async (targetId: string) => {
    if (!selectedName) return;
    setSelectedName(null);
    if (targetId === BIN_ID) {
      saveBin(new Set([...binnedNames, selectedName]));
      return;
    }
    try {
      await apiClient.post(
        '/insurance/agent-mappings',
        { agentName: selectedName, userId: targetId },
        { headers: { 'X-Fingerprint': fingerprintRef.current } },
      );
      if (binnedNames.has(selectedName)) {
        saveBin(new Set([...binnedNames].filter((n) => n !== selectedName)));
      }
      await fetchData();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при свързване');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left Panel: Unlinked Agent Names */}
        <div className="lg:col-span-2">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                  Несвързани имена
                </h3>
                <Badge variant="outline" className="text-xs">
                  {filteredUnlinked.length} / {unlinkedNames.length}
                </Badge>
              </div>

              <div className="relative mb-3">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Търси по име..."
                  value={nameSearch}
                  onChange={(e) => setNameSearch(e.target.value)}
                  className="pl-9 h-9"
                />
              </div>

              <div className="space-y-1.5 max-h-[500px] overflow-y-auto pr-1 rounded-lg">
                {filteredUnlinked.length === 0 ? (
                  <div className="text-center py-8 text-gray-400">
                    <Link2Off className="h-8 w-8 mx-auto mb-2" />
                    <p className="text-sm">
                      {unlinkedNames.length === 0 ? 'Всички имена са свързани' : 'Няма резултати'}
                    </p>
                  </div>
                ) : (
                  filteredUnlinked.map((name) => (
                    <AgentChip
                      key={name}
                      name={name}
                      onDragStart={handleDragStart}
                      onBin={(n) => saveBin(new Set([...binnedNames, n]))}
                      isSelected={selectedName === name}
                      onTap={handleTapChip}
                    />
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Panel: Bin + Users */}
        <div className="lg:col-span-3">
          {selectedName && (
            <div className="mb-2 flex items-center justify-between gap-2 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
              <span>Избрано: <strong>{selectedName}</strong> — натиснете потребител или кошчето</span>
              <button onClick={() => setSelectedName(null)} className="shrink-0 text-blue-400 hover:text-blue-600"><X className="h-4 w-4" /></button>
            </div>
          )}
          <Card>
            <CardContent className="p-4 space-y-4">
              {/* Bin section header */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                    Потребители
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowBinContents((v) => !v)}
                      className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 transition-colors"
                    >
                      {showBinContents ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {showBinContents ? 'Скрий кошчето' : 'Покажи кошчето'}
                      {binnedList.length > 0 && (
                        <span className="ml-1 text-red-400">({binnedList.length})</span>
                      )}
                    </button>
                    <Badge variant="outline" className="text-xs">
                      {filteredUsers.length} потребители
                    </Badge>
                  </div>
                </div>

                {/* Bin drop target */}
                <DropZone
                  id={BIN_ID}
                  isBin
                  isOver={overTarget === BIN_ID}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  <div
                    onDragEnter={(e) => handleDragEnter(e, BIN_ID)}
                  >
                    {/* Header */}
                    <div className="flex items-center gap-2 px-4 py-2.5">
                      <Trash2 className={`h-4 w-4 ${overTarget === BIN_ID ? 'text-red-600' : 'text-red-400'}`} />
                      <span className="text-sm font-semibold text-red-700">Кошче</span>
                      {binnedList.length > 0 && (
                        <Badge variant="outline" className="ml-auto text-xs border-red-300 text-red-600">
                          {binnedList.length}
                        </Badge>
                      )}
                    </div>

                    {/* Drop zone indicator */}
                    <div
                      onClick={() => handleTapTarget(BIN_ID)}
                      className={`mx-3 mb-3 border-2 border-dashed rounded-md py-2 text-center text-xs transition-all ${
                        overTarget === BIN_ID
                          ? 'border-red-400 bg-red-100 text-red-600'
                          : selectedName
                          ? 'border-red-400 bg-red-50 text-red-500 cursor-pointer'
                          : 'border-red-200 text-red-300'
                      }`}
                    >
                      {overTarget === BIN_ID ? 'Пуснете за скриване' : selectedName ? 'Натиснете за скриване' : 'Плъзнете имена тук за скриване'}
                    </div>

                    {/* Binned names */}
                    {showBinContents && binnedList.length > 0 && (
                      <div className="px-3 pb-3 flex flex-wrap gap-1.5">
                        {binnedList.map((name) => (
                          <Badge
                            key={name}
                            variant="outline"
                            className="flex items-center gap-1 pl-2 pr-1 py-0.5 border-red-200 text-red-600 bg-white"
                          >
                            <span className="text-xs">{name}</span>
                            <button
                              onClick={() => handleRestore(name)}
                              title="Върни"
                              className="ml-0.5 hover:bg-red-100 rounded-full p-0.5 transition-colors"
                            >
                              <RotateCcw className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </DropZone>
              </div>

              {/* Divider */}
              <div className="border-t border-gray-100" />

              {/* User search */}
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Търси по име или имейл..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="pl-9 h-9"
                />
              </div>

              {/* User cards */}
              <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                {filteredUsers.length === 0 ? (
                  <div className="text-center py-8 text-gray-400">
                    <UserCircle className="h-8 w-8 mx-auto mb-2" />
                    <p className="text-sm">Няма намерени потребители</p>
                  </div>
                ) : (
                  filteredUsers.map((user) => {
                    const linkedNames = mappingsByUser.get(user.id) || [];
                    const isOver = overTarget === user.id;
                    return (
                      <DropZone
                        key={user.id}
                        id={user.id}
                        isOver={isOver}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                      >
                        <div onDragEnter={(e) => handleDragEnter(e, user.id)}>
                          <div className="flex items-center gap-2 mb-3">
                            <UserCircle className="h-5 w-5 text-gray-500 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-gray-900 truncate">
                                {user.username || user.email}
                              </p>
                              {user.username && (
                                <p className="text-xs text-gray-500 truncate">{user.email}</p>
                              )}
                            </div>
                          </div>

                          {linkedNames.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mb-3">
                              {linkedNames.map((mapping) => (
                                <Badge
                                  key={mapping.id}
                                  variant="secondary"
                                  className="flex items-center gap-1 pl-2 pr-1 py-0.5"
                                >
                                  <span className="text-xs">{mapping.agentName}</span>
                                  <button
                                    onClick={() => handleUnlink(mapping.id)}
                                    disabled={!!unlinkLoading[mapping.id]}
                                    className="ml-0.5 hover:bg-gray-300 rounded-full p-0.5 transition-colors"
                                  >
                                    {unlinkLoading[mapping.id] ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <X className="h-3 w-3" />
                                    )}
                                  </button>
                                </Badge>
                              ))}
                            </div>
                          )}

                          <div
                            onClick={() => handleTapTarget(user.id)}
                            className={`border-2 border-dashed rounded-md py-2 text-center text-xs transition-all ${
                              isOver
                                ? 'border-blue-400 bg-blue-100 text-blue-600'
                                : selectedName
                                ? 'border-blue-400 bg-blue-50 text-blue-500 cursor-pointer'
                                : 'border-gray-300 text-gray-400'
                            }`}
                          >
                            {isOver ? 'Пуснете тук' : selectedName ? 'Натиснете за свързване' : 'Преместете име тук'}
                          </div>
                        </div>
                      </DropZone>
                    );
                  })
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
