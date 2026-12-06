import { strToU8, zipSync } from 'fflate';
import type { Logger } from '@nestjs/common';
import { TABULAR_FILE_MAX_ROWS } from '../helper/tabular-file.limits';
import { parseCsvTable } from '../helper/csv-table.parser';
import { parseXlsxTable } from '../helper/xlsx-table.parser';
import { TabularFileService } from '../service/tabular-file.service';
import type { RedisJsonCacheService } from '../../../shared/cache/service/redis-json-cache.service';

const WORKBOOK =
   '<workbook xmlns:r="urn:r"><sheets><sheet name="a" sheetId="9" r:id="rId3"/></sheets></workbook>';
const RELATIONSHIPS =
   '<Relationships><Relationship Id="rId3" Target="worksheets/first.xml"/></Relationships>';

function workbook(sheet: string, sharedStrings?: string): Buffer {
   return Buffer.from(
      zipSync({
         'xl/workbook.xml': strToU8(WORKBOOK),
         'xl/_rels/workbook.xml.rels': strToU8(RELATIONSHIPS),
         'xl/worksheets/first.xml': strToU8(
            `<worksheet><sheetData>${sheet}</sheetData></worksheet>`
         ),
         ...(sharedStrings
            ? { 'xl/sharedStrings.xml': strToU8(sharedStrings) }
            : {})
      })
   );
}

describe('parseCsvTable', () => {
   it('reads quotes, BOM and blank lines and keeps the file line numbers', () => {
      const rows = parseCsvTable(
         Buffer.from('﻿حساب,مبلغ\r\n\r\n"1,2","a ""b"""\r\n', 'utf8')
      );
      expect(rows).toEqual([
         { rowNumber: 1, cells: ['حساب', 'مبلغ'] },
         { rowNumber: 3, cells: ['1,2', 'a "b"'] }
      ]);
   });

   it('detects the semicolon and tab delimiters', () => {
      expect(parseCsvTable(Buffer.from('1;2\n'))[0]?.cells).toEqual(['1', '2']);
      expect(parseCsvTable(Buffer.from('1\t2\n'))[0]?.cells).toEqual([
         '1',
         '2'
      ]);
   });

   it('reads Windows-1256 Persian text', () => {
      const rows = parseCsvTable(Buffer.from([0xe3, 0xc8, 0xe1, 0xdb]));
      expect(rows[0]?.cells).toEqual(['مبلغ']);
   });

   it('refuses an open quote, binary content, empty files and too many rows', () => {
      expect(() => parseCsvTable(Buffer.from('"a'))).toThrow(
         'tabular_file_invalid'
      );
      expect(() => parseCsvTable(Buffer.from('a\0b'))).toThrow(
         'tabular_file_invalid'
      );
      expect(() => parseCsvTable(Buffer.from('\n \n'))).toThrow(
         'tabular_file_empty'
      );
      expect(() =>
         parseCsvTable(Buffer.from('1\n'.repeat(TABULAR_FILE_MAX_ROWS + 1)))
      ).toThrow('tabular_file_too_many_rows');
   });
});

describe('parseXlsxTable', () => {
   it('reads shared, inline, rich, boolean and numeric cells by position', () => {
      const rows = parseXlsxTable(
         workbook(
            '<row r="2"><c r="B2" t="s"><v>0</v></c><c r="D2"><v>1000000.0</v></c></row>' +
               '<row r="4"><c r="A4" t="inlineStr"><is><t>x</t></is></c><c r="B4" t="s"><v>1</v></c><c r="C4" t="b"><v>1</v></c></row>' +
               '<row r="5"><c r="XFD5" s="1"/></row>',
            '<sst><si><t>حساب &amp; مبلغ</t></si><si><r><t>a</t></r><r><t>b</t></r></si></sst>'
         )
      );
      expect(rows).toEqual([
         { rowNumber: 2, cells: ['', 'حساب & مبلغ', '', '1000000'] },
         { rowNumber: 4, cells: ['x', 'ab', 'TRUE'] }
      ]);
   });

   it('refuses numbers that Excel has already rounded', () => {
      expect(() =>
         parseXlsxTable(
            workbook('<row r="1"><c r="A1"><v>1.0E+17</v></c></row>')
         )
      ).toThrow('tabular_file_number_precision_lost');
   });

   it('refuses DTDs, zip bombs, a broken archive and sheets without rows', () => {
      const doctype = Buffer.from(
         zipSync({
            'xl/workbook.xml': strToU8(
               `<!DOCTYPE a [<!ENTITY b "c">]>${WORKBOOK}`
            ),
            'xl/_rels/workbook.xml.rels': strToU8(RELATIONSHIPS),
            'xl/worksheets/first.xml': strToU8('<worksheet/>')
         })
      );
      expect(() => parseXlsxTable(doctype)).toThrow('tabular_file_invalid');
      const bomb = Buffer.from(
         zipSync({ 'xl/sharedStrings.xml': new Uint8Array(9 * 1024 * 1024) })
      );
      expect(() => parseXlsxTable(bomb)).toThrow('tabular_file_too_large');
      expect(() => parseXlsxTable(Buffer.from('PK\x03\x04broken'))).toThrow(
         'tabular_file_invalid'
      );
      expect(() => parseXlsxTable(workbook(''))).toThrow('tabular_file_empty');
   });

   it('refuses a far column that has a value', () => {
      expect(() =>
         parseXlsxTable(
            workbook('<row r="1"><c r="XFD1" t="str"><v>x</v></c></row>')
         )
      ).toThrow('tabular_file_too_many_columns');
   });
});

describe('TabularFileService', () => {
   const consumeRateLimit = jest.fn();
   const warn = jest.fn();
   const service = new TabularFileService(
      { consumeRateLimit } as unknown as RedisJsonCacheService,
      { warn } as unknown as Logger
   );
   const csv = {
      originalname: 'LIST.CSV',
      mimetype: 'text/csv',
      buffer: Buffer.from('1,2\n')
   };

   beforeEach(() => {
      consumeRateLimit.mockReset();
      warn.mockReset();
      consumeRateLimit.mockResolvedValue({
         allowed: true,
         retryAfterSeconds: 60
      });
   });

   it('converts by file type', async () => {
      await expect(service.convert(csv, 'user')).resolves.toEqual({
         format: 'csv',
         rows: [{ rowNumber: 1, cells: ['1', '2'] }]
      });
   });

   it('refuses a missing file, other types and a fake xlsx', async () => {
      await expect(service.convert(undefined, 'user')).rejects.toThrow(
         'tabular_file_missing'
      );
      await expect(
         service.convert({ ...csv, originalname: 'a.xls' }, 'user')
      ).rejects.toThrow('tabular_file_unsupported');
      await expect(
         service.convert({ ...csv, originalname: 'a.xlsx' }, 'user')
      ).rejects.toThrow('tabular_file_unsupported');
   });

   it('limits each user and keeps working when the cache is down', async () => {
      consumeRateLimit.mockResolvedValueOnce({
         allowed: false,
         retryAfterSeconds: 30
      });
      await expect(service.convert(csv, 'user')).rejects.toMatchObject({
         status: 429
      });
      consumeRateLimit.mockRejectedValueOnce(new Error('down'));
      await expect(service.convert(csv, 'user')).resolves.toMatchObject({
         format: 'csv'
      });
      expect(warn).toHaveBeenCalledTimes(1);
   });
});
