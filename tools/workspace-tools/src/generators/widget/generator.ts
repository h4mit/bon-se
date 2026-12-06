import type { WidgetGeneratorSchema } from './types/generator.types';
import { Tree, formatFiles, generateFiles, names, logger } from '@nx/devkit';
import * as path from 'path';

export async function widgetGenerator(
   tree: Tree,
   options: WidgetGeneratorSchema
): Promise<void> {
   const widgetNames = names(options.name);
   const featureName = options.feature;

   const metaFeatureRoot = `libs/meta/features/${featureName}`;
   const legacyFeatureRoot = `libs/features/${featureName}`;
   const featureRoot = tree.exists(metaFeatureRoot)
      ? metaFeatureRoot
      : legacyFeatureRoot;

   if (!tree.exists(featureRoot)) {
      throw new Error(
         `Feature library "${featureName}" not found at "${featureRoot}". ` +
            `Please create it under "${metaFeatureRoot}" first or check the --feature option.`
      );
   }

   const widgetDir = `${featureRoot}/src/lib/widgets/${widgetNames.fileName}`;

   const mainFile = `${widgetDir}/${widgetNames.fileName}.widget.ts`;
   if (tree.exists(mainFile)) {
      throw new Error(
         `Widget "${widgetNames.fileName}" already exists at "${widgetDir}".`
      );
   }

   generateFiles(tree, path.join(__dirname, 'files'), widgetDir, {
      ...widgetNames,
      feature: featureName,
      i18nName: widgetNames.fileName.replace(/-/g, '_'),
      tmpl: ''
   });

   if (!options.skipExport) {
      const indexPath = `${featureRoot}/src/index.ts`;
      const exportLine = `export * from './lib/widgets/${widgetNames.fileName}/${widgetNames.fileName}.widget'`;

      if (tree.exists(indexPath)) {
         const current = tree.read(indexPath, 'utf-8') ?? '';
         if (!current.includes(exportLine)) {
            tree.write(indexPath, `${current.trimEnd()}\n${exportLine}\n`);
         }
      } else {
         logger.warn(
            `index.ts not found at "${indexPath}". Skipping export update.`
         );
      }
   }

   await formatFiles(tree);

   if (!options.skipRegister) {
      logger.warn(
         'Widget layout binding is managed by metabase-control page schemas. ' +
            'This generator only creates the source widget.'
      );
   }

   const layoutHint =
      options.sectionId || options.slotId || options.layoutDirection
         ? `\nLayout hint: section="${options.sectionId ?? '-'}", slot="${options.slotId ?? '-'}", direction="${options.layoutDirection ?? '-'}"`
         : '';

   logger.info(
      `\n✅  Widget "${widgetNames.className}Widget" created at:\n   ${widgetDir}/${layoutHint}\n`
   );
}

export default widgetGenerator;
