
'use client';

import { formatDistanceToNow } from 'date-fns';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { ArrowUp, ArrowDown, MessageSquare } from 'lucide-react';
import React from 'react';

export interface ReplyData {
  id: string;
  content: string;
  username: string;
  userId: string;
  createdAt: string;
  photoURL?: string | null;
}

interface ReplyCardProps {
  reply: ReplyData;
}

export function ReplyCard({ reply }: ReplyCardProps) {
  const userInitial = reply.username ? reply.username.charAt(0).toUpperCase() : '?';

  return (
    <div className="flex items-start space-x-3">
      {/* Thread line and avatar */}
      <div className="flex flex-col items-center">
        <Avatar className="h-8 w-8">
          <AvatarImage src={reply.photoURL || undefined} alt={reply.username} />
          <AvatarFallback>{userInitial}</AvatarFallback>
        </Avatar>
        <div className="w-px h-full bg-border mt-2"></div>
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
          <Button variant="ghost" className="text-xs p-1 h-auto">
            <MessageSquare className="mr-1 h-3 w-3" />
            Reply
          </Button>
        </div>
      </div>
    </div>
  );
}
