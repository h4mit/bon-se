import '@bon3/design-system/bottom-navigation';
import '@bon3/design-system/bottom-navigation-item';

document.addEventListener('bon3-select', event => {
   const target = event.target;
   if (
      target instanceof HTMLElement &&
      target.matches('bon3-bottom-navigation-item')
   ) {
      for (const item of Array.from(target.parentElement?.children ?? [])) {
         item.toggleAttribute('selected', item === target);
      }
   }
});
