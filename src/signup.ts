import './signup.css';

// Adds a "Confirm password" field to the sign up form and blocks sign up until both match.
export function installConfirmPassword() {
  const signupBox = () => Array.from(document.querySelectorAll<HTMLElement>('.auth-box.auth-page')).find((box) => box.querySelector('h2')?.textContent === 'Create your account');

  const sync = () => {
    const box = signupBox();
    const existing = document.querySelector<HTMLElement>('.confirm-wrap');
    if (!box) { existing?.remove(); return; }
    const first = box.querySelector<HTMLInputElement>('.password-field input');
    if (!first) return;
    let wrap = existing;
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'confirm-wrap';
      wrap.innerHTML = '<label for="confirm-password">Confirm password</label><input id="confirm-password" autocomplete="new-password" placeholder="Type your password again"><small role="alert"></small>';
      box.querySelector('.password-field')!.after(wrap);
    }
    const second = wrap.querySelector('input')!;
    if (second.type !== first.type) second.type = first.type;
  };

  new MutationObserver(sync).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['type'] });

  document.addEventListener('click', (event) => {
    const button = (event.target as HTMLElement).closest('.auth-box .full-btn');
    if (!button || button.textContent !== 'Create account') return;
    const box = signupBox();
    const first = box?.querySelector<HTMLInputElement>('.password-field input');
    const second = box?.querySelector<HTMLInputElement>('.confirm-wrap input');
    const message = box?.querySelector('.confirm-wrap small');
    if (!first || !second || !message) return;
    const matches = first.value === second.value;
    message.textContent = matches ? '' : 'Your passwords do not match.';
    if (!matches) { event.preventDefault(); event.stopPropagation(); second.focus(); }
  }, true);
}
