import type { BuildInfo } from './types'
import process from 'node:process'

export default defineNuxtConfig({
  devtools: { enabled: false },
  modules: [
    '@vueuse/nuxt',
    '@unocss/nuxt',
    '@pinia/nuxt',
    'nuxt-headlessui',
    '@nuxtjs/color-mode',
    'nuxt-vuefire',
  ],
  vuefire: {
    auth: true,
    // VueFire reads the individual Firebase credentials at server runtime.
    useRole: Boolean(process.env.FIREBASE_PRIVATE_KEY),
    config: {
      apiKey: 'AIzaSyBjHeKo26xCG1B2UG03pZQYp9sIz9pP7Uk',
      authDomain: 'buku-v2.firebaseapp.com',
      projectId: 'buku-v2',
      storageBucket: 'buku-v2.appspot.com',
      messagingSenderId: '630053346756',
      appId: '1:630053346756:web:8e630c742a612a4f5a5891',
      measurementId: 'G-LCCND887N7',
    },
  },
  runtimeConfig: {
    public: {
      env: '',
      buildInfo: {} as BuildInfo,
    },
  },
  compatibilityDate: '2025-07-15',
  nitro: {
    prerender: {
      routes: ['/'],
    },
  },
  css: [
    '@unocss/reset/tailwind.css',
  ],
  colorMode: {
    classSuffix: '',
  },
})
