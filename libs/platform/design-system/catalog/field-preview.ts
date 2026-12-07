import { html, nothing } from 'lit';

export const fieldEntry = {
   title: ['Field', 'فیلد فرم'],
   group: ['Forms', 'فرم‌ها'],
   glyph: 'field',
   detail: [
      'Connect a visible label and helpful instructions to a native form control.',
      'عنوان قابل‌مشاهده و راهنما را به کنترل بومی فرم متصل کنید.'
   ],
   attrs: [
      ['label', 'slot'],
      ['default', 'slot · input, textarea, select'],
      ['hint / help', 'slots · guidance'],
      ['error', 'slot · validation message'],
      ['aria-invalid', 'native control · true / false']
   ],
   sample:
      '<bon3-field>\n  <label slot="label" for="amount">Amount</label>\n  <input id="amount" inputmode="decimal" aria-describedby="amount-hint">\n  <span slot="hint" id="amount-hint">Enter the transfer amount.</span>\n</bon3-field>'
} as const;

export function fieldPreview(
   text: (fa: string, en: string) => string,
   miniature: boolean,
   invalid: boolean,
   setInvalid: (invalid: boolean) => void
) {
   function validate(event: Event) {
      const input = event.currentTarget as HTMLInputElement;
      if (event.type === 'blur' || invalid) setInvalid(!input.validity.valid);
   }

   const messageId = invalid ? 'sample-amount-error' : 'sample-amount-hint';
   return html`<bon3-field class="sample-field">
      <label slot="label" for="sample-amount">${text('مبلغ', 'Amount')}</label>
      <input
         id="sample-amount"
         type="number"
         inputmode="decimal"
         min="0.01"
         step="0.01"
         required
         aria-invalid=${invalid ? 'true' : 'false'}
         aria-describedby=${miniature ? nothing : messageId}
         @input=${validate}
         @blur=${validate}
      />
      ${
         miniature
            ? nothing
            : invalid
              ? html`<span slot="error" id=${messageId}
                   >${text('مبلغی از ۰٫۰۱ به بالا با حداکثر دو رقم اعشار وارد کنید.', 'Enter at least 0.01, with up to two decimal places.')}</span
                >`
              : html`<span slot="hint" id=${messageId}
                   >${text('مبلغ انتقال را وارد کنید.', 'Enter the transfer amount.')}</span
                >`
      }
   </bon3-field>`;
}
