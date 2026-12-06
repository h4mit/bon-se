/**
 * Builds a minimal ZIP archive (STORED, no compression) from the given
 * entries. Implemented with pure browser APIs — no external library needed.
 */
export function buildZipArchive(
   entries: { name: string; data: Uint8Array }[]
): Uint8Array {
   const encoder = new TextEncoder();
   const parts: Uint8Array[] = [];
   const centralDir: Uint8Array[] = [];
   let offset = 0;

   for (const entry of entries) {
      const name = encoder.encode(entry.name);
      const crc = crc32(entry.data);
      const size = entry.data.length;

      // Local file header
      const local = new Uint8Array(30 + name.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true); // signature
      lv.setUint16(4, 20, true); // version needed
      lv.setUint16(6, 0, true); // flags
      lv.setUint16(8, 0, true); // compression: STORED
      lv.setUint16(10, 0, true); // mod time
      lv.setUint16(12, 0, true); // mod date
      lv.setUint32(14, crc, true); // CRC-32
      lv.setUint32(18, size, true); // compressed size
      lv.setUint32(22, size, true); // uncompressed size
      lv.setUint16(26, name.length, true); // file name length
      lv.setUint16(28, 0, true); // extra field length
      local.set(name, 30);

      // Central directory entry
      const central = new Uint8Array(46 + name.length);
      const cv = new DataView(central.buffer);
      cv.setUint32(0, 0x02014b50, true); // signature
      cv.setUint16(4, 20, true); // version made by
      cv.setUint16(6, 20, true); // version needed
      cv.setUint16(8, 0, true); // flags
      cv.setUint16(10, 0, true); // compression
      cv.setUint16(12, 0, true); // mod time
      cv.setUint16(14, 0, true); // mod date
      cv.setUint32(16, crc, true); // CRC-32
      cv.setUint32(20, size, true); // compressed size
      cv.setUint32(24, size, true); // uncompressed size
      cv.setUint16(28, name.length, true); // file name length
      cv.setUint16(30, 0, true); // extra field length
      cv.setUint16(32, 0, true); // file comment length
      cv.setUint16(34, 0, true); // disk number start
      cv.setUint16(36, 0, true); // internal attributes
      cv.setUint32(38, 0, true); // external attributes
      cv.setUint32(42, offset, true); // local header offset
      central.set(name, 46);

      parts.push(local, entry.data);
      centralDir.push(central);
      offset += local.length + size;
   }

   const cdSize = centralDir.reduce((s, c) => s + c.length, 0);
   const eocd = new Uint8Array(22);
   const ev = new DataView(eocd.buffer);
   ev.setUint32(0, 0x06054b50, true); // EOCD signature
   ev.setUint16(4, 0, true); // disk number
   ev.setUint16(6, 0, true); // disk with CD
   ev.setUint16(8, entries.length, true); // entries on disk
   ev.setUint16(10, entries.length, true); // total entries
   ev.setUint32(12, cdSize, true); // CD size
   ev.setUint32(16, offset, true); // CD offset
   ev.setUint16(20, 0, true); // comment length

   const all = [...parts, ...centralDir, eocd];
   const total = all.reduce((s, b) => s + b.length, 0);
   const out = new Uint8Array(total);
   let pos = 0;
   for (const b of all) {
      out.set(b, pos);
      pos += b.length;
   }
   return out;
}

const crc32Table: number[] = (() => {
   const t: number[] = [];
   for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
         c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      t.push(c);
   }
   return t;
})();

/** CRC-32 using the standard polynomial. */
function crc32(data: Uint8Array): number {
   const table = crc32Table;
   let crc = 0xffffffff;
   for (const byte of data) {
      crc = (crc >>> 8) ^ table[(crc ^ byte) & 0xff];
   }
   return (crc ^ 0xffffffff) >>> 0;
}
