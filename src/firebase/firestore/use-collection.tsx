'use client';

import { useState, useEffect, useRef } from 'react';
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
  data: WithId<T>[] | null;
  isLoading: boolean;
  error: FirestoreError | Error | null;
}

/**
 * Validates that a Firestore path doesn't contain undefined segments
 */
function isValidFirestorePath(path: string | undefined): { valid: boolean; reason?: string } {
  if (!path) {
    return { valid: false, reason: 'Path is null or undefined' };
  }
  
  if (path.includes('undefined')) {
    return { valid: false, reason: `Path contains "undefined": ${path}` };
  }
  
  if (path.includes('//')) {
    return { valid: false, reason: `Path contains empty segments: ${path}` };
  }
  
  // A collection path must have an odd number of segments.
  const segments = path.split('/').filter(s => s);
  if (segments.length % 2 === 0) {
      return { 
        valid: false, 
        reason: `Invalid collection path: "${path}". Collection paths must have an odd number of segments.`
      };
  }

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    if (!segment || segment.trim() === '' || segment === 'undefined' || segment === 'null') {
      return { 
        valid: false, 
        reason: `Invalid segment at position ${i}: "${segment}" in path: ${path}` 
      };
    }
  }
  
  return { valid: true };
}

/**
 * A React hook to fetch a Firestore collection in real-time.
 *
 * @template T The type of the document data.
 * @param {CollectionReference<DocumentData> | Query<DocumentData> | null} memoizedQuery - A memoized Firestore query or collection reference.
 *   MUST be wrapped in `useMemoFirebase` to prevent re-renders.
 * @returns {UseCollectionResult<T>} An object containing the collection data, loading state, and error.
 */
export function useCollection<T = any>(
  memoizedQuery: ((CollectionReference<DocumentData> | Query<DocumentData>) & {__memo?: boolean})  | null | undefined
): UseCollectionResult<T> {
  type ResultItemType = WithId<T>;
  type StateDataType = ResultItemType[] | null;
  
  if (memoizedQuery && !memoizedQuery.__memo) {
      const isStandardQuery = !!(memoizedQuery as any).path;
      if (isStandardQuery) {
        throw new Error(`The query for path "${(memoizedQuery as any).path}" was not wrapped in useMemoFirebase. This is required to prevent infinite re-renders.`);
      } else {
        console.warn('A query was passed to useCollection without being wrapped in useMemoFirebase. This can lead to infinite render loops. Query:', memoizedQuery);
      }
  }

  const [data, setData] = useState<StateDataType>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | Error | null>(null);
  
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    setError(null); // Reset error state on every new execution.

    // If the query is not ready, exit early and set loading to false.
    if (!memoizedQuery) {
        if (isMountedRef.current) {
            setIsLoading(false);
            setData(null);
        }
        return;
    }
    
    const queryPath = (memoizedQuery as any).path ?? (memoizedQuery as any)._query?.path?.segments.join('/');
    const pathValidation = isValidFirestorePath(queryPath);
    
    if (!pathValidation.valid) {
      const pathError = new Error(`Invalid collection query: ${pathValidation.reason}`);
      if (isMountedRef.current) {
        setError(pathError);
        setIsLoading(false);
        setData(null);
      }
      return;
    }
    
    // Set loading to true when a valid query is provided and we are about to subscribe.
    if (isMountedRef.current) {
      setIsLoading(true);
    }

    const unsubscribe = onSnapshot(
        memoizedQuery,
        (snapshot: QuerySnapshot) => {
            if (!isMountedRef.current) return;
            const results: ResultItemType[] = snapshot.docs.map(doc => ({
                id: doc.id,
                ...(doc.data() as T),
            }));
            setData(results);
            setError(null);
            setIsLoading(false);
        },
        (err: FirestoreError) => {
            if (!isMountedRef.current) return;
            const contextualError = new FirestorePermissionError({
                operation: 'list',
                path: queryPath,
            });
            setError(contextualError);
            setData(null);
            setIsLoading(false);
            errorEmitter.emit('permission-error', contextualError);
        }
    );

    return () => {
        isMountedRef.current = false;
        unsubscribe();
    };
}, [memoizedQuery]);

  return { data, isLoading, error };
}
