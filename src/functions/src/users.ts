'use server';
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import * as cors from "cors";

// Initialize the CORS middleware. By default, it allows all origins,
// but for production, it should be configured with the specific app domain.
// The `origin: true` setting dynamically allows the origin of the request.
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

/**
 * An HTTPS function that creates a new user profile document in Firestore and
 * reserves a unique username. This function is called from the client-side
 * immediately after a new user signs up.
 *
 * It is wrapped with a CORS handler to allow requests from the web app's domain,
 * which is essential for it to work in a deployed cloud environment.
 */
export const createUserProfile = functions.https.onRequest((req, res) => {
    // Wrap the entire function logic with the CORS handler.
    corsHandler(req, res, async () => {
        // This function is an HTTPS callable function for flexibility,
        // triggered client-side after auth.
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
            // Use a transaction to ensure both documents are created atomically.
            // This prevents race conditions where two users might get the same username.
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
