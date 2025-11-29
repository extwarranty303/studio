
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
    
    setClaimsLoading(true);
    user.getIdTokenResult(true) 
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
  
  // The user is considered "loading" if any of the critical async operations are in progress.
  const isUserLoading = isAuthLoading || (user && isProfileLoading) || (user && isClaimsLoading);

  useEffect(() => {
    // Do not perform any redirects while data is still loading.
    if (isUserLoading) {
      return;
    }

    const isPublicPath = PUBLIC_PATHS.some(path => pathname.startsWith(path));
    const isOnboardingPath = pathname.startsWith('/onboarding');
    const isAdminPath = pathname.startsWith('/admin');

    // If no user is logged in, and we are on a protected page, redirect to auth.
    if (!user && !isPublicPath) {
      router.push('/auth');
      return;
    }
    
    // If a user is logged in, enforce onboarding and other routing rules.
    if (user) {
      // If user hasn't completed onboarding, and they are not on the onboarding page, force them there.
      if (!hasCompletedOnboarding && !isOnboardingPath) {
        router.push('/onboarding');
        return;
      }
      
      // If user HAS completed onboarding but is trying to access auth or onboarding pages, redirect them to home.
      if (hasCompletedOnboarding && (isPublicPath || isOnboardingPath)) {
        router.push('/');
        return;
      }

      // If user is NOT an admin and tries to access the admin page, redirect home.
      if (!isAdmin && isAdminPath) {
        router.push('/');
        return;
      }
    }
  }, [user, isUserLoading, hasCompletedOnboarding, isAdmin, pathname, router]);

  // Memoize the final return object to prevent unnecessary re-renders in consuming components.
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
