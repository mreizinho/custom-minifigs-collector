import { auth, administratorUid, completeGoogleSignInWithMfa } from '../collector-auth.js?v=2';
import { getFerdiumUsername, ownerEmail, saveFerdiumUsername, usernamePattern } from '../ferdium-access.js?v=2';
import {
  EmailAuthProvider, GoogleAuthProvider, linkWithCredential, reauthenticateWithPopup, updatePassword, validatePassword
} from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js';

const form = document.querySelector('#ferdiumSetup');
const status = document.querySelector('#ferdiumSetupStatus');
const { username, password } = form.elements;
const button = form.querySelector('button');

function hasPassword(user) {
  return user.providerData.some(provider => provider.providerId === 'password');
}

async function verifyAdministrator(user, force = false) {
  const token = await user.getIdTokenResult();
  if (auth.currentUser?.uid !== user.uid) throw new Error('The active account changed. Sign in with Google again.');
  if (!force && token.signInProvider === 'google.com') return auth.currentUser;

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ login_hint: ownerEmail });
  status.textContent = 'Confirm your administrator account with Google.';
  try {
    await reauthenticateWithPopup(auth.currentUser, provider);
  } catch (error) {
    if (error.code !== 'auth/multi-factor-auth-required') throw error;
    await completeGoogleSignInWithMfa(error);
  }
  const currentUser = auth.currentUser;
  if (currentUser?.uid !== user.uid || (await currentUser.getIdTokenResult()).signInProvider !== 'google.com') {
    throw new Error('Sign out of the Admin Console and sign back in with Google, then retry.');
  }
  return currentUser;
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
  let usernameSaved = false;
  try {
    const enteredPassword = password.value;
    if (enteredPassword) {
      if (!(await validatePassword(auth, enteredPassword)).isValid) throw new Error('Choose a password that meets the Firebase project’s password policy.');
    } else if (!hasPassword(user)) {
      throw new Error('Choose a Ferdium password.');
    }
    let activeUser = await verifyAdministrator(user);
    await saveFerdiumUsername(name);
    usernameSaved = true;
    if (enteredPassword) {
      const savePassword = account => hasPassword(account)
        ? updatePassword(account, enteredPassword)
        : linkWithCredential(account, EmailAuthProvider.credential(ownerEmail, enteredPassword));
      if (auth.currentUser?.uid !== activeUser.uid) return;
      try {
        await savePassword(activeUser);
      } catch (error) {
        if (error.code !== 'auth/requires-recent-login') throw error;
        activeUser = await verifyAdministrator(activeUser, true);
        await savePassword(activeUser);
      }
    }
    if (auth.currentUser?.uid !== user.uid) return;
    await renderFerdiumSetup(auth.currentUser);
    if (auth.currentUser?.uid === user.uid) status.textContent = 'Ferdium sign-in details saved.';
  } catch (error) {
    const message = ({
      'auth/popup-blocked': 'Allow the Google sign-in popup and try again.',
      'auth/requires-recent-login': 'Sign out and sign in with Google again, then retry.',
      'auth/operation-not-allowed': 'Enable Email/Password sign-in in Firebase Authentication first.'
    })[error.code] || error.message;
    status.textContent = usernameSaved ? `Username saved. ${message}` : message;
  } finally {
    password.value = '';
    button.disabled = false;
  }
});
