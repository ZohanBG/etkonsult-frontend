'use client';

import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { apiClient, ApiClientError } from '@/lib/api-client';
import { getFingerprint } from '@/lib/fingerprint';
import type { User, SessionTokens } from '@/types/auth';
import type { Permission } from '@/types/rbac';

interface AuthContextType {
  user: User | null;
  permissions: string[];
  isLoading: boolean;
  isAuthenticated: boolean;
  hasPermission: (permission: Permission) => boolean;
  hasAnyPermission: (permissions: Permission[]) => boolean;
  login: (tokens: SessionTokens) => void;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const PUBLIC_PATHS = ['/login'];

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const isAuthenticated = !!user;

  const fetchUser = useCallback(async () => {
    try {
      const fingerprint = await getFingerprint();
      const [userData, permissionsData] = await Promise.all([
        apiClient.get<User>('/auth/me', {
          headers: { 'X-Fingerprint': fingerprint },
        }),
        apiClient.get<{ permissions: string[] }>('/roles/my-permissions', {
          headers: { 'X-Fingerprint': fingerprint },
        }),
      ]);
      setUser(userData);
      setPermissions(permissionsData.permissions);
      return true;
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 401) {
        setUser(null);
        setPermissions([]);
        return false;
      }
      throw err;
    }
  }, []);

  const hasPermission = useCallback(
    (permission: Permission) => permissions.includes(permission),
    [permissions],
  );

  const hasAnyPermission = useCallback(
    (perms: Permission[]) => perms.some((p) => permissions.includes(p)),
    [permissions],
  );

  const refreshAuth = useCallback(async () => {
    try {
      const fingerprint = await getFingerprint();
      await apiClient.post<SessionTokens>('/auth/refresh', { fingerprint });
      await fetchUser();
    } catch {
      setUser(null);
    }
  }, [fetchUser]);

  const login = useCallback((tokens: SessionTokens) => {
    // Store tokens if needed (for non-cookie based auth)
    // For cookie-based auth, the server sets the cookie automatically
    void tokens; // Tokens are stored as HTTP-only cookies by the server
    fetchUser().then(() => {
      router.push('/');
    });
  }, [fetchUser, router]);

  const logout = useCallback(async () => {
    try {
      const fingerprint = await getFingerprint();
      await apiClient.post('/auth/logout', undefined, {
        headers: {
          'X-Fingerprint': fingerprint,
        },
      });
    } catch {
      // Ignore logout errors
    } finally {
      setUser(null);
      setPermissions([]);
      router.push('/login');
    }
  }, [router]);

  // Initial auth check
  useEffect(() => {
    const initAuth = async () => {
      setIsLoading(true);
      try {
        await fetchUser();
      } catch {
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, [fetchUser]);

  // Proactive token refresh every 12 hours to keep session alive
  useEffect(() => {
    if (!isAuthenticated) return;

    const REFRESH_INTERVAL = 12 * 60 * 60 * 1000; // 12 hours

    const interval = setInterval(async () => {
      try {
        const fingerprint = await getFingerprint();
        await apiClient.post('/auth/refresh', { fingerprint });
      } catch {
        // Silently fail — the 401 interceptor will handle it on next request
      }
    }, REFRESH_INTERVAL);

    return () => clearInterval(interval);
  }, [isAuthenticated]);

  // Route protection
  useEffect(() => {
    if (isLoading) return;

    const isPublicPath = PUBLIC_PATHS.some((path) => pathname.startsWith(path));

    if (!isAuthenticated && !isPublicPath) {
      router.push('/login');
    } else if (isAuthenticated && pathname === '/login') {
      router.push('/');
    }
  }, [isAuthenticated, isLoading, pathname, router]);

  // Don't render children until auth check is complete to prevent flash of content
  const isPublicPath = PUBLIC_PATHS.some((path) => pathname.startsWith(path));
  const shouldShowContent = isLoading
    ? isPublicPath // Only show public pages while loading
    : (isAuthenticated || isPublicPath); // After loading, show based on auth

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        isLoading,
        isAuthenticated,
        hasPermission,
        hasAnyPermission,
        login,
        logout,
        refreshAuth,
      }}
    >
      {shouldShowContent ? (
        children
      ) : (
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
