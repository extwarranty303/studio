
'use client';

import React, { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { collection, runTransaction, increment, doc } from 'firebase/firestore';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ArrowUp, ArrowDown, MessageSquare, Loader2 } from 'lucide-react';
import { useFirebase, useUser, addDocumentNonBlocking } from '@/firebase';
import { useToast } from '@/hooks/use-toast';
import type { NestedReplyData } from './page';

export interface ReplyData {
  id: string;
  content: string;
  username: string;
  userId: string;
  createdAt: string;
  photoURL?: string | null;
  parentId?: string | null;
}

interface ReplyCardProps {
  reply: NestedReplyData;
  postId: string;
}

function ReplyForm({ parentId, postId, onReplyPosted }: { parentId: string, postId: string, onReplyPosted: () => void }) {
    const { firestore } = useFirebase();
    const { user, userProfile } = useUser();
    const { toast } = useToast();
    const [content, setContent] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handlePostReply = async () => {
        if (!user || !userProfile || !content.trim()) return;
        setIsSubmitting(true);

        const newReply = {
            content,
            userId: user.uid,
            username: userProfile.username,
            createdAt: new Date().toISOString(),
            photoURL: userProfile.photoURL || null,
            postId: postId,
            parentId: parentId,
        };

        const repliesCollectionRef = collection(firestore, 'discussions', postId, 'replies');
        await addDocumentNonBlocking(repliesCollectionRef, newReply);

        const userRef = doc(firestore, 'users', user.uid);
        await runTransaction(firestore, async (t) => t.update(userRef, { points: increment(2) }));
        
        toast({ title: "Reply posted!", description: "You've been awarded 2 points." });
        setContent('');
        setIsSubmitting(false);
        onReplyPosted();
    };

    return (
        <div className="space-y-2 mt-2">
            <Textarea 
                placeholder={`Replying to ${parentId ? 'a comment' : 'the post'}...`}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="min-h-[80px]"
            />
            <div className="flex justify-end gap-2">
                 <Button variant="ghost" size="sm" onClick={onReplyPosted}>Cancel</Button>
                 <Button size="sm" onClick={handlePostReply} disabled={isSubmitting || !content.trim()}>
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Submit Reply
                </Button>
            </div>
        </div>
    );
}


export function ReplyCard({ reply, postId }: ReplyCardProps) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  const userInitial = reply.username ? reply.username.charAt(0).toUpperCase() : '?';

  return (
    <div className="flex items-start space-x-3">
      {/* Thread line and avatar */}
      <div className="flex flex-col items-center">
        <Avatar className="h-8 w-8">
          <AvatarImage src={reply.photoURL || undefined} alt={reply.username} />
          <AvatarFallback>{userInitial}</AvatarFallback>
        </Avatar>
        <div className="w-px flex-grow bg-border my-2"></div>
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
            <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="h-6 w-6">
                    <ArrowUp className="h-4 w-4" />
                </Button>
                <span className="text-xs font-bold">0</span>
                 <Button variant="ghost" size="icon" className="h-6 w-6">
                    <ArrowDown className="h-4 w-4" />
                </Button>
            </div>
          <Button variant="ghost" className="text-xs p-1 h-auto" onClick={() => setShowReplyForm(prev => !prev)}>
            <MessageSquare className="mr-1 h-3 w-3" />
            Reply
          </Button>
        </div>
        
        {showReplyForm && (
            <div className="mt-2">
                <ReplyForm 
                    parentId={reply.id} 
                    postId={postId} 
                    onReplyPosted={() => setShowReplyForm(false)} 
                />
            </div>
        )}

        {reply.children && reply.children.length > 0 && (
            <div className="mt-4 space-y-4">
                {reply.children.map(childReply => (
                    <ReplyCard key={childReply.id} reply={childReply} postId={postId} />
                ))}
            </div>
        )}
      </div>
    </div>
  );
}
