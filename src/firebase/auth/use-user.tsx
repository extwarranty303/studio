
'use client';
/**
 * @fileoverview Authentication and profile hook for Chiari Connects.
 * 
 * Responsibilities:
 * - Expose Firebase Auth user and loading/error states.
 * - Read and expose admin/moderator custom claims from the ID token.
 * - Provide a structured `UserProfile` object from Firestore.
 * - Manage and enforce routing rules for authentication and user onboarding.
 */

import { useEffect, useMemo, useState } from 'react';
import { useAuthState } from 'react-firebase-hooks/auth';
import { useRouter, usePathname } from 'next/navigation';
import { doc } from 'firebase/firestore';

import { initializeFirebase, useDoc, useMemoFirebase } from '@/firebase';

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
  user: any | null;
  isUserLoading: boolean;
  userError: Error | null;
  isAdmin: boolean;
  isModerator: boolean;
  userProfile: UserProfile | null;
  hasCompletedOnboarding: boolean;
}

const { auth, firestore } = initializeFirebase();
const PUBLIC_PATHS = ['/auth'];

export function useUser(): UserAuthState {
  const [user, isAuthLoading, userError] = useAuthState(auth);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
  const [isClaimsLoading, setClaimsLoading] = useState(true);

  const router = useRouter();
  const pathname = usePathname();

  const userProfileRef = useMemoFirebase(() => {
    if (!user) return null;
    return doc(firestore, 'users', user.uid);
  }, [user]);

  const { data: userProfile, isLoading: isProfileLoading } = useDoc<UserProfile>(userProfileRef);
  
  useEffect(() => {
    if (!user) {
      setClaimsLoading(false);
      setIsAdmin(false);
      setIsModerator(false);
      return;
    }
    
    // This effect specifically handles loading custom claims from the user's ID token.
    setClaimsLoading(true);
    user.getIdTokenResult(true) // Force refresh of the token to get the latest claims.
      .then((idTokenResult) => {
        setIsAdmin(!!idTokenResult.claims.admin);
        setIsModerator(!!idTokenResult.claims.moderator);
      })
      .catch((error) => {
        console.error("Error fetching user claims:", error);
        setIsAdmin(false);
        setIsModerator(false);
      })
      .finally(() => {
        setClaimsLoading(false);
      });
  }, [user]);

  const hasCompletedOnboarding = !!userProfile?.hasCompletedOnboarding;
  
  // The definitive loading state. The user is only considered "loaded" when we have both
  // their auth state, their profile data, and their custom claims.
  const isUserLoading = isAuthLoading || (user && isProfileLoading) || (user && isClaimsLoading);

  useEffect(() => {
    // Wait until all loading is complete before enforcing any routing rules.
    if (isUserLoading) {
      return;
    }

    const isPublicPath = PUBLIC_PATHS.some(path => pathname.startsWith(path));
    const isOnboardingPath = pathname.startsWith('/onboarding');

    // If no user is logged in, they must be on a public path. If not, redirect to auth.
    if (!user && !isPublicPath) {
      router.push('/auth');
      return;
    }

    if (user) {
      // If the user has not completed onboarding, they must be on the onboarding page.
      if (!hasCompletedOnboarding && !isOnboardingPath) {
        router.push('/onboarding');
        return;
      }
      
      // If the user has completed onboarding but is on a public path (like /auth) or the onboarding page,
      // redirect them to the main dashboard.
      if (hasCompletedOnboarding && (isPublicPath || isOnboardingPath)) {
        router.push('/');
        return;
      }
    }
  }, [user, isUserLoading, hasCompletedOnboarding, pathname, router]);

  return useMemo(
    () => ({
      user,
      isUserLoading,
      userError: userError ?? null,
      isAdmin,
      isModerator,
      userProfile: userProfile ?? null,
      hasCompletedOnboarding,
    }),
    [user, isUserLoading, userError, isAdmin, isModerator, userProfile, hasCompletedOnboarding]
  );
}
