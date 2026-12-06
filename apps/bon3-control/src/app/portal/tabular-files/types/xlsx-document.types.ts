export interface XlsxText {
   '#text'?: string;
}

export interface XlsxRichText {
   t?: XlsxText;
   r?: { t?: XlsxText }[];
}

export interface XlsxCell {
   r?: string;
   t?: string;
   v?: XlsxText;
   is?: XlsxRichText;
}

export interface XlsxWorkbookDocument {
   workbook?: { sheets?: { sheet?: { id?: string }[] } };
}

export interface XlsxRelationshipsDocument {
   Relationships?: { Relationship?: { Id?: string; Target?: string }[] };
}

export interface XlsxSharedStringsDocument {
   sst?: { si?: XlsxRichText[] };
}

export interface XlsxWorksheetDocument {
   worksheet?: { sheetData?: { row?: { r?: string; c?: XlsxCell[] }[] } };
}
