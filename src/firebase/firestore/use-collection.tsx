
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
 * Validates that a Firestore path doesn't contain `undefined`, `null`, or empty segments.
 * @param {string | undefined} path - The Firestore path to validate.
 * @returns An object indicating if the path is valid and a reason if it's not.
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
  
  const segments = path.split('/').filter(s => s);
  // A collection path must have an odd number of segments.
  if (segments.length % 2 === 0) {
      // This is a special case for collectionGroup queries, which don't have a path but an ID.
      // We'll allow these to pass validation here, as they don't conform to the standard path structure.
      if (segments.length === 0) return { valid: true };
      
      return { 
        valid: false, 
        reason: `Invalid collection path: "${path}". Collection paths must have an odd number of segments.`
      };
  }

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    if (!segment || segment.trim() === '' || segment === 'null') {
      return { 
        valid: false, 
        reason: `Invalid segment at position ${i}: "${segment}" in path: ${path}` 
      };
    }
  }
  
  return { valid: true };
}

/**
 * A React hook to fetch a Firestore collection in real-time with robust error handling and race condition prevention.
 *
 * @template T The type of the document data.
 * @param {CollectionReference<DocumentData> | Query<DocumentData> | null} memoizedQuery - A memoized Firestore query or collection reference.
 *   **CRITICAL**: This object MUST be wrapped in `useMemoFirebase` to prevent infinite re-renders. The hook will throw an error if it's not.
 * @returns {UseCollectionResult<T>} An object containing the collection data, loading state, and error.
 */
export function useCollection<T = any>(
  memoizedQuery: ((CollectionReference<DocumentData> | Query<DocumentData>) & {__memo?: boolean})  | null | undefined
): UseCollectionResult<T> {
  type ResultItemType = WithId<T>;
  type StateDataType = ResultItemType[] | null;
  
  // This is a critical safeguard. If the query isn't memoized, React's re-render cycle will
  // create a new query object on every render, causing an infinite loop in the `useEffect` below.
  if (memoizedQuery && !memoizedQuery.__memo) {
      // Check if it's a standard query with a .path property.
      const isStandardQuery = !!(memoizedQuery as any).path;
      if (isStandardQuery) {
        throw new Error(`The query for path "${(memoizedQuery as any).path}" was not wrapped in useMemoFirebase. This is required to prevent infinite re-renders.`);
      } else {
        // It might be a collection group or other complex query. Warn the developer instead of crashing.
        console.warn('A query was passed to useCollection without being wrapped in useMemoFirebase. This can lead to infinite render loops. Query:', memoizedQuery);
      }
  }

  const [data, setData] = useState<StateDataType>(null);
  // Default isLoading to true to handle the initial render state correctly.
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | Error | null>(null);
  
  // Use a ref to track if the component is still mounted to prevent state updates after unmount.
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    setError(null); // Reset error state on every new execution.

    // If the query is not ready (e.g., waiting for a user ID), exit early.
    // This is the core fix for the race condition.
    if (!memoizedQuery) {
        if (isMountedRef.current) {
            setIsLoading(false);
            setData(null);
        }
        return;
    }
    
    // Safely get the path for validation and error reporting.
    const queryPath = (memoizedQuery as any).path ?? (memoizedQuery as any)._query?.path?.segments.join('/');
    const pathValidation = isValidFirestorePath(queryPath);
    
    // If the path is invalid (e.g., contains 'undefined'), set an error and stop.
    if (!pathValidation.valid) {
      const pathError = new Error(`Invalid collection query: ${pathValidation.reason}`);
      if (isMountedRef.current) {
        setError(pathError);
        setIsLoading(false);
        setData(null);
      }
      return;
    }
    
    // Set loading to true now that we have a valid query and are about to subscribe.
    if (isMountedRef.current) {
      setIsLoading(true);
    }

    const unsubscribe = onSnapshot(
        memoizedQuery,
        (snapshot: QuerySnapshot) => {
            if (!isMountedRef.current) return; // Prevent state update if unmounted.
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
            // Create a rich, contextual error for better debugging.
            const contextualError = new FirestorePermissionError({
                operation: 'list',
                path: queryPath,
            });
            setError(contextualError);
            setData(null);
            setIsLoading(false);
            // Emit the error globally for the Next.js overlay.
            errorEmitter.emit('permission-error', contextualError);
        }
    );

    // Cleanup function to unsubscribe from the listener on component unmount.
    return () => {
        isMountedRef.current = false;
        unsubscribe();
    };
}, [memoizedQuery]); // The effect re-runs only when the memoized query object changes.

  return { data, isLoading, error };
}
