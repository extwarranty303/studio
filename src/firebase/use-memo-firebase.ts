'use client';

import { useMemo, DependencyList } from 'react';

/**
 * @fileoverview A custom hook that wraps React's `useMemo` for creating Firebase query objects.
 * This hook is critical for performance and stability when using `useCollection` and `useDoc`.
 */

/**
 * A wrapper around React's `useMemo` specifically for creating Firebase query
 * or document reference objects. It tags the memoized object with a non-enumerable
 * `__memo` property, which data hooks like `useCollection` check for to prevent
 * infinite render loops.
 *
 * @template T The type of the value to be memoized (e.g., DocumentReference, Query).
 * @param {() => T} factory The function that creates the Firebase object.
 * @param {DependencyList} deps The dependency array for `useMemo`.
 * @returns {T} The memoized Firebase object, tagged for use in data hooks.
 */
export function useMemoFirebase<T extends object | null | undefined>(
  factory: () => T,
  deps: DependencyList
): T {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const memoized = useMemo(factory, deps);
  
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
