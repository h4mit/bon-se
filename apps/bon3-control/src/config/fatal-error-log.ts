/**
 * Keeps a crash on one log line. Imported first in `main.ts`, because a module
 * can fail while it loads, before any logger exists. Rejected promises arrive
 * here too, and the process still exits with a failure.
 */
process.once('uncaughtException', (error: unknown) => {
   const failure = error instanceof Error ? error : new Error(String(error));
   process.stderr.write(
      `${JSON.stringify({
         '@timestamp': new Date().toISOString(),
         log: { level: 'fatal' },
         message: failure.message,
         error: {
            type: failure.name,
            message: failure.message,
            stack_trace: failure.stack
         }
      })}\n`
   );
   process.exit(1);
});

export {};
