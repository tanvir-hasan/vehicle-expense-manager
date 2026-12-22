import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  poweredByHeader: false,
  // Local Windows builds use threads instead of spawning separate build-worker processes.
  experimental: {
    workerThreads: true,
    useTypeScriptCli: false,
    cpus: 2,
    serverActions: { bodySizeLimit: "12mb" },
  },
};

export default config;
