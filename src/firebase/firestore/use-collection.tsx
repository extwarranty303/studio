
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
import { useMemoFirebase } from '@/firebase/use-memo-firebase';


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
  
  const memoizedQuery = useMemoFirebase(() => memoizedTargetRefOrQuery, [memoizedTargetRefOrQuery]);

  useEffect(() => {
    // If the query isn't ready yet, set loading to false and wait.
    if (!memoizedQuery) {
      setIsLoading(false); 
      setData(null);
      setError(null);
      return;
    }
    
    // Check for invalid path before attempting to subscribe.
    const path = (memoizedQuery as any).path;
    if (path && path.includes('undefined')) {
      setIsLoading(false);
      setData(null);
      // Set an error to inform the developer of the invalid query path.
      setError(new Error(`Invalid query: path contains undefined segment (${path})`));
      return;
    }

    // A valid query is provided, so set loading state and clear previous errors.
    setIsLoading(true);
    setError(null);

    const unsubscribe = onSnapshot(
      memoizedQuery,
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
        // Determine path for error message, handling collection group queries.
        const isCollectionGroupQuery = !!(memoizedQuery as any)._query?.collectionId;
        const pathForError = isCollectionGroupQuery
          ? `Collection Group: ${(memoizedQuery as any)._query.collectionId}`
          : (memoizedQuery as any).path;
        
        const contextualError = new FirestorePermissionError({
          operation: 'list',
          path: pathForError,
        });

        setError(contextualError);
        setData(null);
        setIsLoading(false);

        // Emit the structured error for centralized handling.
        errorEmitter.emit('permission-error', contextualError);
      },
    );

    // Cleanup function to unsubscribe from the listener on component unmount.
    return () => unsubscribe();
  }, [memoizedQuery]);

  // Developer guardrail: Enforce use of useMemoFirebase to prevent bugs.
  if (memoizedQuery && !memoizedQuery.__memo) {
    const isStandardQuery = !!(memoizedQuery as any).path;
    if (isStandardQuery) {
      throw new Error(
        `The query for path "${(memoizedQuery as any).path}" was not wrapped in useMemoFirebase. This is required to prevent infinite re-renders.`
      );
    } else {
      // For complex queries without a simple path, warn the developer.
      console.warn(
        'A query was passed to useCollection without being wrapped in useMemoFirebase. This can lead to infinite render loops. Query:',
        memoizedQuery
      );
    }
  }

  return { data, isLoading, error };
}
