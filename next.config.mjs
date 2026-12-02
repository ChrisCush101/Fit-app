const ios = process.env.BUILD_TARGET === "ios";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The iPhone build is plain files bundled inside the app (no server), so it works offline.
  ...(ios ? { output: "export", trailingSlash: true, images: { unoptimized: true } } : {}),
};

export default nextConfig;
