export interface LoginRequest {
  email: string;
  password: string;
  fingerprint: string;
}

export interface LoginResponse {
  requiresTwoFactor?: boolean;
  requiresEmailVerification?: boolean;
  requires2FASetup?: boolean;
  tempToken?: string;
}

export interface Verify2FARequest {
  tempToken: string;
  totpCode: string;
  fingerprint: string;
}

export interface User {
  id: string;
  email: string;
  username: string | null;
  status: 'ACTIVE' | 'INACTIVE' | 'LOCKED' | 'PENDING';
  totpEnabled: boolean;
  createdAt: string;
}

export interface TotpSetupResponse {
  secret: string;
  qrCodeUrl: string;
  otpauthUrl: string;
}
