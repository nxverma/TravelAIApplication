# Zustand State Management

This directory contains all Zustand stores for global state management in the Travel AI application.

## Stores

### 1. Auth Store (`authStore.ts`)

Manages authentication state, user data, and JWT tokens.

**State:**

- `user`: Current user object or null
- `tokens`: JWT tokens (access, refresh, id)
- `isAuthenticated`: Boolean authentication status
- `isLoading`: Loading state for auth operations
- `error`: Error message if any

**Actions:**

- `login(user, tokens)`: Set user and tokens on successful login
- `logout()`: Clear all auth state
- `setUser(user)`: Update user object
- `updateUser(updates)`: Partially update user object
- `setTokens(tokens)`: Update tokens
- `setLoading(isLoading)`: Set loading state
- `setError(error)`: Set error message
- `clearError()`: Clear error message

**Persistence:** Persists `user`, `tokens`, and `isAuthenticated` to localStorage.

**Usage:**

```typescript
import { useAuthStore } from '@/store';

function MyComponent() {
  const { user, isAuthenticated, login, logout } = useAuthStore();

  // Use state and actions
  if (isAuthenticated) {
    return <div>Welcome, {user?.name}</div>;
  }
}
```

### 2. Search Store (`searchStore.ts`)

Manages search queries, filters, results, and pagination.

**State:**

- `query`: Current search query string
- `filters`: Active search filters
- `results`: Array of search results
- `suggestions`: Search suggestions
- `isLoading`: Loading state
- `error`: Error message
- `totalResults`: Total number of results
- `currentPage`: Current page number
- `pageSize`: Results per page (default: 20)

**Actions:**

- `setQuery(query)`: Set search query
- `setFilters(filters)`: Replace all filters
- `updateFilters(updates)`: Partially update filters
- `setResults(results)`: Set search results
- `setSuggestions(suggestions)`: Set search suggestions
- `setLoading(isLoading)`: Set loading state
- `setError(error)`: Set error message
- `setTotalResults(total)`: Set total results count
- `setCurrentPage(page)`: Set current page
- `clearSearch()`: Reset all search state
- `clearError()`: Clear error message

**Persistence:** No persistence (search state is session-only).

**Usage:**

```typescript
import { useSearchStore } from '@/store';

function SearchComponent() {
  const { query, results, setQuery, setFilters } = useSearchStore();

  const handleSearch = (newQuery: string) => {
    setQuery(newQuery);
    // Trigger search API call
  };
}
```

### 3. Booking Store (`bookingStore.ts`)

Manages booking flow, current booking draft, and booking history.

**State:**

- `currentBooking`: Draft booking being created
- `bookings`: Array of user's bookings
- `selectedBooking`: Currently selected booking for viewing
- `isLoading`: Loading state
- `error`: Error message

**Actions:**

- `setCurrentBooking(booking)`: Set current booking draft
- `updateCurrentBooking(updates)`: Update current booking draft
- `setBookings(bookings)`: Set all bookings
- `addBooking(booking)`: Add new booking to list
- `updateBooking(id, updates)`: Update existing booking
- `removeBooking(id)`: Remove booking from list
- `setSelectedBooking(booking)`: Set selected booking
- `setLoading(isLoading)`: Set loading state
- `setError(error)`: Set error message
- `clearCurrentBooking()`: Clear booking draft
- `clearError()`: Clear error message

**Persistence:** Persists `currentBooking` and `bookings` to localStorage.

**Usage:**

```typescript
import { useBookingStore } from '@/store';

function BookingFlow() {
  const { currentBooking, updateCurrentBooking } = useBookingStore();

  const handleUpdateTravelers = (count: number) => {
    updateCurrentBooking({ travelers: count });
  };
}
```

### 4. UI Store (`uiStore.ts`)

Manages global UI state like theme, modals, toasts, and navigation.

**State:**

- `theme`: Theme mode ('light' | 'dark' | 'system')
- `isSidebarOpen`: Sidebar visibility
- `isMobileMenuOpen`: Mobile menu visibility
- `toasts`: Array of active toast notifications
- `modals`: Array of open modals
- `isOnline`: Network connectivity status

**Actions:**

