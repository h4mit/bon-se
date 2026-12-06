export default {
   '**/*.{ts,tsx}': () => 'pnpm run lint',
   '**/*.{ts,tsx,js,mjs}': () => ['pnpm run lint', 'pnpm run prettier:fix'],
   '**/*.{md,json}': () => 'pnpm run prettier:fix'
};
