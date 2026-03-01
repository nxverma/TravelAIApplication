# ESLint and Prettier Setup

This document describes the linting and code formatting setup for the Travel AI Frontend application.

## Overview

The project uses ESLint for code quality and Prettier for code formatting, with configurations optimized for React, TypeScript, and accessibility best practices.

## Installed Dependencies

### ESLint Plugins
- `eslint` - Core ESLint library
- `@typescript-eslint/eslint-plugin` - TypeScript-specific linting rules
- `@typescript-eslint/parser` - TypeScript parser for ESLint
- `eslint-plugin-react` - React-specific linting rules
- `eslint-plugin-react-hooks` - Rules for React Hooks
- `eslint-plugin-react-refresh` - Rules for React Fast Refresh
- `eslint-plugin-jsx-a11y` - Accessibility rules for JSX

### Prettier
- `prettier` - Code formatter
- `eslint-config-prettier` - Disables ESLint rules that conflict with Prettier
- `eslint-plugin-prettier` - Runs Prettier as an ESLint rule

### Pre-commit Hooks
- `husky` - Git hooks manager
- `lint-staged` - Run linters on staged files

## Configuration Files

### `.eslintrc.cjs`
Main ESLint configuration with:
- React 18+ support (no need for React imports)
- TypeScript strict rules
- Accessibility (a11y) rules
- Prettier integration
- Custom rules for code quality

### `.prettierrc.json`
Prettier configuration with:
- Single quotes for strings
- Semicolons required
- 2-space indentation
- 100 character line width
- Trailing commas in ES5 style

### `.eslintignore` and `.prettierignore`
Files and directories excluded from linting/formatting:
- `node_modules/`
- `dist/`
- `build/`
- Configuration files
- Generated files

### `.vscode/settings.json`
VS Code workspace settings for:
- Auto-format on save
- ESLint auto-fix on save
- Prettier as default formatter

### `.husky/pre-commit`
Git pre-commit hook that runs lint-staged to:
- Lint and fix TypeScript/TSX files
- Format all staged files

## Available Scripts

### Linting
```bash
# Run ESLint on all files
npm run lint

# Run ESLint and auto-fix issues
npm run lint:fix
```

### Formatting
```bash
# Format all source files
npm run format

# Check if files are formatted correctly
npm run format:check
```

### Type Checking
```bash
# Run TypeScript compiler without emitting files
npm run type-check
```

## ESLint Rules

### React Rules
- `react/prop-types: off` - Using TypeScript for prop validation
- `react/react-in-jsx-scope: off` - Not needed with React 18+
- `react-refresh/only-export-components: warn` - Ensures Fast Refresh works correctly

### TypeScript Rules
- `@typescript-eslint/no-unused-vars: warn` - Warns about unused variables (allows `_` prefix)
- `@typescript-eslint/explicit-module-boundary-types: off` - Type inference is sufficient
- `@typescript-eslint/no-explicit-any: warn` - Warns about `any` usage

### Accessibility Rules
- `jsx-a11y/anchor-is-valid` - Ensures links are accessible
- All jsx-a11y recommended rules enabled

### Code Quality Rules
- `no-console: warn` - Warns about console statements (allows warn/error)
- `prefer-const: error` - Requires const for variables that are never reassigned
- `no-var: error` - Disallows var, use let/const instead
- `eqeqeq: error` - Requires === and !== instead of == and !=
- `curly: error` - Requires curly braces for all control statements

## Pre-commit Hooks

The project uses Husky and lint-staged to automatically lint and format code before commits:

1. When you run `git commit`, Husky triggers the pre-commit hook
2. lint-staged runs on staged files:
   - TypeScript/TSX files: ESLint auto-fix + Prettier format
   - Other files (JS, JSON, CSS, MD): Prettier format
3. If linting fails, the commit is aborted

## Current Linting Status

After initial setup, the following issues remain:

### Errors (5)
- **ThemeShowcase.tsx**: Form labels need associated controls (accessibility)
- **LoginPage.tsx**: Unescaped apostrophe in JSX
- **NotFoundPage.tsx**: Unescaped apostrophes in JSX

### Warnings (71)
- Most warnings are about `any` types in test files (acceptable for mocks)
- Some unused variables in test files
- Console statements in config files (acceptable for debugging)

## Best Practices

### When Writing Code
1. Let Prettier handle formatting - don't worry about spacing/indentation
2. Fix ESLint errors before committing
3. Address ESLint warnings when reasonable
4. Use TypeScript types instead of `any` when possible
5. Ensure accessibility by following jsx-a11y rules

### VS Code Setup
1. Install recommended extensions:
   - ESLint (`dbaeumer.vscode-eslint`)
   - Prettier (`esbenp.prettier-vscode`)
2. The workspace settings will auto-format on save
3. ESLint errors will show as red squiggles

### Manual Linting
If you need to bypass pre-commit hooks (not recommended):
```bash
git commit --no-verify
```

## Fixing Common Issues

### Accessibility Errors
```tsx
// Bad: Label without associated control
<label>Name</label>
<input type="text" />

// Good: Label with htmlFor
<label htmlFor="name">Name</label>
<input type="text" id="name" />

// Good: Label wrapping input
<label>
  Name
  <input type="text" />
</label>
```

### Unescaped Entities
```tsx
// Bad: Unescaped apostrophe
<p>Don't forget</p>

// Good: Use proper entity
<p>Don&apos;t forget</p>

// Good: Use curly braces
<p>{"Don't forget"}</p>
```

### TypeScript Any
```tsx
// Bad: Using any
const data: any = fetchData();

// Good: Use proper type
interface Data {
  id: string;
  name: string;
}
const data: Data = fetchData();

// Acceptable in tests: Mock types
const mockFn = vi.fn() as any; // For complex mocks
```

## Troubleshooting

### ESLint Not Working in VS Code
1. Reload VS Code window: `Cmd+Shift+P` → "Reload Window"
2. Check ESLint output: View → Output → Select "ESLint"
3. Ensure ESLint extension is installed and enabled

### Prettier Not Formatting
1. Check default formatter: `Cmd+Shift+P` → "Format Document With..." → Select Prettier
2. Verify `.prettierrc.json` exists
3. Check file is not in `.prettierignore`

### Pre-commit Hook Not Running
1. Ensure Husky is installed: `npm run prepare`
2. Check `.husky/pre-commit` is executable: `chmod +x .husky/pre-commit`
3. Verify you're in a git repository

### TypeScript Version Warning
The warning about TypeScript version (5.9.3 vs supported <5.4.0) can be safely ignored. The linting works correctly with newer TypeScript versions.

## Future Improvements

1. **Stricter Rules**: Consider enabling more strict TypeScript rules as the codebase matures
2. **Custom Rules**: Add project-specific ESLint rules if patterns emerge
3. **Performance**: Use ESLint cache for faster linting: `eslint --cache`
4. **CI Integration**: Add linting to CI/CD pipeline to catch issues before merge
5. **Accessibility Testing**: Integrate automated accessibility testing tools

## Resources

- [ESLint Documentation](https://eslint.org/docs/latest/)
- [Prettier Documentation](https://prettier.io/docs/en/)
- [TypeScript ESLint](https://typescript-eslint.io/)
- [eslint-plugin-jsx-a11y](https://github.com/jsx-eslint/eslint-plugin-jsx-a11y)
- [React ESLint Plugin](https://github.com/jsx-eslint/eslint-plugin-react)
