import type { ValueNormaliser } from './registry.js';

/**
 * {{title}} normaliser. TODO(adapter): which volatile value it replaces. Guide: docs/contributing/adapters.md
 * Register it with one line in `normalisers/builtin.ts`:   NORMALISERS.register({{camel}}Normaliser);
 * It is switched on by `normalise.body.{{id}}: true` in the API config. Mask the smallest thing that is truly volatile:
 * a masked value can no longer differ, so the test below must keep a "must still differ" case.
 */
const VOLATILE = /\bTODO-\d+\b/g; // TODO(adapter)

export const {{camel}}Normaliser: ValueNormaliser = {
  id: '{{id}}',
  describe: 'TODO(adapter): one line',
  // string(value, key, ctx): the replacement, or undefined when this rule does not apply (the next rule is asked)
  string(value) {
    const out = value.replace(VOLATILE, '<{{id}}>');
    return out === value ? undefined : out;
  },
  // decode(text, mediaType, ctx): a whole non-JSON body (a framework wire format) read as JSON: return { value }, or
  // undefined when it is not yours. See normalisers/flight.ts (React Flight) for a complete example.
  // text(text, ctx): plain text bodies and header values
  text: (text) => text.replace(VOLATILE, '<{{id}}>'),
};
