import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import NotificationPreferences from './NotificationPreferences';
import { useAuthStore } from '../store/authStore';
import { useUIStore } from '../store/uiStore';

// Mock stores
vi.mock('../store/authStore');
vi.mock('../store/uiStore');

describe('NotificationPreferences', () => {
  const mockAddToast = vi.fn();
  const mockUser = {
    userId: 'user-123',
    email: 'test@example.com',
    name: 'Test User',
    preferences: {
      budget: 'medium',
      interests: ['adventure'],
      travelStyle: 'explorer',
    },
    travelHistory: [],
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    
    vi.mocked(useAuthStore).mockReturnValue({
      user: mockUser,
      tokens: null,
      isAuthenticated: true,
      isLoading: false,
      error: null,
      setUser: vi.fn(),
      setTokens: vi.fn(),
      setLoading: vi.fn(),
      setError: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
      updateUser: vi.fn(),
      clearError: vi.fn(),
    });

    vi.mocked(useUIStore).mockReturnValue({
      theme: 'light',
      isSidebarOpen: true,
      isMobileMenuOpen: false,
      toasts: [],
      modals: [],
      isOnline: true,
      setTheme: vi.fn(),
      toggleSidebar: vi.fn(),
      setSidebarOpen: vi.fn(),
      toggleMobileMenu: vi.fn(),
      setMobileMenuOpen: vi.fn(),
      addToast: mockAddToast,
      removeToast: vi.fn(),
      clearToasts: vi.fn(),
      openModal: vi.fn(),
      closeModal: vi.fn(),
      closeAllModals: vi.fn(),
      setOnlineStatus: vi.fn(),
    });
  });

  describe('Rendering', () => {
    it('should render notification preferences after loading', async () => {
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByText('Notification Preferences')).toBeInTheDocument();
      });
      
      expect(screen.getByText(/manage how and when you receive notifications/i)).toBeInTheDocument();
    });

    it('should render all notification channel options', async () => {
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Email Notifications')).toBeInTheDocument();
      });
      
      expect(screen.getByLabelText('SMS Notifications')).toBeInTheDocument();
      expect(screen.getByLabelText('Push Notifications')).toBeInTheDocument();
    });

    it('should render all notification type options', async () => {
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Booking Confirmations')).toBeInTheDocument();
      });
      
      expect(screen.getByLabelText('Travel Updates & Alerts')).toBeInTheDocument();
      expect(screen.getByLabelText('General Notifications')).toBeInTheDocument();
    });

    it('should display user email in email notification description', async () => {
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByText(/test@example.com/i)).toBeInTheDocument();
      });
    });

    it('should render action buttons', async () => {
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /reset to defaults/i })).toBeInTheDocument();
      });
      
      expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument();
    });

    it('should render info message', async () => {
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByText(/your notification preferences will take effect immediately/i)).toBeInTheDocument();
      });
    });
  });

  describe('Default State', () => {
    it('should have all preferences enabled by default', async () => {
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Email Notifications')).toBeChecked();
      });
      
      expect(screen.getByLabelText('SMS Notifications')).toBeChecked();
      expect(screen.getByLabelText('Push Notifications')).toBeChecked();
      expect(screen.getByLabelText('Booking Confirmations')).toBeChecked();
      expect(screen.getByLabelText('Travel Updates & Alerts')).toBeChecked();
      expect(screen.getByLabelText('General Notifications')).toBeChecked();
    });

    it('should have save button disabled when no changes', async () => {
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        const saveButton = screen.getByRole('button', { name: /save changes/i });
        expect(saveButton).toBeDisabled();
      });
    });
  });

  describe('User Interactions', () => {
    it('should toggle email notifications when clicked', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Email Notifications')).toBeChecked();
      });
      
      const emailCheckbox = screen.getByLabelText('Email Notifications');
      await user.click(emailCheckbox);
      
      expect(emailCheckbox).not.toBeChecked();
    });

    it('should toggle SMS notifications when clicked', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('SMS Notifications')).toBeChecked();
      });
      
      const smsCheckbox = screen.getByLabelText('SMS Notifications');
      await user.click(smsCheckbox);
      
      expect(smsCheckbox).not.toBeChecked();
    });

    it('should toggle push notifications when clicked', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Push Notifications')).toBeChecked();
      });
      
      const pushCheckbox = screen.getByLabelText('Push Notifications');
      await user.click(pushCheckbox);
      
      expect(pushCheckbox).not.toBeChecked();
    });

    it('should toggle booking confirmations when clicked', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Booking Confirmations')).toBeChecked();
      });
      
      const bookingCheckbox = screen.getByLabelText('Booking Confirmations');
      await user.click(bookingCheckbox);
      
      expect(bookingCheckbox).not.toBeChecked();
    });

    it('should toggle travel updates when clicked', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Travel Updates & Alerts')).toBeChecked();
      });
      
      const travelCheckbox = screen.getByLabelText('Travel Updates & Alerts');
      await user.click(travelCheckbox);
      
      expect(travelCheckbox).not.toBeChecked();
    });

    it('should toggle general notifications when clicked', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('General Notifications')).toBeChecked();
      });
      
      const generalCheckbox = screen.getByLabelText('General Notifications');
      await user.click(generalCheckbox);
      
      expect(generalCheckbox).not.toBeChecked();
    });

    it('should enable save button when preferences change', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        const saveButton = screen.getByRole('button', { name: /save changes/i });
        expect(saveButton).toBeDisabled();
      });
      
      const emailCheckbox = screen.getByLabelText('Email Notifications');
      await user.click(emailCheckbox);
      
      const saveButton = screen.getByRole('button', { name: /save changes/i });
      expect(saveButton).toBeEnabled();
    });

    it('should toggle multiple preferences independently', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Email Notifications')).toBeChecked();
      });
      
      const emailCheckbox = screen.getByLabelText('Email Notifications');
      const smsCheckbox = screen.getByLabelText('SMS Notifications');
      const bookingCheckbox = screen.getByLabelText('Booking Confirmations');
      
      await user.click(emailCheckbox);
      await user.click(bookingCheckbox);
      
      expect(emailCheckbox).not.toBeChecked();
      expect(smsCheckbox).toBeChecked();
      expect(bookingCheckbox).not.toBeChecked();
    });
  });

  describe('Save Functionality', () => {
    it('should save preferences when save button is clicked', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Email Notifications')).toBeChecked();
      });
      
      const emailCheckbox = screen.getByLabelText('Email Notifications');
      await user.click(emailCheckbox);
      
      const saveButton = screen.getByRole('button', { name: /save changes/i });
      await user.click(saveButton);
      
      await waitFor(() => {
        expect(mockAddToast).toHaveBeenCalledWith({
          type: 'success',
          message: 'Notification preferences saved successfully',
        });
      });
    });

    it('should show saving state while saving', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Email Notifications')).toBeChecked();
      });
      
      const emailCheckbox = screen.getByLabelText('Email Notifications');
      await user.click(emailCheckbox);
      
      const saveButton = screen.getByRole('button', { name: /save changes/i });
      await user.click(saveButton);
      
      expect(screen.getByText(/saving\.\.\./i)).toBeInTheDocument();
    });

    it('should disable save button after successful save', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Email Notifications')).toBeChecked();
      });
      
      const emailCheckbox = screen.getByLabelText('Email Notifications');
      await user.click(emailCheckbox);
      
      const saveButton = screen.getByRole('button', { name: /save changes/i });
      await user.click(saveButton);
      
      await waitFor(() => {
        expect(saveButton).toBeDisabled();
      });
    });

    it('should disable all checkboxes while saving', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Email Notifications')).toBeChecked();
      });
      
      const emailCheckbox = screen.getByLabelText('Email Notifications');
      await user.click(emailCheckbox);
      
      const saveButton = screen.getByRole('button', { name: /save changes/i });
      await user.click(saveButton);
      
      expect(screen.getByLabelText('Email Notifications')).toBeDisabled();
      expect(screen.getByLabelText('SMS Notifications')).toBeDisabled();
      expect(screen.getByLabelText('Push Notifications')).toBeDisabled();
    });
  });

  describe('Reset Functionality', () => {
    it('should reset preferences to defaults when reset button is clicked', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Email Notifications')).toBeChecked();
      });
      
      // Toggle some preferences off
      const emailCheckbox = screen.getByLabelText('Email Notifications');
      const smsCheckbox = screen.getByLabelText('SMS Notifications');
      await user.click(emailCheckbox);
      await user.click(smsCheckbox);
      
      expect(emailCheckbox).not.toBeChecked();
      expect(smsCheckbox).not.toBeChecked();
      
      // Reset to defaults
      const resetButton = screen.getByRole('button', { name: /reset to defaults/i });
      await user.click(resetButton);
      
      expect(emailCheckbox).toBeChecked();
      expect(smsCheckbox).toBeChecked();
    });

    it('should enable save button after reset', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        const saveButton = screen.getByRole('button', { name: /save changes/i });
        expect(saveButton).toBeDisabled();
      });
      
      const resetButton = screen.getByRole('button', { name: /reset to defaults/i });
      await user.click(resetButton);
      
      const saveButton = screen.getByRole('button', { name: /save changes/i });
      expect(saveButton).toBeEnabled();
    });

    it('should disable reset button while saving', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Email Notifications')).toBeChecked();
      });
      
      const emailCheckbox = screen.getByLabelText('Email Notifications');
      await user.click(emailCheckbox);
      
      const saveButton = screen.getByRole('button', { name: /save changes/i });
      await user.click(saveButton);
      
      const resetButton = screen.getByRole('button', { name: /reset to defaults/i });
      expect(resetButton).toBeDisabled();
    });
  });

  describe('Accessibility', () => {
    it('should have proper labels for all checkboxes', async () => {
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Email Notifications')).toBeInTheDocument();
      });
      
      expect(screen.getByLabelText('SMS Notifications')).toBeInTheDocument();
      expect(screen.getByLabelText('Push Notifications')).toBeInTheDocument();
      expect(screen.getByLabelText('Booking Confirmations')).toBeInTheDocument();
      expect(screen.getByLabelText('Travel Updates & Alerts')).toBeInTheDocument();
      expect(screen.getByLabelText('General Notifications')).toBeInTheDocument();
    });

    it('should have aria-describedby for all checkboxes', async () => {
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        const emailCheckbox = screen.getByLabelText('Email Notifications');
        expect(emailCheckbox).toHaveAttribute('aria-describedby', 'email-enabled-description');
      });
      
      const smsCheckbox = screen.getByLabelText('SMS Notifications');
      expect(smsCheckbox).toHaveAttribute('aria-describedby', 'sms-enabled-description');
      
      const pushCheckbox = screen.getByLabelText('Push Notifications');
      expect(pushCheckbox).toHaveAttribute('aria-describedby', 'push-enabled-description');
    });

    it('should support keyboard navigation', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Email Notifications')).toBeInTheDocument();
      });
      
      const emailCheckbox = screen.getByLabelText('Email Notifications');
      emailCheckbox.focus();
      
      expect(emailCheckbox).toHaveFocus();
      
      await user.keyboard(' ');
      expect(emailCheckbox).not.toBeChecked();
    });
  });

  describe('Edge Cases', () => {
    it('should handle user without email gracefully', async () => {
      vi.mocked(useAuthStore).mockReturnValue({
        user: { ...mockUser, email: '' },
        tokens: null,
        isAuthenticated: true,
        isLoading: false,
        error: null,
        setUser: vi.fn(),
        setTokens: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
        updateUser: vi.fn(),
        clearError: vi.fn(),
      });
      
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByText(/your registered email/i)).toBeInTheDocument();
      });
    });

    it('should handle null user gracefully', async () => {
      vi.mocked(useAuthStore).mockReturnValue({
        user: null,
        tokens: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
        setUser: vi.fn(),
        setTokens: vi.fn(),
        setLoading: vi.fn(),
        setError: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
        updateUser: vi.fn(),
        clearError: vi.fn(),
      });
      
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByText(/your registered email/i)).toBeInTheDocument();
      });
    });

    it('should handle rapid toggle clicks', async () => {
      const user = userEvent.setup();
      render(<NotificationPreferences />);
      
      await waitFor(() => {
        expect(screen.getByLabelText('Email Notifications')).toBeChecked();
      });
      
      const emailCheckbox = screen.getByLabelText('Email Notifications');
      
      // Rapidly toggle multiple times
      await user.click(emailCheckbox);
      await user.click(emailCheckbox);
      await user.click(emailCheckbox);
      
      expect(emailCheckbox).not.toBeChecked();
    });
  });
});
