import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  // Every page becomes <route>/index.html, which any static host serves.
  trailingSlash: true,
};

export default nextConfig;
