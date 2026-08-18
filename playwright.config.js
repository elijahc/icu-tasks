import { defineConfig } from "@playwright/test";

export default defineConfig({
  webServer: {
    command: "npm start",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: true,
    timeout: 10_000
  }
});
