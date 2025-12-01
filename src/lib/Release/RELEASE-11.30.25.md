# Chiari Connects - Release Notes (Version 11.30.25)

Hello Community,

We're excited to announce a significant stability and user experience update for the Chiari Connects application. This release focuses on addressing several underlying bugs to make the platform more reliable and responsive.

Thank you for your continued support and feedback!

---

## ✅ **Bug Fixes & Stability Improvements**

This release includes a complete overhaul of our core data-fetching and authentication logic to eliminate a class of stubborn bugs.

*   **Critical Bug Fix: Eliminated "Missing Permissions" Errors**
    *   We have permanently resolved a critical race condition that could cause the application to crash with a "Missing or insufficient permissions" error, particularly when loading pages with user-specific data like the Symptom Tracker or discussion lists. Our data-fetching hooks (`useCollection` and `useDoc`) have been hardened to be more defensive, ensuring they no longer attempt to load data before the necessary user information is available.

*   **Critical Bug Fix: Resolved Onboarding Redirect Loops**
    *   We've fixed a subtle but significant bug in our authentication flow that could cause some new users to get stuck in a redirect loop or prevent them from reaching the onboarding page correctly. The redirection logic is now more robust, guaranteeing a smoother first-time experience.

*   **UI Fix: Consistent Popover Styling**
    *   We've fixed a visual inconsistency where the calendar popover in the Symptom Tracker was missing our signature "glassmorphism" style. All pop-up elements now share a consistent, modern look and feel.

## ✨ **User Experience Enhancements**

*   **Instant Bookmarking in Discussions**
    *   Bookmarking a discussion post is now instantaneous! Previously, there was a slight delay as the server confirmed the action. We've implemented an "optimistic" UI update, so the bookmark icon fills in immediately, making the experience feel much snappier. The action still securely saves to your profile in the background.

## 🛠️ **For Developers (Under the Hood)**

*   **Stabilized `useMemoFirebase` Hook:** We corrected a flaw in our internal `useMemoFirebase` hook to ensure it properly tags memoized objects. This acts as a crucial safeguard to prevent future performance degradation and potential infinite-render loops.

---

We are committed to providing a stable and supportive platform for the Chiari community. We believe these foundational improvements will pave the way for more exciting features to come.

Warmly,
The Chiari Connects Team
