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
 * Validates that a Firestore path doesn't contain undefined segments
 */
function isValidFirestorePath(path: string | undefined): boolean {
  if (!path) return false;
  
  if (path.includes('undefined')) {
    console.error('Invalid Firestore path detected:', path);
    return false;
  }
  
  if (path.includes('//')) {
    console.error('Invalid Firestore path with empty segments:', path);
    return false;
  }
  
  const segments = path.split('/');
  for (const segment of segments) {
    if (!segment || segment.trim() === '' || segment === 'undefined' || segment === 'null') {
      console.error('Invalid Firestore path segment:', segment, 'in path:', path);
      return false;
    }
  }
  
  return true;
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
  
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;

    if (!memoizedDocRef) {
      if (isMountedRef.current) {
        setIsLoading(false);
        setData(null);
        setError(null);
      }
      return;
    }

    if (!isValidFirestorePath(memoizedDocRef.path)) {
      const pathError = new Error(
        `Invalid document reference path: "${memoizedDocRef.path}". ` +
        `Path contains undefined, null, or empty segments.`
      );
      console.error('Firestore Path Validation Failed:', {
        path: memoizedDocRef.path,
        stack: new Error().stack
      });
      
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
      isMountedRef.current = false;
      unsubscribe();
    };
  }, [memoizedDocRef]);

  return { data, isLoading, error };
}