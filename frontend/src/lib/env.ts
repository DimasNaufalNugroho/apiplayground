import type { Environment, EnvVariable } from '@/types';
import { uid } from './ids';
import { uuidV4 } from './encoding';

/**
 * Environment variable resolution.
 * Syntax: `{{variable_name}}` for user variables and `{{$dynamic}}` for built-in dynamic variables.
 */

export interface ResolvedVariable {
  key: string;
  value: string;
}

const VARIABLE_PATTERN = /\{\{\s*([\w$.-]+)\s*\}\}/g;

const DYNAMIC_VARIABLES: Record<string, () => string> = {
  $timestamp: () => String(Math.floor(Date.now() / 1000)),
  $isoTimestamp: () => new Date().toISOString(),
  $randomInt: () => String(Math.floor(Math.random() * 1000)),
  $uuid: () => uuidV4(),
};

export function createVariable(partial: Partial<Omit<EnvVariable, 'id'>> = {}): EnvVariable {
  return {
    id: uid('var'),
    key: partial.key ?? '',
    value: partial.value ?? '',
    enabled: partial.enabled ?? true,
    secret: partial.secret ?? false,
  };
}

export function createEnvironment(name: string, variables: EnvVariable[] = []): Environment {
  return { id: uid('env'), name, variables, createdAt: Date.now() };
}

/** Enabled variables of an environment, ready for resolution. */
export function variablesOf(env: Environment | null | undefined): ResolvedVariable[] {
  if (!env) return [];
  return env.variables.filter((v) => v.enabled && v.key.trim() !== '').map((v) => ({ key: v.key.trim(), value: v.value }));
}

export interface ResolveResult {
  text: string;
  /** Names that had no matching variable and were left untouched. */
  unresolved: string[];
}

export function resolveVariables(text: string, variables: ResolvedVariable[]): ResolveResult {
  if (!text || !text.includes('{{')) return { text, unresolved: [] };
  const lookup = new Map(variables.map((v) => [v.key, v.value]));
  const unresolved = new Set<string>();
  const output = text.replace(VARIABLE_PATTERN, (match, name: string) => {
    const dynamic = DYNAMIC_VARIABLES[name];
    if (dynamic) return dynamic();
    if (lookup.has(name)) return lookup.get(name) ?? '';
    unresolved.add(name);
    return match;
  });
  return { text: output, unresolved: [...unresolved] };
}

/** Lists every variable name referenced in a request configuration (including disabled rows, for the UI hints). */
export function findVariableNames(text: string): string[] {
  const names = new Set<string>();
  for (const match of text.matchAll(VARIABLE_PATTERN)) {
    names.add(match[1]);
  }
  return [...names];
}

export const DYNAMIC_VARIABLE_NAMES = Object.keys(DYNAMIC_VARIABLES);
