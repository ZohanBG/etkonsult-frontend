'use client';

import { useState, useRef } from 'react';
import { LogOut, User, Settings, KeyRound, ChevronDown, Shield, Bell, Loader2, QrCode, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Alert } from '@/components/ui/alert';
import { usePushSubscription } from '@/hooks/usePushSubscription';
import type { TotpSetupResponse } from '@/types/auth';

export function ProfileMenu() {
  const { user, logout, isLoading, refreshAuth } = useAuth();
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  if (!user) return null;

  const displayName = user.username || user.email;
  const initials = (user.username || user.email)
    .split(/[@.\s]/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('');

  const handleLogout = async () => {
    setOpen(false);
    await logout();
  };

  const handleOpenSettings = () => {
    setOpen(false);
    setSettingsOpen(true);
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-100 transition-colors"
            disabled={isLoading}
          >
            {/* Avatar circle */}
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white shrink-0">
              {initials}
            </span>
            {/* Name — hidden on xs */}
            <span className="hidden sm:block max-w-[140px] truncate font-medium">{displayName}</span>
            <ChevronDown size={14} className="hidden sm:block text-slate-400 shrink-0" />
          </button>
        </PopoverTrigger>

        <PopoverContent align="end" sideOffset={8} className="w-64 p-0">
          {/* User info header */}
          <div className="px-4 py-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold text-white shrink-0">
                {initials}
              </span>
              <div className="min-w-0">
                {user.username && (
                  <p className="font-medium text-sm text-slate-900 truncate">{user.username}</p>
                )}
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-1.5">
              {user.totpEnabled ? (
                <span className="inline-flex items-center gap-1 text-xs text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
                  <Shield size={10} />
                  2FA активна
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                  <Shield size={10} />
                  2FA неактивна
                </span>
              )}
            </div>
          </div>

          {/* Menu items */}
          <div className="py-1">
            <button
              onClick={handleOpenSettings}
              className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Settings size={15} className="text-slate-400" />
              Настройки на профила
            </button>
          </div>

          <div className="border-t border-slate-100 py-1">
            <button
              onClick={handleLogout}
              disabled={isLoading}
              className="flex w-full items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
            >
              <LogOut size={15} />
              Изход
            </button>
          </div>
        </PopoverContent>
      </Popover>

      <ProfileSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onSaved={refreshAuth}
      />
    </>
  );
}

interface ProfileSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => Promise<void>;
}

