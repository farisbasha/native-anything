// `output: "export"` writes a plain folder (out/) that any static host serves: the form the hosted proof loads in Chrome.
// Without NEXT_OUTPUT=export the same code builds for `next start`, where slugs created after the build also work.
const exportSite = process.env.NEXT_OUTPUT === "export";

export default {
  ...(exportSite ? { output: "export" } : {}),
};
