import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'PHPolygon',
  description: 'PHP-native Game Engine with AI-first authoring',
  lang: 'en-US',

  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/logo.svg' }],
  ],

  themeConfig: {
    logo: { src: '/logo-header.svg', alt: 'PHPolygon' },

    nav: [
      { text: 'Guide', link: '/guide/getting-started' },
      { text: 'API', link: '/api/facades' },
      { text: 'Showcase', link: '/showcase' },
      { text: 'GitHub', link: 'https://github.com/phpolygon/phpolygon' },
    ],

    sidebar: {
      '/guide/': [
        {
          text: 'Introduction',
          items: [
            { text: 'What is PHPolygon?', link: '/guide/what-is-phpolygon' },
            { text: 'Getting Started', link: '/guide/getting-started' },
            { text: "What's New", link: '/guide/whats-new' },
          ],
        },
        {
          text: 'Core Concepts',
          items: [
            { text: 'ECS Architecture', link: '/guide/ecs' },
            { text: 'Scenes', link: '/guide/scenes' },
            { text: 'Prefabs', link: '/guide/prefabs' },
            { text: 'Rendering', link: '/guide/rendering' },
            { text: 'Visual Quality', link: '/guide/visual-quality' },
            { text: 'Graphics Settings', link: '/guide/graphics-settings' },
            { text: 'Shaders', link: '/guide/shaders' },
            { text: 'Procedural Geometry', link: '/guide/geometry' },
            { text: 'Physics', link: '/guide/physics' },
            { text: 'Audio', link: '/guide/audio' },
            { text: 'Speech Synthesis', link: '/guide/speech' },
            { text: 'UI System', link: '/guide/ui' },
            { text: 'Saving & Loading', link: '/guide/saving' },
            { text: 'Localization', link: '/guide/localization' },
          ],
        },
        {
          text: 'Building Blocks',
          items: [
            { text: 'Humanoid Figures', link: '/guide/characters' },
            { text: 'Cameras and Timelines', link: '/guide/camera-and-timeline' },
            { text: 'Water and Weather', link: '/guide/water-and-weather' },
            { text: 'World Motion', link: '/guide/world-motion' },
            { text: 'Simulation', link: '/guide/simulation' },
            { text: 'Loading and Warm-up', link: '/guide/loading-and-warmup' },
          ],
        },
        {
          text: 'Tools',
          items: [
            { text: 'Editor', link: '/guide/editor' },
            { text: 'Building & Distribution', link: '/guide/building' },
            { text: 'Headless & Testing', link: '/guide/testing' },
            { text: 'Performance Profiling', link: '/guide/profiling' },
          ],
        },
      ],
      '/api/': [
        {
          text: 'API Reference',
          items: [
            { text: 'Facades', link: '/api/facades' },
            { text: 'Components', link: '/api/components' },
            { text: 'Systems', link: '/api/systems' },
            { text: 'Render Commands', link: '/api/render-commands' },
            { text: 'Shader API', link: '/api/shaders' },
          ],
        },
      ],
    },

    socialLinks: [
      { icon: 'github', link: 'https://github.com/phpolygon/phpolygon' },
    ],

    search: {
      provider: 'local',
    },

    footer: {
      message: 'Released under the MIT License.',
      copyright: 'Copyright © 2025-present PHPolygon',
    },

    editLink: {
      pattern: 'https://github.com/phpolygon/phpolygon.github.io/edit/main/docs/:path',
      text: 'Edit this page on GitHub',
    },
  },
})
