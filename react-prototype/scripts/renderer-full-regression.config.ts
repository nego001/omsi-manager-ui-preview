// L06: run the existing entire suite against built assets, not Vite HMR.
import {defineConfig} from '@playwright/test';
import {fileURLToPath} from 'node:url';
import baseline from '../playwright.config';
export default defineConfig({...baseline,
 testDir:fileURLToPath(new URL('../tests',import.meta.url)),
 outputDir:fileURLToPath(new URL('../test-results/renderer-bundle-full',import.meta.url)),
 retries:0,
 workers:2,
 reporter:[['list'],['json',{outputFile:fileURLToPath(new URL('../test-results/renderer-bundle-full-report.json',import.meta.url))}]],
 webServer:{command:'npm run preview -- --port 4173 --strictPort',url:'http://127.0.0.1:4173',reuseExistingServer:false,timeout:60000,
  cwd:fileURLToPath(new URL('..',import.meta.url))}
});