- `setTheme(theme)`: Set theme mode
- `toggleSidebar()`: Toggle sidebar visibility
- `setSidebarOpen(isOpen)`: Set sidebar visibility
- `toggleMobileMenu()`: Toggle mobile menu
- `setMobileMenuOpen(isOpen)`: Set mobile menu visibility
- `addToast(toast)`: Add toast notification (auto-removes after duration)
- `removeToast(id)`: Remove specific toast
- `clearToasts()`: Remove all toasts
- `openModal(modal)`: Open modal
- `closeModal(id)`: Close specific modal
- `closeAllModals()`: Close all modals
- `setOnlineStatus(isOnline)`: Set network status

**Persistence:** Persists `theme` and `isSidebarOpen` to localStorage.

**Usage:**

```typescript
import { useUIStore } from '@/store';

function MyComponent() {
  const { addToast, openModal } = useUIStore();

  const showSuccess = () => {
    addToast({
      type: 'success',
      message: 'Operation completed successfully!',
      duration: 3000,
    });
  };

  const showDialog = () => {
    openModal({
      component: 'ConfirmDialog',
      props: { title: 'Confirm Action' },
    });
  };
}
```

## Best Practices

### 1. Selector Pattern

Use selectors to avoid unnecessary re-renders:

```typescript
// ❌ Bad - component re-renders on any auth state change
const authStore = useAuthStore();

// ✅ Good - component only re-renders when user changes
const user = useAuthStore((state) => state.user);
const login = useAuthStore((state) => state.login);
```

### 2. Derived State

Compute derived state in components, not in stores:

```typescript
function MyComponent() {
  const bookings = useBookingStore((state) => state.bookings);

  // Compute derived state
  const upcomingBookings = bookings.filter((b) => new Date(b.details.startDate) > new Date());
}
```

### 3. Async Actions

Handle async operations in components or custom hooks:

```typescript
function useLogin() {
  const login = useAuthStore((state) => state.login);
  const setLoading = useAuthStore((state) => state.setLoading);
  const setError = useAuthStore((state) => state.setError);

  const handleLogin = async (email: string, password: string) => {
    setLoading(true);
    setError(null);

    try {
      const { user, tokens } = await authAPI.login(email, password);
      login(user, tokens);
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  return handleLogin;
}
```

### 4. Type Safety

Always use TypeScript types for store state and actions:

```typescript
// Types are automatically inferred from the store
const user = useAuthStore((state) => state.user); // Type: User | null
const login = useAuthStore((state) => state.login); // Type: (user: User, tokens: AuthTokens) => void
```

## Testing

### Testing Components with Zustand

```typescript
import { renderHook, act } from '@testing-library/react';
import { useAuthStore } from '@/store';

describe('Auth Store', () => {
  beforeEach(() => {
    // Reset store before each test
    useAuthStore.setState({
      user: null,
      tokens: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
    });
  });

  it('should login user', () => {
    const { result } = renderHook(() => useAuthStore());

    const mockUser = { userId: '1', email: 'test@example.com', name: 'Test' };
    const mockTokens = {
      accessToken: 'token',
      refreshToken: 'refresh',
      idToken: 'id',
      expiresAt: Date.now(),
    };

    act(() => {
      result.current.login(mockUser, mockTokens);
    });

    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user).toEqual(mockUser);
  });
});
```

## Store Architecture

```
frontend/src/store/
├── index.ts              # Central export file
├── authStore.ts          # Authentication state
├── searchStore.ts        # Search state
├── bookingStore.ts       # Booking state
├── uiStore.ts            # UI state
└── README.md             # This file
```

## Migration from Other State Management

If migrating from Redux or Context API:

### From Redux:

- Actions → Direct function calls on store
- Reducers → State updates in store actions
- Selectors → Zustand selectors or computed values
- Middleware → Zustand middleware (persist, devtools)

### From Context API:

- Context Provider → No provider needed (Zustand is global)
- useContext → useStore hook
- Context value → Store state and actions

## Performance Tips

1. **Use shallow equality for objects:**

```typescript
import { shallow } from 'zustand/shallow';

const { user, isAuthenticated } = useAuthStore(
  (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
  shallow
);
```

2. **Split large stores:** If a store becomes too large, consider splitting it into smaller, focused stores.

3. **Avoid storing derived state:** Compute derived values in components rather than storing them.

4. **Use transient updates:** For frequently changing values (like form inputs), consider local state instead of global store.
