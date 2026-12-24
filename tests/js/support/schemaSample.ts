import { z } from 'zod';

type JsonSchema = z.core.JSONSchema.BaseSchema;

/**
 * One value that satisfies a schema: every list has one row and every nullable
 * field is present, so a page renders all of its cells. Overrides replace a value
 * by property name.
 */
export function schemaSample<T extends z.ZodType>(schema: T, overrides: Record<string, unknown> = {}): z.infer<T> {
  const sample = (node: JsonSchema, key: string): unknown => {
    if (key in overrides) return overrides[key];
    if (node.anyOf) return sample(node.anyOf.find((option) => option.type !== 'null') as JsonSchema, key);
    if (node.const !== undefined) return node.const;
    if (node.enum) return node.enum[0];
    if (node.type === 'array') return node.items ? [sample(node.items as JsonSchema, '')] : [];
    if (node.type === 'object') {
      return Object.fromEntries(Object.entries(node.properties ?? {}).map(([name, child]) => [name, sample(child as JsonSchema, name)]));
    }
    if (node.type === 'number' || node.type === 'integer') return 1;
    if (node.type === 'boolean') return true;
    if (node.type === 'string') return /Iso$/.test(key) ? '2026-07-15T12:00:00Z' : key || 'text';
    return null;
  };

  return schema.parse(sample(z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as JsonSchema, '')) as z.infer<T>;
}
