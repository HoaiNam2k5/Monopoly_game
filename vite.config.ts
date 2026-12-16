import { defineConfig, loadEnv } from "vite";
export default defineConfig(({ mode }) => ({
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
