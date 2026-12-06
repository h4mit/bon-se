import { Component, Injectable, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

@Injectable({ providedIn: 'root' })
class GreetingService {
   readonly text = 'سلام';
}

@Component({
   selector: 'b3w-greeting',
   template: '<p>{{ greeting.text }}</p>'
})
class GreetingComponent {
   protected readonly greeting = inject(GreetingService);
}

describe('test setup', () => {
   it('lets specs render components with TestBed', async () => {
      const fixture = TestBed.createComponent(GreetingComponent);
      await fixture.whenStable();

      expect((fixture.nativeElement as HTMLElement).textContent).toBe('سلام');
   });

   it('starts every spec with a fresh testing module', () => {
      expect(TestBed.inject(GreetingService).text).toBe('سلام');
   });
});
