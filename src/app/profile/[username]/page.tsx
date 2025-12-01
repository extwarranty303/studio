
'use client';

import { useParams } from 'next/navigation';
import {
  collection,
  query,
  where,
  limit,
  orderBy,
  doc,
  getCountFromServer,
} from 'firebase/firestore';
import { useFirebase, useCollection, useMemoFirebase, useDoc } from '@/firebase';
import { Loader2, AlertTriangle, User, Calendar, Award, MessageSquare, Bookmark, MapPin } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import Link from 'next/link';
import { useEffect, useState } from 'react';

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

interface BookmarkDoc {
    id: string;
    postId: string;
    createdAt: string;
}

// A helper component to fetch and display the title of a bookmarked post.
function BookmarkedPost({ bookmark }: { bookmark: BookmarkDoc }) {
    const { firestore } = useFirebase();
    const postRef = useMemoFirebase(() => {
        if (!firestore) return null;
        return doc(firestore, 'discussions', bookmark.postId);
    }, [firestore, bookmark.postId]);

    const { data: postData, isLoading } = useDoc<DiscussionPost>(postRef);
    
    if (isLoading || !postData) {
        return (
            <div className="text-sm p-3 hover:bg-accent/50 rounded-md transition-colors animate-pulse">
                <div className="h-4 bg-muted rounded w-3/4"></div>
                <div className="h-3 bg-muted rounded w-1/2 mt-2"></div>
            </div>
        );
    }
    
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
  
  const [counts, setCounts] = useState({ posts: 0, symptoms: 0, bookmarks: 0 });
  const [isLoadingCounts, setIsLoadingCounts] = useState(true);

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

  // Fetch aggregate counts for posts, symptoms, and bookmarks
  useEffect(() => {
    if (!userProfile || !firestore) return;

    const fetchCounts = async () => {
      setIsLoadingCounts(true);
      try {
        const postsQuery = query(collection(firestore, 'discussions'), where('userId', '==', userProfile.id));
        const symptomsQuery = collection(firestore, 'users', userProfile.id, 'symptoms');
        const bookmarksQuery = collection(firestore, 'users', userProfile.id, 'bookmarks');
        
        const [postsSnapshot, symptomsSnapshot, bookmarksSnapshot] = await Promise.all([
          getCountFromServer(postsQuery),
          getCountFromServer(symptomsQuery),
          getCountFromServer(bookmarksQuery),
        ]);
        
        setCounts({
          posts: postsSnapshot.data().count,
          symptoms: symptomsSnapshot.data().count,
          bookmarks: bookmarksSnapshot.data().count,
        });

      } catch (error) {
        console.error("Error fetching counts:", error);
      } finally {
        setIsLoadingCounts(false);
      }
    };

    fetchCounts();
  }, [userProfile, firestore]);

  // Query for the user's recent posts (limited to 5)
  const recentPostsQuery = useMemoFirebase(() => {
    if (!firestore || !userProfile) return null;
    return query(
      collection(firestore, 'discussions'),
      where('userId', '==', userProfile.id),
      orderBy('createdAt', 'desc'),
      limit(5)
    );
  }, [firestore, userProfile]);

  const { data: recentPosts, isLoading: isLoadingRecentPosts } = useCollection<DiscussionPost>(recentPostsQuery);

  // Query for the user's recent bookmarks (limited to 5)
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
  const fullName = userProfile.firstName && userProfile.lastName ? `${userProfile.firstName} ${userProfile.lastName}` : null;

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
                     {fullName && <p className="text-lg text-muted-foreground">{fullName}</p>}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-sm text-muted-foreground">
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

            {/* Gamification and Stats Dashboard */}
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
                        <div className="text-2xl font-bold">{isLoadingCounts ? <Loader2 className="animate-spin h-6 w-6"/> : counts.posts}</div>
                    </CardContent>
                </Card>
                 <Card className="glassmorphism">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Symptoms Logged</CardTitle>
                        <Award className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{isLoadingCounts ? <Loader2 className="animate-spin h-6 w-6"/> : counts.symptoms}</div>
                    </CardContent>
                </Card>
                 <Card className="glassmorphism">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Bookmarked Posts</CardTitle>
                        <Bookmark className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{isLoadingCounts ? <Loader2 className="animate-spin h-6 w-6"/> : counts.bookmarks}</div>
                    </CardContent>
                </Card>
            </div>

            {/* Community Post Dashboard */}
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
