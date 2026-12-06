import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TeyfButton } from '@teyf/angular/button';

@Component({
   standalone: true,
   changeDetection: ChangeDetectionStrategy.OnPush,
   imports: [RouterLink, TeyfButton],
   selector: 'mbw-detail',
   template: `
      <header>
         <span>{{ kindLabel }}</span>
         <h2>{{ title }}</h2>
      </header>

      <p>{{ content }}</p>

      <nav class="actions">
         <teyf-button variant="default" outline routerLink="/">
            {{ homeLabel }}
         </teyf-button>
      </nav>
   `,
   styleUrl: './detail.component.scss'
})
export class DetailComponent {
   readonly kindLabel = 'Angular Widget';
   readonly title = $localize`:@@widget.detail.title:جزئیات`;
   readonly content = $localize`:@@widget.detail.content:محتوای تفصیلی خود را اینجا قرار دهید.`;
   readonly homeLabel = $localize`:@@widget.detail.home:بازگشت به خانه`;
}
