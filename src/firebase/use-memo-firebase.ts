
'use client';

import { useMemo, DependencyList } from 'react';

/**
 * A wrapper around React's `useMemo` specifically for creating Firebase query
 * or document reference objects.
 * 
 * This hook "tags" the memoized object with a non-enumerable `__memo` property.
 * The `useCollection` and `useDoc` hooks check for this property's existence
 * to ensure that developers are correctly memoizing their queries, which is
 * critical for preventing performance issues and infinite re-render loops.
 * 
 * @example
 * const userDocRef = useMemoFirebase(() => {
 *   if (!user) return null;
 *   return doc(firestore, 'users', user.uid);
 * }, [firestore, user]);
 * const { data: userProfile } = useDoc(userDocRef);
 * 
 * @template T The type of the value to be memoized.
 * @param {() => T} factory The function that creates the Firebase object.
 * @param {DependencyList} deps The dependency array for `useMemo`.
 * @returns {T} The memoized Firebase object.
 */
export function useMemoFirebase<T>(
  factory: () => T,
  deps: DependencyList
): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const memoized = useMemo(factory, deps);
  
  // If the created object is not null/undefined, tag it.
  if (memoized && typeof memoized === 'object') {
    Object.defineProperty(memoized, '__memo', {
      value: true,
      writable: false,
      configurable: true, // This allows the property to be re-defined if necessary
      enumerable: false, // This keeps it from showing up in `for...in` loops or `JSON.stringify`
    });
  }
  
  return memoized;
}
