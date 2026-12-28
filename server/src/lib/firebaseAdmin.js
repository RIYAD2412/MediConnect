const { getApps, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');

function firebaseAuth() {
  if (!getApps().length) {
    const projectId = process.env.FIREBASE_PROJECT_ID
      || process.env.VITE_FIREBASE_PROJECT_ID
      || process.env.GCLOUD_PROJECT;
    if (!projectId) throw new Error('Set FIREBASE_PROJECT_ID in the root or server .env file.');
    initializeApp({ projectId });
  }
  return getAuth();
}

module.exports = firebaseAuth;
