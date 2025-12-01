import { useState, useEffect } from 'react';
import type { FirestoreError } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useMemoFirebase } from '../use-memo-firebase';

/** Utility type to add an 'id' field to a given type T. */
export type WithId<T> = T & { id: string };

// ... (earlier code assumed to be correct)

export function useCollection<T = any>(
  // ... parameters
) {
  type ResultItemType = WithId<T>;
  type StateDataType = ResultItemType[] | null;

  // Moved validation BEFORE all hooks
  // This must happen before any useState or useEffect calls
  if (memoizedTargetRefOrQuery && !memoizedTargetRefOrQuery.__memo) {
    const isStandardQuery = !!(memoizedTargetRefOrQuery as any).path;
    if (!isStandardQuery) {
      throw new Error(
        'useCollection requires a memoized query. Use useMemoFirebase to wrap your query.'
      );
    }
  }

  // Now hooks come after validation
  const [data, setData] = useState<StateDataType>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<FirestoreError | Error | null>(null);

  useEffect(() => {
    if (!memoizedTargetRefOrQuery) {
      setIsLoading(false);
      setData(null);
      setError(null);
      return;
    }

    const path = (memoizedTargetRefOrQuery as any).path;

    // Critical check to prevent queries to an undefined path.
    if (path && path.includes('undefined')) {
      // Don't treat this as a fatal error, just stop and wait for a valid path.
      setIsLoading(false);
      setData(null);
      setError(new Error(`Invalid query: path contains undefined segment (${path})`));
      return;
    }

    // ... rest of useEffect
  }, [memoizedTargetRefOrQuery]);

  return { data, isLoading, error };
}