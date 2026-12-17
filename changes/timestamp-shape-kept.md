---
type: fix
---
API proof normalisation keeps the shape of a masked timestamp (precision, Z against an offset, T against a space, epoch seconds against milliseconds). A server that drops the milliseconds is now a finding instead of being hidden by the mask.
