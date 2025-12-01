'use client';
import { useState, useEffect, useRef } from 'react';
import { DocumentReference, onSnapshot, FirestoreError } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

/** Utility type to add an 'id' field to a given type T. */
type WithId<T> = T & { id: string };

/**
 * Result object for the useDoc hook.
 * @template T The type of the document data.
 */
export interface UseDocResult<T> {
  data: WithId<T> | null;
  isLoading: boolean;
  error: FirestoreError | Error | null;
}

/**
 * A React hook to fetch a single Firestore document in real-time.
 *
 * @template T The type of the document data.
 * @param {DocumentReference<T> | null} memoizedDocRef - A memoized Firestore document reference.
 *   MUST be wrapped in `useMemoFirebase` to prevent re-renders.
 * @returns {UseDocResult<T>} An object containing the document data, loading state, and error.
 */
export function useDoc<T = any>(
  memoizedDocRef: (DocumentReference<T> & {__memo?: boolean}) | null
): UseDocResult<T> {
  type StateDataType = WithId<T> | null;

  if (memoizedDocRef && !memoizedDocRef.__memo) {
    throw new Error(
      `The document reference for path "${memoizedDocRef.path}" was not wrapped in useMemoFirebase. This is required to prevent infinite re-renders.`
    );
  }

  const [data, setData] = useState<StateDataType>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | Error | null>(null);
  
  // CRITICAL FIX: Use ref to track mount state
  const isMountedRef = useRef(true);

  useEffect(() => {
    // Reset mounted state
    isMountedRef.current = true;

    // If the doc ref is not ready, do nothing and wait.
    if (!memoizedDocRef) {
      if (isMountedRef.current) {
        setIsLoading(false);
        setData(null);
        setError(null);
      }
      return;
    }

    // Aggressively check for invalid paths before attempting to listen.
    if (memoizedDocRef.path && memoizedDocRef.path.includes('undefined')) {
      const pathError = new Error(
        `Invalid document reference: path contains undefined segment (${memoizedDocRef.path})`
      );
      if (isMountedRef.current) {
        setError(pathError);
        setIsLoading(false);
        setData(null);
      }
      return;
    }

    if (isMountedRef.current) {
      setIsLoading(true);
    }

    const unsubscribe = onSnapshot(
      memoizedDocRef,
      (snapshot) => {
        // CRITICAL FIX: Only update state if component is still mounted
        if (!isMountedRef.current) return;
        
        if (snapshot.exists()) {
          setData({ id: snapshot.id, ...snapshot.data() } as WithId<T>);
        } else {
          setData(null);
        }
        setError(null);
        setIsLoading(false);
      },
      (err: FirestoreError) => {
        // CRITICAL FIX: Only update state if component is still mounted
        if (!isMountedRef.current) return;
        
        const contextualError = new FirestorePermissionError({
          operation: 'get',
          path: memoizedDocRef.path,
        });
        
        setError(contextualError);
        setData(null);
        setIsLoading(false);

        errorEmitter.emit('permission-error', contextualError);
      }
    );

    return () => {
      // CRITICAL FIX: Mark as unmounted before unsubscribing
      isMountedRef.current = false;
      unsubscribe();
    };
  }, [memoizedDocRef]);

  return { data, isLoading, error };
}