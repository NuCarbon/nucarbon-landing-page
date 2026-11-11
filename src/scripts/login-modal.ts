// Google sign-in for components/auth/LoginForm.astro, on /entrar and inside LoginModal.astro.
import { loginUrl, signInAndSyncDraft } from './auth';
import { requireElement, wireModal } from './dom';

/**
 * Signs in (and saves a pending calculator draft) when the form's Google button is clicked,
 * then runs `onSignedIn`. Sign-in errors are shown in the form. Returns a function that
 * restores the form's initial state.
 */
export function initializeLoginForm(form: HTMLElement, onSignedIn: () => void): () => void {
  const button = requireElement<HTMLButtonElement>(form, '[data-google-sign-in]');
  const error = requireElement(form, '[data-login-error]');
  const label = button.textContent?.trim() ?? '';

  button.addEventListener('click', async () => {
    button.disabled = true;
    error.hidden = true;
    try {
      await signInAndSyncDraft();
    } catch (cause) {
      error.textContent =
        cause instanceof Error ? cause.message : 'Não foi possível entrar. Tente novamente.';
      error.hidden = false;
      button.textContent = 'Tentar novamente';
      return;
    } finally {
      button.disabled = false;
    }
    onSignedIn();
  });

  return () => {
    error.hidden = true;
    button.textContent = label;
  };
}

let resetForm: (() => void) | undefined;

const findDialog = () => document.querySelector<HTMLDialogElement>('[data-login-modal]');

/** Opens the sign-in dialog; pages without it fall back to /entrar. */
export function openLoginModal(): void {
  const dialog = findDialog();
  if (!dialog) {
    location.assign(loginUrl());
    return;
  }

  resetForm?.();
  dialog.showModal();
  dialog.querySelector<HTMLElement>('[data-google-sign-in]')?.focus();
}

export function initializeLoginModal(): void {
  const dialog = findDialog();
  if (!dialog) return;

  resetForm = initializeLoginForm(requireElement(dialog, '[data-login-form]'), () =>
    dialog.close(),
  );
  wireModal(dialog);
}
