
'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { collection } from 'firebase/firestore';
import {
  AppHeader,
} from '@/components/app/header';
import { Footer } from '@/components/app/footer';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  ArrowRight,
  MessageSquare,
  PlusCircle,
  Loader2,
} from 'lucide-react';
import { useFirebase, useCollection, useMemoFirebase } from '@/firebase';
import { categories } from '@/lib/categories';

/**
 * @fileoverview This is the landing page for all community discussions.
 * It shows a grid of discussion categories and displays a post count for each one.
 */

export default function DiscussionsPage() {
  const { firestore } = useFirebase();

  // Memoized query for all discussion posts.
  const allPostsQuery = useMemoFirebase(() => {
    if (!firestore) return null;
    return collection(firestore, 'discussions');
  }, [firestore]);

  const { data: posts, isLoading: isLoadingPosts } =
    useCollection<{ category: string }>(allPostsQuery);

  // Compute category post counts in a safe way.
  const postCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    categories.forEach((cat) => {
      counts[cat.slug] = 0;
    });

    if (Array.isArray(posts)) {
      for (const post of posts) {
        if (post && post.category && counts[post.category] !== undefined) {
          counts[post.category] += 1;
        }
      }
    }

    return counts;
  }, [posts]);

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground font-body">
      <AppHeader onUploadClick={() => {}} onDownloadClick={() => {}} showActions={false} />
      <main className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-2">
                <MessageSquare className="w-8 h-8 text-primary" />
                Community Forums
              </h1>
              <p className="text-muted-foreground">
                Choose a category to start browsing discussions.
              </p>
            </div>
            <Button asChild>
              <Link href="/discussions/create">
                <PlusCircle className="mr-2 h-4 w-4" />
                New Post
              </Link>
            </Button>
          </div>

          {isLoadingPosts && (
            <div className="mb-4 flex items-center text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              Loading post counts...
            </div>
          )}

          {!isLoadingPosts && posts && posts.length === 0 && (
            <div className="mb-4 text-sm text-muted-foreground">
              No posts yet. Be the first to start a discussion!
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {categories.map((category) => {
              const Icon = category.icon;
              return (
              <Link href={`/discussions/${category.slug}`} key={category.slug}>
                <Card className="glassmorphism hover:border-primary/50 transition-all duration-200 group flex flex-col h-full">
                  <CardHeader className="flex-grow">
                    <div className="flex flex-row gap-4 items-start">
                      <div className="bg-primary/10 p-3 rounded-lg text-primary mt-1">
                        <Icon />
                      </div>
                      <div className="flex-1">
                        <CardTitle className="text-lg">{category.name}</CardTitle>
                        <CardDescription className="text-foreground/80 mt-1">
                          {category.description}
                        </CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                  <div className="p-4 pt-2 flex justify-between items-center text-sm text-muted-foreground">
                    <div className="flex items-center">
                      {isLoadingPosts ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          <span>Loading...</span>
                        </>
                      ) : (
                        <span>{postCounts[category.slug] ?? 0} Posts</span>
                      )}
                    </div>
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 text-primary">
                      <ArrowRight className="inline-block" />
                    </div>
                  </div>
                </Card>
              </Link>
            )})}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
