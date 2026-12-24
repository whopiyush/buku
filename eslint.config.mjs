import antfu from '@antfu/eslint-config'

export default antfu({
  ignores: ['patches/**', '.nuxt/**', '.output/**'],
  vue: true,
  markdown: false,
  yaml: false,
  toml: false,
})
