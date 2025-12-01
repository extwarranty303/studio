
'use client';

import { useFirebase } from '@/firebase';
import { GoogleAuthProvider, signInWithPopup, getAdditionalUserInfo } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { Icons } from '@/components/app/icons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';

/**
 * @fileoverview This is the authentication page for Chiari Connects.
 * It provides the primary sign-in interface for users.
 *
 * Currently, it only supports sign-in via Google's OAuth provider.
 * Upon successful authentication, it redirects the user to the application's
 * main page or to the onboarding page if it's their first time.
 *
 * It also handles potential errors during the sign-in process, displaying
 * them to the user via a toast notification.
 */

export default function AuthPage() {
  const { auth } = useFirebase();
  const router = useRouter();

  /**
   * Handles the Google Sign-In process.
   * This function initiates the Firebase popup-based sign-in flow.
   * On success, it shows a toast and navigates to the home page.
   * On failure, it logs the error and displays a descriptive toast to the user.
   */
  const handleGoogleSignIn = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      toast({ title: 'Signed in successfully!', description: 'Redirecting you to the app...' });
      router.push('/');
    } catch (error: any) {
      console.error('Error signing in with Google: ', error);
      // We are now going to show the user the REAL error message.
      // This is helpful for debugging issues like account-exists-with-different-credential
      const description = error.message || 'There was a problem with your sign-in request.';
      toast({
        title: 'Uh oh! Something went wrong.',
        description: `Error: ${description}`,
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <Card className="w-full max-w-md mx-4">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold tracking-tight">Welcome to Chiari Connects</CardTitle>
          <CardDescription>Sign in to your account to continue</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {/* The primary sign-in button for Google authentication. */}
          <Button onClick={handleGoogleSignIn} className="w-full">
            <Icons.google className="mr-2 h-5 w-5" />
            Sign In with Google
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
