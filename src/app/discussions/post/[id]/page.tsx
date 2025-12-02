
'use client';

import { useEffect, useState, useTransition, useMemo, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { doc, collection, runTransaction, increment, query, orderBy } from 'firebase/firestore';
import { format } from 'date-fns';
import { Loader2, AlertTriangle, ArrowLeft, Bookmark, Flag, Tags, Sparkles, User } from 'lucide-react';
import { useFirebase, useUser, useDoc, useCollection, useMemoFirebase, setDocumentNonBlocking, deleteDocumentNonBlocking, addDocumentNonBlocking } from '@/firebase';
import { AppHeader } from '@/components/app/header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Footer } from '@/components/app/footer';
import Link from 'next/link';
import { summarizeDiscussionThread } from '@/ai/flows/ai-summarize-discussion-thread';
import ReactMarkdown from 'react-markdown';
import { Skeleton } from '@/components/ui/skeleton';
import { ReplyCard, type ReplyData } from './reply-card';


/**
 * @fileoverview This page displays a single, detailed discussion post, its replies, and allows users to interact.
 *
 * It fetches the main post, all associated replies, and provides functionality for bookmarking,
 * reporting, creating new replies, and summarizing the entire conversation with AI. It now uses an
 * optimistic UI pattern for new replies and organizes comments into a nested, threaded view.
 */

// Type definitions for data retrieved from Firestore.
interface DiscussionPost {
  id: string;
  title: string;
  content: string;
  username: string;
  userId: string;
  createdAt: string; 
  category: string;
  tags?: string[];
}

interface BookmarkDoc {
    postId: string;
    userId: string;
    createdAt: string;
}

// Defines a reply that can contain nested children replies.
export interface NestedReplyData extends ReplyData {
    children: NestedReplyData[];
}

// Standard reasons for reporting a post.
const reportReasons = [
    { id: 'spam', label: 'Spam or Misleading' },
    { id: 'harassment', label: 'Harassment or Bullying' },
    { id: 'hate-speech', label: 'Hate Speech or Symbols' },
    { id: 'misinformation', label: 'Harmful Misinformation' },
    { id: 'impersonation', label: 'Impersonation' },
    { id: 'other', label: 'Other (violates community guidelines)' },
];

/**
 * The main component for displaying a single discussion post and its thread.
 */
export default function PostPage() {
  const { firestore } = useFirebase();
  const { user } = useUser();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const { toast } = useToast();
  
  // State for UI interactions
  const [isReporting, setIsReporting] = useState(false);
  const [selectedReason, setSelectedReason] = useState<string | null>(null);
  const [isSummaryPending, startSummaryTransition] = useTransition();
  const [summary, setSummary] = useState('');
  const [showSummaryDialog, setShowSummaryDialog] = useState(false);
  
  // State for optimistic UI: new replies are added here instantly.
  const [optimisticReplies, setOptimisticReplies] = useState<ReplyData[]>([]);

  // Mark the post as read in localStorage when the component mounts
  useEffect(() => {
    if (id) {
        try {
            const storedReadPosts = localStorage.getItem('readPosts');
            const readPosts = storedReadPosts ? new Set(JSON.parse(storedReadPosts)) : new Set();
            readPosts.add(id);
            localStorage.setItem('readPosts', JSON.stringify(Array.from(readPosts)));
        } catch (error) {
            console.error("Failed to update read posts in localStorage", error);
        }
    }
  }, [id]);

  // --- Data Fetching ---
  const postRef = useMemoFirebase(() => firestore ? doc(firestore, 'discussions', id) : null, [firestore, id]);
  const repliesQuery = useMemoFirebase(() => firestore ? query(collection(firestore, 'discussions', id, 'replies'), orderBy('createdAt', 'asc')) : null, [firestore, id]);
  const bookmarkRef = useMemoFirebase(() => user ? doc(firestore, 'users', user.uid, 'bookmarks', id) : null, [firestore, user, id]);

  const { data: post, isLoading: isLoadingPost, error: postError } = useDoc<DiscussionPost>(postRef);
  const { data: repliesFromHook, isLoading: isLoadingReplies } = useCollection<ReplyData>(repliesQuery);
  const { data: bookmarkData, isLoading: isLoadingBookmark } = useDoc<BookmarkDoc>(bookmarkRef);

  // Combine hook data with optimistic data for a seamless UI experience.
  const allReplies = useMemo(() => {
    const combined = [...(repliesFromHook || []), ...optimisticReplies];
    // Remove duplicates that might occur if the hook re-fetches an optimistic reply.
    const uniqueReplies = Array.from(new Map(combined.map(r => [r.id, r])).values());
    return uniqueReplies.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [repliesFromHook, optimisticReplies]);

  // Local optimistic state for bookmarking
  const [isBookmarked, setIsBookmarked] = useState(!!bookmarkData);
  
  useEffect(() => {
      setIsBookmarked(!!bookmarkData);
  }, [bookmarkData]);

  // This is the core logic for organizing flat replies into a nested tree structure.
  const nestedReplies = useMemo(() => {
    if (!allReplies) return [];
    
    const replyMap = new Map<string, NestedReplyData>();
    const rootReplies: NestedReplyData[] = [];

    // First pass: create a map of all replies, extended with a `children` array.
    allReplies.forEach(reply => {
        replyMap.set(reply.id, { ...reply, children: [] });
    });

    // Second pass: build the tree structure by linking children to their parents.
    replyMap.forEach(reply => {
        if (reply.parentId && replyMap.has(reply.parentId)) {
            const parent = replyMap.get(reply.parentId)!;
            // Prevent adding duplicates if the effect re-runs.
            if (!parent.children.some(child => child.id === reply.id)) {
              parent.children.push(reply);
            }
        } else {
            // If a reply has no parent, it's a root-level comment.
            rootReplies.push(reply);
        }
    });

    return rootReplies;
  }, [allReplies]);


  const isLoading = isLoadingPost || isLoadingBookmark || isLoadingReplies;

  // Callback to add a newly posted reply to the optimistic state.
  const handleReplyPosted = useCallback((newReply: ReplyData) => {
    setOptimisticReplies(prev => [...prev, newReply]);
  }, []);

  /**
   * Toggles the bookmark status for the current post with an optimistic UI update.
   */
  const handleToggleBookmark = async () => {
    if (!user || !post || !bookmarkRef) return;

    // Optimistically update the UI immediately.
    const currentlyBookmarked = isBookmarked;
    setIsBookmarked(!currentlyBookmarked);
    
    // Perform the backend operation non-blockingly.
    if (currentlyBookmarked) {
        deleteDocumentNonBlocking(bookmarkRef);
        toast({ title: 'Bookmark removed.' });
    } else {
        setDocumentNonBlocking(bookmarkRef, { postId: post.id, userId: user.uid, createdAt: new Date().toISOString() });
        // Award points to the original poster for having their content bookmarked.
        if (post.userId !== user.uid) { // Prevent users from getting points for bookmarking their own posts
          runTransaction(firestore, async (t) => t.update(doc(firestore, 'users', post.userId), { points: increment(5) }))
              .then(() => toast({ title: 'Post bookmarked!', description: "The author has been awarded 5 points." }))
              .catch(() => toast({ title: "Post bookmarked!" })); // Still show success even if points fail
        } else {
            toast({ title: "Post bookmarked!" });
        }
    }
  };

  /**
   * Submits a report for the current post.
   */
  const handleReportSubmit = () => {
    if (!user || !post || !selectedReason) return;
    setIsReporting(true);
    const reportsCollectionRef = collection(firestore, 'discussions', post.id, 'reports');
    addDocumentNonBlocking(reportsCollectionRef, { postId: post.id, reporterId: user.uid, reason: selectedReason, createdAt: new Date().toISOString() })
        .then(() => toast({ title: 'Report Submitted', description: 'Thank you for helping keep the community safe.' }))
        .finally(() => setIsReporting(false));
  };
  
  /**
   * Handles the AI summarization of the entire discussion thread.
   */
  const handleSummarize = () => {
    if (!post) return;
    setShowSummaryDialog(true);
    setSummary(''); 
    startSummaryTransition(async () => {
        try {
            const result = await summarizeDiscussionThread({
                title: post.title,
                originalPostContent: post.content,
                replies: allReplies?.map(r => ({ username: r.username, content: r.content })) ?? [],
            });
            setSummary(result.summary);
        } catch (error) {
            console.error("Error summarizing thread:", error);
            setSummary('Failed to generate summary.');
        }
    });
  };

  if (isLoading || !user) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }


  if (!isLoadingPost && !postError && !post) {
    return (
       <div className="flex flex-col min-h-screen bg-background text-foreground font-body">
        <AppHeader onUploadClick={() => {}} onDownloadClick={() => {}} showActions={false} />
        <main className="flex-1 flex items-center justify-center p-4">
             <div className="flex flex-col items-center justify-center h-64 text-muted-foreground border-2 border-dashed rounded-lg w-full max-w-4xl">
                <AlertTriangle className="w-12 h-12 text-destructive mb-4" />
                <p className="font-medium text-xl">Post not found.</p>
                <p className="text-sm mt-1">This discussion may have been moved or deleted.</p>
                <Button variant="outline" className="mt-6" onClick={() => router.back()}>
                    &larr; Go Back
                </Button>
            </div>
        </main>
        <Footer />
    </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground font-body">
      <AppHeader onUploadClick={() => {}} onDownloadClick={() => {}} showActions={false} />
      <main className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="max-w-4xl mx-auto space-y-8">
          {postError && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Error Loading Post</AlertTitle>
              <AlertDescription>Could not load the discussion post.</AlertDescription>
            </Alert>
          )}

          {post && (
            <>
              <div>
                  <Button variant="ghost" onClick={() => router.push(`/discussions/${post.category}`)} className="mb-4">
                      <ArrowLeft className="mr-2 h-4 w-4" />
                      Back to {post.category.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                  </Button>
                  <Card className="glassmorphism">
                    <CardHeader>
                      <div className="flex justify-between items-start gap-4">
                        <CardTitle className="text-2xl font-bold">{post.title}</CardTitle>
                        <div className="flex gap-2 flex-shrink-0">
                            <Dialog open={showSummaryDialog} onOpenChange={setShowSummaryDialog}>
                                <DialogTrigger asChild>
                                    <Button variant="outline" size="icon" onClick={handleSummarize} aria-label="Summarize post">
                                        <Sparkles className="h-5 w-5" />
                                    </Button>
                                </DialogTrigger>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>AI-Generated Summary</DialogTitle>
                                        <DialogDescription>A quick overview of the key points in this discussion.</DialogDescription>
                                    </DialogHeader>
                                    <div className="py-4 prose prose-sm dark:prose-invert max-w-none">
                                        {isSummaryPending ? (
                                            <div className="space-y-2">
                                                <Skeleton className="h-4 w-full" />
                                                <Skeleton className="h-4 w-4/5" />
                                                <Skeleton className="h-4 w-full" />
                                            </div>
                                        ) : (
                                            <ReactMarkdown>{summary}</ReactMarkdown>
                                        )}
                                    </div>
                                    <DialogFooter>
                                        <DialogClose asChild>
                                            <Button type="button">Close</Button>
                                        </DialogClose>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                            <Button variant="outline" size="icon" onClick={handleToggleBookmark} aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark post'}>
                                <Bookmark className={`h-5 w-5 transition-colors duration-200 ${isBookmarked ? 'fill-primary text-primary' : ''}`} />
                            </Button>
                            <Dialog>
                                <DialogTrigger asChild>
                                    <Button variant="outline" size="icon" aria-label="Report post">
                                        <Flag className="h-5 w-5" />
                                    </Button>
                                </DialogTrigger>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>Report Post</DialogTitle>
                                        <DialogDescription>
                                            Please select the reason for reporting this post. Reports are reviewed by moderators.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <RadioGroup onValueChange={setSelectedReason} className="my-4 space-y-2">
                                        {reportReasons.map(reason => (
                                            <div key={reason.id} className="flex items-center space-x-2">
                                                <RadioGroupItem value={reason.id} id={`reason-${reason.id}`} />
                                                <Label htmlFor={`reason-${reason.id}`}>{reason.label}</Label>
                                            </div>
                                        ))}
                                    </RadioGroup>
                                    <DialogFooter>
                                        <DialogClose asChild>
                                            <Button type="button" variant="secondary">Cancel</Button>
                                        </DialogClose>
                                        <DialogClose asChild>
                                            <Button onClick={handleReportSubmit} disabled={isReporting || !selectedReason}>
                                                {isReporting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                                Submit Report
                                            </Button>
                                        </DialogClose>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        </div>
                      </div>
                      <CardDescription className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm pt-2">
                         <div className="flex items-center gap-2">
                           <Avatar className="h-6 w-6">
                             <AvatarFallback>{post.username ? post.username.charAt(0).toUpperCase() : <User/>}</AvatarFallback>
                           </Avatar>
                           <span className="font-semibold text-primary">{post.username}</span>
                         </div>
                         <div className="flex items-center gap-2 text-muted-foreground">
                            <span className="capitalize">{post.category.replace(/-/g, ' ')}</span>
                         </div>
                         <div className="flex items-center gap-2 text-muted-foreground">
                            <span>{post.createdAt ? format(new Date(post.createdAt), 'MMMM d, yyyy') : ''}</span>
                         </div>
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap text-foreground/90">
                        {post.content}
                      </div>
                       {post.tags && post.tags.length > 0 && (
                            <div className="mt-6 flex flex-wrap items-center gap-2">
                                <Tags className="h-4 w-4 text-muted-foreground"/>
                                {post.tags.map(tag => (
                                    <Link key={tag} href={`/discussions/tag/${encodeURIComponent(tag)}`}>
                                        <Badge variant="secondary" className="cursor-pointer hover:bg-primary/20">{tag}</Badge>
                                    </Link>
                                ))}
                            </div>
                       )}
                    </CardContent>
                  </Card>
              </div>

              {/* Replies Section */}
                <div className="space-y-2">
                  <h3 className="text-xl font-semibold border-b pb-2">{allReplies?.length ?? 0} Replies</h3>

                  {isLoadingReplies ? (
                      <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-primary"/></div>
                  ) : nestedReplies.length > 0 ? (
                      <div className="pt-4 space-y-4">
                          {nestedReplies.map(reply => (
                              <ReplyCard key={reply.id} reply={reply} postId={id} onReplyPosted={handleReplyPosted} />
                          ))}
                      </div>
                  ) : (
                      <p className="text-center text-muted-foreground py-8">No replies yet. Be the first to comment!</p>
                  )}

                  {/* Root reply form */}
                  <div className="pt-4">
                     <h4 className="font-semibold text-md mb-2">Leave a Reply</h4>
                     <ReplyCard reply={{id: 'root-reply-form', parentId: null, children: []} as any} postId={id} onReplyPosted={handleReplyPosted} />
                  </div>
                </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
