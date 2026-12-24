// Small checks for data that arrives over the network. Each returns the value
// typed, or throws: a response is never trusted to have the right shape.
export class ShapeError extends Error {}

export type Check<T> = (value: unknown, path?: string) => T;

const fail = (path: string, expected: string): never => {
  throw new ShapeError(`${path || 'value'}: expected ${expected}`);
};

export const str: Check<string> = (v, p = '') => (typeof v === 'string' ? v : fail(p, 'text'));
export const num: Check<number> = (v, p = '') => (typeof v === 'number' && Number.isFinite(v) ? v : fail(p, 'a number'));
export const bool: Check<boolean> = (v, p = '') => (typeof v === 'boolean' ? v : fail(p, 'true or false'));
export const nullable = <T>(inner: Check<T>): Check<T | null> => (v, p = '') => (v === null || v === undefined ? null : inner(v, p));
export const oneOf = <T extends string>(values: readonly T[]): Check<T> => (v, p = '') =>
  typeof v === 'string' && (values as readonly string[]).includes(v) ? (v as T) : fail(p, `one of ${values.join(', ')}`);
export const arr = <T>(inner: Check<T>): Check<T[]> => (v, p = '') => (Array.isArray(v) ? v.map((x, i) => inner(x, `${p}[${i}]`)) : fail(p, 'a list'));
export const obj = <T extends Record<string, unknown>>(shape: { [K in keyof T]: Check<T[K]> }): Check<T> => (v, p = '') => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return fail(p, 'an object');
  const source = v as Record<string, unknown>;
  const out = {} as T;
  for (const key of Object.keys(shape) as Array<keyof T & string>) out[key] = shape[key](source[key], p ? `${p}.${key}` : key);
  return out;
};
