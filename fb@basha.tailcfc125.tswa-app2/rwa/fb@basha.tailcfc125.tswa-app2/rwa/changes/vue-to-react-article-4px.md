---
type: fix
---
`vue-to-react`: the 4 px that `article` differed by in strict replica mode are explained and fixed. Vue builds one text node for `({{ count }})` and keeps a link's condensed spaces inside its text; JSX built three nodes and moved the spaces out, so Chrome placed the glyphs after them a fraction of a pixel away. The React port now writes the same text nodes and all 22 states match at 0 px. New row in the pack's "what the check sees" mapping and two seeded defects that reproduce the causes (strict replica catches both, structure and the default replica miss them).
