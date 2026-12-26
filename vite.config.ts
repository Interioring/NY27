import { defineConfig, type Plugin, type UserConfig } from "vite";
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

/**
 * The studio is a chunk of its own, which the browser would only hear of once the app's main script
 * had arrived and run. Every page is the same index.html, so a line in its head asks for that chunk
 * at once when the address is the studio's (or the team's), and for nothing on any other page.
 */
function preloadStudio(): Plugin {
  let base = "/";
  return {
    name: "preload-studio",
    apply: "build",
    configResolved: (c) => void (base = c.base),
    transformIndexHtml: {
      order: "post",
      handler(_html, { bundle }) {
        const chunks = Object.values(bundle ?? {}).filter((f) => f.type === "chunk");
        const studio = chunks.find((f) => f.facadeModuleId?.replace(/\\/g, "/").endsWith("/src/pages/Business.tsx"));
        if (!studio) return;
        const entries = new Set(chunks.filter((f) => f.isEntry).map((f) => f.fileName));
        const files = [studio.fileName, ...studio.imports.filter((f) => !entries.has(f))].map((f) => base + f);
        const path = `^${base.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}(business|team)\\/?$`;
        const js = `if(/${path}/.test(location.pathname))for(const h of ${JSON.stringify(files)}){const l=document.createElement("link");l.rel="modulepreload";l.crossOrigin="";l.href=h;document.head.append(l)}`;
        return [{ tag: "script", children: js, injectTo: "head" }];
      },
    },
  };
}

const config: UserConfig = {
  plugins: [react(), tailwindcss(), cloudflare(), preloadStudio()],
  // Dev only: lets a temporary Cloudflare tunnel (npx cloudflared tunnel --url http://localhost:5173)
  // reach the dev server, to try the site on a phone over https.
  server: { allowedHosts: [".trycloudflare.com"] },
  // The Docker test copy (docker/full.Dockerfile) is opened by its computer's name as well as by IP.
  preview: { allowedHosts: true },
};
