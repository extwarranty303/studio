'use server';
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";

export const createUserProfile = functions.auth.user().onCreate(async (user) => {
  const userProfile = {
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    createdAt: new Date().toISOString(),
    hasCompletedOnboarding: false,
  };

  await admin.firestore().collection("users").doc(user.uid).set(userProfile);
});
