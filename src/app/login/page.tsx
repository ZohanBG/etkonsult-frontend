'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, AlertCircle, Car } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getFingerprint } from '@/lib/fingerprint';
import type { LoginRequest, LoginResponse } from '@/types/auth';
import { TwoFactorModal } from '@/components/auth/TwoFactorModal';
import { EmailVerificationModal } from '@/components/auth/EmailVerificationModal';
import { TwoFactorSetupModal } from '@/components/auth/TwoFactorSetupModal';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [nonLatinInput, setNonLatinInput] = useState(false);

  // Initialize CSRF cookie on mount
  useEffect(() => {
    apiClient.get('/auth/me').catch(() => {});
  }, []);

  // 2FA modal state
  const [show2FAModal, setShow2FAModal] = useState(false);
  const [tempToken, setTempToken] = useState<string | null>(null);

  // Email verification modal state
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [pendingTempToken, setPendingTempToken] = useState<string | null>(null);

  // 2FA setup modal state (for mandatory 2FA roles)
  const [show2FASetupModal, setShow2FASetupModal] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const fingerprint = await getFingerprint();

      const response = await apiClient.post<LoginResponse>('/auth/login', {
        email,
        password,
        fingerprint,
      } satisfies LoginRequest);

      if (response.requiresTwoFactor && response.tempToken) {
        // Show 2FA modal
        setTempToken(response.tempToken);
        setShow2FAModal(true);
      } else if (response.requires2FASetup && response.tempToken) {
        // Show 2FA setup modal (mandatory for certain roles)
        setPendingTempToken(response.tempToken);
        setShow2FASetupModal(true);
      } else if (response.requiresEmailVerification && response.tempToken) {
        // Show email verification modal
        setPendingTempToken(response.tempToken);
        setShowEmailModal(true);
      } else {
        // Direct login (shouldn't happen with current flow)
        router.push('/');
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Възникна грешка. Моля, опитайте отново.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handle2FASuccess = () => {
    setShow2FAModal(false);
    setTempToken(null);
    // Force full page reload to refresh auth state from cookies
    window.location.href = '/';
  };

  const handleEmailVerificationSuccess = () => {
    setShowEmailModal(false);
    setPendingTempToken(null);
    // Force full page reload to refresh auth state from cookies
    window.location.href = '/';
  };

  const handle2FASetupSuccess = () => {
    setShow2FASetupModal(false);
    setPendingTempToken(null);
    // Force full page reload to refresh auth state from cookies
    window.location.href = '/';
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1 text-center">
          <div className="flex justify-center mb-4">
            <div className="p-3 bg-blue-100 rounded-full">
              <Car className="h-8 w-8 text-blue-600" />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold">etkonsult</CardTitle>
          <CardDescription>
            Въведете вашите данни за вход
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Имейл</Label>
              <Input
                id="email"
                type="email"
                placeholder="example@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isLoading}
                autoComplete="email"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Парола</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => {
                  setCapsLock(e.getModifierState('CapsLock'));
                  // Check if the typed character is non-Latin (e.g. Cyrillic)
                  if (e.key.length === 1 && /[^\x00-\x7F]/.test(e.key)) {
                    setNonLatinInput(true);
                  } else if (e.key.length === 1) {
                    setNonLatinInput(false);
                  }
                }}
                onKeyUp={(e) => {
                  setCapsLock(e.getModifierState('CapsLock'));
                }}
                required
                disabled={isLoading}
                autoComplete="current-password"
                minLength={8}
              />
              {capsLock && (
                <p className="text-xs text-amber-600 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  Caps Lock е включен
                </p>
              )}
              {nonLatinInput && (
                <p className="text-xs text-amber-600 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  Клавиатурата не е на латиница
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Влизане...
                </>
              ) : (
                'Вход'
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* 2FA Modal */}
      <TwoFactorModal
        open={show2FAModal}
        onClose={() => setShow2FAModal(false)}
        tempToken={tempToken}
        onSuccess={handle2FASuccess}
      />

      {/* Email Verification Modal */}
      <EmailVerificationModal
        open={showEmailModal}
        onClose={() => setShowEmailModal(false)}
        tempToken={pendingTempToken}
        email={email}
        onSuccess={handleEmailVerificationSuccess}
      />

      {/* 2FA Setup Modal (for mandatory 2FA roles) */}
      <TwoFactorSetupModal
        open={show2FASetupModal}
        onClose={() => setShow2FASetupModal(false)}
        tempToken={pendingTempToken}
        email={email}
        onSuccess={handle2FASetupSuccess}
      />
    </div>
  );
}
