# Travel AI - Tailwind CSS Configuration

This directory contains the theme configuration and style utilities for the Travel AI application.

## Overview

The Travel AI application uses Tailwind CSS with a custom theme that reflects the travel and adventure brand identity. The color palette is inspired by ocean blues, sunset oranges, and tropical greens.

## Theme Structure

### Color Palette

#### Primary Colors (Ocean Blue)

- Used for main actions, links, and primary UI elements
- Range: `primary-50` to `primary-950`
- Main color: `primary-600` (#0958d9)

#### Secondary Colors (Sunset Orange)

- Used for secondary actions, highlights, and warmth
- Range: `secondary-50` to `secondary-950`
- Main color: `secondary-600` (#ea580c)

#### Accent Colors (Tropical Green)

- Used for success states, nature elements, and destinations
- Range: `accent-50` to `accent-950`
- Main color: `accent-600` (#16a34a)

#### Semantic Colors

- **Success**: Green tones for positive feedback
- **Warning**: Amber tones for caution
- **Error**: Red tones for errors
- **Info**: Blue tones for informational messages

### Typography

#### Font Families

- **Sans**: Inter (primary body text)
- **Display**: Poppins (headings and hero text)
- **Mono**: Fira Code (code snippets)

#### Font Sizes

Responsive font sizes with proper line heights:

- `text-xs` to `text-9xl`
- Headings automatically scale on different breakpoints

### Spacing

Extended spacing scale includes:

- Standard: `0` to `96` (0px to 384px)
- Extended: `18`, `88`, `100`, `112`, `128`

### Responsive Breakpoints

```
xs:  475px  (Extra small devices)
sm:  640px  (Small devices)
md:  768px  (Medium devices)
lg:  1024px (Large devices)
xl:  1280px (Extra large devices)
2xl: 1536px (2X large devices)
3xl: 1920px (3X large devices)
```

## Component Classes

### Buttons

```tsx
// Primary button
<button className="btn-primary">Book Now</button>

// Secondary button
<button className="btn-secondary">Learn More</button>

// Outline button
<button className="btn-outline">View Details</button>

// Ghost button
<button className="btn-ghost">Cancel</button>

// Size variants
<button className="btn-primary btn-sm">Small</button>
<button className="btn-primary btn-lg">Large</button>
```

### Cards

```tsx
// Basic card
<div className="card">
  <div className="card-body">Content</div>
</div>

// Hoverable card
<div className="card-hover">
  <div className="card-body">Content</div>
</div>
```

### Inputs

```tsx
// Standard input
<input className="input" placeholder="Enter text" />

// Error state
<input className="input-error" placeholder="Invalid input" />
```

### Badges

```tsx
<span className="badge-primary">New</span>
<span className="badge-success">Confirmed</span>
<span className="badge-warning">Pending</span>
<span className="badge-error">Cancelled</span>
```

## Utility Classes

### Gradients

```tsx
<div className="gradient-primary">Primary gradient</div>
<div className="gradient-secondary">Secondary gradient</div>
<div className="gradient-hero">Hero gradient</div>
```

### Shadows

```tsx
<div className="shadow-soft">Soft shadow</div>
<div className="shadow-medium">Medium shadow</div>
<div className="shadow-hard">Hard shadow</div>
```

### Animations

```tsx
<div className="animate-fade-in">Fade in</div>
<div className="animate-slide-up">Slide up</div>
<div className="animate-scale-in">Scale in</div>
```

### Glass Morphism

```tsx
<div className="glass">Glass effect background</div>
```

### Text Utilities

```tsx
<p className="text-balance">Balanced text wrapping</p>
<p className="line-clamp-3">Truncate after 3 lines</p>
```

## JavaScript/TypeScript Utilities

### Class Name Helper

```tsx
import { cn } from '@/styles';

// Conditionally combine classes
<div className={cn('base-class', isActive && 'active-class', isDisabled && 'disabled-class')} />;
```

### Button Variant Helper

```tsx
import { buttonVariant } from '@/styles';

<button className={buttonVariant('primary', 'lg')}>Click Me</button>;
```

### Flex Container Helper

```tsx
import { flexContainer } from '@/styles';

<div className={flexContainer('row', 'center', 'between', 4)}>Content</div>;
```

### Grid Container Helper

```tsx
import { gridContainer } from '@/styles';

<div className={gridContainer(1, 4, { sm: 2, md: 3, lg: 4 })}>Grid items</div>;
```

## Theme Access in JavaScript

```tsx
import { theme } from '@/styles';

// Access colors
const primaryColor = theme.colors.primary[600];

// Access spacing
const largePadding = theme.spacing.lg;

// Access breakpoints
const mobileBreakpoint = theme.breakpoints.sm;
```

## Accessibility

All interactive elements include proper focus states:

- Focus ring with 2px width
- Primary color focus indicator
- 2px offset for visibility
- High contrast for WCAG AA compliance

### Focus Ring Usage

```tsx
// Automatic focus ring on interactive elements
<button className="btn-primary">Accessible Button</button>

// Custom focus ring
<div className="focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2">
  Custom focusable element
</div>
```

## Best Practices

1. **Use Semantic Colors**: Use `primary`, `secondary`, `accent` for brand colors, and `success`, `warning`, `error` for semantic states.

2. **Responsive Design**: Always consider mobile-first design. Use responsive utilities:

   ```tsx
   <div className="text-sm md:text-base lg:text-lg">Responsive text</div>
   ```

3. **Consistent Spacing**: Use the spacing scale consistently:

   ```tsx
   <div className="p-4 md:p-6 lg:p-8">Consistent padding</div>
   ```

4. **Accessibility First**: Always include focus states and ARIA labels:

   ```tsx
   <button className="btn-primary" aria-label="Book your trip">
     Book Now
   </button>
   ```

5. **Component Classes**: Prefer component classes over utility combinations for common patterns:

   ```tsx
   // Good
   <button className="btn-primary">Click</button>

   // Avoid
   <button className="inline-flex items-center justify-center px-4 py-2 bg-primary-600 text-white rounded-lg...">
     Click
   </button>
   ```

## Customization

To customize the theme, edit `tailwind.config.js`:

```js
theme: {
  extend: {
    colors: {
      // Add custom colors
    },
    spacing: {
      // Add custom spacing
    },
  },
}
```

## Resources

- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [Tailwind CSS Color Palette](https://tailwindcss.com/docs/customizing-colors)
- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
