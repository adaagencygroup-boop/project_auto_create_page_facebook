/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: "https://vps-license-server.onrender.com/api/v1/:path*",
      },
      {
        source: "/local-api/:path*",
        destination: "http://127.0.0.1:28129/:path*",
      },
    ];
  },
  allowedDevOrigins: [
    "172.26.64.1",
    "172.26.64.1:3000",
    "172.26.64.1:3001",
    "172.16.64.3",
    "172.16.64.3:3000",
    "172.16.64.3:3001",
    "localhost",
    "localhost:3000",
    "localhost:3001"
  ],
};

export default nextConfig;
