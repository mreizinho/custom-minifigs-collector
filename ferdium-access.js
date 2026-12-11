import { app, administratorUid } from './collector-auth.js?v=2';
import { doc, getDoc, getFirestore, setDoc } from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js';

export const ownerEmail = 'mreizinho@gmail.com';
export const usernamePattern = /^[a-z0-9][a-z0-9._-]{2,31}$/;
const settings = firebaseApp => doc(getFirestore(firebaseApp), 'users', administratorUid, 'ferdium', 'settings');

export async function getFerdiumUsername(firebaseApp = app) {
  return (await getDoc(settings(firebaseApp))).data()?.username || '';
}

export function saveFerdiumUsername(username) {
  return setDoc(settings(app), { username });
}
