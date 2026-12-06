describe('fatal error log', () => {
   afterEach(() => {
      jest.restoreAllMocks();
      jest.resetModules();
   });

   it('writes a crash as one JSON line and exits with a failure', async () => {
      const once = jest.spyOn(process, 'once').mockReturnThis();
      const stderr = jest
         .spyOn(process.stderr, 'write')
         .mockImplementation(() => true);
      const exit = jest
         .spyOn(process, 'exit')
         .mockImplementation(() => undefined as never);

      await import('./fatal-error-log');
      const [event, handler] = once.mock.calls[0] as unknown as [
         string,
         (error: unknown) => void
      ];
      handler(new TypeError('Missing required environment variable: X'));

      const line = String(stderr.mock.calls[0]?.[0]);
      expect(event).toBe('uncaughtException');
      expect(line.trimEnd()).not.toContain('\n');
      expect(JSON.parse(line)).toMatchObject({
         log: { level: 'fatal' },
         message: 'Missing required environment variable: X',
         error: { type: 'TypeError' }
      });
      expect(exit).toHaveBeenCalledWith(1);
   });
});
