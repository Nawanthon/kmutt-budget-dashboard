/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    // ยอมให้ Build ผ่านแม้จะมีแจ้งเตือน ESLint
    ignoreDuringBuilds: true,
  },
  typescript: {
    // ยอมให้ Build ผ่านแม้จะมีแจ้งเตือน TypeScript
    ignoreBuildErrors: true,
  },
};

export default nextConfig;