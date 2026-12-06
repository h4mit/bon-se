export function checkDependencies(input: {
   files: string[];
   packageJson: Record<string, unknown>;
   kitPackageJson: Record<string, unknown>;
   lockfile: string | undefined;
   kitLockfile: string;
   manifest: Record<string, unknown>;
   kitManifest: Record<string, unknown>;
   gitignore: string | undefined;
   kitGitignore: string;
   ignoredTracked: string[];
   crlfFiles: string[];
}): string[];
