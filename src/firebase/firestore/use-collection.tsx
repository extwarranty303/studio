
// src/firebase/firestore/use-collection.ts
"use client";
/**
useCollection<T>


Real‑time subscription to a Firestore collection or query.
Handles null/undefined queries gracefully (no hard crash).
Guards against invalid "undefined" path segments.
Emits structured permission errors through errorEmitter.
Requires queries to be memoized via useMemoFirebase to avoid
infinite render loops.
*/
import { useState, useEffect } from "react";
import {
Query,
onSnapshot,
DocumentData,
FirestoreError,
QuerySnapshot,
CollectionReference,
} from "firebase/firestore";
import { errorEmitter } from "@/firebase/error-emitter";
import { FirestorePermissionError } from "@/firebase/errors";
/** Utility type to add an 'id' field to a given type T. */
export type WithId<T> = T & { id: string };
/** Interface for the return value of the useCollection hook. */
export interface UseCollectionResult<T> {
data: WithId<T>[] | null;
isLoading: boolean;
error: FirestoreError | Error | null;
}
/**
React hook to subscribe to a Firestore collection or query in real-time.


IMPORTANT: You MUST memoize the query using useMemoFirebase so that
the reference identity is stable between renders.
*/
export function useCollection<T = any>(
memoizedTargetRefOrQuery:
| ((CollectionReference<DocumentData> | Query<DocumentData>) & { __memo?: boolean })
| null
| undefined,
): UseCollectionResult<T> {
type ResultItemType = WithId<T>;
type StateDataType = ResultItemType[] | null;
const [data, setData] = useState<StateDataType>(null);
const [isLoading, setIsLoading] = useState<boolean>(true);
const [error, setError] = useState<FirestoreError | Error | null>(null);
useEffect(() => {
// If the query is not ready, do not fetch.
if (!memoizedTargetRefOrQuery) {
setIsLoading(false);
setData(null);
setError(null);
return;
}

const path = (memoizedTargetRefOrQuery as any).path;
if (path && path.includes("undefined")) {
  // Don't treat this as a fatal error, just stop and wait for a valid path.
  setIsLoading(false);
  setData(null);
  setError(new Error(`Invalid query: path contains undefined segment (${path})`));
  return;
}

setIsLoading(true);
setError(null);

const unsubscribe = onSnapshot(
  memoizedTargetRefOrQuery,
  (snapshot: QuerySnapshot<DocumentData>) => {
    const results: ResultItemType[] = [];
    for (const doc of snapshot.docs) {
      results.push({ ...(doc.data() as T), id: doc.id });
    }
    setData(results);
    setError(null);
    setIsLoading(false);
  },
  async (err: FirestoreError) => {
    const isCollectionGroupQuery = (memoizedTargetRefOrQuery as any)._query?.collectionId;
    const pathForError = isCollectionGroupQuery
      ? `Collection Group: ${(memoizedTargetRefOrQuery as any)._query.collectionId}`
      : (memoizedTargetRefOrQuery as any).path;

    const contextualError = new FirestorePermissionError({
      operation: "list",
      path: pathForError,
    });

    setError(contextualError);
    setData(null);
    setIsLoading(false);

    errorEmitter.emit("permission-error", contextualError);
  },
);

return () => unsubscribe();

}, [memoizedTargetRefOrQuery]);
// Developer guard: enforce useMemoFirebase usage.
if (memoizedTargetRefOrQuery && !memoizedTargetRefOrQuery.__memo) {
const isStandardQuery = !!(memoizedTargetRefOrQuery as any).path;
if (isStandardQuery) {
throw new Error(
`The query for path "${(memoizedTargetRefOrQuery as any).path}" was not wrapped in useMemoFirebase. This is required to prevent infinite re-renders.`
);
} else {
console.warn(
"A query was passed to useCollection without being wrapped in useMemoFirebase. This can lead to infinite render loops. Query:",
memoizedTargetRefOrQuery,
);
}
}
return { data, isLoading, error };
}

    