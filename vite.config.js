import { defineConfig, loadEnv } from "vite";
import { publicConfig } from "./config/public.js";

export default defineConfig(({ mode }) => {
  const config = publicConfig(loadEnv(mode, process.cwd(), ""), mode);
  return {
    // Disable implicit VITE_* exposure. Only these audited values enter the browser.
    envPrefix: [],
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(config.supabaseUrl),
      "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(
        config.publishableKey,
      ),
      "import.meta.env.VITE_ENABLE_DEMO": JSON.stringify(config.demoEnabled),
    },
    server: { proxy: { "/api": "http://127.0.0.1:8787" } },
    build: { sourcemap: false },
  };
});
