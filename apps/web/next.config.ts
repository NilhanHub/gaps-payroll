import path from "node:path";
import type { NextConfig } from "next";

const workspaceRoot = path.resolve(__dirname, "../..");
const firebaseAuthHelperHtmlPaths = [
  "/__/auth/handler",
  "/__/auth/iframe",
  "/__/auth/links",
];

const nextConfig: NextConfig = {
  outputFileTracingRoot: workspaceRoot,
  turbopack: {
    root: workspaceRoot,
  },
  async headers() {
    return firebaseAuthHelperHtmlPaths.map((source) => ({
      source,
      headers: [
        {
          key: "content-type",
          value: "text/html; charset=utf-8",
        },
      ],
    }));
  },
};

export default nextConfig;
