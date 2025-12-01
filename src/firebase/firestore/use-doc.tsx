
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
  // A document path must have an even number of segments.
   if (segments.length % 2 !== 0) {
      return { 
        valid: false, 
        reason: `Invalid document path: "${path}". Document paths must have an even number of segments.`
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
 * A React hook to fetch a single Firestore document in real-time with robust error handling.
 *
 * @template T The type of the document data.
 * @param {DocumentReference<T> | null} memoizedDocRef - A memoized Firestore document reference.
 *   **CRITICAL**: This object MUST be wrapped in `useMemoFirebase` to prevent infinite re-renders. The hook will throw an error if it's not.
 * @returns {UseDocResult<T>} An object containing the document data, loading state, and error.
 */
export function useDoc<T = any>(
  memoizedDocRef: (DocumentReference<T> & {__memo?: boolean}) | null
): UseDocResult<T> {
  type StateDataType = WithId<T> | null;

  // This is a critical safeguard. If the doc ref isn't memoized, React's re-render cycle will
  // create a new object on every render, causing an infinite loop in the `useEffect` below.
  if (memoizedDocRef && !memoizedDocRef.__memo) {
    throw new Error(
      `The document reference for path "${memoizedDocRef.path}" was not wrapped in useMemoFirebase. This is required to prevent infinite re-renders.`
    );
  }

  const [data, setData] = useState<StateDataType>(null);
  // Default isLoading to true to handle the initial render state correctly.
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | Error | null>(null);
  
  // Use a ref to track if the component is still mounted.
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    setError(null); // Reset error state on each new execution.

    // If the doc ref is not ready (e.g., waiting for a user ID), exit early.
    // This is the core fix for the race condition.
    if (!memoizedDocRef) {
      if (isMountedRef.current) {
        setIsLoading(false);
        setData(null);
      }
      return;
    }
    
    // Validate the path to prevent invalid queries.
    const pathValidation = isValidFirestorePath(memoizedDocRef.path);

    if (!pathValidation.valid) {
      const pathError = new Error(`Invalid document reference: ${pathValidation.reason}`);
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

    // Set loading to true now that we have a valid reference and are about to subscribe.
    if (isMountedRef.current) {
      setIsLoading(true);
    }

    const unsubscribe = onSnapshot(
      memoizedDocRef,
      (snapshot) => {
        if (!isMountedRef.current) return; // Prevent state updates if unmounted.
        
        if (snapshot.exists()) {
          setData({ id: snapshot.id, ...snapshot.data() } as WithId<T>);
        } else {
          // The document does not exist.
          setData(null);
        }
        setError(null);
        setIsLoading(false);
      },
      (err: FirestoreError) => {
        if (!isMountedRef.current) return;
        
        // Create a rich, contextual error for better debugging.
        const contextualError = new FirestorePermissionError({
          operation: 'get',
          path: memoizedDocRef.path,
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
  }, [memoizedDocRef]); // The effect re-runs only when the memoized reference object changes.

  return { data, isLoading, error };
}
