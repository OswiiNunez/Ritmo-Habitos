import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'./tests/browser',fullyParallel:false,workers:1,reporter:'list',
  use:{baseURL:'http://localhost:4173',headless:true,channel:process.env.PLAYWRIGHT_EXECUTABLE_PATH?undefined:process.env.PLAYWRIGHT_CHANNEL||'msedge',launchOptions:{executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH||undefined},screenshot:'only-on-failure'},
  webServer:{command:'npm run preview -- --port 4173 --strictPort',url:'http://localhost:4173',reuseExistingServer:!process.env.CI}
});
