import { execFileSync } from 'node:child_process';

const defaults = ['4200', '4301', '4303', '4304'];
const ports = (process.env.METABASE_DEV_PORTS ?? defaults.join(','))
   .split(',')
   .map(port => port.trim())
   .filter(Boolean);

for (const port of ports) {
   const pids = listeningPids(port);
   if (pids.length === 0) continue;
   console.log(`closing port ${port}: ${pids.join(', ')}`);
   for (const pid of pids) {
      try {
         process.kill(Number(pid), 'SIGTERM');
      } catch {
         continue;
      }
   }
}

await new Promise(resolve => setTimeout(resolve, 800));

for (const port of ports) {
   for (const pid of listeningPids(port)) {
      try {
         process.kill(Number(pid), 'SIGKILL');
      } catch {
         continue;
      }
   }
}

function listeningPids(port) {
   if (process.platform === 'win32') {
      try {
         const output = execFileSync(
            'netstat',
            ['-ano'],
            { encoding: 'utf8' }
         );
         const lines = output.split('\r\n');
         const pids = [];
         for (const line of lines) {
            if (line.includes('LISTENING')) {
               const parts = line.trim().split(/\s+/);
               if (parts.length >= 5) {
                  const localAddress = parts[1];
                  const pid = parts[parts.length - 1];
                  if (
                     localAddress &&
                     (localAddress.endsWith(':' + port) ||
                        localAddress.endsWith(':' + port + ']')) &&
                     pid &&
                     !isNaN(Number(pid))
                  ) {
                     pids.push(pid);
                  }
               }
            }
         }
         return [...new Set(pids)];
      } catch {
         return [];
      }
   }

   try {
      const output = execFileSync(
         'lsof',
         ['-ti', `TCP:${port}`, '-sTCP:LISTEN'],
         { encoding: 'utf8' }
      );
      return [...new Set(output.split(/\s+/).filter(Boolean))];
   } catch {
      return [];
   }
}
