/**
 * Theme Showcase Component
 *
 * Demonstrates the Travel AI theme configuration with examples
 * of colors, typography, components, and utilities.
 *
 * This component can be used for design review and documentation.
 */

import React from 'react';
import { cn } from '../styles';

export const ThemeShowcase: React.FC = () => {
  return (
    <div className="container-custom section">
      <h1 className="mb-8">Travel AI Theme Showcase</h1>

      {/* Colors Section */}
      <section className="mb-12">
        <h2 className="mb-6">Color Palette</h2>

        <div className="mb-8">
          <h3 className="mb-4 text-xl">Primary Colors (Ocean Blue)</h3>
          <div className="flex gap-2 flex-wrap">
            {[50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((shade) => (
              <div key={shade} className="text-center">
                <div
                  className={cn('w-20 h-20 rounded-lg shadow-soft mb-2', `bg-primary-${shade}`)}
                />
                <p className="text-xs text-neutral-600">{shade}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mb-8">
          <h3 className="mb-4 text-xl">Secondary Colors (Sunset Orange)</h3>
          <div className="flex gap-2 flex-wrap">
            {[50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((shade) => (
              <div key={shade} className="text-center">
                <div
                  className={cn('w-20 h-20 rounded-lg shadow-soft mb-2', `bg-secondary-${shade}`)}
                />
                <p className="text-xs text-neutral-600">{shade}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mb-8">
          <h3 className="mb-4 text-xl">Semantic Colors</h3>
          <div className="flex gap-4 flex-wrap">
            <div className="text-center">
              <div className="w-20 h-20 rounded-lg shadow-soft mb-2 bg-success" />
              <p className="text-xs text-neutral-600">Success</p>
            </div>
            <div className="text-center">
              <div className="w-20 h-20 rounded-lg shadow-soft mb-2 bg-warning" />
              <p className="text-xs text-neutral-600">Warning</p>
            </div>
            <div className="text-center">
              <div className="w-20 h-20 rounded-lg shadow-soft mb-2 bg-error" />
              <p className="text-xs text-neutral-600">Error</p>
            </div>
            <div className="text-center">
              <div className="w-20 h-20 rounded-lg shadow-soft mb-2 bg-info" />
              <p className="text-xs text-neutral-600">Info</p>
            </div>
          </div>
        </div>
      </section>

      {/* Typography Section */}
      <section className="mb-12">
        <h2 className="mb-6">Typography</h2>
        <div className="space-y-4">
          <div>
            <h1>Heading 1 - Display Font</h1>
            <p className="text-neutral-600">Font: Poppins, Size: 3rem (48px)</p>
          </div>
          <div>
            <h2>Heading 2 - Display Font</h2>
            <p className="text-neutral-600">Font: Poppins, Size: 2.25rem (36px)</p>
          </div>
          <div>
            <h3>Heading 3 - Display Font</h3>
            <p className="text-neutral-600">Font: Poppins, Size: 1.875rem (30px)</p>
          </div>
          <div>
            <p className="text-lg">
              Body text large - Discover your next adventure with AI-powered travel recommendations.
            </p>
            <p className="text-neutral-600">Font: Inter, Size: 1.125rem (18px)</p>
          </div>
          <div>
            <p>
              Body text regular - Explore destinations, book trips, and create unforgettable
              memories.
            </p>
            <p className="text-neutral-600">Font: Inter, Size: 1rem (16px)</p>
          </div>
          <div>
            <p className="text-sm">
              Body text small - Terms and conditions apply. See details for more information.
            </p>
            <p className="text-neutral-600">Font: Inter, Size: 0.875rem (14px)</p>
          </div>
        </div>
      </section>

      {/* Buttons Section */}
      <section className="mb-12">
        <h2 className="mb-6">Buttons</h2>
        <div className="space-y-6">
          <div>
            <h3 className="mb-4 text-xl">Variants</h3>
            <div className="flex gap-4 flex-wrap">
              <button className="btn-primary">Primary Button</button>
              <button className="btn-secondary">Secondary Button</button>
              <button className="btn-outline">Outline Button</button>
              <button className="btn-ghost">Ghost Button</button>
            </div>
          </div>
          <div>
            <h3 className="mb-4 text-xl">Sizes</h3>
            <div className="flex gap-4 items-center flex-wrap">
              <button className="btn-primary btn-sm">Small</button>
              <button className="btn-primary">Medium</button>
              <button className="btn-primary btn-lg">Large</button>
            </div>
          </div>
          <div>
            <h3 className="mb-4 text-xl">States</h3>
            <div className="flex gap-4 flex-wrap">
              <button className="btn-primary">Normal</button>
              <button className="btn-primary" disabled>
                Disabled
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Cards Section */}
      <section className="mb-12">
        <h2 className="mb-6">Cards</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="card">
            <div className="card-body">
              <h3 className="text-xl mb-2">Basic Card</h3>
              <p className="text-neutral-600">A simple card with shadow and border.</p>
            </div>
          </div>
          <div className="card-hover">
            <div className="card-body">
              <h3 className="text-xl mb-2">Hoverable Card</h3>
              <p className="text-neutral-600">Hover over this card to see the effect.</p>
            </div>
          </div>
          <div className="card gradient-primary text-white">
            <div className="card-body">
              <h3 className="text-xl mb-2 text-white">Gradient Card</h3>
              <p className="text-white/90">Card with gradient background.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Badges Section */}
      <section className="mb-12">
        <h2 className="mb-6">Badges</h2>
        <div className="flex gap-3 flex-wrap">
          <span className="badge-primary">Primary</span>
          <span className="badge-secondary">Secondary</span>
          <span className="badge-success">Success</span>
          <span className="badge-warning">Warning</span>
          <span className="badge-error">Error</span>
        </div>
      </section>

      {/* Inputs Section */}
      <section className="mb-12">
        <h2 className="mb-6">Form Inputs</h2>
        <div className="space-y-4 max-w-md">
          <div>
            <label className="block text-sm font-medium mb-2">Normal Input</label>
            <input type="text" className="input" placeholder="Enter your destination" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Error Input</label>
            <input type="text" className="input-error" placeholder="Invalid input" />
            <p className="text-error text-sm mt-1">This field is required</p>
          </div>
        </div>
      </section>

      {/* Shadows Section */}
      <section className="mb-12">
        <h2 className="mb-6">Shadows</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 bg-white rounded-lg shadow-soft">
            <h3 className="text-lg mb-2">Soft Shadow</h3>
            <p className="text-neutral-600">Subtle elevation</p>
          </div>
          <div className="p-6 bg-white rounded-lg shadow-medium">
            <h3 className="text-lg mb-2">Medium Shadow</h3>
            <p className="text-neutral-600">Moderate elevation</p>
          </div>
          <div className="p-6 bg-white rounded-lg shadow-hard">
            <h3 className="text-lg mb-2">Hard Shadow</h3>
            <p className="text-neutral-600">Strong elevation</p>
          </div>
        </div>
      </section>

      {/* Animations Section */}
      <section className="mb-12">
        <h2 className="mb-6">Animations</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card animate-fade-in">
            <div className="card-body">
              <h3 className="text-lg">Fade In</h3>
            </div>
          </div>
          <div className="card animate-slide-up">
            <div className="card-body">
              <h3 className="text-lg">Slide Up</h3>
            </div>
          </div>
          <div className="card animate-scale-in">
            <div className="card-body">
              <h3 className="text-lg">Scale In</h3>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default ThemeShowcase;
