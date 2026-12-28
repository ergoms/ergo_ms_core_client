const rules = {
  'vuejs-accessibility/label-has-for': 'warn',
  'vuejs-accessibility/form-control-has-label': 'warn',
  'vuejs-accessibility/mouse-events-have-key-events': 'warn',
  'vuejs-accessibility/click-events-have-key-events': 'warn',
  'vuejs-accessibility/interactive-supports-focus': 'warn',
  'vuejs-accessibility/no-static-element-interactions': 'warn',
  'vuejs-accessibility/alt-text': 'error',
  'vuejs-accessibility/anchor-has-content': 'error',
  'vuejs-accessibility/heading-has-content': 'error',
  'vuejs-accessibility/no-redundant-roles': 'error',
}

export const accessibilityRules = [
  {
    name: 'app/accessibility',
    files: ['core/client/**/*.vue', 'modules/*/client/**/*.vue'],
    rules,
  },
  {
    name: 'app/core-labels',
    files: ['core/client/**/*.vue'],
    rules: {
      // Плавающие подписи связаны через for, обёртки чекбоксов содержат сам input.
      'vuejs-accessibility/label-has-for': ['warn', { required: { some: ['id', 'nesting'] } }],
    },
  },
]
