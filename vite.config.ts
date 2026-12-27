import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The port has to be one of ADMIN_ORIGINS in the backend's .env.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 4100, strictPort: true },
});
