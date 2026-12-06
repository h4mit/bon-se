export interface Finding {
   file: string;
   line: number;
   level: 'error' | 'warning';
   rule: string;
   message: string;
}

export function scanSource(file: string, text: string): Finding[];
export function scanPackageJson(text: string): Finding[];
export function scanBootstrap(text: string): Finding[];
export function scanSkillMirror(
   agents: Record<string, string>,
   claude: Record<string, string>
): Finding[];
export function checkRepository(root?: string): Finding[];
