'use server';
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import * as cors from "cors";

const corsHandler = cors({ origin: true });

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


export const createUserProfile = functions.https.onRequest((req, res) => {
    corsHandler(req, res, async () => {
        // This function is now an HTTPS callable function for flexibility, 
        // though it's triggered client-side after auth.
        // We're wrapping the user creation logic to handle CORS.
        const user = req.body.user;

        if (!user || !user.uid) {
            res.status(400).send({ error: 'User data is required.' });
            return;
        }

        const username = generateUsernameFromEmail(user.email);
        
        const userProfile = {
            email: user.email,
            displayName: user.displayName,
            photoURL: user.photoURL,
            createdAt: new Date().toISOString(),
            username: username,
            points: 0,
            id: user.uid,
        };

        const userRef = admin.firestore().collection("users").doc(user.uid);
        const usernameRef = admin.firestore().collection("usernames").doc(username);

        try {
            // Use a transaction to ensure both documents are created atomically
            await admin.firestore().runTransaction(async (transaction) => {
                transaction.set(userRef, userProfile);
                transaction.set(usernameRef, { uid: user.uid });
            });
            res.status(200).send({ success: true, userId: user.uid });
        } catch (error) {
            console.error("Error creating user profile:", error);
            res.status(500).send({ error: 'Failed to create user profile.' });
        }
    });
});
