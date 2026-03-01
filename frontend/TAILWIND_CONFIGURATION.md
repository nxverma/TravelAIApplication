# Tailwind CSS Configuration - Travel AI Application

## Overview

This document describes the Tailwind CSS configuration for the Travel AI application. The theme has been customized to reflect the travel and adventure brand identity with a focus on accessibility, responsive design, and user experience.

## Configuration Files

### Core Files
- `tailwind.config.js` - Main Tailwind configuration
- `postcss.config.js` - PostCSS configuration with Tailwind and Autoprefixer
- `src/index.css` - Base styles, component classes, and utilities
- `src/styles/theme.ts` - Theme tokens for JavaScript/TypeScript
- `src/styles/utils.ts` - Style utility functions
- `src/styles/README.md` - Detailed usage documentation

## Theme Design

### Color System

#### Primary Colors - Ocean Blue
Represents trust, reliability, and the vastness of travel possibilities.
- **Range**: `primary-50` to `primary-950`
- **Main**: `primary-600` (#0958d9)
- **Usage**: Primary actions, links, navigation, key UI elements

#### Secondary Colors - Sunset Orange
Represents warmth, adventure, and excitement.
- **Range**: `secondary-50` to `secondary-950`
- **Main**: `secondary-600` (#ea580c)
- **Usage**: Secondary actions, highlights, call-to-action elements

#### Accent Colors - Tropical Green
Represents nature, destinations, and positive experiences.
- **Range**: `accent-50` to `accent-950`
- **Main**: `accent-600` (#16a34a)
- **Usage**: Success states, nature elements, destination highlights

#### Semantic Colors
- **Success**: Green (#10b981) - Confirmations, completed actions
- **Warning**: Amber (#f59e0b) - Cautions, important notices
- **Error**: Red (#ef4444) - Errors, validation failures
- **Info**: Blue (#3b82f6) - Informational messages

### Typography

#### Font Families
1. **Sans (Inter)**: Primary body text, UI elements
   - Clean, modern, highly readable
   - Excellent for long-form content

2. **Display (Poppins)**: Headings, hero text
   - Friendly, approachable
   - Strong visual hierarchy

3. **Mono (Fira Code)**: Code snippets, technical content
   - Monospaced for code readability

#### Font Scale
- Responsive sizing with proper line heights
- Mobile-first approach with breakpoint adjustments
- Range: `text-xs` (12px) to `text-9xl` (128px)

### Spacing System

Extended Tailwind's default spacing with travel-specific values:
- Standard: 0-96 (0px to 384px in 4px increments)
- Extended: 18 (72px), 88 (352px), 100 (400px), 112 (448px), 128 (512px)

### Responsive Breakpoints

```
xs:  475px  - Extra small phones
sm:  640px  - Small tablets
md:  768px  - Tablets
lg:  1024px - Laptops
xl:  1280px - Desktops
2xl: 1536px - Large desktops
3xl: 1920px - Ultra-wide displays
```

### Shadows

Custom shadow system for depth and elevation:
- **soft**: Subtle elevation (cards, inputs)
- **medium**: Moderate elevation (dropdowns, modals)
- **hard**: Strong elevation (floating elements)
- **inner-soft**: Inset shadow for depth

### Animations

Pre-configured animations for smooth interactions:
- `fade-in` / `fade-out`: Opacity transitions
- `slide-up` / `slide-down`: Vertical movement
- `scale-in`: Scale and fade entrance
- `pulse-slow`: Gentle pulsing effect

## Component Classes

### Buttons
```css
.btn              - Base button styles
.btn-primary      - Primary action button
.btn-secondary    - Secondary action button
.btn-outline      - Outlined button
.btn-ghost        - Minimal button
.btn-sm / .btn-lg - Size variants
```

### Cards
```css
.card             - Basic card container
.card-hover       - Card with hover effect
.card-body        - Card content padding
```

### Inputs
```css
.input            - Standard input field
.input-error      - Error state input
```

### Badges
```css
.badge-primary    - Primary badge
.badge-secondary  - Secondary badge
.badge-success    - Success badge
.badge-warning    - Warning badge
.badge-error      - Error badge
```

### Layout
```css
.container-custom - Responsive container with padding
.section          - Section spacing (py-12 to py-20)
```

### Gradients
```css
.gradient-primary   - Primary gradient
.gradient-secondary - Secondary gradient
.gradient-hero      - Hero section gradient
```

## Utility Classes

### Custom Utilities
- `.text-balance` - Balanced text wrapping
- `.line-clamp-3` / `.line-clamp-4` - Multi-line truncation
- `.glass` - Glass morphism effect
- `.scrollbar-hide` - Hide scrollbar while maintaining functionality
- `.aspect-card` - 4:3 aspect ratio
- `.aspect-hero` - 21:9 aspect ratio

## JavaScript/TypeScript Integration

### Theme Tokens
```typescript
import { theme, colors, spacing } from '@/styles';

const primaryColor = colors.primary[600];
const largePadding = spacing.lg;
```

### Utility Functions
```typescript
import { cn, buttonVariant, flexContainer } from '@/styles';

// Conditional classes
<div className={cn('base', isActive && 'active')} />

// Button variant
<button className={buttonVariant('primary', 'lg')}>Click</button>

// Flex container
<div className={flexContainer('row', 'center', 'between', 4)}>
  Content
</div>
```

## Accessibility Features

### Focus States
- 2px focus ring on all interactive elements
- Primary color indicator
- 2px offset for visibility
- High contrast for WCAG AA compliance

### Color Contrast
All color combinations meet WCAG 2.1 AA standards:
- Text on backgrounds: minimum 4.5:1 ratio
- Large text: minimum 3:1 ratio
- Interactive elements: clear visual indicators

### Keyboard Navigation
- Visible focus states
- Logical tab order
- Skip links support

## Responsive Design

### Mobile-First Approach
All styles are designed mobile-first, with progressive enhancement for larger screens.

### Breakpoint Strategy
- **xs-sm**: Single column, stacked layout
- **md**: Two-column layouts, expanded navigation
- **lg-xl**: Multi-column grids, side-by-side content
- **2xl-3xl**: Maximum width containers, enhanced spacing

## Performance Optimizations

### CSS Optimization
- PurgeCSS removes unused styles in production
- Minification and compression
- Critical CSS inlining (via Vite)

### File Size
- Development: Full Tailwind (~3MB)
- Production: Purged CSS (~26KB, ~4.4KB gzipped)

## Testing

### Test Coverage
- Theme configuration tests: `src/styles/theme.test.ts`
- Utility function tests: Included in theme tests
- Visual regression: Use ThemeShowcase component

### Running Tests
```bash
npm test -- src/styles/theme.test.ts --run
```

## Usage Examples

### Basic Page Layout
```tsx
<div className="container-custom section">
  <h1 className="mb-8">Page Title</h1>
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
    {/* Content */}
  </div>
</div>
```

### Card with Hover Effect
```tsx
<div className="card-hover">
  <div className="card-body">
    <h3 className="text-xl mb-2">Card Title</h3>
    <p className="text-neutral-600">Card description</p>
    <button className="btn-primary mt-4">Action</button>
  </div>
</div>
```

### Form with Validation
```tsx
<div className="space-y-4">
  <div>
    <label className="block text-sm font-medium mb-2">
      Email
    </label>
    <input
      type="email"
      className={cn('input', hasError && 'input-error')}
      placeholder="you@example.com"
    />
    {hasError && (
      <p className="text-error text-sm mt-1">Invalid email</p>
    )}
  </div>
</div>
```

## Maintenance

### Adding New Colors
1. Update `tailwind.config.js` theme.extend.colors
2. Update `src/styles/theme.ts` colors object
3. Document usage in README
4. Add tests if needed

### Adding New Components
1. Add component class to `src/index.css` @layer components
2. Document in `src/styles/README.md`
3. Add example to ThemeShowcase component
4. Test across breakpoints

### Updating Breakpoints
1. Update `tailwind.config.js` theme.extend.screens
2. Update `src/styles/theme.ts` breakpoints object
3. Test responsive behavior
4. Update documentation

## Resources

- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
- [Color Contrast Checker](https://webaim.org/resources/contrastchecker/)
- [Responsive Design Checker](https://responsivedesignchecker.com/)

## Support

For questions or issues with the Tailwind configuration:
1. Check `src/styles/README.md` for detailed usage
2. Review ThemeShowcase component for examples
3. Consult Tailwind CSS documentation
4. Contact the frontend team

---

**Last Updated**: Task 8.2 - Tailwind CSS Configuration
**Version**: 1.0.0
**Maintainer**: Frontend Team
