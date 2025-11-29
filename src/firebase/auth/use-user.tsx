'use client';

import { useEffect, useMemo, useState } from 'react';
import { useAuthState as useFirebaseAuthState } from 'react-firebase-hooks/auth';
import { useRouter, usePathname } from 'next/navigation';
import { useFirebase, useDoc, useMemoFirebase } from '@/firebase';
import { doc, type DocumentData } from 'firebase/firestore';
import type { User } from 'firebase/auth';

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  createdAt: string;
  points?: number;
  hasCompletedOnboarding?: boolean;
  firstName?: string;
  lastName?: string;
  city?: string;
  state?: string;
  phoneNumber?: string;
  photoURL?: string;
  roles?: {
    admin?: boolean;
    moderator?: boolean;
  };
}

export interface UserAuthState {
  user: User | null;
  isUserLoading: boolean;
  userError: Error | undefined | null;
  isAdmin: boolean;
  isModerator: boolean;
  userProfile: UserProfile | null;
  hasCompletedOnboarding: boolean;
}

export function useUser(): UserAuthState {
  const { auth, firestore } = useFirebase();
  const [user, isFirebaseUserLoading, userError] = useFirebaseAuthState(auth);
  
  const [isUserLoading, setIsUserLoading] = useState(true);

  const userProfileRef = useMemoFirebase(() => {
    if (!user || !firestore) return null;
    return doc(firestore, 'users', user.uid);
  }, [firestore, user]);

  const { data: userProfile, isLoading: isProfileLoading, error: profileError } = useDoc<UserProfile>(userProfileRef as any);

  const [isAdmin, setIsAdmin] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
  const [areClaimsLoading, setAreClaimsLoading] = useState(true);

  const hasCompletedOnboarding = userProfile?.hasCompletedOnboarding ?? false;

  useEffect(() => {
    if (user) {
      setAreClaimsLoading(true);
      user.getIdTokenResult().then((idTokenResult) => {
        setIsAdmin(!!idTokenResult.claims.admin);
        setIsModerator(!!idTokenResult.claims.moderator);
        setAreClaimsLoading(false);
      }).catch(() => {
        setAreClaimsLoading(false);
      });
    } else {
      setAreClaimsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const combinedLoading = isFirebaseUserLoading || (user && (isProfileLoading || areClaimsLoading));
    if (!combinedLoading) {
      setIsUserLoading(false);
    } else {
      setIsUserLoading(true);
    }
  }, [isFirebaseUserLoading, user, isProfileLoading, areClaimsLoading]);

  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isUserLoading) return;

    const isAuthPage = pathname === '/auth';
    const isOnboardingPage = pathname === '/onboarding';

    if (!user && !isAuthPage) {
      router.push('/auth');
      return;
    }
    
    if (user) {
      if (!hasCompletedOnboarding && !isOnboardingPage) {
        router.push('/onboarding');
        return;
      }
      if (hasCompletedOnboarding && (isOnboardingPage || isAuthPage)) {
        router.push('/');
        return;
      }
    }
  }, [user, isUserLoading, hasCompletedOnboarding, pathname, router]);

  return useMemo(() => ({
    user,
    isUserLoading,
    userError: userError || profileError,
    isAdmin,
    isModerator,
    userProfile: userProfile as UserProfile | null,
    hasCompletedOnboarding,
  }), [user, isUserLoading, userError, profileError, isAdmin, isModerator, userProfile, hasCompletedOnboarding]);
}
