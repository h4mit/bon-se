/** Share identical embedded assets inside each widget factory, without globals. */
export default function deduplicateInlineAssets({ types: t }) {
   return {
      visitor: {
         Program: {
            exit(program) {
               const factories = new Map();
               program.traverse({
                  StringLiteral(path) {
                     let value = path.node.value;
                     if (!value.startsWith('data:image/')) {
                        return;
                     }
                     const svgPrefix = 'data:image/svg+xml;base64,';
                     if (value.startsWith(svgPrefix)) {
                        const svg = Buffer.from(
                           value.slice(svgPrefix.length),
                           'base64'
                        ).toString('utf8');
                        // Keep quotes, whitespace and URL delimiters encoded so the
                        // same URL remains safe in both HTML attributes and CSS.
                        const encoded = encodeURIComponent(svg).replace(
                           /[!'()*]/g,
                           character =>
                              `%${character.charCodeAt(0).toString(16).toUpperCase()}`
                        );
                        value = `data:image/svg+xml,${encoded}`;
                        path.node.value = value;
                     }
                     if (value.length < 128) return;
                     let factory;
                     for (
                        let parent = path.parentPath;
                        parent;
                        parent = parent.parentPath
                     ) {
                        if (
                           parent.isFunction() &&
                           parent.get('body').isBlockStatement()
                        ) {
                           factory = parent;
                        }
                     }
                     if (!factory) return;
                     let assets = factories.get(factory);
                     if (!assets) {
                        assets = new Map();
                        factories.set(factory, assets);
                     }
                     const paths = assets.get(value) ?? [];
                     paths.push(path);
                     assets.set(value, paths);
                  }
               });
               for (const [factory, assets] of factories) {
                  for (const [value, paths] of assets) {
                     if (paths.length < 2) continue;
                     const id =
                        factory.scope.generateUidIdentifier('inlineAsset');
                     for (const path of paths)
                        path.replaceWith(t.cloneNode(id));
                     factory.scope.push({
                        id,
                        init: t.stringLiteral(value),
                        kind: 'const'
                     });
                  }
               }
            }
         }
      }
   };
}

/**
 * Runs only this plugin over `source`; used by its spec.
 * @param {string} source
 * @returns {Promise<string>}
 */
export async function deduplicateSource(source) {
   const { transformSync } = await import('@babel/core');
   const code = transformSync(source, {
      configFile: false,
      babelrc: false,
      plugins: [deduplicateInlineAssets]
   })?.code;
   if (!code) throw new Error('babel produced no code');
   return code;
}
