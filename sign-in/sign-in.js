import { app, auth, administratorUid } from '../collector-auth.js?v=2';
import { getFerdiumUsername, ownerEmail, usernamePattern } from '../ferdium-access.js?v=2';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js';
import {
  browserLocalPersistence, initializeAuth, inMemoryPersistence, setPersistence, signInWithEmailAndPassword,
  signOut, updateCurrentUser
} from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js';

const verificationApp = initializeApp(app.options, 'ferdium-username-check');
const verificationAuth = initializeAuth(verificationApp, { persistence: inMemoryPersistence });
const form = document.querySelector('form');
const { username, password } = form.elements;
const submit = form.querySelector('[type="submit"]');
const status = form.querySelector('[role="status"]');

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  submit.disabled = true;
  status.textContent = '';
  try {
    const name = username.value.trim().toLowerCase();
    if (!usernamePattern.test(name)) throw new Error('Enter your Ferdium username.');
    const { user } = await signInWithEmailAndPassword(verificationAuth, ownerEmail, password.value);
    if (user.uid !== administratorUid || name !== await getFerdiumUsername(verificationApp)) {
      throw new Error('Check your Ferdium username and password.');
    }
    await updateCurrentUser(auth, user);
    sessionStorage.setItem('collector-password-sign-in', '1');
    const ferdiumEntry = new URLSearchParams(location.search).get('ferdium') === '1';
    location.replace(ferdiumEntry ? '/ferdium/' : '/');
  } catch (error) {
    status.textContent = ({
      'auth/invalid-credential': 'Check your Ferdium username and password.',
      'auth/too-many-requests': 'Too many attempts. Try again later.',
      'auth/multi-factor-auth-required': 'This Firebase account requires an additional verification factor.'
    })[error.code] || error.message;
  } finally {
    await signOut(verificationAuth).catch(() => {});
    password.value = '';
    submit.disabled = false;
  }
});

try {
  await setPersistence(auth, browserLocalPersistence);
  submit.disabled = false;
} catch {
  status.textContent = 'Sign-in storage is unavailable in this browser.';
}
