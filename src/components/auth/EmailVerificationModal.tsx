'use client';

import { useState, useEffect, useRef } from 'react';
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
import { Loader2, AlertCircle, Mail } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getFingerprint } from '@/lib/fingerprint';

interface EmailVerificationModalProps {
  open: boolean;
  onClose: () => void;
  tempToken: string | null;
  email: string;
  onSuccess: () => void;
}

export function EmailVerificationModal({
  open,
  onClose,
  tempToken,
  email,
  onSuccess,
}: EmailVerificationModalProps) {
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Request email verification when modal opens
  useEffect(() => {
    if (open && tempToken && !isSent) {
      sendVerificationEmail();
    }
    if (open) {
      setCode(['', '', '', '', '', '']);
      setError(null);
    }
  }, [open, tempToken]);

  // Focus first input when email is sent
  useEffect(() => {
    if (isSent) {
      setTimeout(() => inputRefs.current[0]?.focus(), 100);
    }
  }, [isSent]);

  // Countdown timer for resend
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const sendVerificationEmail = async () => {
    if (!tempToken) return;

    setError(null);
    setIsLoading(true);

    try {
      const fingerprint = await getFingerprint();
      await apiClient.post('/auth/email/send-verification', { tempToken, fingerprint });
      setIsSent(true);
      setCountdown(60);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Грешка при изпращане на имейл. Моля, опитайте отново.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = () => {
    setCode(['', '', '', '', '', '']);
    setError(null);
    sendVerificationEmail();
  };

  const handleInputChange = (index: number, value: string) => {
    if (value && !/^\d$/.test(value)) return;

    const newCode = [...code];
    newCode[index] = value;
    setCode(newCode);

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-submit when all digits entered
    if (value && index === 5 && newCode.every((digit) => digit !== '')) {
      handleSubmit(newCode.join(''));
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
      handleSubmit(pastedData);
    }
  };

  const handleSubmit = async (submittedCode?: string) => {
    const codeToSubmit = submittedCode || code.join('');
    if (codeToSubmit.length !== 6 || !tempToken) return;

    setError(null);
    setIsLoading(true);

    try {
      const fingerprint = await getFingerprint();
      await apiClient.post('/auth/email/verify', {
        tempToken,
        code: codeToSubmit,
        fingerprint,
      });

      onSuccess();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Грешка при потвърждение. Моля, опитайте отново.');
      }
      setCode(['', '', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose(); }}>
      <DialogContent className="sm:max-w-md max-w-[95vw]">
        <DialogHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="p-3 bg-blue-100 rounded-full">
              <Mail className="h-8 w-8 text-blue-600" />
            </div>
          </div>
          <DialogTitle>Потвърждение на имейл</DialogTitle>
          <DialogDescription>
            Въведете 6-цифрения код, изпратен на вашия имейл
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="break-words">{error}</AlertDescription>
            </Alert>
          )}

          {isSent && (
            <p className="text-center text-sm text-slate-600 break-words">
              Код е изпратен до <strong>{email}</strong>
            </p>
          )}

          {/* 6-digit code input */}
          <div className="flex justify-center gap-1.5 sm:gap-2" onPaste={handlePaste}>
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
                className="w-10 h-12 sm:w-12 sm:h-12 text-center text-xl font-mono px-0"
                disabled={isLoading}
              />
            ))}
          </div>

          <div className="text-center text-sm text-gray-500">
            <p>Не получихте код?</p>
          </div>

          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              className="flex-1 text-sm sm:text-base"
              onClick={onClose}
              disabled={isLoading}
            >
              Отказ
            </Button>
            <Button
              variant="outline"
              className="flex-1 text-sm sm:text-base"
              onClick={handleResend}
              disabled={isLoading || countdown > 0}
            >
              {countdown > 0 ? `Отново (${countdown}s)` : 'Изпрати отново'}
            </Button>
          </div>

          <Button
            className="w-full"
            onClick={() => handleSubmit()}
            disabled={isLoading || code.some((digit) => digit === '')}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Проверка...
              </>
            ) : (
              'Потвърди'
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
