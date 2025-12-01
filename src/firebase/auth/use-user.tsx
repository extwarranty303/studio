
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
import { Loader2 } from 'lucide-react';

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
  
  const isUserLoading = isAuthLoading || (user && (isProfileLoading || isClaimsLoading));

  useEffect(() => {
    // Wait until all user loading is complete before evaluating redirects.
    if (isUserLoading) {
      return;
    }

    const isPublicPath = PUBLIC_PATHS.some(path => pathname.startsWith(path));
    const isOnboardingPath = pathname.startsWith('/onboarding');
    const isAdminPath = pathname.startsWith('/admin');

    // If user is not logged in and not on a public page, redirect to auth.
    if (!user && !isPublicPath) {
      router.push('/auth');
      return;
    }
    
    if (user) {
      // If user is logged in but hasn't onboarded, force them to onboarding.
      if (!hasCompletedOnboarding && !isOnboardingPath) {
        router.push('/onboarding');
        return;
      }
      
      // If user is onboarded but tries to access auth or onboarding, redirect them to the home page.
      if (hasCompletedOnboarding && (isPublicPath || isOnboardingPath)) {
        router.push('/');
        return;
      }

      // If a non-admin tries to access an admin page, redirect them home.
      if (!isAdmin && isAdminPath) {
        router.push('/');
        return;
      }
    }
  }, [user, isUserLoading, hasCompletedOnboarding, isAdmin, pathname, router]);

  const AuthAwareLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    if (isUserLoading) {
        return (
            <div className="flex h-screen w-full items-center justify-center bg-background">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }
    return <>{children}</>;
  };

  return useMemo(
    () => ({
      user,
      isUserLoading,
      userError: userError ?? null,
      isAdmin,
      isModerator,
      userProfile: userProfile ?? null,
      hasCompletedOnboarding,
      AuthAwareLayout
    }),
    [user, isUserLoading, userError, isAdmin, isModerator, userProfile, hasCompletedOnboarding]
  );
}

    