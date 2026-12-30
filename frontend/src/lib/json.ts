/** JSON parsing, formatting and validation with precise error positions. */

export type JsonParseResult =
  | { ok: true; data: unknown }
  | { ok: false; message: string; position?: number; line?: number; column?: number };

interface LocatedError {
  position: number;
  message: string;
}

/**
 * Small recursive-descent JSON scanner used to locate syntax errors precisely.
 * Modern JavaScript engines omit the position for some error kinds (for example
 * "Unexpected token '?', ... is not valid JSON"), so we find it ourselves.
 */
export function locateJsonError(text: string): LocatedError | null {
  let i = 0;
  const n = text.length;
  const skipWs = () => {
    while (i < n && /\s/.test(text[i])) i += 1;
  };
  const fail = (message: string, position = i): LocatedError => ({ position, message });

  function parseString(): LocatedError | null {
    i += 1; // opening quote
    while (i < n) {
      const c = text[i];
      if (c === '"') {
        i += 1;
        return null;
      }
      if (c === '\\') {
        const next = text[i + 1];
        if (next === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) return fail('Invalid \\u escape sequence in string');
          i += 6;
          continue;
        }
        if (next !== undefined && '"\\/bfnrt'.includes(next)) {
          i += 2;
          continue;
        }
        return fail('Invalid escape sequence in string');
      }
      if (c.charCodeAt(0) < 0x20) return fail('Unescaped control character (line break or tab) inside a string');
      i += 1;
    }
    return fail('Unterminated string — a closing double quote is missing', n);
  }

  function parseNumber(): LocatedError | null {
    const start = i;
    if (text[i] === '-') i += 1;
    if (text[i] === '0') {
      i += 1;
    } else if (text[i] !== undefined && text[i] >= '1' && text[i] <= '9') {
      while (i < n && /\d/.test(text[i])) i += 1;
    } else {
      return fail('Invalid number', start);
    }
    if (text[i] === '.') {
      i += 1;
      if (!/\d/.test(text[i] ?? '')) return fail('Invalid number — a digit must follow the decimal point');
      while (i < n && /\d/.test(text[i])) i += 1;
    }
    if (text[i] === 'e' || text[i] === 'E') {
      i += 1;
      if (text[i] === '+' || text[i] === '-') i += 1;
      if (!/\d/.test(text[i] ?? '')) return fail('Invalid number — the exponent is missing');
      while (i < n && /\d/.test(text[i])) i += 1;
    }
    const after = text[i];
    if (after !== undefined && /[A-Za-z0-9_]/.test(after)) return fail(`Unexpected token '${text.slice(start, i + 1)}'`, start);
    return null;
  }

  function parseValue(): LocatedError | null {
    skipWs();
    const c = text[i];
    if (c === undefined) return fail('Unexpected end of input — the document is incomplete', n);
    if (c === '{') return parseObject();
    if (c === '[') return parseArray();
    if (c === '"') return parseString();
    if (c === '-' || (c >= '0' && c <= '9')) return parseNumber();
    for (const literal of ['null', 'true', 'false']) {
      if (text.startsWith(literal, i)) {
        const after = text[i + literal.length];
        if (after !== undefined && /[A-Za-z0-9_$]/.test(after)) return fail(`Unexpected token '${text.slice(i, i + literal.length + 1)}'`);
        i += literal.length;
        return null;
      }
    }
    return fail(`Unexpected token '${c}'`);
  }

  function parseArray(): LocatedError | null {
    i += 1;
    skipWs();
    if (text[i] === ']') {
      i += 1;
      return null;
    }
    for (;;) {
      const inner = parseValue();
      if (inner) return inner;
      skipWs();
      if (text[i] === ',') {
        i += 1;
        continue;
      }
      if (text[i] === ']') {
        i += 1;
        return null;
      }
      if (text[i] === undefined) return fail('Unexpected end of input — a closing bracket "]" is missing', n);
      return fail(`Expected ',' or ']' but found '${text[i]}'`);
    }
  }

  function parseObject(): LocatedError | null {
    i += 1;
    skipWs();
    if (text[i] === '}') {
      i += 1;
      return null;
    }
    for (;;) {
      skipWs();
      if (text[i] === undefined) return fail('Unexpected end of input — a closing brace "}" is missing', n);
      if (text[i] !== '"') return fail('Expected a double-quoted property name');
      const key = parseString();
      if (key) return key;
      skipWs();
      if (text[i] !== ':') {
        return fail(text[i] === undefined ? 'Unexpected end of input — expected ":"' : `Expected ':' after property name but found '${text[i]}'`);
      }
      i += 1;
      const value = parseValue();
      if (value) return value;
      skipWs();
      if (text[i] === ',') {
        i += 1;
        continue;
      }
      if (text[i] === '}') {
        i += 1;
        return null;
      }
      if (text[i] === undefined) return fail('Unexpected end of input — a closing brace "}" is missing', n);
      return fail(`Expected ',' or '}' but found '${text[i]}'`);
    }
  }

  const result = parseValue();
  if (result) return result;
  skipWs();
  if (i < n) return fail('Unexpected content after the end of the JSON document');
  return null;
}

