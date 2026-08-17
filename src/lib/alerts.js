/* =====================================================================
   ALERTS — every confirmation goes through sweetalert2. Native
   confirm() and alert() are never used.

   Dark mode is honoured by reading the `dark` class off <html> at call
   time rather than by subscribing to the theme, because these are
   fire-and-forget dialogs that never re-render.
   ===================================================================== */
import Swal from 'sweetalert2';
import { BRAND } from '../context/ThemeContext.jsx';

const isDark = () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

const base = () => ({
  background: isDark() ? '#1f2937' : '#ffffff',
  color: isDark() ? '#f9fafb' : '#111827',
  confirmButtonColor: BRAND.primary,
  cancelButtonColor: isDark() ? '#374151' : '#e5e7eb',
  reverseButtons: true,
  focusCancel: true,
  customClass: { popup: 'text-sm' },
});

/* A destructive action. Red confirm, cancel focused, and the sentence
   states what will actually be lost. */
export async function confirmDanger({ title, text, confirmText = 'Delete', html }) {
  const r = await Swal.fire({
    ...base(),
    icon: 'warning',
    title,
    text: html ? undefined : text,
    html,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: 'Cancel',
    confirmButtonColor: '#dc2626',
  });
  return r.isConfirmed;
}

export async function confirmAction({ title, text, confirmText = 'Confirm', html, icon = 'question' }) {
  const r = await Swal.fire({
    ...base(),
    icon,
    title,
    text: html ? undefined : text,
    html,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: 'Cancel',
  });
  return r.isConfirmed;
}

export async function promptText({ title, text, placeholder = '', confirmText = 'Save', required = false }) {
  const r = await Swal.fire({
    ...base(),
    title,
    text,
    input: 'text',
    inputPlaceholder: placeholder,
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: 'Cancel',
    inputValidator: required ? (v) => (!v || !v.trim() ? 'This cannot be blank.' : undefined) : undefined,
  });
  return r.isConfirmed ? r.value : null;
}

export const confirmDiscard = () =>
  confirmDanger({
    title: 'Discard your changes?',
    text: 'Anything you have typed in this drawer will be lost.',
    confirmText: 'Discard',
  });

export function toast(title, icon = 'success') {
  return Swal.fire({
    ...base(),
    toast: true,
    position: 'top-end',
    icon,
    title,
    showConfirmButton: false,
    timer: 2600,
    timerProgressBar: true,
  });
}

export function alertInfo({ title, html, icon = 'info' }) {
  return Swal.fire({ ...base(), icon, title, html, confirmButtonText: 'Done' });
}
