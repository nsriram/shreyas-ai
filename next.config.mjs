import os from "node:os";

function getLocalNetworkOrigins() {
  const origins = new Set(["localhost", "127.0.0.1"]);
  const interfaces = os.networkInterfaces();

  for (const list of Object.values(interfaces)) {
    if (!list) continue;
    for (const iface of list) {
      if (iface.family === "IPv4" && iface.address) {
        origins.add(iface.address);
      }
    }
  }

  const extra = process.env.ALLOWED_DEV_ORIGINS || "";
  for (const item of extra.split(",")) {
    const trimmed = item.trim().replace(/^https?:\/\//, "").replace(/:\d+.*$/, "");
    if (trimmed) origins.add(trimmed);
  }

  return Array.from(origins);
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: getLocalNetworkOrigins(),
};

export default nextConfig;
