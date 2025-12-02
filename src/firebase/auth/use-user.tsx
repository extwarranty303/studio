'use client';

/**
 * @fileoverview This hook is the central point for managing user authentication state,
 * custom claims (roles), and profile data for the Chiari Connects application.
 *
 * It combines several pieces of asynchronous data into a single, easy-to-use hook:
 * - Firebase Auth state from `react-firebase-hooks/auth`.
 * - Custom claims (like `admin` or `moderator`) from the user's ID token.
 * - User profile data from the `/users/{userId}` document in Firestore.
 *
 * It is also responsible for enforcing all authentication-related page routing rules,
 * such as redirecting unauthenticated users and protecting admin routes.
 */

import { useEffect, useMemo, useState } from 'react';
import { useAuthState } from 'react-firebase-hooks/auth';
import { useRouter, usePathname } from 'next/navigation';
import { doc } from 'firebase/firestore';

import { initializeFirebase } from '@/firebase/index';
import { useDoc } from '@/firebase/firestore/use-doc';
import { useMemoFirebase } from '@/firebase/use-memo-firebase';


/**
 * Defines the complete shape of a user's profile document as stored in Firestore.
 * This interface should be kept in sync with the `User` entity in `backend.json`.
 */
export interface UserProfile {
  id: string;
  username: string;
  email: string;
  createdAt: string;
  hasCompletedOnboarding: boolean;
  points?: number;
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

/**
 * Defines the shape of the object returned by the `useUser` hook.
 * This provides a single, consolidated view of the user's authentication and data state.
 */
export interface UserAuthState {
  user: any | null; // The raw Firebase Auth user object.
  isUserLoading: boolean; // A single flag that is true until auth, claims, and profile are all loaded.
  userError: Error | null; // Any error from the auth state hook.
  isAdmin: boolean; // True if the user has the 'admin' custom claim.
  isModerator: boolean; // True if the user has the 'moderator' custom claim.
  hasCompletedOnboarding: boolean; // True if the user has completed the multi-step onboarding process.
  userProfile: UserProfile | null; // The user's profile data from Firestore.
}

// Initialize Firebase services immediately.
const { auth, firestore } = initializeFirebase();

// Define paths that are publicly accessible without authentication.
const PUBLIC_PATHS = ['/auth'];
const ADMIN_PATHS = ['/admin'];
const ONBOARDING_PATH = '/onboarding';


/**
 * The primary hook for accessing user authentication and profile data.
 * @returns {UserAuthState} The consolidated user state object.
 */
export function useUser(): UserAuthState {
  const [user, isAuthLoading, userError] = useAuthState(auth);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
  const [isClaimsLoading, setClaimsLoading] = useState(true);

  const router = useRouter();
  const pathname = usePathname();

  // Memoize the Firestore document reference for the user's profile.
  const userProfileRef = useMemoFirebase(() => {
    if (!user) return null;
    return doc(firestore, 'users', user.uid);
  }, [user]);

  const { data: userProfile, isLoading: isProfileLoading } = useDoc<UserProfile>(userProfileRef);
  const hasCompletedOnboarding = userProfile?.hasCompletedOnboarding ?? false;
  
  // Effect to fetch and decode custom claims from the user's ID token.
  useEffect(() => {
    if (!user) {
      setClaimsLoading(false);
      setIsAdmin(false);
      setIsModerator(false);
      return;
    }
    
    setClaimsLoading(true);
    // Force a token refresh to ensure we have the latest claims.
    user.getIdTokenResult(true) 
      .then((idTokenResult: { claims: { [x: string]: any; }; }) => {
        setIsAdmin(!!idTokenResult.claims.admin);
        setIsModerator(!!idTokenResult.claims.moderator);
      })
      .catch((error: any) => {
        console.error("Error fetching user claims:", error);
        setIsAdmin(false);
        setIsModerator(false);
      })
      .finally(() => {
        setClaimsLoading(false);
      });
  }, [user]);
  
  // Combine all loading states into a single, convenient flag.
  const isUserLoading = isAuthLoading || (user && (isProfileLoading || isClaimsLoading));

  // Effect for handling all authentication-based routing logic.
  useEffect(() => {
    // Wait until all user loading is complete before evaluating redirects.
    if (isUserLoading) {
      return;
    }

    const isPublicPath = PUBLIC_PATHS.some(path => pathname.startsWith(path));
    const isAdminPath = ADMIN_PATHS.some(path => pathname.startsWith(path));

    // Rule 1: If user is not logged in and not on a public page, redirect to auth.
    if (!user && !isPublicPath) {
      router.push('/auth');
      return;
    }
    
    if (user) {
      // Rule 2: If a logged-in user tries to access an auth page, redirect to home.
      if (isPublicPath) {
        router.push('/');
        return;
      }
      
      // Rule 3: If user has NOT completed onboarding and is NOT on the onboarding page, redirect there.
      if (!hasCompletedOnboarding && pathname !== ONBOARDING_PATH) {
        router.push(ONBOARDING_PATH);
        return;
      }
      
      // Rule 4: If user HAS completed onboarding and IS on the onboarding page, redirect home.
      if (hasCompletedOnboarding && pathname === ONBOARDING_PATH) {
        router.push('/');
        return;
      }

      // Rule 5: If a non-admin tries to access an admin page, redirect home.
      if (isAdminPath && !isAdmin) {
        router.push('/');
        return;
      }
    }
  }, [user, isUserLoading, hasCompletedOnboarding, isAdmin, pathname, router]);


  // Memoize the final returned object to prevent unnecessary re-renders in consuming components.
  return useMemo(
    () => ({
      user,
      isUserLoading,
      userError: userError ?? null,
      isAdmin,
      isModerator,
      hasCompletedOnboarding,
      userProfile: userProfile ?? null,
    }),
    [user, isUserLoading, userError, isAdmin, isModerator, hasCompletedOnboarding, userProfile]
  );
}
