/**
 * Style Utilities
 *
 * Helper functions for working with styles and Tailwind classes
 */

/**
 * Conditionally join class names together
 * Filters out falsy values
 */
export function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

/**
 * Create responsive class names based on breakpoint
 */
export function responsive(
  base: string,
  sm?: string,
  md?: string,
  lg?: string,
  xl?: string
): string {
  const classes = [base];
  if (sm) {
    classes.push(`sm:${sm}`);
  }
  if (md) {
    classes.push(`md:${md}`);
  }
  if (lg) {
    classes.push(`lg:${lg}`);
  }
  if (xl) {
    classes.push(`xl:${xl}`);
  }
  return classes.join(' ');
}

/**
 * Generate focus ring classes for accessibility
 */
export function focusRing(color: string = 'primary'): string {
  return `focus:outline-none focus:ring-2 focus:ring-${color}-500 focus:ring-offset-2`;
}

/**
 * Generate hover transition classes
 */
export function hoverTransition(property: string = 'all'): string {
  return `transition-${property} duration-200 ease-in-out`;
}

/**
 * Generate truncate text classes with line clamp
 */
export function truncate(lines?: number): string {
  if (!lines || lines === 1) {
    return 'truncate';
  }
  return `line-clamp-${lines}`;
}

/**
 * Generate gradient background classes
 */
export function gradient(
  from: string,
  to: string,
  direction: 'r' | 'l' | 'b' | 't' | 'br' | 'bl' | 'tr' | 'tl' = 'r'
): string {
  return `bg-gradient-to-${direction} from-${from} to-${to}`;
}

/**
 * Generate shadow classes based on elevation
 */
export function elevation(level: 'soft' | 'medium' | 'hard' = 'soft'): string {
  return `shadow-${level}`;
}

/**
 * Generate spacing classes
 */
export function spacingClass(
  type:
    | 'p'
    | 'm'
    | 'px'
    | 'py'
    | 'pt'
    | 'pb'
    | 'pl'
    | 'pr'
    | 'mx'
    | 'my'
    | 'mt'
    | 'mb'
    | 'ml'
    | 'mr',
  size: number | string
): string {
  return `${type}-${size}`;
}

/**
 * Generate flex container classes
 */
export function flexContainer(
  direction: 'row' | 'col' = 'row',
  align: 'start' | 'center' | 'end' | 'stretch' = 'start',
  justify: 'start' | 'center' | 'end' | 'between' | 'around' = 'start',
  gap?: number | string
): string {
  const classes = ['flex', `flex-${direction}`, `items-${align}`, `justify-${justify}`];
  if (gap) {
    classes.push(`gap-${gap}`);
  }
  return classes.join(' ');
}

/**
 * Generate grid container classes
 */
export function gridContainer(
  cols: number | string = 1,
  gap?: number | string,
  responsive?: { sm?: number; md?: number; lg?: number; xl?: number }
): string {
  const classes = [`grid`, `grid-cols-${cols}`];
  if (gap) {
    classes.push(`gap-${gap}`);
  }
  if (responsive) {
    if (responsive.sm) {
      classes.push(`sm:grid-cols-${responsive.sm}`);
    }
    if (responsive.md) {
      classes.push(`md:grid-cols-${responsive.md}`);
    }
    if (responsive.lg) {
      classes.push(`lg:grid-cols-${responsive.lg}`);
    }
    if (responsive.xl) {
      classes.push(`xl:grid-cols-${responsive.xl}`);
    }
  }
  return classes.join(' ');
}

/**
 * Generate button variant classes
 */
export function buttonVariant(
  variant: 'primary' | 'secondary' | 'outline' | 'ghost' = 'primary',
  size: 'sm' | 'md' | 'lg' = 'md'
): string {
  const baseClasses = 'btn';
  const variantClass = `btn-${variant}`;
  const sizeClass = size !== 'md' ? `btn-${size}` : '';
  return cn(baseClasses, variantClass, sizeClass);
}

/**
 * Generate card classes
 */
export function card(hover: boolean = false, padding: boolean = true): string {
  const classes = [hover ? 'card-hover' : 'card'];
  if (padding) {
    classes.push('card-body');
  }
  return classes.join(' ');
}

/**
 * Generate input classes
 */
export function input(error: boolean = false, fullWidth: boolean = true): string {
  const classes = [error ? 'input-error' : 'input'];
  if (fullWidth) {
    classes.push('w-full');
  }
  return classes.join(' ');
}

/**
 * Generate badge classes
 */
export function badge(
  variant: 'primary' | 'secondary' | 'success' | 'warning' | 'error' = 'primary'
): string {
  return `badge-${variant}`;
}

/**
 * Screen reader only classes (for accessibility)
 */
export const srOnly = 'sr-only';

/**
 * Not screen reader only (show element)
 */
export const notSrOnly = 'not-sr-only';
