import { auth, administratorUid } from '../collector-auth.js?v=2';
import { getFerdiumUsername, ownerEmail, saveFerdiumUsername, usernamePattern } from '../ferdium-access.js?v=2';
import {
  EmailAuthProvider, linkWithCredential, updatePassword, validatePassword
} from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js';

const form = document.querySelector('#ferdiumSetup');
const status = document.querySelector('#ferdiumSetupStatus');
const { username, password } = form.elements;
const button = form.querySelector('button');

function hasPassword(user) {
  return user.providerData.some(provider => provider.providerId === 'password');
}

export async function renderFerdiumSetup(user) {
  form.reset();
  form.hidden = true;
  status.textContent = '';
  if (user?.uid !== administratorUid || user.email?.toLowerCase() !== ownerEmail) return;
  const savedUsername = await getFerdiumUsername();
  if (auth.currentUser !== user) return;
  username.value = savedUsername;
  password.required = !hasPassword(user);
  password.placeholder = password.required ? '' : 'Leave blank to keep your password';
  form.hidden = false;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  const user = auth.currentUser;
  if (button.disabled || user?.uid !== administratorUid || user.email?.toLowerCase() !== ownerEmail) return;
  const name = username.value.trim().toLowerCase();
  if (!usernamePattern.test(name)) {
    status.textContent = 'Use 3–32 letters, numbers, dots, underscores or hyphens.';
    return;
  }
  button.disabled = true;
  status.textContent = '';
  try {
    const token = await user.getIdTokenResult();
    if (auth.currentUser !== user || token.signInProvider !== 'google.com') throw new Error('Sign in with the administrator Google account first.');
    const enteredPassword = password.value;
    if (enteredPassword) {
      if (!(await validatePassword(auth, enteredPassword)).isValid) throw new Error('Choose a password that meets the Firebase project’s password policy.');
      if (auth.currentUser !== user) return;
      if (hasPassword(user)) await updatePassword(user, enteredPassword);
      else await linkWithCredential(user, EmailAuthProvider.credential(ownerEmail, enteredPassword));
    } else if (!hasPassword(user)) {
      throw new Error('Choose a Ferdium password.');
    }
    if (auth.currentUser !== user) return;
    await saveFerdiumUsername(name);
    await renderFerdiumSetup(user);
    if (auth.currentUser === user) status.textContent = 'Ferdium sign-in details saved.';
  } catch (error) {
    status.textContent = ({
      'auth/requires-recent-login': 'Sign out and sign in with Google again, then retry.',
      'auth/operation-not-allowed': 'Enable Email/Password sign-in in Firebase Authentication first.'
    })[error.code] || error.message;
  } finally {
    password.value = '';
    button.disabled = false;
  }
});
