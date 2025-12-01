'use client';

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

/**
 * Interface for the return value of the useCollection hook.
 * @template T Type of the document data.
 */
export interface UseCollectionResult<T> {
  data: WithId<T>[] | null; // Document data with ID, or null.
  isLoading: boolean;       // True if loading.
  error: FirestoreError | Error | null; // Error object, or null.
}

/**
 * React hook to subscribe to a Firestore collection or query in real-time.
 * Handles nullable references/queries.
 * 
 *
 * IMPORTANT! YOU MUST MEMOIZE the inputted memoizedTargetRefOrQuery or BAD THINGS WILL HAPPEN
 * use useMemo to memoize it per React guidence.  Also make sure that it's dependencies are stable
 * references
 *  
 * @template T Optional type for document data. Defaults to any.
 * @param {CollectionReference<DocumentData> | Query<DocumentData> | null | undefined} targetRefOrQuery -
 * The Firestore CollectionReference or Query. Waits if null/undefined.
 * @returns {UseCollectionResult<T>} Object with data, isLoading, error.
 */
export function useCollection<T = any>(
    memoizedTargetRefOrQuery: ((CollectionReference<DocumentData> | Query<DocumentData>) & {__memo?: boolean})  | null | undefined,
): UseCollectionResult<T> {
  type ResultItemType = WithId<T>;
  type StateDataType = ResultItemType[] | null;

  // CRITICAL FIX: isLoading must default to true.
  const [data, setData] = useState<StateDataType>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | Error | null>(null);

  // This check is a safeguard that is not foolproof, especially for collectionGroup queries
  // which lack a .path property. We will log a warning instead of throwing an error for those.
  if(memoizedTargetRefOrQuery && !memoizedTargetRefOrQuery.__memo) {
    const isStandardQuery = !!(memoizedTargetRefOrQuery as any).path;
    if (isStandardQuery) {
      // This error is crucial for development to prevent infinite loops.
      throw new Error(`The query for path "${(memoizedTargetRefOrQuery as any).path}" was not wrapped in useMemoFirebase. This is required to prevent infinite re-renders.`);
    } else {
      console.warn('A query was passed to useCollection without being wrapped in useMemoFirebase. This can lead to infinite render loops. Query:', memoizedTargetRefOrQuery);
    }
  }

  useEffect(() => {
    // CRITICAL FIX: If the query is not ready, stop loading and wait.
    if (!memoizedTargetRefOrQuery) {
      setData(null);
      setIsLoading(false);
      setError(null);
      return;
    }
    
    // Start loading for the new query.
    setIsLoading(true);
    setError(null);
    
    const unsubscribe = onSnapshot(
      memoizedTargetRefOrQuery,
      (snapshot: QuerySnapshot<DocumentData>) => {
        const results: ResultItemType[] = [];
        for (const doc of snapshot.docs) {
          results.push({ ...(doc.data() as T), id: doc.id });
        }
        setData(results);
        setError(null);
        setIsLoading(false);
      },
      (error: FirestoreError) => {
        // A collection group query is a special case, it does not have a path property.
        // It has a _query object with a collectionId property.
        const isCollectionGroupQuery = (memoizedTargetRefOrQuery as any)._query?.collectionId;
        const path = isCollectionGroupQuery
          ? `Collection Group: ${(memoizedTargetRefOrQuery as any)._query.collectionId}`
          : (memoizedTargetRefOrQuery as any).path;

        const contextualError = new FirestorePermissionError({
          operation: 'list',
          path,
        });

        setError(contextualError)
        setData(null)
        setIsLoading(false)

        // trigger global error propagation
        errorEmitter.emit('permission-error', contextualError);
      }
    );

    return () => unsubscribe();
  }, [memoizedTargetRefOrQuery]); // Re-run if the target query/reference changes.

  return { data, isLoading, error };
}
