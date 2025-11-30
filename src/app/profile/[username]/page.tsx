
'use client';

import { useParams } from 'next/navigation';
import {
  collection,
  query,
  where,
  limit,
  orderBy,
} from 'firebase/firestore';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { Loader2, AlertTriangle, User, Calendar, Award, MessageSquare, Bookmark, MapPin, Smile, BookUser, Activity } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import Link from 'next/link';

import { AppHeader } from '@/components/app/header';
import { Footer } from '@/components/app/footer';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

// Type definitions
interface UserProfile {
  id: string;
  username: string;
  email: string;
  photoURL?: string;
  createdAt: string;
  points?: number;
  firstName?: string;
  lastName?: string;
  city?: string;
  state?: string;
}

interface DiscussionPost {
  id: string;
  title: string;
  category: string;
  createdAt: string;
}

interface SymptomDoc {
    id: string;
}

interface BookmarkDoc {
    id: string;
    postId: string;
    createdAt: string;
}

// Fetch the post details for a given bookmark
function BookmarkedPost({ bookmark }: { bookmark: BookmarkDoc }) {
    const { firestore } = useFirebase();
    const postRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return collection(firestore, 'discussions');
    }, [firestore]);

    const postQuery = useMemoFirebase(() => {
        if (!postRef) return null;
        return query(postRef, where('__name__', '==', bookmark.postId), limit(1));
    }, [postRef, bookmark.postId]);

    const { data: post, isLoading } = useCollection<DiscussionPost>(postQuery);
    
    if (isLoading || !post || post.length === 0) {
        return (
            <div className="text-sm p-3 hover:bg-accent/50 rounded-md transition-colors">
                Loading bookmark...
            </div>
        );
    }
    
    const postData = post[0];

    return (
        <Link href={`/discussions/post/${postData.id}`}>
            <div className="p-3 hover:bg-accent/50 rounded-md transition-colors">
                <p className="font-semibold text-primary truncate">{postData.title}</p>
                <p className="text-xs text-muted-foreground">
                    Bookmarked {formatDistanceToNow(new Date(bookmark.createdAt), { addSuffix: true })}
                </p>
            </div>
        </Link>
    )
}


