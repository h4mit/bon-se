export const TABULAR_FILE_MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
/** Bound on the unpacked workbook parts, so a zip bomb never reaches the XML parser. */
export const TABULAR_FILE_MAX_UNPACKED_BYTES = 8 * 1024 * 1024;
export const TABULAR_FILE_MAX_ROWS = 5000;
export const TABULAR_FILE_MAX_COLUMNS = 50;
export const TABULAR_FILE_RATE_LIMIT = 20;
export const TABULAR_FILE_RATE_LIMIT_WINDOW_SECONDS = 60;
