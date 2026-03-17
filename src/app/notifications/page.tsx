'use client';

import { useState, useEffect, useCallback } from 'react';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Megaphone,
  Users,
  Shield,
  Globe,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  Loader2,
  Send,
  X,
  Check,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ── Types ────────────────────────────────────────────────────────────────────

type TargetType = 'all' | 'role' | 'users';
type Variant = 'info' | 'success' | 'warning' | 'danger';

interface RoleOption {
  id: string;
  name: string;
  description: string | null;
  _count: { users: number };
}

interface UserOption {
  id: string;
  username: string | null;
  email: string;
  roles: { role: { name: string } }[];
}

// ── Variant config ────────────────────────────────────────────────────────────

const variantOptions: { value: Variant; label: string; icon: React.ReactNode; color: string; bg: string; border: string }[] = [
  {
    value: 'info',
    label: 'Информация',
    icon: <Info className="h-4 w-4" />,
    color: 'text-blue-600',
    bg: 'bg-blue-50',
    border: 'border-blue-300',
  },
  {
    value: 'success',
    label: 'Успех',
    icon: <CheckCircle2 className="h-4 w-4" />,
    color: 'text-emerald-600',
    bg: 'bg-emerald-50',
    border: 'border-emerald-300',
  },
  {
    value: 'warning',
    label: 'Внимание',
    icon: <AlertTriangle className="h-4 w-4" />,
    color: 'text-amber-600',
    bg: 'bg-amber-50',
    border: 'border-amber-300',
  },
  {
    value: 'danger',
    label: 'Важно',
    icon: <XCircle className="h-4 w-4" />,
    color: 'text-red-600',
    bg: 'bg-red-50',
    border: 'border-red-300',
  },
];

// ── Preview card ──────────────────────────────────────────────────────────────

