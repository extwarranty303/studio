
'use client';

import { useState } from 'react';
import { useFirebase, useUser } from '@/firebase';
import { doc, runTransaction } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

/**
 * @fileoverview This page handles the final step of user registration: choosing a unique username.
 *
 * It is a protected route that new users are automatically redirected to after their
 * first sign-in. It ensures that every user has a unique, public-facing username
 * before they can access the rest of the application.
 *
 * Key Functionality:
 * - **Username Input**: Provides a simple input field for the user to choose a username.
 * - **Uniqueness Check**: Uses a Firestore transaction to atomically check if a username
 *   is already taken and claims it if it's available. This prevents race conditions
 *   where two users might try to claim the same username simultaneously.
 * - **Profile Update**: On successful username claim, it updates the user's profile
 *   document to set `hasCompletedOnboarding` to `true`.
 * - **Redirection**: After successful onboarding, it redirects the user to the main
 *   application dashboard.
 */
export default function OnboardingPage() {
  const { firestore } = useFirebase();
  const { user } = useUser();
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  /**
   * Handles the submission of the chosen username.
   * It performs a Firestore transaction to ensure the username is unique
   * before updating the user's profile.
   */
  const handleOnboarding = async () => {
    // Guard against running the function without a logged-in user.
    if (!user || !firestore) {
      toast({ title: 'Error', description: 'User not found.', variant: 'destructive' });
      return;
    }
    
    // Basic client-side validation for username length.
    if (username.length < 3) {
      toast({ title: 'Username too short', description: 'Please choose a username with at least 3 characters.', variant: 'destructive' });
      return;
    }

    setIsLoading(true);
    
    // Define references to the two documents involved in the transaction.
    const userRef = doc(firestore, 'users', user.uid);
    const usernameRef = doc(firestore, 'usernames', username.toLowerCase());

    try {
      // Run the transaction to ensure atomicity.
      await runTransaction(firestore, async (transaction) => {
        const usernameDoc = await transaction.get(usernameRef);
        // If the username document already exists, the name is taken.
        if (usernameDoc.exists()) {
          throw new Error('Username already taken');
        }

        // If available, claim the username and update the user's profile.
        transaction.set(usernameRef, { uid: user.uid });
        transaction.update(userRef, { username: username, hasCompletedOnboarding: true });
      });

      toast({ title: 'Onboarding complete!', description: 'Welcome to Chiari Connects!' });
      router.push('/');

    } catch (error: any)
{
      console.error('Error completing onboarding: ', error);
      if (error.message === 'Username already taken') {
        toast({ title: 'Username already taken', description: 'Please choose another username.', variant: 'destructive' });
      } else {
        toast({ title: 'Error', description: 'Could not complete onboarding.', variant: 'destructive' });
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-background">
      <Card className="w-full max-w-md mx-4">
        <CardHeader>
          <CardTitle>Welcome to Chiari Connects!</CardTitle>
          <CardDescription>Please choose a username to complete your profile.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Input
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <Button onClick={handleOnboarding} disabled={isLoading || !username}>
            {isLoading ? <Loader2 className="animate-spin" /> : 'Complete Profile'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
