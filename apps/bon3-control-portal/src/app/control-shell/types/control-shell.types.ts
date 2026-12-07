import type { shellIconPaths } from '../shell-icon-paths';

export type ShellIconName = keyof typeof shellIconPaths;

export interface NavItem {
   route: string;
   key: string;
   hintKey: string;
   icon: ShellIconName;
   permission: string;
   requiresPortal: boolean;
}
