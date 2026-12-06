import { svg } from 'lit';

const paths: Record<string, string> = {
   overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
   foundation: 'm12 3 9 5-9 5-9-5z M3 12l9 5 9-5 M3 16l9 5 9-5',
   code: 'm8 7-5 5 5 5 m8-10 5 5-5 5 m-3-13-2 16',
   cursor: 'm5 3 14 10-7 1-3 7z',
   field: 'M3 7h18v10H3z M7 10v4',
   card: 'M3 4h18v16H3z M3 9h18 M6 15h6',
   alert: 'M20 15a2 2 0 0 1-2 2H9l-5 4V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z M8 8h8 M8 12h5',
   list: 'M8 6h13 M8 12h13 M8 18h13 M3 6h.1 M3 12h.1 M3 18h.1',
   header: 'M3 4h18v16H3z M3 10h18 M6 7h3',
   navigation: 'M3 4h18v16H3z M3 14h18 M7 17h.1 M12 17h.1 M17 17h.1',
   destination:
      'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z M14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
   shapes: 'm8 2 5 8H3z M3 14h8v8H3z M22 17a4 4 0 1 1-8 0 4 4 0 0 1 8 0z',
   arrow: 'M4 12h14 m-6-6 6 6-6 6',
   diagonal: 'M5 19 18 6 M6 6h12v12',
   sun: 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5 19 19 M5 19l1.5-1.5 M17.5 6.5 19 5',
   moon: 'M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11z',
   language:
      'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M3 12h18 M12 3c5 5 5 13 0 18-5-5-5-13 0-18z',
   search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0z m-1 5 6 6',
   menu: 'M3 6h18 M3 12h18 M3 18h18',
   close: 'M5 5l14 14 M19 5 5 19',
   copy: 'M8 8h12v13H8z M4 16H3V3h12v1',
   check: 'm4 12 5 5L20 6',
   book: 'M4 3h14a2 2 0 0 1 2 2v15H6a2 2 0 0 1-2-2z M4 17h16 M8 7h7',
   chevron: 'm9 5 7 7-7 7',
   reset: 'M4 9a8 8 0 1 1 1 9 M4 3v6h6'
};

export function glyph(name: string, size = 18) {
   return svg`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name] ?? paths.overview}"></path></svg>`;
}
