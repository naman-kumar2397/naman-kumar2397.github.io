import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://naman-kumar2397.github.io',
  output: 'static',
  trailingSlash: 'ignore',
  // Stylesheets are small (~25 KB); inlining removes the render-blocking request.
  build: { inlineStylesheets: 'always' },
  // Writing posts: GitHub's code themes, light inline and dark as CSS variables that
  // src/pages/writing/[slug].astro switches to with prefers-color-scheme. No runtime JS.
  markdown: {
    shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' } },
  },
});
