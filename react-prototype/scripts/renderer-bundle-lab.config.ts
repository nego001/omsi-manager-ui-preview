// Isolated experiment: preserve existing security plugins and use only static
// React vendor separation. No lazy imports, preload/CSP exceptions or new deps.
import { defineConfig, mergeConfig } from 'vite';
import baseline from '../vite.config';
export default defineConfig(mergeConfig(baseline,{
  build:{rollupOptions:{output:{manualChunks(id){
    const p=id.replace(/\\/g,'/');
    if(/\/node_modules\/(react|react-dom|scheduler)\//.test(p))return 'react-runtime';
  }}}}
}));
