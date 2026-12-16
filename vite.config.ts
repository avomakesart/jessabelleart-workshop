import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Absolute asset paths on Vercel (needed for /admin); relative everywhere else.
export default defineConfig({
  base: process.env.VERCEL ? "/" : "./",
  plugins: [react()],
});
