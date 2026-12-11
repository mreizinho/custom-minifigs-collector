import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js';
import {
  getAuth, getMultiFactorResolver, PhoneAuthProvider, PhoneMultiFactorGenerator, RecaptchaVerifier, TotpMultiFactorGenerator
} from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js';

export const app = initializeApp({
  apiKey: 'AIzaSyDUOiBJMfjHyFISy_U7rA7ldKKnoZ05QvQ',
  authDomain: 'custom-figures-collector.firebaseapp.com',
  projectId: 'custom-figures-collector',
  storageBucket: 'custom-figures-collector.firebasestorage.app',
  messagingSenderId: '725550496124',
  appId: '1:725550496124:web:6e2910da4ee2f60bcc8cf9'
});
export const auth = getAuth(app);
export const administratorUid = 'rh8WrITlLTXrsDj5mbJHzA1D4Bk2';

async function sendSms(container, options) {
  const widget = document.createElement('div');
  container.append(widget);
  let verifier;
  try {
    verifier = new RecaptchaVerifier(auth, widget, { size: 'invisible' });
    const id = await new PhoneAuthProvider(auth).verifyPhoneNumber(options, verifier);
    return code => PhoneMultiFactorGenerator.assertion(PhoneAuthProvider.credential(id, code.trim()));
  } finally {
    verifier?.clear();
    widget.remove();
  }
}

export function getAuthenticatorChallenge(error) {
  const resolver = getMultiFactorResolver(auth, error);
  const factor = resolver.hints.find(hint => hint.factorId === TotpMultiFactorGenerator.FACTOR_ID);
  if (!factor) return null;
  return code => resolver.resolveSignIn(TotpMultiFactorGenerator.assertionForSignIn(factor.uid, code.trim()));
}

async function getLegacySmsChallenge(error, container) {
  const resolver = getMultiFactorResolver(auth, error);
  const multiFactorHint = resolver.hints.find(hint => hint.factorId === PhoneMultiFactorGenerator.FACTOR_ID);
  if (!multiFactorHint) throw new Error('This account has no SMS verification method.');
  const assertion = await sendSms(container, { multiFactorHint, session: resolver.session });
  return code => resolver.resolveSignIn(assertion(code));
}

export function completeGoogleSignInWithMfa(error) {
  const authenticatorChallenge = getAuthenticatorChallenge(error);
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'googleMfaTitle');
  dialog.innerHTML = `
    <h2 id="googleMfaTitle">Verify your sign-in</h2>
    <form>
      <label>${authenticatorChallenge ? 'Authenticator code' : 'SMS code'} <input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>
      <button type="submit" disabled>Verify</button>
      <button type="button">Cancel</button>
      <p role="status"></p>
    </form>
    <div data-recaptcha></div>`;
  const form = dialog.querySelector('form');
  const verify = form.querySelector('[type="submit"]');
  const status = form.querySelector('[role="status"]');
  document.body.append(dialog);
  dialog.showModal();
  return new Promise((resolve, reject) => {
    let working = true;
    dialog.querySelector('[type="button"]').onclick = () => { if (!working) dialog.close(); };
    dialog.oncancel = event => { if (working) event.preventDefault(); };
    dialog.onclose = () => {
      dialog.remove();
      reject(new Error('Verification cancelled.'));
    };
    if (!authenticatorChallenge) status.textContent = 'Sending a verification code…';
    const challenge = authenticatorChallenge || getLegacySmsChallenge(error, dialog.querySelector('[data-recaptcha]'));
    Promise.resolve(challenge).then(complete => {
      working = false;
      verify.disabled = false;
      form.elements.code.focus();
      status.textContent = authenticatorChallenge
        ? 'Enter the current code from your authenticator app.'
        : 'Enter the code sent to your mobile number.';
      form.onsubmit = async event => {
        event.preventDefault();
        if (working) return;
        working = true;
        verify.disabled = true;
        try {
          resolve(await complete(form.elements.code.value));
          dialog.close();
        } catch (verificationError) {
          status.textContent = verificationError.message;
          verify.disabled = false;
        } finally {
          working = false;
        }
      };
    }).catch(sendError => {
      reject(sendError);
      dialog.close();
    });
  });
}
