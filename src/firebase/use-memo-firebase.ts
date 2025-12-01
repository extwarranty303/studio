
'use client';

import { useMemo, DependencyList } from 'react';

/**
 * @fileoverview A custom hook that wraps React's `useMemo` for creating Firebase query objects.
 * This hook is critical for performance and stability when using `useCollection` and `useDoc`.
 */

/**
 * A wrapper around React's `useMemo` specifically for creating Firebase query
 * or document reference objects.
 * 
 * **WHY IS THIS IMPORTANT?**
 * React components re-render frequently. If you create a Firestore query object directly inside
 * your component, a *new* query object is created on every single render. The `useCollection`
 * and `useDoc` hooks rely on their input (`memoizedQuery` or `memoizedDocRef`) being a stable
 * object reference. If the reference changes on every render, the hook's `useEffect` will
 * re-run every time, causing an infinite loop of Firestore subscriptions and re-renders.
 * 
 * `useMemoFirebase` solves this by memoizing the query object. The factory function that
 * creates the query only runs when the dependencies in the `deps` array change.
 * 
 * This hook also "tags" the memoized object with a non-enumerable `__memo` property.
 * The `useCollection` and `useDoc` hooks check for this property's existence
 * to ensure that developers are correctly memoizing their queries, throwing a helpful
 * error if they forget.
 * 
 * @example
 * const userDocRef = useMemoFirebase(() => {
 *   if (!user) return null; // Handle cases where dependencies aren't ready
 *   return doc(firestore, 'users', user.uid);
 * }, [firestore, user]); // The query is re-created only when `firestore` or `user` changes
 * 
 * const { data: userProfile } = useDoc(userDocRef);
 * 
 * @template T The type of the value to be memoized (e.g., DocumentReference, Query).
 * @param {() => T} factory The function that creates the Firebase object.
 * @param {DependencyList} deps The dependency array for `useMemo`.
 * @returns {T} The memoized Firebase object, correctly tagged for use in data hooks.
 */
export function useMemoFirebase<T extends object | null | undefined>(
  factory: () => T,
  deps: DependencyList
): T {
  // Disabling the lint rule is necessary because `useMemo`'s dependencies are
  // passed directly from the caller, which is the correct pattern.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const memoized = useMemo(factory, deps);
  
  // Tag the object if it's a valid object.
  if (memoized) {
    Object.defineProperty(memoized, '__memo', {
      value: true,
      writable: false,
      configurable: true, 
      enumerable: false, // Prevents the property from showing up in loops or JSON.stringify
    });
  }
  
  return memoized;
}