function NotificationPreview({ title, body, variant }: { title: string; body: string; variant: Variant }) {
  const cfg = variantOptions.find((v) => v.value === variant)!;
  return (
    <div className={cn('flex items-stretch rounded-lg border overflow-hidden shadow-sm', cfg.border)}>
      <div className={cn('w-1.5 shrink-0', {
        'bg-blue-500': variant === 'info',
        'bg-emerald-500': variant === 'success',
        'bg-amber-500': variant === 'warning',
        'bg-red-500': variant === 'danger',
      })} />
      <div className={cn('flex items-start gap-3 p-3 flex-1', cfg.bg)}>
        <div className={cn('mt-0.5', cfg.color)}><Megaphone className="h-4 w-4" /></div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-slate-800">{title || 'Заглавие на известието'}</p>
            <span className="text-[9px] font-bold uppercase tracking-wide text-violet-500 bg-violet-50 px-1 py-0.5 rounded border border-violet-100">Обява</span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{body || 'Текст на известието...'}</p>
          <p className="text-[10px] text-slate-400 mt-1">току-що</p>
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function NotificationsPage() {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [variant, setVariant] = useState<Variant>('info');
  const [targetType, setTargetType] = useState<TargetType>('all');
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [userSearch, setUserSearch] = useState('');

  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);

  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Load roles + users for pickers
  const loadOptions = useCallback(async () => {
    setLoadingOptions(true);
    try {
      const [rolesData, usersData] = await Promise.all([
        apiClient.post<RoleOption[]>('/admin-notifications/roles-list', {}),
        apiClient.post<UserOption[]>('/admin-notifications/users-list', {}),
      ]);
      setRoles(rolesData);
      setUsers(usersData);
    } catch { /* non-critical */ }
    finally { setLoadingOptions(false); }
  }, []);

  useEffect(() => { loadOptions(); }, [loadOptions]);

  const toggleRole = (name: string) => {
    setSelectedRoles((prev) =>
      prev.includes(name) ? prev.filter((r) => r !== name) : [...prev, name],
    );
  };

  const toggleUser = (id: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(id) ? prev.filter((u) => u !== id) : [...prev, id],
    );
  };

  const handleSend = async () => {
    if (!title.trim() || !body.trim()) {
      setError('Моля, въведете заглавие и текст.');
      return;
    }
    if (targetType === 'role' && selectedRoles.length === 0) {
      setError('Моля, изберете поне една роля.');
      return;
    }
    if (targetType === 'users' && selectedUserIds.length === 0) {
      setError('Моля, изберете поне един потребител.');
      return;
    }

    setSending(true);
    setError(null);
    setSuccess(false);
    try {
      await apiClient.post('/admin-notifications/broadcast', {
        title: title.trim(),
        body: body.trim(),
        variant,
        targetType,
        targetRoles: targetType === 'role' ? selectedRoles : undefined,
        targetUserIds: targetType === 'users' ? selectedUserIds : undefined,
      });
      setSuccess(true);
      setTitle('');
      setBody('');
      setSelectedRoles([]);
      setSelectedUserIds([]);
      setUserSearch('');
      setTimeout(() => setSuccess(false), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Грешка при изпращане');
    } finally {
      setSending(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = userSearch.toLowerCase();
    return (
      u.email.toLowerCase().includes(q) ||
      (u.username ?? '').toLowerCase().includes(q) ||
      u.roles.some((r) => r.role.name.toLowerCase().includes(q))
    );
  });

  const recipientSummary = () => {
    if (targetType === 'all') return 'Всички потребители';
    if (targetType === 'role') {
      if (selectedRoles.length === 0) return 'Изберете роля';
      return selectedRoles.join(', ');
    }
    if (selectedUserIds.length === 0) return 'Изберете потребители';
    return `${selectedUserIds.length} потребител${selectedUserIds.length !== 1 ? 'и' : ''}`;
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50">
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">

        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-violet-100">
            <Megaphone className="h-5 w-5 text-violet-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Нотификации</h1>
            <p className="text-sm text-slate-500">Изпратете известие до избрани потребители</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* ── Compose form ── */}
          <div className="space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
              <h2 className="font-semibold text-slate-800 text-sm flex items-center gap-2">
                <Send className="h-4 w-4 text-slate-400" />
                Съобщение
              </h2>

              {/* Title */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Заглавие</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="напр. Планирана профилактика"
                  maxLength={100}
                  className="text-sm"
                />
                <p className="text-[10px] text-slate-400 text-right">{title.length}/100</p>
              </div>

              {/* Body */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Текст</Label>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Напишете съдържанието на известието..."
                  maxLength={300}
                  rows={3}
                  className="w-full px-3 py-2 text-sm rounded-md border border-input bg-background resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <p className="text-[10px] text-slate-400 text-right">{body.length}/300</p>
              </div>

              {/* Variant picker */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Тип</Label>
                <div className="grid grid-cols-2 gap-2">
                  {variantOptions.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setVariant(opt.value)}
                      className={cn(
                        'flex items-center gap-2 px-3 py-2 rounded-lg border text-sm transition-all',
                        variant === opt.value
                          ? `${opt.bg} ${opt.border} ${opt.color} font-semibold`
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50',
                      )}
                    >
                      <span className={variant === opt.value ? opt.color : 'text-slate-400'}>{opt.icon}</span>
                      {opt.label}
                      {variant === opt.value && <Check className="h-3 w-3 ml-auto" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* ── Errors / Success ── */}
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {success && (
              <Alert className="border-emerald-300 bg-emerald-50 text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                <AlertDescription>Известието е изпратено успешно!</AlertDescription>
              </Alert>
            )}
          </div>

          {/* ── Right column: recipients + preview ── */}
          <div className="space-y-5">

            {/* Recipients */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
              <h2 className="font-semibold text-slate-800 text-sm flex items-center gap-2">
                <Users className="h-4 w-4 text-slate-400" />
                Получатели
              </h2>

              {/* Target type selector */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: 'all' as TargetType, label: 'Всички', icon: <Globe className="h-4 w-4" /> },
                  { value: 'role' as TargetType, label: 'По роля', icon: <Shield className="h-4 w-4" /> },
                  { value: 'users' as TargetType, label: 'Конкретни', icon: <Users className="h-4 w-4" /> },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setTargetType(opt.value)}
                    className={cn(
                      'flex flex-col items-center gap-1 px-2 py-2.5 rounded-lg border text-xs transition-all',
                      targetType === opt.value
                        ? 'border-violet-400 bg-violet-50 text-violet-700 font-semibold'
                        : 'border-slate-200 text-slate-500 hover:bg-slate-50',
                    )}
                  >
                    <span className={targetType === opt.value ? 'text-violet-500' : 'text-slate-400'}>{opt.icon}</span>
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Role picker */}
              {targetType === 'role' && (
                <div className="space-y-2">
                  <Label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Роли</Label>
                  {loadingOptions ? (
                    <div className="flex items-center gap-2 text-slate-400 text-sm py-2">
                      <Loader2 className="h-4 w-4 animate-spin" /> Зареждане...
                    </div>
                  ) : (
                    <div className="space-y-1 max-h-48 overflow-y-auto">
                      {roles.map((role) => (
                        <button
                          key={role.id}
                          type="button"
                          onClick={() => toggleRole(role.name)}
                          className={cn(
                            'w-full flex items-center justify-between px-3 py-2 rounded-lg border text-sm transition-all text-left',
                            selectedRoles.includes(role.name)
                              ? 'border-violet-400 bg-violet-50 text-violet-800'
                              : 'border-slate-200 hover:bg-slate-50 text-slate-700',
                          )}
                        >
                          <div className="flex items-center gap-2">
                            <Shield className="h-3.5 w-3.5 text-slate-400" />
                            <span className="font-medium">{role.name}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-400">{role._count.users} потр.</span>
                            {selectedRoles.includes(role.name) && <Check className="h-3.5 w-3.5 text-violet-600" />}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* User picker */}
              {targetType === 'users' && (
                <div className="space-y-2">
                  <Label className="text-xs font-semibold uppercase tracking-wide text-slate-500">Потребители</Label>
                  <Input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Търси по email, потребителско име или роля..."
                    className="text-sm h-8"
                  />
                  {selectedUserIds.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {selectedUserIds.map((id) => {
                        const u = users.find((u) => u.id === id);
                        return (
                          <span key={id} className="flex items-center gap-1 text-xs bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full font-medium">
                            {u?.username ?? u?.email}
                            <button onClick={() => toggleUser(id)} className="hover:text-violet-900">
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {loadingOptions ? (
                    <div className="flex items-center gap-2 text-slate-400 text-sm py-2">
                      <Loader2 className="h-4 w-4 animate-spin" /> Зареждане...
                    </div>
                  ) : (
                    <div className="space-y-1 max-h-44 overflow-y-auto">
                      {filteredUsers.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => toggleUser(u.id)}
                          className={cn(
                            'w-full flex items-center justify-between px-3 py-2 rounded-lg border text-sm transition-all text-left',
                            selectedUserIds.includes(u.id)
                              ? 'border-violet-400 bg-violet-50 text-violet-800'
                              : 'border-slate-200 hover:bg-slate-50 text-slate-700',
                          )}
                        >
                          <div className="min-w-0">
                            <p className="font-medium truncate">{u.username ?? u.email}</p>
                            {u.username && <p className="text-xs text-slate-400 truncate">{u.email}</p>}
                          </div>
                          <div className="flex items-center gap-2 shrink-0 ml-2">
                            <div className="flex gap-1">
                              {u.roles.slice(0, 2).map((r) => (
                                <Badge key={r.role.name} variant="secondary" className="text-[10px] px-1.5 py-0">
                                  {r.role.name}
                                </Badge>
                              ))}
                            </div>
                            {selectedUserIds.includes(u.id) && <Check className="h-3.5 w-3.5 text-violet-600" />}
                          </div>
                        </button>
                      ))}
                      {filteredUsers.length === 0 && (
                        <p className="text-sm text-slate-400 text-center py-3">Няма намерени потребители</p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Preview */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
              <h2 className="font-semibold text-slate-800 text-sm">Преглед</h2>
              <NotificationPreview title={title} body={body} variant={variant} />
              <p className="text-xs text-slate-400">
                → {recipientSummary()}
              </p>
            </div>
          </div>
        </div>

        {/* Send button */}
        <div className="flex justify-end pb-6">
          <Button
            onClick={handleSend}
            disabled={sending || !title.trim() || !body.trim()}
            className="gap-2 bg-violet-600 hover:bg-violet-700 text-white px-6"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Изпрати известие
          </Button>
        </div>

      </div>
    </div>
  );
}
