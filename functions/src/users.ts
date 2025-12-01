'use server';
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";

/**
 * Generates a username from an email address.
 * Takes the part before the '@' symbol and appends a random number.
 * @param {string | undefined} email The user's email address.
 * @returns {string} A generated username.
 */
function generateUsernameFromEmail(email: string | undefined): string {
  if (!email) {
    // Fallback for users without an email (e.g., anonymous auth)
    return `user${Math.floor(Math.random() * 100000)}`;
  }
  const emailUsername = email.split('@')[0];
  const randomNumber = Math.floor(Math.random() * 10000);
  return `${emailUsername}${randomNumber}`;
}


export const createUserProfile = functions.auth.user().onCreate(async (user) => {
  const username = generateUsernameFromEmail(user.email);
  
  const userProfile = {
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    createdAt: new Date().toISOString(),
    // Set onboarding to true and provide a username by default
    hasCompletedOnboarding: true,
    username: username,
    points: 0,
  };

  const userRef = admin.firestore().collection("users").doc(user.uid);
  const usernameRef = admin.firestore().collection("usernames").doc(username);

  // Use a transaction to ensure both documents are created atomically
  await admin.firestore().runTransaction(async (transaction) => {
    transaction.set(userRef, userProfile);
    transaction.set(usernameRef, { uid: user.uid });
  });
});

    