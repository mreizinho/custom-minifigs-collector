import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js';
import {
  getAuth, getMultiFactorResolver, PhoneAuthProvider, PhoneMultiFactorGenerator, RecaptchaVerifier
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

export async function sendSms(container, options) {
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

export async function requestSignInCode(error, container) {
  const resolver = getMultiFactorResolver(auth, error);
  const multiFactorHint = resolver.hints.find(hint => hint.factorId === PhoneMultiFactorGenerator.FACTOR_ID);
  if (!multiFactorHint) throw new Error('This account has no SMS verification method.');
  const assertion = await sendSms(container, { multiFactorHint, session: resolver.session });
  return code => resolver.resolveSignIn(assertion(code));
}

export function completeGoogleSignInWithSms(error) {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'googleSmsTitle');
  dialog.innerHTML = `
    <h2 id="googleSmsTitle">Verify your sign-in</h2>
    <form>
      <label>SMS code <input name="code" inputmode="numeric" autocomplete="one-time-code" required></label>
      <button type="submit" disabled>Verify</button>
      <button type="button">Cancel</button>
      <p role="status">Sending a verification code…</p>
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
    requestSignInCode(error, dialog.querySelector('[data-recaptcha]')).then(complete => {
      working = false;
      verify.disabled = false;
      form.elements.code.focus();
      status.textContent = 'Enter the code sent to your mobile number.';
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
