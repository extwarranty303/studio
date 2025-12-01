
# Chiari Connects - Release Notes (Version 12.1.25)

**Release Date:** 2024-08-01

Hello Community,

This is a major platform update focused on enhancing the Community Forums and improving overall codebase quality and stability. We're excited to introduce a much-requested feature for our discussions and have performed a significant "under-the-hood" cleanup to pave the way for future development.

---

## ✨ **New Features & Major Enhancements**

*   **Threaded Replies in Discussions!**
    *   We've completely overhauled the discussion forum to support fully nested, threaded conversations. You can now reply directly to specific comments, creating clear, easy-to-follow threads that look much like the forum examples you've sent us.
    *   Each comment now has its own "Reply" button.

*   **Enriched Profile Bookmarks**
    *   The "Recent Bookmarks" section on user profiles is now much more useful! Instead of showing cryptic IDs, it now displays the full title and details of the posts you've saved.

*   **Instant Replies (Optimistic UI)**
    *   When you post a reply in the forums, it will now appear instantly in the conversation. No more waiting for the server to respond! The save happens securely in the background.

## ✅ **Bug Fixes & Stability Improvements**

This release includes a complete overhaul of our core data-fetching and authentication logic to eliminate a class of stubborn bugs.

*   **Critical Security Fix: Username Protection**
    *   We have patched a security rule oversight related to the `/usernames` collection. Our Firestore rules now properly protect this collection to ensure users can only claim and manage their own unique username, preventing potential conflicts.

*   **Critical Bug Fix: Eliminated Profile Page "Missing Permissions" Errors**
    *   We have permanently resolved the critical race condition that caused profile pages to fail with a misleading "Missing or insufficient permissions" error. Our core data-fetching hooks (`useCollection` and `useDoc`) have been hardened to be more defensive, ensuring they no longer attempt to load data before the necessary user information is available. This makes the entire application more stable.

*   **UI Fix: Consistent Popover Styling**
    *   We've fixed a visual inconsistency where the calendar popover in the Symptom Tracker was missing our signature "glassmorphism" style. All pop-up elements now share a consistent, modern look and feel.

## 🛠️ **Codebase & Developer Experience Improvements**

*   **Comprehensive Code Review:** The entire codebase has undergone a deep review and refactoring process. We've added extensive comments, docstrings, and explanations to nearly every file, making the code easier to understand and maintain for future developers.
*   **Stabilized `useMemoFirebase` Hook:** We corrected a flaw in our internal `useMemoFirebase` hook to ensure it properly tags memoized objects. This acts as a crucial safeguard to prevent future performance degradation and potential infinite-render loops.
*   **New Issue & Release Documentation:** We have added `ISSUES.md` and `RELEASE-*.md` files to the project to better track our development and quality assurance process over time.

    