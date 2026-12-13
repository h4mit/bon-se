import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ServicesRegistry } from '../services-registry/services-registry';
import { RegistryPreview } from './registry-preview';

@Component({
   selector: 'mcp-registry-page',
   imports: [ServicesRegistry, RegistryPreview],
   templateUrl: './registry-page.html',
   changeDetection: ChangeDetectionStrategy.OnPush
})
export class RegistryPage {}
