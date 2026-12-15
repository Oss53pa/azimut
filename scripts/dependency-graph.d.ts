export type PackageNode = {
  readonly name: string;
  readonly kind: 'package' | 'app';
  readonly engine: boolean;
  readonly declared: readonly string[];
  readonly imported: readonly string[];
};
export function importedPackages(source: string): string[];
export function scanSourceImports(srcDir: string): string[];
export function findViolations(packages: readonly PackageNode[]): string[];
