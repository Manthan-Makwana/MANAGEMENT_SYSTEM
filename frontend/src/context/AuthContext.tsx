import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '@/services/api';
import { setAccessToken, setOnUnauthorized } from '@/services/apiClient';
import type { PermissionKey, User } from '@/types';

interface AuthContextValue {
  user: User | null;
  permissions: PermissionKey[];
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasPermission: (permission: PermissionKey) => boolean;
  hasAnyPermission: (perms: PermissionKey[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<PermissionKey[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const clearAuth = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setPermissions([]);
  }, []);

  const hydrateSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const refreshRes = await authApi.refresh();
      if (refreshRes.data?.accessToken) {
        setAccessToken(refreshRes.data.accessToken);
        const meRes = await authApi.me();
        setUser(meRes.data.user);
        setPermissions(meRes.data.permissions || []);
      } else {
        clearAuth();
      }
    } catch {
      clearAuth();
    } finally {
      setIsLoading(false);
    }
  }, [clearAuth]);

  useEffect(() => {
    setOnUnauthorized(clearAuth);
    void hydrateSession();
    return () => setOnUnauthorized(null);
  }, [clearAuth, hydrateSession]);

  const login = async (identifier: string, password: string) => {
    const res = await authApi.login(identifier, password);
    setAccessToken(res.data.accessToken);
    setUser(res.data.user);
    setPermissions(res.data.permissions || []);
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Clear local memory state regardless of network failure
    } finally {
      clearAuth();
    }
  };

  const refreshUser = async () => {
    const meRes = await authApi.me();
    setUser(meRes.data.user);
    setPermissions(meRes.data.permissions || []);
  };

  const hasPermission = useCallback(
    (permission: PermissionKey) => permissions.includes(permission),
    [permissions],
  );

  const hasAnyPermission = useCallback(
    (perms: PermissionKey[]) => perms.some((p) => permissions.includes(p)),
    [permissions],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        logout,
        refreshUser,
        hasPermission,
        hasAnyPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
