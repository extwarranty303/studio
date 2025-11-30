# Chiari Connects - QA Test & Analysis Report 11.30.25

**Report Date:** 2024-07-31
**Analyst:** Gemini, Senior QA Analyst

## 1. Executive Summary

This document details the findings from a comprehensive quality assurance audit of the Chiari Connects application. The audit involved a full static code review, simulated user flow testing, and an analysis of core architectural patterns.

**Overall Finding:** **Conditionally Passed.** The application is highly functional but contains several non-obvious but critical race conditions in its core Firebase hooks. These issues could lead to inconsistent behavior, redirect loops, and crashes under specific network and timing conditions. Minor UI inconsistencies were also noted.

All discovered issues have been documented below and are addressed in Release 11.30.25.

---

## 2. Critical Issues Discovered

### 2.1. Auth: Onboarding Redirect Race Condition
*   **File:** `src/firebase/auth/use-user.tsx`
*   **Severity:** High
*   **Description:** The `useEffect` hook responsible for redirecting new users to the `/onboarding` page is susceptible to a race condition. The `hasCompletedOnboarding` dependency can change from `false` to `true` as the user's profile loads from Firestore. The hook's dependency array and internal logic do not robustly handle this state transition, which can cause the redirect to fail or, in some cases, create a redirect loop.
*   **Recommendation:** Refactor the `useEffect` logic to be more resilient to the asynchronous nature of profile loading. Ensure it reliably directs new users to onboarding and existing users away from it, even as the `hasCompletedOnboarding` state resolves.

### 2.2. Firestore: Data Hooks Race Condition on Initialization
*   **Files:** `src/firebase/firestore/use-collection.tsx`, `src/firebase/firestore/use-doc.tsx`
*   **Severity:** High
*   **Description:** The custom `useCollection` and `useDoc` hooks are not sufficiently defensive. If they are passed a `null` or `undefined` query/document reference (which happens momentarily while waiting for a user ID), they can still attempt to attach a Firestore listener, resulting in a crash with an "insufficient permissions" error on an `undefined` path.
*   **Recommendation:** The `useEffect` in both hooks must be updated to immediately check if the provided query/doc reference is falsy. If it is, the hook should stop execution, set its loading state to `false`, and wait for a valid reference to be passed in on a subsequent render. The `isLoading` state should also reliably default to `true`.

### 2.3. Firestore: Flawed `useMemoFirebase` Implementation
*   **File:** `src/firebase/use-memo-firebase.ts`
*   **Severity:** Medium
*   **Description:** The `useMemoFirebase` hook is intended to "tag" memoized Firebase queries with a `__memo` property as a safeguard. The current implementation is incorrect and does not properly attach this property. This renders the safety checks inside `useCollection` and `useDoc` ineffective, creating a risk of developers accidentally causing infinite-render loops by passing in unstable query objects.
*   **Recommendation:** Correct the implementation of `useMemoFirebase` to ensure the `__memo` property is properly defined on the memoized object.

---

## 3. UI/UX & Minor Issues

### 3.1. UI: Inconsistent Popover Styling
*   **File:** `src/app/symptom-tracker/page.tsx`
*   **Severity:** Low
*   **Description:** The `PopoverContent` component used for the date picker calendar on the Symptom Tracker page does not have the `glassmorphism` class applied. This makes it visually inconsistent with other pop-up elements like dialogs, which do have the effect.
*   **Recommendation:** Add the `glassmorphism` class to the `PopoverContent` component in this file to ensure a consistent visual language.

### 3.2. UX: Lack of Optimistic UI for Bookmarking
*   **File:** `src/app/discussions/post/[id]/page.tsx`
*   **Severity:** Low
*   **Description:** When a user clicks the bookmark button, the UI waits for the `useDoc` hook to re-fetch the data from Firestore before the icon's state changes. This slight delay feels sluggish.
*   **Recommendation:** Implement an "optimistic UI" pattern. The component should manage a local `isBookmarked` state. On click, this state should be toggled immediately, providing instant visual feedback. The Firestore write operation should then proceed in the background. This separates the perceived performance from the network latency.

---

This concludes the QA analysis. All issues will be addressed in the subsequent fix implementation.
