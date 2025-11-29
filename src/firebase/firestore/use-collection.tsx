
'use client';
/**
 * @fileoverview `useCollection<T>` hook for real-time subscription to a Firestore collection or query.
 * 
 * Responsibilities:
 * - Provides real-time updates for a given Firestore query.
 * - Handles null or undefined queries gracefully without causing errors.
 * - Guards against invalid queries that contain `undefined` path segments, preventing invalid requests.
 * - Emits structured `FirestorePermissionError` events via a global error emitter for centralized handling.
 * - Enforces that the provided query is memoized using `useMemoFirebase` to prevent infinite re-render loops.
 */
import { useState, useEffect } from 'react';
import {
  Query,
  onSnapshot,
  DocumentData,
  FirestoreError,
  QuerySnapshot,
  CollectionReference,
} from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

/** Utility type to add an 'id' field to a given type T. */
export type WithId<T> = T & { id: string };

/** Interface for the return value of the useCollection hook. */
export interface UseCollectionResult<T> {
  data: WithId<T>[] | null;
  isLoading: boolean;
  error: FirestoreError | Error | null;
}

/**
 * React hook to subscribe to a Firestore collection or query in real-time.
 * 
 * CRITICAL: You MUST memoize the query using `useMemoFirebase` to ensure the
 * query reference identity is stable between component renders. Failure to do so
 * will result in performance issues and potential infinite loops.
 */
export function useCollection<T = any>(
  memoizedTargetRefOrQuery:
    | ((CollectionReference<DocumentData> | Query<DocumentData>) & { __memo?: boolean })
    | null
    | undefined,
): UseCollectionResult<T> {
  type ResultItemType = WithId<T>;
  type StateDataType = ResultItemType[] | null;
  
  const [data, setData] = useState<StateDataType>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true); // Default to true
  const [error, setError] = useState<FirestoreError | Error | null>(null);

  useEffect(() => {
    // If the query is not ready (e.g., waiting for user ID), exit early.
    // This is a key part of preventing race conditions.
    if (!memoizedTargetRefOrQuery) {
      setIsLoading(false); // No longer loading, we are just waiting for a valid query
      setData(null);
      setError(null);
      return;
    }
    
    // Explicitly check for 'undefined' in the path. This is a critical guard
    // against invalid queries being sent to Firestore.
    const path = (memoizedTargetRefOrQuery as any).path;
    if (path && path.includes('undefined')) {
      setIsLoading(false); // Stop loading, as the query is invalid.
      setData(null);
      setError(new Error(`Invalid query: path contains undefined segment (${path})`));
      return;
    }

    setIsLoading(true);
    setError(null);

    const unsubscribe = onSnapshot(
      memoizedTargetRefOrQuery,
      (snapshot: QuerySnapshot<DocumentData>) => {
        const results: ResultItemType[] = snapshot.docs.map(doc => ({
          ...(doc.data() as T),
          id: doc.id
        }));
        setData(results);
        setError(null);
        setIsLoading(false);
      },
      async (err: FirestoreError) => {
        const isCollectionGroupQuery = !!(memoizedTargetRefOrQuery as any)._query?.collectionId;
        const pathForError = isCollectionGroupQuery
          ? `Collection Group: ${(memoizedTargetRefOrQuery as any)._query.collectionId}`
          : (memoizedTargetRefOrQuery as any).path;
        
        const contextualError = new FirestorePermissionError({
          operation: 'list',
          path: pathForError,
        });

        setError(contextualError);
        setData(null);
        setIsLoading(false);

        errorEmitter.emit('permission-error', contextualError);
      },
    );

    // Cleanup function to unsubscribe from the listener on component unmount.
    return () => unsubscribe();
  }, [memoizedTargetRefOrQuery]);

  // Developer guard: Enforce the use of `useMemoFirebase` to prevent common bugs.
  if (memoizedTargetRefOrQuery && !memoizedTargetRefOrQuery.__memo) {
    const isStandardQuery = !!(memoizedTargetRefOrQuery as any).path;
    if (isStandardQuery) {
      // This is a hard error because it almost always leads to infinite loops.
      throw new Error(
        `The query for path "${(memoizedTargetRefOrQuery as any).path}" was not wrapped in useMemoFirebase. This is required to prevent infinite re-renders.`
      );
    } else {
      // For more complex queries (like collectionGroup), just warn the user.
      console.warn(
        'A query was passed to useCollection without being wrapped in useMemoFirebase. This can lead to infinite render loops. Query:',
        memoizedTargetRefOrQuery
      );
    }
  }

  return { data, isLoading, error };
}
