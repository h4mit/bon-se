import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const manifests = {
   'metabase-control': 'MetaBase-controll/aio.yaml',
   'metabase-control-portal': 'MetaBase-controll-portal/aio.yaml',
   'metabase-portal': 'MetaBase-portal/aio.yaml',
};

// Preserve comments, quotes and unrelated documents without installing tools in CI.
// Only literal, block-style image fields for this exact repository are supported.
export function updateImage(content, image, version) {
   if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Invalid release version');
   let matches = 0;
   const updated = content.replace(
      /^(\s*(?:-\s+)?image:\s*)(["']?)([^\s"'#]+)\2([ \t]*(?:#.*)?)(\r?)$/gm,
      (line, prefix, quote, current, suffix, cr) => {
         if (!current.startsWith(`${image}:`) && !current.startsWith(`${image}@`)) return line;
         const previous = current.slice(image.length + 1);
         if (/^\d+\.\d+\.\d+$/.test(previous)) {
            const oldParts = previous.split('.').map(BigInt);
            const newParts = version.split('.').map(BigInt);
            const different = oldParts.findIndex((part, i) => part !== newParts[i]);
            if (different !== -1 && oldParts[different] > newParts[different]) {
               throw new Error('Refusing to replace a newer GitOps version; use the latest pipeline');
            }
         }
         matches++;
         return `${prefix}${quote}${image}:${version}${quote}${suffix}${cr}`;
      }
   );
   if (!matches) throw new Error('Expected image field missing; check the aio image repository and YAML format');
   return updated;
}

export async function updateGitops(env = process.env, request = fetch, directory = '.release-output') {
   const releases = Object.entries(manifests).flatMap(([name, file]) => {
      const artifact = `${directory}/${name}.json`;
      if (!existsSync(artifact)) return [];
      const release = JSON.parse(readFileSync(artifact, 'utf8'));
      if (release.image !== `${env.NEXUS_IMAGE_PREFIX}/${name}`) throw new Error('Unexpected release image');
      return [{ ...release, file }];
   });
   for (const key of ['GITOPS_TOKEN', 'GITOPS_PROJECT', 'GITOPS_BRANCH', 'CI_API_V4_URL']) {
      if (!env[key]) throw new Error(`${key} is required`);
   }
   const base = `${env.CI_API_V4_URL}/projects/${encodeURIComponent(env.GITOPS_PROJECT)}/repository`;
   async function api(path, body) {
      let response;
      try {
         response = await request(`${base}${path}`, {
         method: body ? 'POST' : 'GET',
         headers: { 'PRIVATE-TOKEN': env.GITOPS_TOKEN, 'Content-Type': 'application/json' },
         ...(body ? { body: JSON.stringify(body) } : {}),
         signal: AbortSignal.timeout(30_000),
         redirect: 'error',
         });
      } catch (error) {
         // Codes are diagnostic; raw causes/messages can contain credentials or bodies.
         const code = error?.cause?.code ?? error?.code ?? error?.name;
         const safeCode = typeof code === 'string' && /^[A-Za-z0-9_]+$/.test(code) ? code : 'NETWORK_ERROR';
         throw new Error(`GitOps connection failed (${safeCode}) to ${new URL(base).hostname}; check runner/container DNS, routing and TLS trust`);
      }
      // Never log upstream bodies: repository content and credentials are private.
      if (!response.ok) throw new Error(`GitOps API failed (HTTP ${response.status}); check access or concurrent edits and retry this job`);
      return response.json();
   }
   // CI-only changes must exercise actual networking and credentials too.
   await api(`/branches/${encodeURIComponent(env.GITOPS_BRANCH)}`);
   if (!releases.length) {
      console.log('GitOps connection verified; no published images in this pipeline.');
      return;
   }
   const actions = [];
   for (const release of releases) {
      const file = await api(`/files/${encodeURIComponent(release.file)}?ref=${encodeURIComponent(env.GITOPS_BRANCH)}`);
      if (file.encoding !== 'base64' || !file.last_commit_id) throw new Error('Invalid GitOps file response');
      const original = Buffer.from(file.content, 'base64').toString('utf8');
      const content = updateImage(original, release.image, release.version);
      if (content !== original) actions.push({
         action: 'update', file_path: release.file, content, last_commit_id: file.last_commit_id,
      });
   }
   if (!actions.length) {
      console.log('GitOps already references these versions.');
      return;
   }
   await api('/commits', {
      branch: env.GITOPS_BRANCH,
      commit_message: `chore(metabase): update released images\n\n${env.CI_PIPELINE_URL ?? ''}`,
      actions,
   });
   console.log(`Updated ${actions.length} aio manifest(s). Argo CD sync follows the Application policy.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
   updateGitops().catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
   });
}
