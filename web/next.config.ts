import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@kosttertib/shared"],
  serverExternalPackages: ["pg", "pg-boss"],
};

export default config;
