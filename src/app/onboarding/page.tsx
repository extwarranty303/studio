'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

/**
 * @fileoverview This page is a placeholder that immediately redirects users.
 * 
 * The multi-step onboarding workflow has been removed from the application. If a user
 * ever lands on this page, this component will immediately redirect them to the homepage
 * to prevent them from getting stuck on a dead page.
 */
export default function OnboardingPage() {
  const router = useRouter();

  useEffect(() => {
    // Immediately redirect to the homepage.
    router.push('/');
  }, [router]);

  // Render a loader as a fallback while the redirect is happening.
  return (
    <div className="flex h-screen w-full items-center justify-center bg-background">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}
