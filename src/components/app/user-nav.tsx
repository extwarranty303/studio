
'use client';

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useFirebase, useUser, useDoc, useMemoFirebase } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import { signOut } from 'firebase/auth';
import { doc } from 'firebase/firestore';
import { Loader2, Activity, MessageSquare, Home, LogOut, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

/**
 * @fileoverview UserNav component displays the user's avatar and a dropdown menu
 * for user-related actions like navigation and signing out.
 *
 * It fetches the user's profile from Firestore to display their username and correctly
 * determines the avatar fallback initial. It also handles loading states gracefully.
 */

// Defines the shape of the user profile data needed by this component.
interface UserProfile {
  username: string;
}

/**
 * The main UserNav component. It handles different UI states based on
 * the user's authentication status (loading, authenticated, or not authenticated).
 *
 * @returns {React.ReactElement | null} A user navigation component or null if no user is logged in.
 */
export function UserNav() {
  const { firestore, auth } = useFirebase();
  const { user, isUserLoading } = useUser();
  const router = useRouter();
  const { toast } = useToast();

  // Memoized document reference to the user's profile in Firestore.
  const userProfileRef = useMemoFirebase(() => {
    if (!user || !firestore) return null;
    return doc(firestore, 'users', user.uid);
  }, [firestore, user]);

  const { data: userProfile, isLoading: isProfileLoading } = useDoc<UserProfile>(userProfileRef);
  
  /**
   * Handles the sign-out process, including showing feedback to the user.
   */
  const handleSignOut = async () => {
    try {
      await signOut(auth);
      toast({
        title: 'Signed Out',
        description: 'You have been successfully signed out.',
      });
      // Force a redirect to the auth page after signing out.
      router.push('/auth');
    } catch (error) {
      console.error('Error signing out:', error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Could not sign you out. Please try again.',
      });
    }
  };

  // Display a loader while authentication or profile data is being fetched.
  if (isUserLoading || (user && isProfileLoading)) {
    return <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />;
  }
  
  // Do not render anything if the user is not authenticated.
  if (!user) {
    return null;
  }

  // Determine the fallback initial for the avatar, ensuring there's always a valid character.
  const userInitial = userProfile?.username 
    ? userProfile.username.charAt(0).toUpperCase() 
    : (user.email ? user.email.charAt(0).toUpperCase() : '?');

  // Render the user avatar and dropdown menu for an authenticated user.
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="relative h-8 w-8 rounded-full">
          <Avatar className="h-9 w-9">
            <AvatarImage src={user.photoURL ?? ''} alt={userProfile?.username ?? 'User avatar'} />
            <AvatarFallback>{userInitial}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end" forceMount>
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">
              {userProfile?.username ?? 'User'}
            </p>
            <p className="text-xs leading-none text-muted-foreground">
              {user.email}
            </p>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
           <DropdownMenuItem asChild>
            <Link href="/">
              <Home className="mr-2 h-4 w-4" />
              <span>Home</span>
            </Link>
          </DropdownMenuItem>
          {userProfile?.username && (
             <DropdownMenuItem asChild>
              <Link href={`/profile/${userProfile.username}`}>
                <User className="mr-2 h-4 w-4" />
                <span>My Profile</span>
              </Link>
            </DropdownMenuItem>
          )}
           <DropdownMenuItem asChild>
             <Link href="/discussions">
                <MessageSquare className="mr-2 h-4 w-4" />
                <span>Community</span>
             </Link>
          </DropdownMenuItem>
          <DropdownMenuItem asChild>
             <Link href="/symptom-tracker">
                <Activity className="mr-2 h-4 w-4" />
                <span>Symptom Tracker</span>
             </Link>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer">
          <LogOut className="mr-2 h-4 w-4" />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
