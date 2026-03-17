'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, AlertCircle, ShieldCheck, Smartphone, QrCode } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getFingerprint } from '@/lib/fingerprint';
import type { TotpSetupResponse } from '@/types/auth';

interface TwoFactorSetupModalProps {
  open: boolean;
  onClose: () => void;
  tempToken: string | null;
  email: string;
  onSuccess: () => void;
}

export function TwoFactorSetupModal({
  open,
  onClose,
  tempToken,
  email,
  onSuccess
}: TwoFactorSetupModalProps) {
  const [step, setStep] = useState<'intro' | 'qr' | 'verify'>('intro');
  const [setupData, setSetupData] = useState<TotpSetupResponse | null>(null);
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Reset when modal opens
  useEffect(() => {
    if (open) {
      setStep('intro');
      setSetupData(null);
      setCode(['', '', '', '', '', '']);
      setError(null);
    }
  }, [open]);

  // Focus first input when on verify step
  useEffect(() => {
    if (step === 'verify') {
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    }
  }, [step]);

  const startSetup = () => {
    // Go directly to QR code step - no email verification needed for mandatory 2FA setup
    setStep('qr');
  };

  const fetchQRCode = useCallback(async () => {
    if (!tempToken) return;

    setError(null);
    setIsLoading(true);

    try {
      const fingerprint = await getFingerprint();
      const response = await apiClient.post<TotpSetupResponse>('/auth/2fa/setup-mandatory', {
        tempToken,
        fingerprint,
      });

      setSetupData(response);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Възникна грешка. Моля, опитайте отново.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [tempToken]);

  useEffect(() => {
    if (step === 'qr' && !setupData) {
      fetchQRCode();
    }
  }, [step, setupData, fetchQRCode]);

  const handleInputChange = (index: number, value: string) => {
    if (value && !/^\d$/.test(value)) return;

    const newCode = [...code];
    newCode[index] = value;
    setCode(newCode);

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    if (value && index === 5 && newCode.every((digit) => digit !== '')) {
      handleVerify(newCode.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pastedData.length === 6) {
      const newCode = pastedData.split('');
      setCode(newCode);
      inputRefs.current[5]?.focus();
      handleVerify(pastedData);
    }
  };

  const handleVerify = async (totpCode?: string) => {
    const codeToSubmit = totpCode || code.join('');
    if (codeToSubmit.length !== 6 || !tempToken) return;

    setError(null);
    setIsLoading(true);

    try {
      const fingerprint = await getFingerprint();

      // Verify and enable 2FA, then complete login
      await apiClient.post('/auth/2fa/verify-setup-and-login', {
        tempToken,
        totpCode: codeToSubmit,
        fingerprint,
      });

      onSuccess();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Възникна грешка. Моля, опитайте отново.');
      }
      setCode(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose(); }}>
      <DialogContent className="sm:max-w-lg">
        {step === 'intro' && (
          <>
            <DialogHeader className="text-center">
              <div className="flex justify-center mb-4">
                <div className="p-3 bg-amber-100 rounded-full">
                  <ShieldCheck className="h-8 w-8 text-amber-600" />
                </div>
              </div>
              <DialogTitle>Изисква се двуфакторна автентикация</DialogTitle>
              <DialogDescription>
                Вашата роля изисква настройка на двуфакторна автентикация (2FA) за допълнителна сигурност.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="bg-slate-50 rounded-lg p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <Smartphone className="h-5 w-5 text-slate-600 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-medium text-slate-900">Стъпка 1</p>
                    <p className="text-slate-600">
                      Инсталирайте приложение за автентикация (Google Authenticator, Microsoft Authenticator, или Authy)
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <QrCode className="h-5 w-5 text-slate-600 mt-0.5" />
                  <div className="text-sm">
                    <p className="font-medium text-slate-900">Стъпка 2</p>
                    <p className="text-slate-600">
                      Сканирайте QR кода с вашето приложение
                    </p>
                  </div>
                </div>
              </div>

              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={onClose}
                >
                  Отказ
                </Button>
                <Button
                  className="flex-1"
                  onClick={startSetup}
                >
                  Продължи
                </Button>
              </div>
            </div>
          </>
        )}

        {step === 'qr' && (
          <>
            <DialogHeader className="text-center">
              <DialogTitle>Сканирайте QR кода</DialogTitle>
              <DialogDescription>
                Отворете приложението за автентикация и сканирайте този код
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              {isLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                </div>
              ) : setupData ? (
                <>
                  <div className="flex justify-center">
                    <div className="bg-white p-4 rounded-lg border">
                      <img
                        src={setupData.qrCodeUrl}
                        alt="2FA QR Code"
                        className="w-48 h-48"
                      />
                    </div>
                  </div>

                  <div className="text-center">
                    <p className="text-sm text-slate-500 mb-2">
                      Или въведете ръчно този код:
                    </p>
                    <code className="bg-slate-100 px-3 py-1 rounded text-sm font-mono">
                      {setupData.secret}
                    </code>
                  </div>
                </>
              ) : (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error || 'Грешка при зареждане на QR кода'}</AlertDescription>
                </Alert>
              )}

              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setStep('intro')}
                  disabled={isLoading}
                >
                  Назад
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => setStep('verify')}
                  disabled={isLoading || !setupData}
                >
                  Продължи
                </Button>
              </div>
            </div>
          </>
        )}

        {step === 'verify' && (
          <>
            <DialogHeader className="text-center">
              <div className="flex justify-center mb-4">
                <div className="p-3 bg-green-100 rounded-full">
                  <ShieldCheck className="h-8 w-8 text-green-600" />
                </div>
              </div>
              <DialogTitle>Потвърдете настройката</DialogTitle>
              <DialogDescription>
                Въведете 6-цифрения код от вашето приложение за автентикация
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="flex justify-center gap-2" onPaste={handlePaste}>
                {code.map((digit, index) => (
                  <Input
                    key={index}
                    ref={(el) => {
                      inputRefs.current[index] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleInputChange(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    className="w-12 h-12 text-center text-xl font-mono"
                    disabled={isLoading}
                  />
                ))}
              </div>

              <div className="flex gap-2 pt-4">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setStep('qr')}
                  disabled={isLoading}
                >
                  Назад
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => handleVerify()}
                  disabled={isLoading || code.some((digit) => digit === '')}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Проверка...
                    </>
                  ) : (
                    'Активирай 2FA'
                  )}
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
