// The port is a folder inside a larger repository: pin the workspace root here, or Next.js picks the repository's lockfile.
export default {
    turbopack: { root: import.meta.dirname },
    outputFileTracingRoot: import.meta.dirname,
};
