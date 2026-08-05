/** @type {import('next').NextConfig} */

// Served from https://<user>.github.io/gaffe-tool-2/ on GitHub Pages,
// so production builds need the repo name as the base/asset path.
const repo = "gaffe-tool-2";
const isProd = process.env.NODE_ENV === "production";

const nextConfig = {
  output: "export",                       // static HTML export → ./out
  basePath: isProd ? `/${repo}` : "",
  assetPrefix: isProd ? `/${repo}/` : "",
  images: { unoptimized: true },          // no image optimizer on static hosts
  trailingSlash: true,                    // emit folder/index.html for clean routing
};

export default nextConfig;
