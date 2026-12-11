import { auth, administratorUid, sendSms } from '../collector-auth.js?v=1';
import {
  EmailAuthProvider, linkWithCredential, multiFactor, PhoneMultiFactorGenerator, validatePassword
} from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js';

const form = document.querySelector('#ferdiumSetup');
const status = document.querySelector('#ferdiumSetupStatus');
const { password, phone, code } = form.elements;
const button = form.querySelector('button');
let pending;

function showCode(show) {
  code.closest('label').hidden = !show;
  code.required = show;
  password.disabled = show;
  phone.disabled = show;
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
  const hasSms = multiFactor(user).enrolledFactors.some(factor => factor.factorId === PhoneMultiFactorGenerator.FACTOR_ID);
  const hasPassword = user.providerData.some(provider => provider.providerId === 'password');
  if (hasSms && hasPassword) {
    status.textContent = 'Ferdium sign-in is enabled.';
    return;
  }
  if (token.signInProvider !== 'google.com' || !user.emailVerified) {
    status.textContent = 'Sign in with the verified administrator Google account to enable Ferdium sign-in.';
    return;
  }
  phone.closest('label').hidden = hasSms;
  phone.required = !hasSms;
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
      const { assertion, credential } = pending;
      await multiFactor(user).enroll(assertion(code.value), 'Ferdium SMS');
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
    if (!phone.required) {
      if (credential) await linkWithCredential(user, credential);
      await renderFerdiumSetup(user);
      return;
    }
    const phoneNumber = phone.value.trim();
    if (!/^\+[1-9]\d{6,14}$/.test(phoneNumber)) throw new Error('Enter your mobile number with its country code.');
    const assertion = await sendSms(form.querySelector('[data-recaptcha]'), {
      phoneNumber, session: await multiFactor(user).getSession()
    });
    if (auth.currentUser?.uid !== user.uid) return;
    pending = { assertion, credential };
    password.value = '';
    showCode(true);
    status.textContent = 'Enter the verification code sent to your mobile number.';
    code.focus();
  } catch (error) {
    status.textContent = ({
      'auth/operation-not-allowed': 'Enable Email/Password sign-in and SMS multi-factor authentication in Firebase Authentication first.',
      'auth/requires-recent-login': 'Sign out and sign in with Google again, then retry.',
      'auth/code-expired': 'The SMS code expired. Reload this page and try again.'
    })[error.code] || error.message;
  } finally {
    button.disabled = false;
  }
});
