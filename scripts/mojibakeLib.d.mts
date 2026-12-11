export interface MojibakeChange { from: string; to: string; index: number }
export function repairMojibake(text: string): { text: string; changes: MojibakeChange[] };
export function findMojibake(text: string): MojibakeChange[];
export function findMojibakeByLine(text: string): Array<{ line: number; found: string[]; preview: string }>;
export function stripBom(text: string): string;
