// @ts-check
import { defineConfig } from 'astro/config';
import pagefind from 'astro-pagefind';

export default defineConfig({
  site: 'https://groundzero.show', // placeholder: domain TBC (plan §10.3)
  output: 'static',
  integrations: [pagefind()],
});
