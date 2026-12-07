import { canonicalPhone } from './view.js';

export function readCredentials(form, registering, text) {
   const data = Object.fromEntries(new FormData(form));
   const phone = canonicalPhone(data.phone);
   form.elements.phone.setCustomValidity(phone ? '' : text.invalidPhone);
   if (registering) {
      form.elements.name.setCustomValidity(
         data.name.trim().length < 2 ? text.invalidName : ''
      );
      form.elements.confirm.setCustomValidity(
         data.confirm === data.password ? '' : text.mismatch
      );
   }
   if (!form.reportValidity()) return null;
   const body = { phone, password: data.password };
   if (registering) body.name = data.name.trim();
   return body;
}

export async function authenticate(mode, input, signal) {
   const response = await fetch(`/demo-api/auth/${mode}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal
   });
   const result = await response.json();
   if (response.ok && result.user?.id) return;
   throw new Error(result.error ?? 'failed');
}
