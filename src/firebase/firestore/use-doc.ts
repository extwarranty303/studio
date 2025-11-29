// src/firebase/firestore/use-doc.ts
"use client";
/**
useDoc<T>


Real‑time subscription to a single Firestore document.
Handles null/undefined references gracefully.
Guards against invalid "undefined" path segments.
Emits structured permission errors through errorEmitter.
Requires memoization via useMemoFirebase to avoid infinite re-renders.
*/
import { useState, useEffect } from "react";
import {
DocumentReference,
onSnapshot,
DocumentData,
FirestoreError,
DocumentSnapshot,
} from "firebase/firestore";
import { errorEmitter } from "@/firebase/error-emitter";
import { FirestorePermissionError } from "@/firebase/errors";
type WithId<T> = T & { id: string };
export interface UseDocResult<T> {
data: WithId<T> | null;
isLoading: boolean;
error: FirestoreError | Error | null;
}
export function useDoc<T = any>(
memoizedDocRef: (DocumentReference<DocumentData> & { __memo?: boolean }) | null | undefined,
): UseDocResult<T> {
type StateDataType = WithId<T> | null;
const [data, setData] = useState<StateDataType>(null);
const [isLoading, setIsLoading] = useState<boolean>(true);
const [error, setError] = useState<FirestoreError | Error | null>(null);
useEffect(() => {
if (!memoizedDocRef) {
setIsLoading(false);
setData(null);
setError(null);
return;
}
text
if (memoizedDocRef.path && memoizedDocRef.path.includes("undefined")) {
  // Don't treat this as a fatal error, just stop and wait for a valid path.
  setIsLoading(false);
  setData(null);
  setError(
    new Error(
      `Invalid document reference: path contains undefined segment (${memoizedDocRef.path})`,
    ),
  );
  return;
}

setIsLoading(true);
setError(null);

const unsubscribe = onSnapshot(
  memoizedDocRef,
  (snapshot: DocumentSnapshot<DocumentData>) => {
    if (snapshot.exists()) {
      setData({ ...(snapshot.data() as T), id: snapshot.id });
    } else {
      setData(null);
    }
    setError(null);
    setIsLoading(false);
  },
  async (err: FirestoreError) => {
    const contextualError = new FirestorePermissionError({
      operation: "get",
      path: memoizedDocRef.path,
    });

    setError(contextualError);
    setData(null);
    setIsLoading(false);

    errorEmitter.emit("permission-error", contextualError);
  },
);

return () => unsubscribe();

}, [memoizedDocRef]);
// Developer guard: enforce useMemoFirebase usage.
if (memoizedDocRef && !memoizedDocRef.__memo) {
throw new Error(
The document reference for path "${memoizedDocRef.path}" was not wrapped in useMemoFirebase. This is required to prevent infinite re-renders.,
);
}
return { data, isLoading, error };
}
