import { computed, Injectable, signal, untracked } from '@angular/core';
import { browserId } from '../../browser/utils/browser-id';
import type { LoadingTask } from '../types/loading-task.types';

const VISIBILITY_DELAY_MS = 120;

@Injectable({ providedIn: 'root' })
export class GlobalLoadingService {
   private readonly tasks = signal<LoadingTask[]>([]);
   private visibilityTimer: ReturnType<typeof setTimeout> | null = null;
   private readonly visible = signal(false);

   readonly isLoading = computed(() => this.tasks().length > 0);
   readonly isVisible = this.visible.asReadonly();
   readonly activeProgress = computed(
      () => this.tasks().at(-1)?.progress ?? null
   );

   begin(progress: number | null = null): string {
      const id = browserId();
      this.tasks.update(tasks => [
         ...tasks,
         { id, progress: normalizeProgress(progress) }
      ]);
      this.showAfterDelay();
      return id;
   }

   end(taskId: string): void {
      this.tasks.update(tasks => tasks.filter(task => task.id !== taskId));
      if (!this.tasks().length) {
         this.clearVisibilityTimer();
         this.visible.set(false);
      }
   }

   async track<T>(work: Promise<T>, progress: number | null): Promise<T> {
      const taskId = this.begin(progress);
      try {
         return await work;
      } finally {
         this.end(taskId);
      }
   }

   private showAfterDelay(): void {
      // Untracked, so a begin() inside an effect does not depend on `visible`.
      if (!untracked(this.visible) && !this.visibilityTimer) {
         this.visibilityTimer = setTimeout(() => {
            this.visibilityTimer = null;
            this.visible.set(this.tasks().length > 0);
         }, VISIBILITY_DELAY_MS);
      }
   }

   private clearVisibilityTimer(): void {
      if (this.visibilityTimer) {
         clearTimeout(this.visibilityTimer);
         this.visibilityTimer = null;
      }
   }
}

function normalizeProgress(value: number | null): number | null {
   return value === null || Number.isNaN(value)
      ? null
      : Math.min(100, Math.max(0, value));
}