function ProfileSettingsDialog({ open, onOpenChange, onSaved }: ProfileSettingsDialogProps) {
  const { user } = useAuth();
  const [tab, setTab] = useState<'profile' | 'password' | 'notifications' | 'security'>('profile');
  const { permissionState, subscribe, unsubscribe } = usePushSubscription();
  const [notifSaving, setNotifSaving] = useState(false);

  // Profile tab state
  const [username, setUsername] = useState(user?.username ?? '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState(false);

  // Password tab state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  // Security tab state (2FA)
  const [securityStep, setSecurityStep] = useState<'idle' | 'setup-qr' | 'setup-verify' | 'disable'>('idle');
  const [setupData, setSetupData] = useState<TotpSetupResponse | null>(null);
  const [totpCode, setTotpCode] = useState(['', '', '', '', '', '']);
  const [securityLoading, setSecurityLoading] = useState(false);
  const [securityError, setSecurityError] = useState('');
  const [securitySuccess, setSecuritySuccess] = useState('');
  const totpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleOpenChange = (v: boolean) => {
    if (!v) {
      // Reset state on close
      setUsername(user?.username ?? '');
      setProfileError('');
      setProfileSuccess(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordError('');
      setPasswordSuccess(false);
      setSecurityStep('idle');
      setSetupData(null);
      setTotpCode(['', '', '', '', '', '']);
      setSecurityError('');
      setSecuritySuccess('');
      setTab('profile');
      setNotifSaving(false);
    }
    onOpenChange(v);
  };

  const handleSaveProfile = async () => {
    setProfileError('');
    setProfileSuccess(false);
    setProfileSaving(true);
    try {
      await apiClient.patch('/auth/me', { username: username.trim() || null });
      setProfileSuccess(true);
      await onSaved();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Грешка при запазване';
      setProfileError(msg);
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSavePassword = async () => {
    setPasswordError('');
    setPasswordSuccess(false);

    if (newPassword !== confirmPassword) {
      setPasswordError('Паролите не съвпадат');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Паролата трябва да е поне 8 символа');
      return;
    }

    setPasswordSaving(true);
    try {
      await apiClient.patch('/auth/me', { currentPassword, newPassword });
      setPasswordSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Грешка при смяна на паролата';
      setPasswordError(msg);
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <User size={18} />
            Настройки на профила
          </DialogTitle>
        </DialogHeader>

        {/* Tab switcher */}
        <div className="flex border-b border-slate-200 -mx-1 overflow-x-auto">
          {([
            { key: 'profile' as const, icon: User, label: 'Профил' },
            { key: 'password' as const, icon: KeyRound, label: 'Парола' },
            { key: 'security' as const, icon: Shield, label: '2FA' },
            ...(permissionState !== 'unsupported'
              ? [{ key: 'notifications' as const, icon: Bell, label: 'Известия' }]
              : []),
          ]).map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tab === key
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Icon size={14} className="shrink-0" />
              {label}
            </button>
          ))}
        </div>

        {tab === 'profile' && (
          <div className="space-y-4 pt-2">
            <div className="space-y-1">
              <Label htmlFor="email">Имейл</Label>
              <Input id="email" value={user?.email ?? ''} disabled className="bg-slate-50" />
              <p className="text-xs text-slate-400">Имейлът не може да се промени</p>
            </div>

            <div className="space-y-1">
              <Label htmlFor="username">Потребителско име</Label>
              <Input
                id="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Въведете потребителско име"
                maxLength={50}
              />
            </div>

            {profileError && (
              <Alert variant="destructive" className="py-2 text-sm">{profileError}</Alert>
            )}
            {profileSuccess && (
              <Alert className="py-2 text-sm border-green-200 bg-green-50 text-green-800">
                Профилът е запазен успешно
              </Alert>
            )}

            <div className="flex justify-end">
              <Button onClick={handleSaveProfile} disabled={profileSaving}>
                {profileSaving ? 'Запазване...' : 'Запази'}
              </Button>
            </div>
          </div>
        )}

        {tab === 'notifications' && (
          <div className="space-y-4 pt-2">
            <div className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50">
              <Bell size={18} className={
                permissionState === 'granted' ? 'text-green-600' :
                permissionState === 'denied' ? 'text-red-500' : 'text-slate-400'
              } />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-800">Push известия</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {permissionState === 'granted' && 'Известията са разрешени'}
                  {permissionState === 'denied' && 'Известията са блокирани от браузъра'}
                  {permissionState === 'default' && 'Известията не са разрешени'}
                </p>
              </div>
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                permissionState === 'granted' ? 'bg-green-100 text-green-700' :
                permissionState === 'denied' ? 'bg-red-100 text-red-600' :
                'bg-slate-200 text-slate-500'
              }`}>
                {permissionState === 'granted' ? 'Активни' : permissionState === 'denied' ? 'Блокирани' : 'Неактивни'}
              </span>
            </div>

            {permissionState === 'denied' && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                <p className="text-sm font-medium mb-2">Как да разрешите известията:</p>
                <ol className="space-y-2 text-xs">
                  <li className="flex items-start gap-2">
                    <span className="font-bold shrink-0">1.</span>
                    <span>Кликнете на иконката <SlidersHorizontal size={14} className="inline -mt-0.5 mx-0.5" /> до адресната лента</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-bold shrink-0">2.</span>
                    <span>Намерете &quot;Известия&quot; и сменете на &quot;Разрешено&quot;</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-bold shrink-0">3.</span>
                    <span>Презаредете страницата</span>
                  </li>
                </ol>
              </div>
            )}

            {permissionState === 'default' && (
              <Button
                className="w-full"
                disabled={notifSaving}
                onClick={async () => {
                  setNotifSaving(true);
                  await subscribe();
                  setNotifSaving(false);
                }}
              >
                <Bell size={15} className="mr-2" />
                {notifSaving ? 'Моля, потвърдете в браузъра...' : 'Разреши известия'}
              </Button>
            )}

            {permissionState === 'granted' && (
              <Button
                variant="outline"
                className="w-full text-red-600 border-red-200 hover:bg-red-50"
                disabled={notifSaving}
                onClick={async () => {
                  setNotifSaving(true);
                  await unsubscribe();
                  setNotifSaving(false);
                }}
              >
                {notifSaving ? 'Деактивиране...' : 'Деактивирай известията'}
              </Button>
            )}
          </div>
        )}

        {tab === 'security' && (
          <SecurityTab
            totpEnabled={user?.totpEnabled ?? false}
            step={securityStep}
            setStep={setSecurityStep}
            setupData={setupData}
            setSetupData={setSetupData}
            totpCode={totpCode}
            setTotpCode={setTotpCode}
            loading={securityLoading}
            setLoading={setSecurityLoading}
            error={securityError}
            setError={setSecurityError}
            success={securitySuccess}
            setSuccess={setSecuritySuccess}
            inputRefs={totpInputRefs}
            onSaved={onSaved}
          />
        )}

        {tab === 'password' && (
          <div className="space-y-4 pt-2">
            <div className="space-y-1">
              <Label htmlFor="current-password">Текуща парола</Label>
              <Input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="new-password">Нова парола</Label>
              <Input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="confirm-password">Потвърди нова парола</Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            {passwordError && (
              <Alert variant="destructive" className="py-2 text-sm">{passwordError}</Alert>
            )}
            {passwordSuccess && (
              <Alert className="py-2 text-sm border-green-200 bg-green-50 text-green-800">
                Паролата е сменена успешно
              </Alert>
            )}

            <div className="flex justify-end">
              <Button
                onClick={handleSavePassword}
                disabled={passwordSaving || !currentPassword || !newPassword || !confirmPassword}
              >
                {passwordSaving ? 'Запазване...' : 'Смени паролата'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Security (2FA) Tab ───────────────────────────────────

interface SecurityTabProps {
  totpEnabled: boolean;
  step: 'idle' | 'setup-qr' | 'setup-verify' | 'disable';
  setStep: (s: 'idle' | 'setup-qr' | 'setup-verify' | 'disable') => void;
  setupData: TotpSetupResponse | null;
  setSetupData: (d: TotpSetupResponse | null) => void;
  totpCode: string[];
  setTotpCode: (c: string[]) => void;
  loading: boolean;
  setLoading: (l: boolean) => void;
  error: string;
  setError: (e: string) => void;
  success: string;
  setSuccess: (s: string) => void;
  inputRefs: React.MutableRefObject<(HTMLInputElement | null)[]>;
  onSaved: () => Promise<void>;
}

function SecurityTab({
  totpEnabled,
  step,
  setStep,
  setupData,
  setSetupData,
  totpCode,
  setTotpCode,
  loading,
  setLoading,
  error,
  setError,
  success,
  setSuccess,
  inputRefs,
  onSaved,
}: SecurityTabProps) {
  const resetCode = () => {
    setTotpCode(['', '', '', '', '', '']);
    setTimeout(() => inputRefs.current[0]?.focus(), 100);
  };

  const handleStartSetup = async () => {
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      const data = await apiClient.post<TotpSetupResponse>('/auth/2fa/setup');
      setSetupData(data);
      setStep('setup-qr');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Грешка при настройка на 2FA');
    } finally {
      setLoading(false);
    }
  };

  const handleCodeChange = (index: number, value: string) => {
    if (value && !/^\d$/.test(value)) return;
    const newCode = [...totpCode];
    newCode[index] = value;
    setTotpCode(newCode);
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
    if (value && index === 5 && newCode.every((d) => d !== '')) {
      handleVerifyCode(newCode.join(''));
    }
  };

  const handleCodeKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !totpCode[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleCodePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setTotpCode(pasted.split(''));
      inputRefs.current[5]?.focus();
      handleVerifyCode(pasted);
    }
  };

  const handleVerifyCode = async (code?: string) => {
    const codeStr = code || totpCode.join('');
    if (codeStr.length !== 6) return;

    setError('');
    setLoading(true);
    try {
      if (step === 'setup-verify') {
        await apiClient.post('/auth/2fa/verify-setup', { token: codeStr });
        setSuccess('2FA е активирана успешно!');
        setStep('idle');
        setSetupData(null);
        await onSaved();
      } else if (step === 'disable') {
        await apiClient.post('/auth/2fa/disable', { token: codeStr });
        setSuccess('2FA е деактивирана.');
        setStep('idle');
        await onSaved();
      }
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Невалиден код');
      resetCode();
    } finally {
      setLoading(false);
    }
  };

  const codeInput = (
    <div className="space-y-3">
      <div className="flex justify-center gap-2" onPaste={handleCodePaste}>
        {totpCode.map((digit, i) => (
          <Input
            key={i}
            ref={(el) => { inputRefs.current[i] = el; }}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={digit}
            onChange={(e) => handleCodeChange(i, e.target.value)}
            onKeyDown={(e) => handleCodeKeyDown(i, e)}
            className="w-9 h-9 sm:w-10 sm:h-10 text-center text-lg font-mono"
            disabled={loading}
          />
        ))}
      </div>
      <div className="flex gap-2">
        <Button
          variant="outline"
          className="flex-1"
          onClick={() => { setStep('idle'); setError(''); setTotpCode(['', '', '', '', '', '']); }}
          disabled={loading}
        >
          Отказ
        </Button>
        <Button
          className="flex-1"
          onClick={() => handleVerifyCode()}
          disabled={loading || totpCode.some((d) => d === '')}
        >
          {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Проверка...</> : 'Потвърди'}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pt-2">
      {/* Status badge */}
      <div className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50">
        <Shield size={18} className={totpEnabled ? 'text-green-600' : 'text-amber-500'} />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-slate-800">Двуфакторна автентикация</p>
          <p className="text-xs text-slate-500 mt-0.5">
            {totpEnabled ? 'Активна — вашият акаунт е защитен' : 'Неактивна — препоръчваме да я активирате'}
          </p>
        </div>
        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
          totpEnabled ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
        }`}>
          {totpEnabled ? 'Активна' : 'Неактивна'}
        </span>
      </div>

      {error && <Alert variant="destructive" className="py-2 text-sm">{error}</Alert>}
      {success && <Alert className="py-2 text-sm border-green-200 bg-green-50 text-green-800">{success}</Alert>}

      {/* Idle state */}
      {step === 'idle' && !totpEnabled && (
        <Button className="w-full" onClick={handleStartSetup} disabled={loading}>
          {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Зареждане...</> : (
            <><Shield size={15} className="mr-2" />Активирай 2FA</>
          )}
        </Button>
      )}

      {step === 'idle' && totpEnabled && (
        <Button
          variant="outline"
          className="w-full text-red-600 border-red-200 hover:bg-red-50"
          onClick={() => { setError(''); setSuccess(''); setTotpCode(['', '', '', '', '', '']); setStep('disable'); setTimeout(() => inputRefs.current[0]?.focus(), 100); }}
        >
          Деактивирай 2FA
        </Button>
      )}

      {/* Setup QR step */}
      {step === 'setup-qr' && setupData && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600 text-center">
            Сканирайте QR кода с вашето приложение за автентикация
          </p>
          <div className="flex justify-center">
            <div className="bg-white p-3 rounded-lg border">
              <img src={setupData.qrCodeUrl} alt="2FA QR Code" className="w-40 h-40" />
            </div>
          </div>
          <div className="text-center">
            <p className="text-xs text-slate-500 mb-1">Или въведете ръчно:</p>
            <code className="bg-slate-100 px-2 py-0.5 rounded text-xs font-mono">{setupData.secret}</code>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => { setStep('idle'); setSetupData(null); }}>
              Отказ
            </Button>
            <Button className="flex-1" onClick={() => { setTotpCode(['', '', '', '', '', '']); setStep('setup-verify'); setTimeout(() => inputRefs.current[0]?.focus(), 100); }}>
              Продължи
            </Button>
          </div>
        </div>
      )}

      {/* Setup verify step */}
      {step === 'setup-verify' && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600 text-center">
            Въведете 6-цифрения код от приложението
          </p>
          {codeInput}
        </div>
      )}

      {/* Disable step */}
      {step === 'disable' && (
        <div className="space-y-3">
          <p className="text-sm text-slate-600 text-center">
            Въведете текущия 2FA код, за да деактивирате
          </p>
          {codeInput}
        </div>
      )}
    </div>
  );
}
