/** Babel plugin: identical embedded images are stored once per bundle. */
export default function deduplicateInlineAssets(api: unknown): unknown;

/** Runs only this plugin over `source`. */
export function deduplicateSource(source: string): Promise<string>;
