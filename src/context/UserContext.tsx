'use client';

import type { User } from '@/types/user';
import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { getUserProfileByEmail, clearUserCookie } from '@/actions/authActions';
import { useRouter } from 'next/navigation';

interface UserContextType {
  user: User | null;
  isUserLoading: boolean;
  logoutUserContext: () => void;
  updateCoinsUserContext: (newCoinBalance: number) => void;
  refreshUser: () => void;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

export const UserProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isUserLoading, setIsUserLoading] = useState(true);
  const router = useRouter();

  const fetchUserProfile = useCallback(async (email: string) => {
    const profileResult = await getUserProfileByEmail(email);
    if (profileResult.success && profileResult.data) {
      setUser(profileResult.data);
    } else {
      console.error("Failed to fetch user profile:", profileResult.message);
      setUser(null);
      localStorage.removeItem('userEmail');
    }
    setIsUserLoading(false);
  }, []);

  useEffect(() => {
    const userEmail = localStorage.getItem('userEmail');
    if (userEmail) {
      fetchUserProfile(userEmail);
    } else {
      setIsUserLoading(false);
    }
  }, [fetchUserProfile]);
  
  const logoutUserContext = useCallback(async () => {
    setUser(null);
    localStorage.removeItem('userEmail');
    await clearUserCookie();
    router.push('/');
  }, [router]);

  const updateCoinsUserContext = useCallback((newCoinBalance: number) => {
    setUser(prevUser => prevUser ? { ...prevUser, coins: newCoinBalance } : null);
  }, []);
  
  const refreshUser = useCallback(async () => {
    const userEmail = localStorage.getItem('userEmail');
    if (userEmail) {
      setIsUserLoading(true);
      await fetchUserProfile(userEmail);
      setIsUserLoading(false);
    }
  }, [fetchUserProfile]);

  return (
    <UserContext.Provider value={{ user, isUserLoading, logoutUserContext, updateCoinsUserContext, refreshUser }}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = (): UserContextType => {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};
