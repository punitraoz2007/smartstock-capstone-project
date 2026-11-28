import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setAuthToken } from '../api/client.ts';
import type { User } from '../types/index.ts';

interface AuthContextValue {
  user: User | null;
  initialized: boolean | null;
  businessName: string;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  setupWorkspace: (payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    businessName: string;
    seedDemoData: boolean;
  }) => Promise<void>;
  registerCustomer: (payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    address: string;
  }) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  refreshStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [initialized, setInitialized] = useState<boolean | null>(null);
  const [businessName, setBusinessName] = useState('SmartStock');
  const [loading, setLoading] = useState(true);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await apiRequest<{
        success: boolean;
        initialized: boolean;
        businessName: string;
      }>('/api/auth/status');
      setInitialized(res.initialized);
      if (res.businessName) setBusinessName(res.businessName);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<{ success: boolean; token: string; user: User }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }
    );
    setAuthToken(res.token);
    setUser(res.user);
  }, []);

  const setupWorkspace = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      phone: string;
      businessName: string;
      seedDemoData: boolean;
    }) => {
      const res = await apiRequest<{ success: boolean; token: string; user: User }>(
        '/api/auth/setup',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      setAuthToken(res.token);
      setUser(res.user);
      setInitialized(true);
      if (payload.businessName) setBusinessName(payload.businessName);
    },
    []
  );

  const registerCustomer = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      phone: string;
      address: string;
    }) => {
      const res = await apiRequest<{ success: boolean; token: string; user: User }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        }
      );
      setAuthToken(res.token);
      setUser(res.user);
    },
    []
  );

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const res = await apiRequest<{ success: boolean; user: User }>('/api/auth/profile');
    setUser(res.user);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        initialized,
        businessName,
        loading,
        login,
        setupWorkspace,
        registerCustomer,
        logout,
        refreshProfile,
        refreshStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
