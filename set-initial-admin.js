
// set-initial-admin.js

/**
 * @fileoverview This script sets a custom user claim to make a specified user an admin.
 * 
 * IMPORTANT: To run this script, you need to:
 * 1. Install the Firebase Admin SDK by running this command in your terminal:
 *    `npm install firebase-admin`
 * 
 * 2. Make sure the service account `firebase-app-hosting-compute@studio-3480612328-634ea.iam.gserviceaccount.com` has the "Firebase Authentication Admin" role in your project's IAM settings.
 * 
 * 3. The UID for 'derek.l.crosby@gmail.com' has been pre-filled for you.
 * 
 * 4. Run the script from your terminal: `node set-initial-admin.js`
 */

const admin = require('firebase-admin');

// =======================================================================================
// === 2. THE UID FOR 'derek.l.crosby@gmail.com' IS PRE-FILLED BELOW.                  ===
// =======================================================================================
const uid = 'pV9ikRWytLfQd6rQ4gNeHMAOAMP2';
// =======================================================================================


try {
  admin.initializeApp();

  console.log('Setting admin claim for user:', uid);

  admin.auth().setCustomUserClaims(uid, { admin: true }).then(() => {
    console.log('================================================================');
    console.log(`✅ Success! Custom claim set for user ${uid}.`);
    console.log('They are now an admin.');
    console.log('The user may need to log out and log back in for the new role to take effect.');
    console.log('================================================================');
    process.exit(0);
  }).catch((error) => {
    console.error('❌ Error setting custom claims:', error.message);
    process.exit(1);
  });

} catch (error) {
    console.error('❌ Error initializing Firebase Admin SDK:');
    console.error(error.message);
    console.log('Please ensure you have replaced the placeholder `serviceAccount` object with your actual credentials.');
    process.exit(1);
}
