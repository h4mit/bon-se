export function referenceOptions(translate: (key: string) => string) {
   const font = "'Yekan Bakh FaNum', Inter, system-ui, sans-serif";
   return {
      nativeScrollbars: true,
      hideLoading: true,
      hideDownloadButtons: true,
      pathInMiddlePanel: true,
      labels: {
         noResultsFound: translate('control.docs.reference_no_results'),
         responses: translate('control.docs.reference_responses'),
         requestSamples: translate('control.docs.reference_request_samples'),
         responseSamples: translate('control.docs.reference_response_samples')
      },
      theme: {
         breakpoints: { small: '42rem', medium: '92rem', large: '100rem' },
         spacing: { unit: 4, sectionHorizontal: 22, sectionVertical: 18 },
         colors: {
            primary: { main: '#235795' },
            text: { primary: '#172f4c', secondary: '#475e76' }
         },
         typography: {
            fontFamily: font,
            fontSize: '15px',
            lineHeight: '1.75',
            headings: {
               fontFamily: font,
               fontWeight: '700',
               lineHeight: '1.55'
            },
            code: {
               fontFamily: 'ui-monospace, Consolas, monospace',
               fontSize: '0.88em'
            }
         },
         sidebar: {
            width: '218px',
            backgroundColor: '#f5f8fc',
            textColor: '#263e59'
         },
         rightPanel: { backgroundColor: '#14273e', textColor: '#f3f7ff' },
         codeBlock: { backgroundColor: '#102034' }
      }
   };
}
