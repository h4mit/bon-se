import { Directive } from '@angular/core';

// Element definitions come from the host runtime. These selectors keep Angular's
// template checking enabled without shipping a second implementation.
@Directive({ selector: 'bon3-button', standalone: true })
export class Bon3Button {}

@Directive({ selector: 'bon3-alert', standalone: true })
export class Bon3Alert {}