export default function ProfilePage() {
  const { firestore } = useFirebase();
  const params = useParams();
  const username = params.username as string;

  // Query for the user profile based on username
  const usersCollectionRef = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'users');
  }, [firestore]);

  const userQuery = useMemoFirebase(() => {
    if (!usersCollectionRef || !username) return null;
    return query(usersCollectionRef, where('username', '==', username), limit(1));
  }, [usersCollectionRef, username]);

  const { data: userProfiles, isLoading: isLoadingProfile, error: profileError } =
    useCollection<UserProfile>(userQuery);
  
  const userProfile = userProfiles?.[0];

  // Query for all of the user's posts to get a count
  const allPostsQuery = useMemoFirebase(() => {
    if (!firestore || !userProfile) return null;
    return query(
      collection(firestore, 'discussions'),
      where('userId', '==', userProfile.id)
    );
  }, [firestore, userProfile]);

  // Query for the user's recent posts (limited)
  const recentPostsQuery = useMemoFirebase(() => {
    if (!allPostsQuery) return null;
    return query(
      allPostsQuery,
      orderBy('createdAt', 'desc'),
      limit(5)
    );
  }, [allPostsQuery]);

  // Query for all of the user's logged symptoms to get a count
  const allSymptomsQuery = useMemoFirebase(() => {
      if (!firestore || !userProfile) return null;
      return collection(firestore, 'users', userProfile.id, 'symptoms');
  }, [firestore, userProfile]);

  const { data: allPosts, isLoading: isLoadingAllPosts } = useCollection<DiscussionPost>(allPostsQuery);
  const { data: recentPosts, isLoading: isLoadingRecentPosts } = useCollection<DiscussionPost>(recentPostsQuery);
  const { data: allSymptoms, isLoading: isLoadingAllSymptoms } = useCollection<SymptomDoc>(allSymptomsQuery);


  // Query for the user's bookmarks
  const bookmarksQuery = useMemoFirebase(() => {
      if (!firestore || !userProfile) return null;
      return query(
          collection(firestore, 'users', userProfile.id, 'bookmarks'),
          orderBy('createdAt', 'desc'),
          limit(5)
      );
  }, [firestore, userProfile]);

  const { data: bookmarks, isLoading: isLoadingBookmarks } = useCollection<BookmarkDoc>(bookmarksQuery);

  const isLoading = isLoadingProfile || !userProfile;
  
  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (profileError || !userProfile) {
    return (
      <div className="flex flex-col min-h-screen">
          <AppHeader onUploadClick={() => {}} onDownloadClick={() => {}} showActions={false} />
           <main className="flex-1 p-4 md:p-6 flex items-center justify-center">
            <Alert variant="destructive" className="max-w-xl">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>User Not Found</AlertTitle>
              <AlertDescription>
                Could not find a profile for "{username}". Please check the username and try again.
              </AlertDescription>
            </Alert>
          </main>
          <Footer />
      </div>
    );
  }

  const userInitial = userProfile.username ? userProfile.username.charAt(0).toUpperCase() : '?';

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground font-body">
      <AppHeader onUploadClick={() => {}} onDownloadClick={() => {}} showActions={false} />
      <main className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="max-w-7xl mx-auto space-y-8">
            {/* Profile Header */}
            <div className="flex flex-col sm:flex-row items-center gap-6">
                <Avatar className="h-24 w-24 border-4 border-primary">
                    <AvatarImage src={userProfile.photoURL} alt={userProfile.username} />
                    <AvatarFallback className="text-4xl">{userInitial}</AvatarFallback>
                </Avatar>
                <div>
                    <h1 className="text-4xl font-bold tracking-tight">{userProfile.username}</h1>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1">
                            <Smile className="h-4 w-4" />
                            <span>{userProfile.firstName && userProfile.lastName ? `${userProfile.firstName} ${userProfile.lastName}` : 'Name not set'}</span>
                        </div>
                        <div className="flex items-center gap-1">
                            <MapPin className="h-4 w-4" />
                            <span>{userProfile.city && userProfile.state ? `${userProfile.city}, ${userProfile.state}` : 'Location not set'}</span>
                        </div>
                         <div className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" />
                            <span>Joined {format(new Date(userProfile.createdAt), 'MMMM yyyy')}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="glassmorphism">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Community Points</CardTitle>
                        <Award className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{userProfile.points ?? 0}</div>
                    </CardContent>
                </Card>
                 <Card className="glassmorphism">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Discussion Posts</CardTitle>
                        <MessageSquare className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{isLoadingAllPosts ? <Loader2 className="animate-spin h-6 w-6"/> : allPosts?.length ?? 0}</div>
                    </CardContent>
                </Card>
                 <Card className="glassmorphism">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Symptoms Logged</CardTitle>
                        <Activity className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{isLoadingAllSymptoms ? <Loader2 className="animate-spin h-6 w-6"/> : allSymptoms?.length ?? 0}</div>
                    </CardContent>
                </Card>
                 <Card className="glassmorphism">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Bookmarked Posts</CardTitle>
                        <Bookmark className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{isLoadingBookmarks ? <Loader2 className="animate-spin h-6 w-6"/> : bookmarks?.length ?? 0}</div>
                    </CardContent>
                </Card>
            </div>

            {/* Profile Content */}
            <div className="grid lg:grid-cols-2 gap-8">
                 <Card className="glassmorphism">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2"><MessageSquare /> Recent Posts</CardTitle>
                        <CardDescription>The latest discussions started by {userProfile.username}.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        {isLoadingRecentPosts ? (
                             <div className="flex items-center justify-center p-4">
                                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                            </div>
                        ) : recentPosts && recentPosts.length > 0 ? (
                            <div className="space-y-2">
                                {recentPosts.map(post => (
                                    <Link key={post.id} href={`/discussions/post/${post.id}`}>
                                        <div className="p-3 hover:bg-accent/50 rounded-md transition-colors">
                                            <p className="font-semibold text-primary truncate">{post.title}</p>
                                            <p className="text-xs text-muted-foreground">
                                                Posted in <span className="capitalize">{post.category.replace(/-/g, ' ')}</span> • {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}
                                            </p>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        ) : (
                            <div className="text-sm text-center text-muted-foreground py-10">
                                No posts yet.
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card className="glassmorphism">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2"><Bookmark /> Recent Bookmarks</CardTitle>
                         <CardDescription>Discussions {userProfile.username} has recently saved.</CardDescription>
                    </CardHeader>
                    <CardContent>
                         {isLoadingBookmarks ? (
                             <div className="flex items-center justify-center p-4">
                                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                            </div>
                        ) : bookmarks && bookmarks.length > 0 ? (
                            <div className="space-y-2">
                                {bookmarks.map(bookmark => (
                                    <BookmarkedPost key={bookmark.id} bookmark={bookmark} />
                                ))}
                            </div>
                        ) : (
                            <div className="text-sm text-center text-muted-foreground py-10">
                                No bookmarks yet.
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

    