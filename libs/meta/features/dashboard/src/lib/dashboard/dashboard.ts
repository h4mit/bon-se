import { Component, ChangeDetectionStrategy } from '@angular/core';
import { PageLayout } from '@metabase-workspace/meta/portal-runtime';

@Component({
   selector: 'lib-dashboard',
   imports: [PageLayout],
   templateUrl: './dashboard.html',
   changeDetection: ChangeDetectionStrategy.OnPush,
   styleUrl: './dashboard.scss'
})
export class Dashboard {}
