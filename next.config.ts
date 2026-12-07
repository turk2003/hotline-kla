import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The XLSX generators read templates/*.xlsx at run time, which static tracing cannot see.
  outputFileTracingIncludes: {
    "/month": ["./templates/**/*", "./public/fonts/**/*"],
  },
  serverExternalPackages: ["pdfkit"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
