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
import { getSdks } from "@/firebase";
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
const { auth } = getSdks();
const PUBLIC_PATHS = ["/", "/auth"];
export function useUser(): UserAuthState {
const [user, isUserLoading, userError] = useAuthState(auth);
const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
const [isAdmin, setIsAdmin] = useState(false);
const [isModerator, setIsModerator] = useState(false);
const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
const router = useRouter();
const pathname = usePathname();
// Read custom claims and create a simple user profile.
useEffect(() => {
let cancelled = false;
text
async function hydrateProfile() {
  if (!user) {
    if (!cancelled) {
      setIsAdmin(false);
      setIsModerator(false);
      setUserProfile(null);
      setHasCompletedOnboarding(false);
    }
    return;
  }

  const idTokenResult = await user.getIdTokenResult().catch(() => null);
  const adminClaim = !!idTokenResult?.claims?.admin;
  const moderatorClaim = !!idTokenResult?.claims?.moderator;

  if (cancelled) return;

  setIsAdmin(adminClaim);
  setIsModerator(moderatorClaim);

  // TODO: Replace this mock with a Firestore lookup when the users collection is ready.
  const mockProfile: UserProfile = {
    id: user.uid,
    username: user.displayName || "Anonymous",
    email: user.email || "anonymous@example.com",
    createdAt: user.metadata.creationTime || new Date().toISOString(),
    hasCompletedOnboarding: true,
    roles: {
      admin: adminClaim,
      moderator: moderatorClaim,
    },
  };

  setUserProfile(mockProfile);
  setHasCompletedOnboarding(!!mockProfile.hasCompletedOnboarding);
}

hydrateProfile();

return () => {
  cancelled = true;
};

}, [user]);
// Routing rules based on auth + onboarding.
useEffect(() => {
// Do not redirect while auth state is still loading.
if (isUserLoading) return;
text
const isOnPublicPage = PUBLIC_PATHS.includes(pathname);

// If not logged in and not on a public page, send to /auth.
if (!user && !isOnPublicPage) {
  router.push("/auth");
  return;
}

// If logged in but not onboarded, force onboarding page.
if (user && !hasCompletedOnboarding && pathname !== "/onboarding") {
  router.push("/onboarding");
  return;
}

// If onboarded and user tries to visit onboarding again, send home.
if (user && hasCompletedOnboarding && pathname === "/onboarding") {
  router.push("/");
}

}, [user, isUserLoading, hasCompletedOnboarding, pathname, router]);
return useMemo(
() => ({
user,
isUserLoading,
userError: userError ?? null,
isAdmin,
isModerator,
userProfile,
hasCompletedOnboarding,
}),
[user, isUserLoading, userError, isAdmin, isModerator, userProfile, hasCompletedOnboarding],
);
}
