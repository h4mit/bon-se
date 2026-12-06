export interface DotLottieEntryMetadata {
   name: string;
   originalSize: number;
}

export interface DotLottieArchiveInspector {
   inspect(entry: DotLottieEntryMetadata): void;
   hasEntry(name: string): boolean;
}
