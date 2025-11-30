
'use client';
/**
 * @fileoverview `useDoc<T>` hook for real-time subscription to a single Firestore document.
 * 
 * Responsibilities:
 * - Provides real-time updates for a given Firestore document reference.
 * - Handles null or undefined references gracefully.
 * - Guards against invalid references with `undefined` path segments.
 * - Emits structured `FirestorePermissionError` events for centralized error handling.
 * - Enforces memoization of the document reference via `useMemoFirebase` to prevent re-renders.
 */
import { useState, useEffect } from 'react';
import {
  DocumentReference,
  onSnapshot,
  DocumentData,
  FirestoreError,
  DocumentSnapshot,
} from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useMemoFirebase } from '@/firebase/use-memo-firebase';


/** Utility type to add an 'id' field to a given type T. */
type WithId<T> = T & { id: string };

/** Interface for the return value of the useDoc hook. */
export interface UseDocResult<T> {
  data: WithId<T> | null;
  isLoading: boolean;
  error: FirestoreError | Error | null;
}

/**
 * React hook to subscribe to a single Firestore document in real-time.
 * 
 * CRITICAL: You MUST memoize the `memoizedDocRef` using `useMemoFirebase` to ensure
 * the reference identity is stable between component renders. Failure to do so will
 * result in performance issues and potential infinite loops.
 */
export function useDoc<T = any>(
  memoizedDocRef: (DocumentReference<DocumentData> & { __memo?: boolean }) | null | undefined,
): UseDocResult<T> {
  type StateDataType = WithId<T> | null;
  
  const [data, setData] = useState<StateDataType>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true); // Default to true
  const [error, setError] = useState<FirestoreError | Error | null>(null);

  const memoizedRef = useMemoFirebase(() => memoizedDocRef, [memoizedDocRef]);

  useEffect(() => {
    // If the reference isn't ready, set loading to false and wait.
    if (!memoizedRef) {
      setIsLoading(false);
      setData(null);
      setError(null);
      return;
    }

    // Check for an invalid path before subscribing.
    if (memoizedRef.path && memoizedRef.path.includes('undefined')) {
      setIsLoading(false);
      setData(null);
      setError(new Error(`Invalid document reference: path contains undefined segment (${memoizedRef.path})`));
      return;
    }

    // A valid reference is provided, so set loading state and clear previous errors.
    setIsLoading(true);
    setError(null);

    const unsubscribe = onSnapshot(
      memoizedRef,
      (snapshot: DocumentSnapshot<DocumentData>) => {
        if (snapshot.exists()) {
          setData({ ...(snapshot.data() as T), id: snapshot.id });
        } else {
          setData(null); // Document does not exist.
        }
        setError(null);
        setIsLoading(false);
      },
      async (err: FirestoreError) => {
        const contextualError = new FirestorePermissionError({
          operation: 'get',
          path: memoizedRef.path,
        });

        setError(contextualError);
        setData(null);
        setIsLoading(false);

        // Emit the structured error for centralized handling.
        errorEmitter.emit('permission-error', contextualError);
      },
    );

    // Cleanup function to unsubscribe on component unmount.
    return () => unsubscribe();
  }, [memoizedRef]);
  
  // Developer guardrail: Enforce use of useMemoFirebase.
  if (memoizedRef && !memoizedRef.__memo) {
    throw new Error(
      `The document reference for path "${memoizedRef.path}" was not wrapped in useMemoFirebase. This is required to prevent infinite re-renders.`
    );
  }

  return { data, isLoading, error };
}
