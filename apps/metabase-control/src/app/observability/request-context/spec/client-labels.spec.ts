import { clientLabels } from '../helper/client-labels';

describe('clientLabels', () => {
   it.each([
      [
         'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36',
         'android',
         'chrome'
      ],
      [
         'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36 Version/4.0 Chrome/131.0 Mobile Safari/537.36',
         'android',
         'webview'
      ],
      [
         'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1',
         'ios',
         'safari'
      ],
      [
         'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0',
         'windows',
         'edge'
      ],
      [
         'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
         'linux',
         'firefox'
      ],
      [
         'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15',
         'macos',
         'safari'
      ],
      ['node', 'other', 'other']
   ])('reads %s', (userAgent, os, browser) => {
      expect(clientLabels(userAgent)).toEqual({
         'metabase.client.os': os,
         'metabase.client.browser': browser
      });
   });

   it('adds nothing without a user agent', () => {
      expect(clientLabels(undefined)).toEqual({});
   });
});
