'use client';

import { useFirebase } from '@/firebase';
import { GoogleAuthProvider, signInWithPopup, getAdditionalUserInfo } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { Icons } from '@/components/app/icons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { getFunctions, httpsCallable } from 'firebase/functions';

/**
 * @fileoverview This is the authentication page for Chiari Connects.
 * It provides the primary sign-in interface for users.
 *
 * It supports sign-in via Google and now explicitly calls a backend function
 * to create the user profile if it's a new user, which resolves CORS issues in
 * cloud development environments.
 */

export default function AuthPage() {
  const { auth, app } = useFirebase();
  const router = useRouter();

  /**
   * Handles the Google Sign-In process.
   * This function initiates the Firebase popup-based sign-in flow.
   * On success, it checks if the user is new. If so, it calls the `createUserProfile`
   * Cloud Function to handle profile creation, then redirects.
   */
  const handleGoogleSignIn = async () => {
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      const additionalUserInfo = getAdditionalUserInfo(result);
      
      // If it's a new user, call the backend function to create their profile.
      // This solves the CORS issue by having the server handle the creation.
      if (additionalUserInfo?.isNewUser) {
        const createUserProfile = httpsCallable(getFunctions(app), 'createUserProfile');
        await createUserProfile({ user: result.user.toJSON() });
      }

      toast({ title: 'Signed in successfully!', description: 'Redirecting you to the app...' });
      router.push('/');

    } catch (error: any) {
      console.error('Error signing in with Google: ', error);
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
      <Card className="w-full max-w-md mx-4 glassmorphism">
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
