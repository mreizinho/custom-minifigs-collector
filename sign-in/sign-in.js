import { auth, administratorUid, requestSignInCode } from '../collector-auth.js?v=1';
import {
  browserLocalPersistence, setPersistence, signInWithEmailAndPassword
} from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js';

const form = document.querySelector('form');
const { email, password, code } = form.elements;
const submit = form.querySelector('[type="submit"]');
const restart = form.querySelector('[type="button"]');
const status = form.querySelector('[role="status"]');
let verifyCode;

function showCode(show) {
  email.closest('label').hidden = show;
  password.closest('label').hidden = show;
  email.disabled = show;
  password.disabled = show;
  code.closest('label').hidden = !show;
  code.required = show;
  restart.hidden = !show;
  submit.textContent = show ? 'Verify and sign in' : 'Sign in';
}

restart.onclick = () => {
  verifyCode = undefined;
  form.reset();
  showCode(false);
  status.textContent = '';
  email.focus();
};

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  submit.disabled = true;
  restart.disabled = true;
  status.textContent = '';
  try {
    if (verifyCode) {
      await verifyCode(code.value);
      sessionStorage.setItem('collector-password-sign-in', '1');
      location.replace('/');
      return;
    }
    const stopPasswordOnlySignIn = auth.beforeAuthStateChanged(user => {
      if (user) throw new Error('SMS verification is required.');
    });
    try {
      await signInWithEmailAndPassword(auth, email.value.trim(), password.value);
    } catch (error) {
      if (error.code !== 'auth/multi-factor-auth-required') throw error;
      const complete = await requestSignInCode(error, form.querySelector('[data-recaptcha]'));
      verifyCode = async value => {
        const stopOtherAccounts = auth.beforeAuthStateChanged(user => {
          if (user && user.uid !== administratorUid) throw new Error('Ferdium sign-in is restricted to the administrator account.');
        });
        try {
          await complete(value);
        } finally {
          stopOtherAccounts();
        }
      };
      password.value = '';
      showCode(true);
      status.textContent = 'Enter the verification code sent to your mobile number.';
      code.focus();
    } finally {
      stopPasswordOnlySignIn();
    }
  } catch (error) {
    status.textContent = ({
      'auth/invalid-credential': 'Check your email and CM Collector password.',
      'auth/login-blocked': 'Use the administrator account with SMS verification enabled.',
      'auth/invalid-verification-code': 'Check the SMS code and try again.',
      'auth/code-expired': 'The code expired. Choose Start over to request a new one.'
    })[error.code] || error.message;
  } finally {
    submit.disabled = false;
    restart.disabled = false;
  }
});

try {
  await setPersistence(auth, browserLocalPersistence);
  submit.disabled = false;
} catch {
  status.textContent = 'Sign-in storage is unavailable in this browser.';
}
