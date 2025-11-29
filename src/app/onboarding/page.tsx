
'use client';

import { useState } from 'react';
import { useFirebase, useUser } from '@/firebase';
import { doc, getDoc, runTransaction } from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

export default function OnboardingPage() {
  const { firestore } = useFirebase();
  const { user } = useUser();
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleOnboarding = async () => {
    if (!user || !firestore) {
      toast({ title: 'Error', description: 'User not found.', variant: 'destructive' });
      return;
    }
    
    if (username.length < 3) {
      toast({ title: 'Username too short', description: 'Please choose a username with at least 3 characters.', variant: 'destructive' });
      return;
    }

    setIsLoading(true);
    
    const userRef = doc(firestore, 'users', user.uid);
    const usernameRef = doc(firestore, 'usernames', username.toLowerCase());

    try {
      await runTransaction(firestore, async (transaction) => {
        const usernameDoc = await transaction.get(usernameRef);
        if (usernameDoc.exists()) {
          throw new Error('Username already taken');
        }

        transaction.set(usernameRef, { uid: user.uid });
        transaction.update(userRef, { username: username, hasCompletedOnboarding: true });
      });

      toast({ title: 'Onboarding complete!', description: 'Welcome to Chiari Connects!' });
      router.push('/');

    } catch (error: any) {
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
