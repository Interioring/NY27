import { defineConfig, type UserConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

// The bulk sender (sender/, docs/sender.md) runs on our own server. Production builds point at it
// unless VITE_SENDER_URL is set (set it empty to leave the feature out). The page still offers
// "Send to many" only while that server answers its health check.
const SENDER_DEFAULT = "https://ny27-sender.interioring.com";
const SENDER_DEV = "http://localhost:8787";

export default defineConfig(({ command }) => {
  if (command === "build" && process.env.VITE_SENDER_URL === undefined) process.env.VITE_SENDER_URL = SENDER_DEFAULT;
  // In dev, the sender on this computer (npm run sender; ours refuses localhost pages). The feature
  // still shows only while it answers, so without it running the dev site is unchanged.
  if (command === "serve" && process.env.VITE_SENDER_URL === undefined) process.env.VITE_SENDER_URL = SENDER_DEV;
  return config;
});

const config: UserConfig = {
  plugins: [react(), tailwindcss(), cloudflare()],
  // Dev only: lets a temporary Cloudflare tunnel (npx cloudflared tunnel --url http://localhost:5173)
  // reach the dev server, to try the site on a phone over https.
  server: { allowedHosts: [".trycloudflare.com"] },
  // The Docker test copy (docker/full.Dockerfile) is opened by its computer's name as well as by IP.
  preview: { allowedHosts: true },
};
