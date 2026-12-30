import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
const icon = (s: number) => ({
  src: `icon-${s}.png`,
  sizes: `${s}x${s}`,
  type: "image/png",
});
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "MoveBox",
        short_name: "MoveBox",
        display: "standalone",
        theme_color: "#0F6E56",
        background_color: "#F6F5F1",
        icons: [icon(192), icon(512)],
      },
    }),
  ],
  server: {
    allowedHosts: true,
  },
});
