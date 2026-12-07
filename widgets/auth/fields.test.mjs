import assert from 'node:assert/strict';
import test from 'node:test';
import { canonicalPhone } from './view.js';

test('normalizes local and international mobile input independently of device keyboard', () => {
   for (const phone of [
      '۰۹۱۲ ۰۰۰ ۰۰۰۰',
      '٠٩١٢-٠٠٠-٠٠٠٠',
      '+98 912 000 0000',
      '0098 912 000 0000'
   ])
      assert.equal(canonicalPhone(phone), '09120000000');
});

test('rejects incomplete or non-mobile phone input', () => {
   for (const phone of ['', '09120000', '+1 555 555 0000', '02100000000']) {
      assert.equal(canonicalPhone(phone), '');
   }
});
