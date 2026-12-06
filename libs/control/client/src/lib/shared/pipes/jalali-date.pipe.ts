import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
   name: 'jalali',
   standalone: true
})
export class JalaliDatePipe implements PipeTransform {
   transform(value: string | Date | undefined): string {
      if (!value) return '-';

      try {
         const date = new Date(value);
         return new Intl.DateTimeFormat('fa-IR', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
         }).format(date);
      } catch {
         return '-';
      }
   }
}
