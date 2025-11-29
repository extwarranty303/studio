'use client';

import { useState } from 'react';
import { useFirebase, useUser } from '@/firebase';
import { doc, updateDoc, getDoc } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';

export default function OnboardingPage() {
  const { auth, firestore } = useFirebase();
  const { user } = useUser();
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleOnboarding = async () => {
    setIsLoading(true);
    if (!user || !firestore) {
      toast({ title: 'Error', description: 'User not found.', variant: 'destructive' });
      setIsLoading(false);
      return;
    }

    // Check if username is already taken
    const usernameDoc = await getDoc(doc(firestore, 'usernames', username));
    if (usernameDoc.exists()) {
      toast({ title: 'Username already taken', description: 'Please choose another username.', variant: 'destructive' });
      setIsLoading(false);
      return;
    }

    const userRef = doc(firestore, 'users', user.uid);
    const usernameRef = doc(firestore, 'usernames', username);

    try {
      await updateDoc(userRef, { username, hasCompletedOnboarding: true });
      await updateDoc(usernameRef, { uid: user.uid });
      toast({ title: 'Onboarding complete!', description: 'Welcome to Chiari Connects!' });
      router.push('/');
    } catch (error) {
      console.error('Error completing onboarding: ', error);
      toast({ title: 'Error', description: 'Could not complete onboarding.', variant: 'destructive' });
    }
    setIsLoading(false);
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
            {isLoading ? 'Saving...' : 'Complete Profile'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
