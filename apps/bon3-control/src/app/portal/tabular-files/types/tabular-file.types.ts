export type TabularFileFormat = 'csv' | 'xlsx';

export interface TabularFileRow {
   /** Row number in the file, as its owner sees it in Excel. */
   rowNumber: number;
   cells: string[];
}

/** Blank rows are dropped; every cell is text, so no digit is ever reformatted. */
export interface TabularFileTable {
   format: TabularFileFormat;
   rows: TabularFileRow[];
}
