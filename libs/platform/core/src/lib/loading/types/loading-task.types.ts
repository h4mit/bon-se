/** A unit of pending work shown by the global progress bar. */
export interface LoadingTask {
   id: string;
   /** Percent complete, or `null` while the progress is unknown. */
   progress: number | null;
}
