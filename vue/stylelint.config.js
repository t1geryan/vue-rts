const name = '[a-z][a-z0-9]*(?:-[a-z0-9]+)*'

export default {
  customSyntax: 'postcss-scss',
  rules: {
    'selector-class-pattern': [`^${name}(?:__${name})?(?:--${name})?$`, { resolveNestedSelectors: true }],
    'selector-max-id': 0,
    'selector-max-type': 0,
    'selector-no-qualifying-type': true,
    'color-no-invalid-hex': true,
    'block-no-empty': true,
    'declaration-block-no-duplicate-properties': true,
    'property-no-unknown': true,
  },
  overrides: [
    { files: ['**/*.vue'], customSyntax: 'postcss-html' },
    { files: ['src/assets/base.scss'], rules: { 'selector-max-type': null } },
  ],
}
