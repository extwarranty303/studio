'use client';
import { useState, useEffect } from 'react';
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
  error: FirestoreError | null;
}

/**
 * A React hook to fetch a single Firestore document in real-time.
 *
 * @template T The type of the document data.
 * @param {DocumentReference<T> | null} memoizedDocRef - A memoized Firestore document reference.
 *   **CRITICAL**: This object MUST be wrapped in `useMemoFirebase` to prevent infinite re-renders.
 * @returns {UseDocResult<T>} An object containing the document data, loading state, and error.
 */
export function useDoc<T = any>(
  memoizedDocRef: (DocumentReference<T> & {__memo?: boolean}) | null
): UseDocResult<T> {
  type StateDataType = WithId<T> | null;

  if (memoizedDocRef && !memoizedDocRef.__memo) {
    throw new Error(
      memoizedDocRef.path + ' was not properly memoized using useMemoFirebase'
    );
  }

  // isLoading defaults to true to handle initial loading state correctly.
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [data, setData] = useState<StateDataType>(null);
  const [error, setError] = useState<FirestoreError | null>(null);

  useEffect(() => {
    // If the doc ref is not ready, set loading to false and wait.
    if (!memoizedDocRef) {
      setIsLoading(false);
      setData(null);
      setError(null);
      return;
    }

    // Set loading state to true whenever a valid ref is provided.
    setIsLoading(true);

    const unsubscribe = onSnapshot(
      memoizedDocRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setData({ id: snapshot.id, ...snapshot.data() } as WithId<T>);
        } else {
          setData(null);
        }
        setError(null);
        setIsLoading(false);
      },
      (err: FirestoreError) => {
        const contextualError = new FirestorePermissionError({
          operation: 'get',
          path: memoizedDocRef.path,
        });
        setError(err);
        setData(null);
        setIsLoading(false);
        errorEmitter.emit('permission-error', contextualError);
      }
    );

    return () => unsubscribe();
  }, [memoizedDocRef]);

  return { data, isLoading, error };
}
