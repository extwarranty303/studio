# ChiariConnects - Release Notes (Version 12.1.25)

**Release Date:** 2024-08-01

Hello Community,

This is a major platform update focused on enhancing the Community Forums and improving overall codebase quality and stability. We're excited to introduce a much-requested feature for our discussions and have performed a significant "under-the-hood" cleanup to pave the way for future development.

---

## ✨ **New Features & Major Enhancements**

*   **Threaded Replies in Discussions!**
    *   We've completely overhauled the discussion forum to support fully nested, threaded conversations. You can now reply directly to specific comments, creating clear, easy-to-follow threads.
    *   Each comment now has its own "Reply" button.

*   **Enriched Profile Bookmarks**
    *   The "Recent Bookmarks" section on user profiles is now much more useful! Instead of showing cryptic IDs, it now displays the full title and details of the posts you've saved.

*   **Instant Replies & Bookmarking (Optimistic UI)**
    *   When you post a reply or bookmark a post, the UI will now update instantly. No more waiting for the server to respond! The action happens securely in the background.

## ✅ **Bug Fixes & Stability Improvements**

This release includes a complete overhaul of our core data-fetching and authentication logic to eliminate a class of stubborn bugs.

*   **Critical Sign-in Fix**: We have resolved a critical bug that prevented new users from signing in. This was a Cross-Origin Resource Sharing (CORS) issue, and it has now been patched on our backend.
*   **Critical Security Fix: Username Protection**
    *   We have patched a security rule oversight related to the `/usernames` collection. Our Firestore rules now properly protect this collection to ensure users can only claim and manage their own unique username, preventing potential conflicts.

*   **Critical Bug Fix: Eliminated "Missing Permissions" Errors**
    *   We have permanently resolved the critical race condition that caused profile pages and other data-heavy pages to fail with a misleading "Missing or insufficient permissions" error. Our core data-fetching hooks (`useCollection` and `useDoc`) have been hardened to be more defensive, ensuring they no longer attempt to load data before the necessary user information is available. This makes the entire application more stable.
    
*   **Critical Auth Cleanup: Removed Legacy Onboarding Logic**
    *   We have completely removed all remnants of the old onboarding workflow from our core authentication hook. This simplifies the codebase and eliminates a source of potential redirect bugs.

*   **UI Fix: Consistent Popover & Dialog Styling**
    *   We've fixed all visual inconsistencies where pop-ups (like the calendar) and dialogs were missing our signature "glassmorphism" style. All pop-up elements now share a consistent, modern look and feel.

## 🛠️ **Codebase & Developer Experience Improvements**

*   **Comprehensive Code Review & Cleanup:** The entire codebase has undergone a deep review and refactoring process. We've added extensive comments, docstrings, and explanations to nearly every file, and we've removed dead code and redundant logging to make the application easier to maintain.
*   **Stabilized `useMemoFirebase` Hook:** We corrected a flaw in our internal `useMemoFirebase` hook to ensure it properly tags memoized objects. This acts as a crucial safeguard to prevent future performance degradation and potential infinite-render loops.
*   **New Issue & Release Documentation:** We have added `ISSUES.md` and `RELEASE-*.md` files to the project to better track our development and quality assurance process over time.
