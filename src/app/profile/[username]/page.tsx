
'use client';

import { useParams } from 'next/navigation';
import {
  collection,
  query,
  where,
  limit,
  orderBy,
  doc,
  getDoc,
} from 'firebase/firestore';
import { format, formatDistanceToNow } from 'date-fns';
import {
  Loader2,
  MapPin,
  CalendarDays,
  Award,
  HeartPulse,
  Bookmark,
  MessageSquare,
  AlertTriangle,
  User,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { type UserProfile } from '@/firebase/auth/use-user';
import { AppHeader } from '@/components/app/header';
import { Footer } from '@/components/app/footer';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

/**
 * @fileoverview This page displays a user's public profile.
 *
 * It fetches the user's data from the `users` collection based on the username in the URL.
 * It then fetches related data like their posts, bookmarks, and symptom counts to display a
 * comprehensive overview of their activity and stats. It now correctly enriches bookmarked
 * posts with their full details instead of just showing an ID.
 */

// Define types for the data we'll be fetching and displaying
interface DiscussionPost {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  category: string;
  username: string;
}

// The raw bookmark document from the user's subcollection.
interface BasicBookmarkDoc {
    id: string; // This is the postId
    createdAt: string;
}

// The "enriched" bookmark, combining the bookmark with post details.
interface EnrichedBookmarkDoc {
  id: string; // This will be the postId
  title: string;
  category: string;
  username: string; // The username of the original post's author
  createdAt: string; // The date the bookmark was created
}

/**
 * A small, reusable component to display a single statistic in a card.
 */
const StatCard = ({ icon: Icon, title, value, isLoading }: { icon: React.ElementType, title: string, value: number | string, isLoading: boolean }) => (
  <Card className="glassmorphism flex-1">
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <CardTitle className="text-sm font-medium">{title}</CardTitle>
      <Icon className="h-4 w-4 text-muted-foreground" />
    </CardHeader>
    <CardContent>
      {isLoading ? (
        <Loader2 className="h-6 w-6 animate-spin" />
      ) : (
        <div className="text-2xl font-bold">{value}</div>
      )}
    </CardContent>
  </Card>
);


/**
 * The main component for the user profile page.
 */
export default function ProfilePage() {
  const { firestore } = useFirebase();
  const params = useParams();
  const username = params.username as string;

  // --- Data Fetching Pipeline ---

  // 1. Find the user's profile document by their unique username.
  const userQuery = useMemoFirebase(() => {
    if (!firestore || !username) return null;
    return query(
      collection(firestore, 'users'),
      where('username', '==', username),
      limit(1)
    );
  }, [firestore, username]);

  const { data: users, isLoading: isLoadingUser } = useCollection<UserProfile>(userQuery);
  const userProfile = users?.[0];
  const userId = userProfile?.id;

  // 2. Fetch the user's 5 most recent discussion posts.
  const postsQuery = useMemoFirebase(() => {
    if (!firestore || !userId) return null;
    return query(
      collection(firestore, 'discussions'),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(5)
    );
  }, [firestore, userId]);
  const { data: userPosts, isLoading: isLoadingPosts } = useCollection<DiscussionPost>(postsQuery);

  // 3. Fetch the IDs of the user's 5 most recent bookmarks.
  const bookmarksQuery = useMemoFirebase(() => {
    if (!firestore || !userId) return null;
    return query(
      collection(firestore, 'users', userId, 'bookmarks'),
      orderBy('createdAt', 'desc'),
      limit(5)
    );
  }, [firestore, userId]);
  const { data: userBookmarks, isLoading: isLoadingBookmarks } = useCollection<BasicBookmarkDoc>(bookmarksQuery);

  // 4. Enrich the fetched bookmarks with their full post details.
  const [enrichedBookmarks, setEnrichedBookmarks] = useState<EnrichedBookmarkDoc[]>([]);
  const [isLoadingEnrichedBookmarks, setIsLoadingEnrichedBookmarks] = useState(false);
  
  useEffect(() => {
      // This effect runs whenever the raw bookmark IDs are loaded.
      if (!userBookmarks || !firestore) return;

      const fetchBookmarkDetails = async () => {
          setIsLoadingEnrichedBookmarks(true);
          // Create an array of promises, one for each bookmark, to fetch the corresponding post.
          const promises = userBookmarks.map(async (bookmark) => {
              const postRef = doc(firestore, 'discussions', bookmark.id);
              const postSnap = await getDoc(postRef);
              if (postSnap.exists()) {
                  const postData = postSnap.data() as DiscussionPost;
                  // Combine data from the post and the bookmark into a single "enriched" object.
                  return {
                      id: postSnap.id,
                      title: postData.title,
                      category: postData.category,
                      username: postData.username,
                      createdAt: bookmark.createdAt, // Use the bookmark's creation date.
                  };
              }
              return null;
          });

          const results = await Promise.all(promises);
          // Filter out any null results (e.g., if a bookmarked post was deleted).
          setEnrichedBookmarks(results.filter((b): b is EnrichedBookmarkDoc => b !== null));
          setIsLoadingEnrichedBookmarks(false);
      };

      fetchBookmarkDetails();
  }, [userBookmarks, firestore]);

  // 5. Fetch the user's total symptom count.
  const symptomsQuery = useMemoFirebase(() => {
    if (!firestore || !userId) return null;
    return collection(firestore, 'users', userId, 'symptoms');
  }, [firestore, userId]);
  const { data: userSymptoms, isLoading: isLoadingSymptoms } = useCollection(symptomsQuery);


  // A single loading flag to simplify UI checks.
  const isLoading = isLoadingUser || isLoadingPosts || isLoadingBookmarks || isLoadingSymptoms || isLoadingEnrichedBookmarks;

  // If loading and no user found yet, show a full page loader.
  if (isLoadingUser && !userProfile) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // If loading finished and still no user, show a "not found" message.
  if (!isLoadingUser && !userProfile) {
    return (
      <div className="flex flex-col min-h-screen bg-background text-foreground">
        <AppHeader onUploadClick={() => {}} onDownloadClick={() => {}} showActions={false} />
        <main className="flex-1 flex items-center justify-center p-4">
          <Alert variant="destructive" className="max-w-md">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>User Not Found</AlertTitle>
            <AlertDescription>
              The profile for "{username}" could not be found. Please check the username and try again.
            </AlertDescription>
          </Alert>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground font-body">
      <AppHeader onUploadClick={() => {}} onDownloadClick={() => {}} showActions={false} />
      <main className="flex-1 p-4 md:p-6">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* User Info Header */}
          <Card className="glassmorphism">
            <CardContent className="pt-6">
              <div className="flex flex-col items-center text-center sm:flex-row sm:text-left sm:items-start gap-6">
                <Avatar className="h-24 w-24 border-2 border-primary">
                  <AvatarImage src={userProfile.photoURL} alt={userProfile.username} />
                  <AvatarFallback className="text-3xl">
                    {userProfile.username ? userProfile.username.charAt(0).toUpperCase() : <User />}
                  </AvatarFallback>
                </Avatar>
                <div className="space-y-1.5 flex-1">
                  <h1 className="text-2xl font-bold">{userProfile.username}</h1>
                  <div className="flex flex-wrap justify-center sm:justify-start items-center gap-x-4 gap-y-1 text-muted-foreground text-sm">
                    {userProfile.city && userProfile.state && (
                      <div className="flex items-center gap-1">
                        <MapPin className="h-4 w-4" />
                        <span>{userProfile.city}, {userProfile.state}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1">
                      <CalendarDays className="h-4 w-4" />
                      <span>Joined {userProfile.createdAt ? format(new Date(userProfile.createdAt), 'MMMM yyyy') : 'recently'}</span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Stats Dashboard */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard icon={Award} title="Community Points" value={userProfile.points ?? 0} isLoading={isLoadingUser} />
              <StatCard icon={MessageSquare} title="Discussion Posts" value={userPosts?.length ?? 0} isLoading={isLoadingPosts} />
              <StatCard icon={HeartPulse} title="Symptoms Logged" value={userSymptoms?.length ?? 0} isLoading={isLoadingSymptoms} />
              <StatCard icon={Bookmark} title="Bookmarked Posts" value={userBookmarks?.length ?? 0} isLoading={isLoadingBookmarks} />
          </div>

          {/* Community Engagement Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <Card className="glassmorphism">
              <CardHeader>
                <CardTitle>Recent Posts</CardTitle>
                <CardDescription>Latest discussions started by {userProfile.username}.</CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-80">
                  {isLoadingPosts ? (
                     <div className="space-y-4">
                        {[...Array(3)].map((_, i) => <div key={i} className="h-16 rounded-md bg-muted/50 animate-pulse" />)}
                     </div>
                  ) : userPosts && userPosts.length > 0 ? (
                    <div className="space-y-3">
                      {userPosts.map(post => (
                        <Link key={post.id} href={`/discussions/post/${post.id}`}>
                          <div className="p-3 hover:bg-accent/50 rounded-md transition-colors border">
                            <p className="font-semibold text-primary truncate">{post.title}</p>
                            <div className="flex justify-between items-center text-xs text-muted-foreground mt-1">
                                <Badge variant="secondary" className="capitalize">{post.category.replace(/-/g, ' ')}</Badge>
                                <span>{formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}</span>
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
                      No posts yet.
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>

            <Card className="glassmorphism">
              <CardHeader>
                <CardTitle>Recent Bookmarks</CardTitle>
                <CardDescription>Posts {userProfile.username} saved for later.</CardDescription>
              </CardHeader>
              <CardContent>
                 <ScrollArea className="h-80">
                  {isLoadingEnrichedBookmarks ? (
                     <div className="space-y-4">
                        {[...Array(3)].map((_, i) => <div key={i} className="h-16 rounded-md bg-muted/50 animate-pulse" />)}
                     </div>
                  ) : enrichedBookmarks && enrichedBookmarks.length > 0 ? (
                    <div className="space-y-3">
                      {enrichedBookmarks.map(bookmark => (
                        <Link key={bookmark.id} href={`/discussions/post/${bookmark.id}`}>
                           <div className="p-3 hover:bg-accent/50 rounded-md transition-colors border">
                            <p className="font-semibold text-primary truncate">{bookmark.title}</p>
                            <div className="flex justify-between items-center text-xs text-muted-foreground mt-1">
                                <Badge variant="secondary" className="capitalize">{bookmark.category.replace(/-/g, ' ')}</Badge>
                                <span>{formatDistanceToNow(new Date(bookmark.createdAt), { addSuffix: true })}</span>
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
                      No bookmarks yet.
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

    