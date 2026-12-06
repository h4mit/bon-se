import '@teyf/design-system/banking/bottom-navigation';
import { configureTeyfComponents } from '@teyf/design-system/configure';

const events: string[] = [];
(window as unknown as { navHarness: { events: string[] } }).navHarness = {
   events
};

configureTeyfComponents({
   lottie: async () => ({
      loadAnimation({ container }: { container: Element }) {
         events.push('load');
         container.append(
            document.createElementNS('http://www.w3.org/2000/svg', 'svg')
         );
         return {
            totalFrames: 12,
            setSpeed() {},
            goToAndStop() {},
            stop() {
               events.push('stop');
            },
            play() {
               events.push('play');
            },
            destroy() {
               events.push('destroy');
            }
         };
      }
   })
});
