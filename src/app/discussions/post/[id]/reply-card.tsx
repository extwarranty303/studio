
'use client';

import React, { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { collection, runTransaction, increment, doc } from 'firebase/firestore';
import { v4 as uuidv4 } from 'uuid';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ArrowUp, ArrowDown, MessageSquare, Loader2, User } from 'lucide-react';
import { useFirebase, useUser, addDocumentNonBlocking } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import type { NestedReplyData } from './page';

/**
 * @fileoverview This file contains the components for rendering and interacting with a single reply
 * and its nested children in a discussion thread. It manages the state for the reply form and
 * handles the optimistic UI updates for new replies.
 */

// Base shape of a reply document in Firestore.
export interface ReplyData {
  id: string;
  content: string;
  username: string;
  userId: string;
  createdAt: string;
  photoURL?: string | null;
  parentId?: string | null; // The ID of the parent comment, if it's a nested reply.
  postId: string; // The ID of the root discussion post.
}

// Props for the reply form component.
interface ReplyFormProps {
  parentId: string | null;
  postId: string;
  onReplyPosted: (newReply: ReplyData) => void;
  onCancel: () => void;
  isRootForm?: boolean;
}

/**
 * A form component for creating a new reply.
 * It appears when a user clicks the "Reply" button on a comment.
 * @param {ReplyFormProps} props - The component's props.
 * @returns {React.ReactElement} The reply form.
 */
function ReplyForm({ parentId, postId, onReplyPosted, onCancel, isRootForm = false }: ReplyFormProps) {
    const { firestore } = useFirebase();
    const { user, userProfile } = useUser();
    const { toast } = useToast();
    const [content, setContent] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    /**
     * Handles the submission of a new reply. This function performs an optimistic update
     * by immediately calling `onReplyPosted` before the data is actually saved to the database.
     */
    const handlePostReply = async () => {
        if (!user || !userProfile || !content.trim()) return;
        setIsSubmitting(true);

        const newReply: ReplyData = {
            id: uuidv4(), // Generate a client-side ID for the optimistic update.
            content,
            userId: user.uid,
            username: userProfile.username,
            createdAt: new Date().toISOString(),
            photoURL: userProfile.photoURL || null,
            postId: postId,
            parentId: parentId, // Set the parent ID for correct nesting.
        };

        // **Optimistic Update**: Immediately update the UI with the new reply.
        onReplyPosted(newReply);
        
        // Asynchronously send the data to Firestore. This happens in the background.
        const repliesCollectionRef = collection(firestore, 'discussions', postId, 'replies');
        addDocumentNonBlocking(repliesCollectionRef, newReply)
            .then(() => {
                // On successful write, award points to the user in a transaction.
                const userRef = doc(firestore, 'users', user.uid);
                runTransaction(firestore, async (t) => t.update(userRef, { points: increment(2) }));
                toast({ title: "Reply posted!", description: "You've been awarded 2 points." });
            })
            .catch(() => {
                // If the write fails, we could implement logic to remove the optimistic reply.
                // For now, we'll just inform the user of the failure.
                 toast({ variant: 'destructive', title: "Error", description: "Could not post reply. Please try again." });
            });

        setIsSubmitting(false);
        setContent(''); // Clear the form.
    };

    const { photoURL, username } = userProfile || {};
    const userInitial = username ? username.charAt(0).toUpperCase() : <User />;

    return (
        <div className="flex items-start space-x-3 mt-4">
             <Avatar className="h-8 w-8 mt-1">
                <AvatarImage src={photoURL || undefined} alt={username} />
                <AvatarFallback>{userInitial}</AvatarFallback>
            </Avatar>
            <div className="flex-1 space-y-2">
                <Textarea 
                    placeholder={isRootForm ? "Add to the discussion..." : `Replying...`}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    className="min-h-[80px]"
                    autoFocus={!isRootForm}
                />
                <div className="flex justify-end gap-2">
                    {!isRootForm && <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>}
                    <Button size="sm" onClick={handlePostReply} disabled={isSubmitting || !content.trim()}>
                        {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Submit Reply
                    </Button>
                </div>
            </div>
        </div>
    );
}

/**
 * The main component for rendering a single reply card.
 * @param {object} props - The component's props.
 * @param {NestedReplyData} props.reply - The reply data to render.
 * @param {string} props.postId - The ID of the root post.
 * @param {(newReply: ReplyData) => void} props.onReplyPosted - Callback to pass new replies up the tree.
 * @returns {React.ReactElement} The rendered reply card.
 */
export function ReplyCard({ reply, postId, onReplyPosted }: { reply: NestedReplyData, postId: string, onReplyPosted: (newReply: ReplyData) => void }) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  
  // Special case for the root reply form trigger, which doesn't render a full card.
  if (reply.id === 'root-reply-form') {
      return <ReplyForm parentId={null} postId={postId} onReplyPosted={onReplyPosted} onCancel={() => {}} isRootForm={true} />;
  }

  const userInitial = reply.username ? reply.username.charAt(0).toUpperCase() : '?';

  // When a reply is posted in a child form, pass it up to the main page's state.
  const handleReplyPosted = (newReply: ReplyData) => {
    onReplyPosted(newReply); // Pass up to the parent component.
    setShowReplyForm(false); // Close the local form.
  };

  return (
    <div className="flex items-start space-x-3">
      {/* Vertical thread line and user avatar */}
      <div className="flex flex-col items-center">
        <Avatar className="h-8 w-8">
          <AvatarImage src={reply.photoURL || undefined} alt={reply.username} />
          <AvatarFallback>{userInitial}</AvatarFallback>
        </Avatar>
         {/* The vertical line that connects replies to their children. */}
         {reply.children.length > 0 && <div className="w-px flex-grow bg-border my-2"></div>}
      </div>

      {/* Reply Content */}
      <div className="flex-1">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-semibold text-foreground">{reply.username}</span>
          <span className="text-muted-foreground">
            • {formatDistanceToNow(new Date(reply.createdAt), { addSuffix: true })}
          </span>
        </div>
        <div className="prose prose-sm dark:prose-invert max-w-none text-foreground/90 mt-1">
          {reply.content}
        </div>
        <div className="flex items-center gap-4 text-muted-foreground text-xs font-medium mt-2">
            {/* Placeholder for voting functionality */}
            <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="h-6 w-6">
                    <ArrowUp className="h-4 w-4" />
                </Button>
                <span className="text-xs font-bold">0</span>
                 <Button variant="ghost" size="icon" className="h-6 w-6">
                    <ArrowDown className="h-4 w-4" />
                </Button>
            </div>
          {/* Button to open the reply form for this specific comment */}
          <Button variant="ghost" className="text-xs p-1 h-auto" onClick={() => setShowReplyForm(prev => !prev)}>
            <MessageSquare className="mr-1 h-3 w-3" />
            Reply
          </Button>
        </div>
        
        {/* The reply form, which is shown or hidden based on state */}
        {showReplyForm && (
            <div className="mt-2">
                <ReplyForm 
                    parentId={reply.id} 
                    postId={postId} 
                    onReplyPosted={handleReplyPosted} 
                    onCancel={() => setShowReplyForm(false)}
                />
            </div>
        )}

        {/* **Recursion**: If this reply has children, render them using this same component. */}
        {reply.children && reply.children.length > 0 && (
            <div className="mt-4 space-y-4">
                {reply.children.map(childReply => (
                    <ReplyCard key={childReply.id} reply={childReply} postId={postId} onReplyPosted={onReplyPosted} />
                ))}
            </div>
        )}
      </div>
    </div>
  );
}
