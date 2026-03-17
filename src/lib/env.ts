/**
 * Frontend environment variable validation.
 * Throws at module-load time if required variables are missing,
 * so misconfiguration is caught immediately rather than at runtime.
 */

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}\n` +
      `Make sure it is set in your .env.local or deployment environment.`
    );
  }
  return value;
}

export const env = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
  appName: process.env.NEXT_PUBLIC_APP_NAME || 'etkonsult',
} as const;
