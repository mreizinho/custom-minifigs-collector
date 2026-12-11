import { auth, administratorUid } from '../collector-auth.js?v=2';
import {
  EmailAuthProvider, linkWithCredential, multiFactor, TotpMultiFactorGenerator, validatePassword
} from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js';

const form = document.querySelector('#ferdiumSetup');
const status = document.querySelector('#ferdiumSetupStatus');
const { password, code } = form.elements;
const setupKey = form.querySelector('#ferdiumSetupKey');
const button = form.querySelector('button');
let pending;

function showCode(show) {
  code.closest('label').hidden = !show;
  code.required = show;
  password.disabled = show;
  setupKey.closest('div').hidden = !show;
  if (!show) setupKey.textContent = '';
  button.textContent = show ? 'Verify and enable' : 'Enable Ferdium sign-in';
}

export async function renderFerdiumSetup(user) {
  form.reset();
  pending = undefined;
  showCode(false);
  form.hidden = true;
  status.textContent = '';
  if (user?.uid !== administratorUid) return;
  const token = await user.getIdTokenResult();
  if (auth.currentUser?.uid !== user.uid) return;
  const hasAuthenticator = multiFactor(user).enrolledFactors.some(factor => factor.factorId === TotpMultiFactorGenerator.FACTOR_ID);
  const hasPassword = user.providerData.some(provider => provider.providerId === 'password');
  if (hasAuthenticator && hasPassword) {
    status.textContent = 'Ferdium sign-in is enabled.';
    return;
  }
  if (token.signInProvider !== 'google.com' || !user.emailVerified) {
    status.textContent = 'Sign in with the verified administrator Google account to enable Ferdium sign-in.';
    return;
  }
  password.closest('label').hidden = hasPassword;
  password.required = !hasPassword;
  form.hidden = false;
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (button.disabled) return;
  const user = auth.currentUser;
  if (user?.uid !== administratorUid) return;
  button.disabled = true;
  try {
    const token = await user.getIdTokenResult();
    if (token.signInProvider !== 'google.com' || !user.emailVerified) {
      throw new Error('Sign in with the verified administrator Google account first.');
    }
    if (pending) {
      const { secret, credential } = pending;
      const assertion = TotpMultiFactorGenerator.assertionForEnrollment(secret, code.value.trim());
      await multiFactor(user).enroll(assertion, 'CM Collector authenticator');
      if (auth.currentUser?.uid !== user.uid) return;
      pending = undefined;
      await renderFerdiumSetup(user);
      if (credential) await linkWithCredential(user, credential);
      await renderFerdiumSetup(user);
      return;
    }
    let credential;
    if (password.required) {
      if (!(await validatePassword(auth, password.value)).isValid) {
        throw new Error('Choose a password that meets the Firebase project’s password policy.');
      }
      credential = EmailAuthProvider.credential(user.email, password.value);
    }
    if (auth.currentUser?.uid !== user.uid) return;
    const factors = multiFactor(user);
    if (factors.enrolledFactors.some(factor => factor.factorId === TotpMultiFactorGenerator.FACTOR_ID)) {
      if (credential) await linkWithCredential(user, credential);
      await renderFerdiumSetup(user);
      return;
    }
    const secret = await TotpMultiFactorGenerator.generateSecret(await factors.getSession());
    if (auth.currentUser?.uid !== user.uid) return;
    pending = { secret, credential };
    password.value = '';
    showCode(true);
    setupKey.textContent = secret.secretKey;
    status.textContent = 'Enter the current code from your authenticator app.';
    code.focus();
  } catch (error) {
    status.textContent = ({
      'auth/operation-not-allowed': 'Enable Email/Password sign-in and TOTP multi-factor authentication in Firebase first.',
      'auth/unsupported-first-factor': 'Enable TOTP multi-factor authentication in Firebase with Identity Platform first.',
      'auth/requires-recent-login': 'Sign out and sign in with Google again, then retry.',
      'auth/invalid-verification-code': 'Check the current code in your authenticator app and try again.',
      'auth/code-expired': 'The setup key expired. Reload this page and add the new key to your authenticator app.'
    })[error.code] || error.message;
  } finally {
    button.disabled = false;
  }
});