function toPosition(text: string, position: number): { line: number; column: number } {
  const before = text.slice(0, Math.min(position, text.length));
  const lines = before.split('\n');
  return { line: lines.length, column: lines[lines.length - 1].length + 1 };
}

export function parseJson(text: string): JsonParseResult {
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch (error) {
    const engineMessage = error instanceof Error ? error.message : String(error);
    const located = locateJsonError(text);
    const position = located?.position ?? Number(/position (\d+)/.exec(engineMessage)?.[1] ?? NaN);
    const base: Omit<Extract<JsonParseResult, { ok: false }>, 'ok'> = {
      message: located?.message ?? cleanJsonMessage(engineMessage),
      position: Number.isNaN(position) ? undefined : position,
      ...(Number.isNaN(position) ? {} : toPosition(text, position)),
    };
    return { ok: false, ...base };
  }
}

function cleanJsonMessage(message: string): string {
  return message
    .replace(/\s+in JSON at position \d+(\s*\(line \d+ column \d+\))?/, '')
    .replace(/^JSON\.parse: /, '')
    .replace(/, .* is not valid JSON$/, '')
    .replace(/^Unexpected end of JSON input$/, 'Unexpected end of input — the document is incomplete');
}

export function isValidJson(text: string): boolean {
  if (!text.trim()) return false;
  return parseJson(text).ok;
}

/** Pretty-prints JSON. Returns null when the input is not valid JSON. */
export function formatJson(text: string, indent = 2): string | null {
  const result = parseJson(text);
  if (!result.ok) return null;
  return JSON.stringify(result.data, null, indent);
}

/** Minifies JSON. Returns null when the input is not valid JSON. */
export function minifyJson(text: string): string | null {
  const result = parseJson(text);
  if (!result.ok) return null;
  return JSON.stringify(result.data);
}

/** Short human description used in the JSON formatter summary. */
export function describeJson(data: unknown): string {
  if (Array.isArray(data)) return `Array with ${data.length} ${data.length === 1 ? 'item' : 'items'}`;
  if (data && typeof data === 'object') {
    const keys = Object.keys(data as Record<string, unknown>);
    return `Object with ${keys.length} ${keys.length === 1 ? 'key' : 'keys'}`;
  }
  if (data === null) return 'null';
  return `${typeof data} value`;
}

/** Counts the number of scalar leaf values in a JSON tree (used to decide tree vs. plain rendering). */
export function countNodes(data: unknown): number {
  if (Array.isArray(data)) return 1 + data.reduce<number>((sum, item) => sum + countNodes(item), 0);
  if (data && typeof data === 'object') {
    return 1 + Object.values(data as Record<string, unknown>).reduce<number>((sum, item) => sum + countNodes(item), 0);
  }
  return 1;
}

export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}
