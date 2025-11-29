// src/firebase/index.ts
"use client";
/**
Firebase client bootstrap for Chiari Connects.


Ensures the app is initialized exactly once.
Exposes typed accessors for Auth, Firestore, and Storage.
Re‑exports hooks and helpers so you can import { useFirebase, useCollection } from '@/firebase'.
*/
import { firebaseConfig } from "@/firebase/config";
import { initializeApp, getApps, getApp, FirebaseApp } from "firebase/app";
import { getAuth, Auth } from "firebase/auth";
import { getFirestore, Firestore } from "firebase/firestore";
import { getStorage, FirebaseStorage } from "firebase/storage";

export type FirebaseSdks = {
  firebaseApp: FirebaseApp;
  auth: Auth;
  firestore: Firestore;
  storage: FirebaseStorage;
};

/**
 * Internal helper that always initializes using firebaseConfig.
 * IMPORTANT: Do not call initializeApp() without config.
 */
function createFirebaseApp(): FirebaseApp {
  if (!getApps().length) {
    return initializeApp(firebaseConfig);
  }
  return getApp();
}

/**
 * Returns the initialized Firebase SDK instances.
 * Safe to call on the client after hydration.
 */
export function initializeFirebase(): FirebaseSdks {
  const firebaseApp = createFirebaseApp();
  const auth = getAuth(firebaseApp);
  const firestore = getFirestore(firebaseApp);
  const storage = getStorage(firebaseApp);

  return {
    firebaseApp,
    auth,
    firestore,
    storage,
  };
}

/**
 * Small convenience hook to use inside React components.
 * It does not manage state; it simply returns the shared SDK instances.
 * @deprecated Use useFirebase() from provider instead.
 */
export function useFirebaseSdks(): FirebaseSdks {
  return initializeFirebase();
}

// Re‑exports for convenience.
export * from "./provider";
export * from "./client-provider";
export * from "./firestore/use-collection";
export * from "./firestore/use-doc";
export * from "./auth/use-user";
export * from "./storage";
export * from "./non-blocking-updates";
export * from "./errors";
export * from "./error-emitter";
export * from "./use-memo-firebase";
