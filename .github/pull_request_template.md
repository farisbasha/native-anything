## What and why

## Checklist

- [ ] `npm run lint`, `npm run typecheck` and `npm test` pass
- [ ] For a rule change: parity numbers before and after are in this description
- [ ] No parity threshold changed, or the evidence for it is included
- [ ] No screenshots of private apps

### Pack pull requests

- [ ] `rwa pack check packs/<id>` has no errors and I fixed or can explain each warning
- [ ] `rwa pack catalog` was rerun and `PACKS.md` is committed
- [ ] Every mapping file has an evidence link in `mappings/README.md`
- [ ] The sample licence is permissive and written in `pack.yaml` and `examples/LICENSE.md`
- [ ] `status` is `experimental` (verified is earned in CI, never claimed)
- [ ] No scripts outside `snippets/` and `examples/`, no third-party logos
