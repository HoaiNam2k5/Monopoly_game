import { defineConfig, loadEnv } from "vite";
export default defineConfig(({ mode }) => ({
  experimental: {
    renderBuiltUrl(filename, { type }) {
      const base = process.env.VITE_ASSET_BASE?.replace(/\/+$/, "");
      if (base && type === "public" && filename.startsWith("art/"))
        return base + "/" + filename;
    },
  },
  server: {
    fs: {
      deny: [".env", ".env.*", "**/*.sqlite*", "**/.git/**", "**/*.{crt,pem}"],
    },
    proxy: {
      "/api": {
        target: "http://127.0.0.1:" + (loadEnv(mode, ".", "").PORT || 3000),
      },
      "/socket.io": {
        target: "http://127.0.0.1:" + (loadEnv(mode, ".", "").PORT || 3000),
        ws: true,
      },
    },
  },
}));
