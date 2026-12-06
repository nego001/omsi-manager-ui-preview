import {defineConfig} from '@playwright/test';
import {fileURLToPath} from 'node:url';
import baseline from '../playwright.config';
export default defineConfig({...baseline,
 testDir:fileURLToPath(new URL('../tests',import.meta.url)),
 testMatch:['**/navigation.spec.ts','**/fixture-library-preview.spec.ts','**/synthetic-diagnostic-preview-ui.spec.ts','**/sound-adaptive-integration.spec.ts'],
 retries:0,
 workers:2,
 webServer:{command:'npm run preview -- --port 4173 --strictPort',url:'http://127.0.0.1:4173',reuseExistingServer:false,timeout:60000,
  cwd:fileURLToPath(new URL('..',import.meta.url))}
});
