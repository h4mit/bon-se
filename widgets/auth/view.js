const eye =
   '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 12s3.2-7 10-7 10 7 10 7-3.2 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="m3 3 18 18"/></svg>';

function secret(key, text, isRegister) {
   const policy = isRegister && key === 'password';
   return `<label class="field" for="${key}">${text[key]}</label>
      <div class="secret"><input id="${key}" name="${key}" type="password" dir="ltr"
         autocomplete="${isRegister ? 'new-password' : 'current-password'}" required
         ${isRegister ? 'minlength="8"' : ''} maxlength="128" ${policy ? 'aria-describedby="password-hint"' : ''}>
         <button type="button" class="eye" data-field="${key}" aria-controls="${key}"
            aria-label="${text.show} · ${text[key]}">${eye}</button></div>
      ${policy ? `<small id="password-hint">${text.policy}</small>` : ''}`;
}

export function authView(text, locale, mode, canRegister) {
   const registering = mode === 'register';
   const mark = locale === 'fa' ? 'Persian' : 'Latin';
   return `<div class="panel" dir="${locale === 'fa' ? 'rtl' : 'ltr'}" lang="${locale}">
      <header class="identity ${text.mark ? 'branded' : ''}">
         <div class="brand" role="img" aria-label="${text.bank}">
            <img class="symbol" src="/logos/Bon3-Symbol.svg" alt="">
            ${text.mark ? `<strong class="monogram" dir="ltr">${text.mark}</strong><span>${text.bank}</span>` : `<img class="wordmark" src="/logos/Bon3-${mark}.svg" alt=""><span>${text.bankLabel}</span>`}
         </div><p>${text.motto}</p>
      </header>
      <section aria-labelledby="access-title">
         ${
            canRegister
               ? `<nav aria-label="${text.access}">
            <button type="button" data-mode="login" ${registering ? '' : 'aria-current="page"'}>${text.login}</button>
            <button type="button" data-mode="register" ${registering ? 'aria-current="page"' : ''}>${text.register}</button>
         </nav>`
               : ''
         }
         <h1 id="access-title">${registering ? text.registerTitle : text.loginTitle}</h1>
         <p class="hint">${registering ? text.registerHelp : text.loginHelp}</p>
         <form>
            ${
               registering
                  ? `<label class="field" for="name">${text.name}</label>
               <input id="name" name="name" autocomplete="nickname" minlength="2" maxlength="80" required>`
                  : ''
            }
            <label class="field" for="phone">${text.phone}</label>
            <input id="phone" name="phone" type="tel" inputmode="tel" autocomplete="${registering ? 'tel' : 'username'}"
               dir="ltr" placeholder="0912 000 0000" maxlength="22" required>
            ${secret('password', text, registering)}${registering ? secret('confirm', text, true) : ''}
            <p class="feedback" role="alert"></p>
            <button class="submit" type="submit">${registering ? text.create : text.submit}</button>
         </form>
         <p class="status" role="status"></p>
      </section>
   </div>`;
}

export function canonicalPhone(value) {
   const digits = value
      .trim()
      .replace(/[\u0660-\u0669\u06f0-\u06f9]/g, letter =>
         String(letter.charCodeAt(0) % 16)
      )
      .replace(/[\s-]/g, '')
      .replace(/^(?:\+98|0098)/, '0');
   return /^09\d{9}$/.test(digits) ? digits : '';
}

export function togglePassword(button, root, text) {
   const key = button.dataset.field;
   const input = root.getElementById(key);
   const reveal = input.type === 'password';
   input.type = reveal ? 'text' : 'password';
   button.classList.toggle('revealed', reveal);
   button.setAttribute(
      'aria-label',
      (reveal ? text.hide : text.show) + ' · ' + text[key]
   );
}
