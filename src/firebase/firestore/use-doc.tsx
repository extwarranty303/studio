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

  // A document path must have an even number of segments.
  const segments = path.split('/').filter(s => s);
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
    setError(null); // Reset error state on new query

    // If the doc ref is not ready, exit early.
    if (!memoizedDocRef) {
      if (isMountedRef.current) {
        setIsLoading(false);
        setData(null);
      }
      return;
    }
    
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
