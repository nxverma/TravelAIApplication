# Travel AI Frontend

React + TypeScript + Vite application for the Travel AI platform.

## Tech Stack

- **React 18** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Tailwind CSS** - Styling
- **React Router v6** - Routing
- **Zustand** - State management
- **AWS Amplify** - Authentication
- **Axios** - API client

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

The application will open at `http://localhost:3000`

### Build

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

### Linting

```bash
npm run lint
```

### Testing

```bash
npm test
```

## Project Structure

```
frontend/
├── public/          # Static assets
├── src/
│   ├── components/  # Reusable components
│   ├── pages/       # Page components
│   ├── store/       # Zustand stores
│   ├── services/    # API services
│   ├── hooks/       # Custom hooks
│   ├── utils/       # Utility functions
│   ├── types/       # TypeScript types
│   ├── App.tsx      # Root component
│   ├── main.tsx     # Entry point
│   └── index.css    # Global styles
├── index.html       # HTML template
├── vite.config.ts   # Vite configuration
└── tsconfig.json    # TypeScript configuration
```

## Environment Variables

Create a `.env` file in the frontend directory:

```
VITE_API_URL=https://api.example.com
VITE_AWS_REGION=us-east-1
VITE_COGNITO_USER_POOL_ID=your-user-pool-id
VITE_COGNITO_CLIENT_ID=your-client-id
```

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Run ESLint and auto-fix issues
- `npm run format` - Format code with Prettier
- `npm run format:check` - Check code formatting
- `npm run type-check` - Run TypeScript type checking
- `npm test` - Run tests with Vitest

## Code Quality

This project uses ESLint and Prettier for code quality and formatting:

- **ESLint**: Enforces code quality rules for React, TypeScript, and accessibility
- **Prettier**: Ensures consistent code formatting
- **Pre-commit hooks**: Automatically lint and format code before commits

See [LINTING_SETUP.md](./LINTING_SETUP.md) for detailed configuration and usage.
