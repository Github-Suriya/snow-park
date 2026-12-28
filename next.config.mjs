/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'export',
  basePath: '/snow-park',
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
