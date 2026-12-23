import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: { proxy: {
    "/ws": { target: "ws://127.0.0.1:" + (process.env.PORT || "3000"), ws: true }
  }}
});
