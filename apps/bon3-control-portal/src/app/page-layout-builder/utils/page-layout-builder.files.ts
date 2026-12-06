const DOT_LOTTIE_MIME_TYPES = [
   '',
   'application/zip+dotlottie',
   'application/zip',
   'application/x-zip-compressed',
   'application/octet-stream'
];

/** Browsers report `.lottie` archives with several MIME types, or none. */
export function isDotLottieFile(file: Pick<File, 'name' | 'type'>): boolean {
   return (
      /\.lottie$/i.test(file.name) &&
      DOT_LOTTIE_MIME_TYPES.includes(file.type.trim().toLowerCase())
   );
}
