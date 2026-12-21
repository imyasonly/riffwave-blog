import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://blog.riffwave.top',
  output: 'static',
  markdown: {
    shikiConfig: {
      theme: 'github-dark-default',
      wrap: false,
    },
  },
  build: {
    inlineStylesheets: 'auto',
  },
});
