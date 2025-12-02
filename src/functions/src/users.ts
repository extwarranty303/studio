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

/**
 * A Cloud Function triggered by Firebase Authentication when a new user is created.
 * This function is responsible for setting up the initial user profile in Firestore.
 *
 * It performs two critical operations in a single atomic transaction:
 * 1.  Creates a user document in `/users/{userId}` with default values.
 * 2.  Creates a document in `/usernames/{username}` to reserve the new username and link it
 *     to the user's UID. This prevents username collisions.
 *
 * @param {functions.auth.UserRecord} user - The user record created by Firebase Auth.
 * @returns {Promise<void>} A promise that resolves when the transaction is complete.
 */
export const createUserProfile = functions.auth.user().onCreate(async (user) => {
  const username = generateUsernameFromEmail(user.email);

  const userProfile = {
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    createdAt: new Date().toISOString(),
    hasCompletedOnboarding: false, // All users start with onboarding incomplete.
    username: username, // Assign the generated username.
    points: 0, // Start with zero points.
    id: user.uid,
  };

  const userRef = admin.firestore().collection("users").doc(user.uid);
  const usernameRef = admin.firestore().collection("usernames").doc(username);

  // Use a transaction to ensure both the user profile and the username document
  // are created atomically. This is crucial for maintaining data integrity.
  await admin.firestore().runTransaction(async (transaction) => {
    transaction.set(userRef, userProfile);
    transaction.set(usernameRef, { uid: user.uid });
  });
});
