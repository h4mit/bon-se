import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Bon3Button } from '../../design-elements';

@Component({
   standalone: true,
   changeDetection: ChangeDetectionStrategy.OnPush,
   imports: [RouterLink, Bon3Button],
   selector: 'b3w-detail',
   templateUrl: './detail.component.html',
   styleUrl: './detail.component.scss'
})
export class DetailComponent {
   readonly kindLabel = 'Angular Widget';
   readonly title = $localize`:@@widget.detail.title:جزئیات`;
   readonly content = $localize`:@@widget.detail.content:محتوای تفصیلی خود را اینجا قرار دهید.`;
   readonly homeLabel = $localize`:@@widget.detail.home:بازگشت به خانه`;
}
