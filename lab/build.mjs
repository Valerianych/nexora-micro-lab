import {build} from 'esbuild';
import {readFile} from 'node:fs/promises';
import {buildFirmware} from '@horang-corp/avr-gcc-wasm';
import {lessons, firmwareSource} from './lessons.js';

// Cache executable AVR firmware for instant first runs. Edited sketches go to
// the project's regular AVR compiler. No signals or answers are precomputed.
export async function buildLab() {
  const cache = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => String(url).startsWith('file:')
    ? new Response(await readFile(new URL(url)), {headers:{
      'Content-Type':String(url).endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream'
    }}) : originalFetch(url, opts);
  try {
    for (const {code} of lessons) {
      const {hex, flashBytes, fitsTarget} = await buildFirmware({source:firmwareSource(code)});
      if (!fitsTarget) throw new Error('Lab example too large for Uno');
      cache.push([code, {hex, flashBytes}]);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
  await build({
    entryPoints:['lab/main.js'], bundle:true, format:'esm', outfile:'dist/lab/app.js',
    define:{STARTER_FIRMWARE:JSON.stringify(cache)}, minify:true, target:'es2022',
    // Keep Lit's whitespace character classes escaped in the tracked bundle.
    supported:{'template-literal':false},
  });
}
