import type { PageLayoutForm } from '../types/page-layout-builder.form.types';
import type { PortalIconType } from '@metabase-workspace/control/contracts';
import { FormBuilder, Validators } from '@angular/forms';
import {
   PageActionBar,
   PageKycVisibility,
   PageLayout
} from '../types/page-layout-builder.types';

export function createPageLayoutForm(fb: FormBuilder) {
   return fb.nonNullable.group({
      portalName: ['', [Validators.required]],
      pageName: ['dashboard', [Validators.required]],
      path: ['', [Validators.required]],
      category: ['pages', [Validators.required]],
      icon: ['PAGE', [Validators.required]],
      iconType: ['static' as PortalIconType],
      backgroundImage: [''],
      backgroundColor: [''],
      fullBleed: [false],
      padding: [''],
      hasActionBar: [false],
      actionBar: [null as PageActionBar | null],
      actionBarFixed: [false],
      actionBarBackgroundColor: [''],
      order: [100, [Validators.required]],
      labelFa: ['', [Validators.required]],
      labelEn: ['', [Validators.required]],
      showInMenu: [true],
      kycVisibility: ['verified' as PageKycVisibility],
      requiredPermissions: [[] as string[]],
      schema: ['', [Validators.required]]
   });
}

export function pageLayoutMeta(
   value: ReturnType<PageLayoutForm['getRawValue']>
): Partial<PageLayout> {
   return {
      path: value.path,
      category: value.category,
      icon: value.icon,
      iconType: value.iconType,
      backgroundImage: value.backgroundImage,
      backgroundColor: value.backgroundColor,
      fullBleed: value.fullBleed,
      padding: value.padding,
      actionBar: value.hasActionBar
         ? {
              ...value.actionBar,
              fixed: value.actionBarFixed,
              backgroundColor: value.actionBarBackgroundColor
           }
         : null,
      order: Number(value.order) || 100,
      labelFa: value.labelFa,
      labelEn: value.labelEn,
      showInMenu: value.showInMenu,
      kycVisibility: value.kycVisibility,
      requiredPermissions: value.requiredPermissions
   };
}
