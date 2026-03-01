import { describe, it, expect } from 'vitest';
import { theme, colors, spacing, borderRadius, fontSize } from './theme';
import { cn, buttonVariant, flexContainer, gridContainer } from './utils';

describe('Theme Configuration', () => {
  describe('colors', () => {
    it('should have primary color palette', () => {
      expect(colors.primary).toBeDefined();
      expect(colors.primary[500]).toBe('#1677ff');
      expect(colors.primary[600]).toBe('#0958d9');
    });

    it('should have secondary color palette', () => {
      expect(colors.secondary).toBeDefined();
      expect(colors.secondary[500]).toBe('#f97316');
      expect(colors.secondary[600]).toBe('#ea580c');
    });

    it('should have accent color palette', () => {
      expect(colors.accent).toBeDefined();
      expect(colors.accent[500]).toBe('#22c55e');
      expect(colors.accent[600]).toBe('#16a34a');
    });

    it('should have semantic colors', () => {
      expect(colors.success).toBeDefined();
      expect(colors.warning).toBeDefined();
      expect(colors.error).toBeDefined();
      expect(colors.info).toBeDefined();
    });
  });

  describe('spacing', () => {
    it('should have spacing scale', () => {
      expect(spacing.xs).toBe('0.5rem');
      expect(spacing.sm).toBe('0.75rem');
      expect(spacing.md).toBe('1rem');
      expect(spacing.lg).toBe('1.5rem');
      expect(spacing.xl).toBe('2rem');
    });
  });

  describe('borderRadius', () => {
    it('should have border radius scale', () => {
      expect(borderRadius.sm).toBe('0.25rem');
      expect(borderRadius.md).toBe('0.5rem');
      expect(borderRadius.lg).toBe('0.75rem');
      expect(borderRadius.full).toBe('9999px');
    });
  });

  describe('fontSize', () => {
    it('should have font size scale', () => {
      expect(fontSize.xs).toBe('0.75rem');
      expect(fontSize.base).toBe('1rem');
      expect(fontSize.lg).toBe('1.125rem');
      expect(fontSize['2xl']).toBe('1.5rem');
    });
  });

  describe('theme object', () => {
    it('should export complete theme', () => {
      expect(theme.colors).toBeDefined();
      expect(theme.spacing).toBeDefined();
      expect(theme.borderRadius).toBeDefined();
      expect(theme.fontSize).toBeDefined();
      expect(theme.fontWeight).toBeDefined();
      expect(theme.breakpoints).toBeDefined();
      expect(theme.shadows).toBeDefined();
      expect(theme.zIndex).toBeDefined();
      expect(theme.transitions).toBeDefined();
    });
  });
});

describe('Style Utilities', () => {
  describe('cn', () => {
    it('should combine class names', () => {
      expect(cn('class1', 'class2')).toBe('class1 class2');
    });

    it('should filter out falsy values', () => {
      expect(cn('class1', false, 'class2', null, undefined)).toBe('class1 class2');
    });

    it('should handle conditional classes', () => {
      const isActive = true;
      const isDisabled = false;
      expect(cn('base', isActive && 'active', isDisabled && 'disabled')).toBe('base active');
    });
  });

  describe('buttonVariant', () => {
    it('should generate primary button classes', () => {
      expect(buttonVariant('primary', 'md')).toContain('btn');
      expect(buttonVariant('primary', 'md')).toContain('btn-primary');
    });

    it('should generate button with size', () => {
      expect(buttonVariant('primary', 'sm')).toContain('btn-sm');
      expect(buttonVariant('primary', 'lg')).toContain('btn-lg');
    });

    it('should handle different variants', () => {
      expect(buttonVariant('secondary', 'md')).toContain('btn-secondary');
      expect(buttonVariant('outline', 'md')).toContain('btn-outline');
      expect(buttonVariant('ghost', 'md')).toContain('btn-ghost');
    });
  });

  describe('flexContainer', () => {
    it('should generate flex container classes', () => {
      const classes = flexContainer('row', 'center', 'between', 4);
      expect(classes).toContain('flex');
      expect(classes).toContain('flex-row');
      expect(classes).toContain('items-center');
      expect(classes).toContain('justify-between');
      expect(classes).toContain('gap-4');
    });

    it('should handle column direction', () => {
      const classes = flexContainer('col', 'start', 'start');
      expect(classes).toContain('flex-col');
    });
  });

  describe('gridContainer', () => {
    it('should generate grid container classes', () => {
      const classes = gridContainer(3, 4);
      expect(classes).toContain('grid');
      expect(classes).toContain('grid-cols-3');
      expect(classes).toContain('gap-4');
    });

    it('should handle responsive columns', () => {
      const classes = gridContainer(1, 4, { sm: 2, md: 3, lg: 4 });
      expect(classes).toContain('grid-cols-1');
      expect(classes).toContain('sm:grid-cols-2');
      expect(classes).toContain('md:grid-cols-3');
      expect(classes).toContain('lg:grid-cols-4');
    });
  });
});
