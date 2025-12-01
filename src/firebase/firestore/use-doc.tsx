import { useState, useEffect } from 'react';
import type { FirestoreError } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useMemoFirebase } from '../use-memo-firebase';

/** Utility type to add an 'id' field to a given type T. */
type WithId<T> = T & { id: string };

export function useDoc<T = any>(
  docRef: any, // or whatever the actual parameter type is
  // ... other parameters
): UseDocResult<T> {
  type StateDataType = WithId<T> | null;

  // First, handle any memoization or parameter processing
  const memoizedDocRef = docRef; // or however this is actually created in your code

  // THEN do validation BEFORE hooks
  if (memoizedDocRef && !memoizedDocRef.__memo) {
    throw new Error(
      `The document reference for path "${memoizedDocRef.path}" was not wrapped in useMemoFirebase. This is required to prevent infinite re-renders.`
    );
  }

  // Now hooks come after validation
  const [data, setData] = useState<StateDataType>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | Error | null>(null);

  useEffect(() => {
    // If the doc ref is not ready, do not fetch.
    if (!memoizedDocRef) {
      setIsLoading(false);
      setData(null);
      setError(null);
      return;
    }

    // Critical check to prevent queries to an undefined path.
    if (memoizedDocRef.path && memoizedDocRef.path.includes('undefined')) {
      const pathError = new Error(
        `Invalid document reference: path contains undefined segment (${memoizedDocRef.path})`
      );
      setError(pathError);
      setIsLoading(false);
      setData(null);
      return;
    }

    // ... rest of useEffect
  }, [memoizedDocRef]);

  return { data, isLoading, error };
}