
// src/firebase/auth/use-user.ts
"use client";
/**
Authentication + profile hook for Chiari Connects.


Responsibilities:
Expose Firebase Auth user + loading/error state.
Read admin/moderator custom claims.
Provide a simple UserProfile shape (currently mock, but isolated behind this hook).
Handle basic routing rules for auth and onboarding.
*/
import { useEffect, useMemo, useState } from "react";
import { useAuthState } from "react-firebase-hooks/auth";
import { useRouter, usePathname } from "next/navigation";
import { initializeFirebase, useDoc, useMemoFirebase } from "@/firebase";
import { doc } from "firebase/firestore";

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

// Use the shared auth instance from the initialized app.
const { auth, firestore } = initializeFirebase();
const PUBLIC_PATHS = ["/auth"];

export function useUser(): UserAuthState {
  const [user, isAuthLoading, userError] = useAuthState(auth);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
  const [isClaimsLoading, setClaimsLoading] = useState(true);

  const router = useRouter();
  const pathname = usePathname();

  const userProfileRef = useMemoFirebase(() => {
    if (!user) return null;
    return doc(firestore, "users", user.uid);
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
    user.getIdTokenResult(true).then((idTokenResult) => { // Force refresh of token
      setIsAdmin(!!idTokenResult.claims.admin);
      setIsModerator(!!idTokenResult.claims.moderator);
      setClaimsLoading(false);
    });
  }, [user]);

  const hasCompletedOnboarding = !!userProfile?.hasCompletedOnboarding;
  const isUserLoading = isAuthLoading || isProfileLoading || (user && isClaimsLoading);

  useEffect(() => {
    // Wait until all loading states are resolved before applying routing rules.
    if (isUserLoading) {
      return;
    }
  
    const isPublicPath = PUBLIC_PATHS.some(path => pathname.startsWith(path));
    const isOnboardingPath = pathname.startsWith('/onboarding');
  
    // Rule 1: If the user is not authenticated, they should only be on public pages.
    // If they are not, redirect them to the authentication page.
    if (!user && !isPublicPath) {
      router.push("/auth");
      return;
    }
  
    // Rule 2: If the user is authenticated, handle onboarding and public page redirects.
    if (user) {
      // The user object exists, but we need to ensure the profile is loaded before checking onboarding status.
      // `isProfileLoading` will be false at this point because of the initial `isUserLoading` check.
      
      // If user has NOT completed onboarding and is not already on the onboarding page, redirect them there.
      if (!hasCompletedOnboarding && !isOnboardingPath) {
        router.push("/onboarding");
        return;
      }
  
      // If user HAS completed onboarding but is on a public page (like /auth) or the onboarding page,
      // redirect them to the main application dashboard.
      if (hasCompletedOnboarding && (isPublicPath || isOnboardingPath)) {
        router.push("/");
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

    