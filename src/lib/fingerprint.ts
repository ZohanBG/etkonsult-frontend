// Simple browser fingerprinting without external dependencies
// For production, consider using FingerprintJS for more robust fingerprinting

interface BrowserInfo {
  userAgent: string;
  language: string;
  platform: string;
  screenResolution: string;
  timezone: string;
  colorDepth: number;
  hardwareConcurrency: number;
  deviceMemory: number | undefined;
  touchSupport: boolean;
  cookiesEnabled: boolean;
  doNotTrack: string | null;
}

function getBrowserInfo(): BrowserInfo {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const screen = typeof window !== 'undefined' ? window.screen : null;

  return {
    userAgent: nav?.userAgent || '',
    language: nav?.language || '',
    platform: nav?.platform || '',
    screenResolution: screen ? `${screen.width}x${screen.height}` : '',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    colorDepth: screen?.colorDepth || 0,
    hardwareConcurrency: nav?.hardwareConcurrency || 0,
    deviceMemory: (nav as Navigator & { deviceMemory?: number })?.deviceMemory,
    touchSupport: 'ontouchstart' in window || (nav?.maxTouchPoints || 0) > 0,
    cookiesEnabled: nav?.cookieEnabled || false,
    doNotTrack: nav?.doNotTrack || null,
  };
}

async function hashString(str: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(str);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Cache the fingerprint to avoid recalculating
let cachedFingerprint: string | null = null;

export async function getFingerprint(): Promise<string> {
  if (cachedFingerprint) {
    return cachedFingerprint;
  }

  const browserInfo = getBrowserInfo();
  const fingerprintData = JSON.stringify(browserInfo);
  cachedFingerprint = await hashString(fingerprintData);

  return cachedFingerprint;
}

