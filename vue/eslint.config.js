import js from '@eslint/js'
import vue from 'eslint-plugin-vue'
import globals from 'globals'
import ts from 'typescript-eslint'

export default [
  js.configs.recommended,
  ...ts.configs.recommended,
  ...vue.configs['flat/essential'],
  {
    files: ['src/**/*.{js,ts,vue}'],
    languageOptions: { globals: globals.browser },
    rules: {
      curly: 'error',
      'no-console': 'warn',
      'require-await': 'error',
    },
  },
  {
    files: ['**/*.vue'],
    rules: { 'vue/v-on-handler-style': ['error', 'inline-function'] },
    languageOptions: { parserOptions: { parser: ts.parser } },
  },
]
