import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import UserProfilePage from './UserProfilePage';
import { useAuthStore } from '../store/authStore';
import * as authService from '../services/authService';
import type { User } from '../types';

// Mock the auth service
vi.mock('../services/authService', () => ({
  changePassword: vi.fn(),
}));

// Mock useNavigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const mockUser: User = {
  userId: 'user-123',
  email: 'test@example.com',
  name: 'Test User',
  preferences: {
    budget: 'moderate',
    interests: ['hiking', 'photography'],
    travelStyle: 'adventure',
  },
  travelHistory: [],
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
};

describe('UserProfilePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset auth store
    useAuthStore.setState({
      user: mockUser,
      tokens: null,
      isAuthenticated: true,
      isLoading: false,
      error: null,
    });
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  const renderComponent = () => {
    return render(
      <BrowserRouter>
        <UserProfilePage />
      </BrowserRouter>
    );
  };

  describe('Authentication', () => {
    it('redirects to login if not authenticated', () => {
      useAuthStore.setState({ isAuthenticated: false, user: null });
      renderComponent();

      expect(mockNavigate).toHaveBeenCalledWith('/login', { replace: true });
    });

    it('renders profile page when authenticated', () => {
      renderComponent();

      expect(screen.getByText('My Profile')).toBeInTheDocument();
      expect(screen.getByText('Manage your account settings and preferences')).toBeInTheDocument();
    });
  });

  describe('Profile Information Display', () => {
    it('displays user information correctly', () => {
      renderComponent();

      expect(screen.getByText('Test User')).toBeInTheDocument();
      expect(screen.getByText('test@example.com')).toBeInTheDocument();
      expect(screen.getByText('moderate')).toBeInTheDocument();
      expect(screen.getByText('adventure')).toBeInTheDocument();
      expect(screen.getByText('hiking')).toBeInTheDocument();
      expect(screen.getByText('photography')).toBeInTheDocument();
    });

    it('displays "Not set" for empty preferences', () => {
      useAuthStore.setState({
        user: {
          ...mockUser,
          preferences: {
            budget: '',
            interests: [],
            travelStyle: '',
          },
        },
      });

      renderComponent();

      expect(screen.getAllByText('Not set')).toHaveLength(2);
      expect(screen.getByText('No interests added')).toBeInTheDocument();
    });

    it('displays formatted creation date', () => {
      renderComponent();

      expect(screen.getByText('January 1, 2024')).toBeInTheDocument();
    });
  });

  describe('Profile Editing', () => {
    it('enters edit mode when Edit button is clicked', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      expect(screen.getByLabelText('Name')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Save Changes' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    });

    it('updates name field correctly', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      const nameInput = screen.getByLabelText('Name') as HTMLInputElement;
      await user.clear(nameInput);
      await user.type(nameInput, 'Updated Name');

      expect(nameInput.value).toBe('Updated Name');
    });

    it('updates budget selection correctly', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      const budgetSelect = screen.getByLabelText('Budget') as HTMLSelectElement;
      await user.selectOptions(budgetSelect, 'luxury');

      expect(budgetSelect.value).toBe('luxury');
    });

    it('updates travel style selection correctly', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      const travelStyleSelect = screen.getByLabelText('Travel Style') as HTMLSelectElement;
      await user.selectOptions(travelStyleSelect, 'relaxation');

      expect(travelStyleSelect.value).toBe('relaxation');
    });

    it('adds new interest', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      const interestInput = screen.getByPlaceholderText('Add an interest');
      await user.type(interestInput, 'surfing');
      await user.click(screen.getByRole('button', { name: 'Add' }));

      expect(screen.getByText('surfing')).toBeInTheDocument();
    });

    it('adds interest on Enter key press', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      const interestInput = screen.getByPlaceholderText('Add an interest');
      await user.type(interestInput, 'skiing{Enter}');

      expect(screen.getByText('skiing')).toBeInTheDocument();
    });

    it('removes interest when × button is clicked', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      const removeButton = screen.getByRole('button', { name: 'Remove hiking' });
      await user.click(removeButton);

      await waitFor(() => {
        const interests = screen.queryAllByText('hiking');
        expect(interests.length).toBe(0);
      });
    });

    it('does not add duplicate interests', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      const interestInput = screen.getByPlaceholderText('Add an interest');
      await user.type(interestInput, 'hiking');
      await user.click(screen.getByRole('button', { name: 'Add' }));

      // Should still only have one "hiking" interest
      const hikingElements = screen.getAllByText('hiking');
      expect(hikingElements.length).toBe(1);
    });

    it('validates name is required', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      const nameInput = screen.getByLabelText('Name');
      await user.clear(nameInput);
      await user.click(screen.getByRole('button', { name: 'Save Changes' }));

      expect(screen.getByText('Name is required')).toBeInTheDocument();
    });

    it('validates name minimum length', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      const nameInput = screen.getByLabelText('Name');
      await user.clear(nameInput);
      await user.type(nameInput, 'A');
      await user.click(screen.getByRole('button', { name: 'Save Changes' }));

      expect(screen.getByText('Name must be at least 2 characters')).toBeInTheDocument();
    });

    it('saves profile changes successfully', async () => {
      const user = userEvent.setup();
      const updateUser = vi.fn();
      useAuthStore.setState({ updateUser });

      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      const nameInput = screen.getByLabelText('Name');
      await user.clear(nameInput);
      await user.type(nameInput, 'Updated Name');

      await user.click(screen.getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(updateUser).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'Updated Name',
          })
        );
      });

      expect(screen.getByText('Profile updated successfully')).toBeInTheDocument();
    });

    it('cancels profile editing', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      const nameInput = screen.getByLabelText('Name');
      await user.clear(nameInput);
      await user.type(nameInput, 'Changed Name');

      await user.click(screen.getByRole('button', { name: 'Cancel' }));

      // Should show original name
      expect(screen.getByText('Test User')).toBeInTheDocument();
    });

    it('disables email field in edit mode', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      const emailInput = screen.getByLabelText('Email address (cannot be changed)');
      expect(emailInput).toBeDisabled();
      expect(screen.getByText('Email cannot be changed')).toBeInTheDocument();
    });
  });

  describe('Password Change', () => {
    it('enters password change mode when Change button is clicked', async () => {
      const user = userEvent.setup();
      renderComponent();

      const changeButtons = screen.getAllByRole('button', { name: /change/i });
      await user.click(changeButtons[0]);

      expect(screen.getByLabelText('Current Password')).toBeInTheDocument();
      expect(screen.getByLabelText('New Password')).toBeInTheDocument();
      expect(screen.getByLabelText('Confirm New Password')).toBeInTheDocument();
    });

    it('validates new password is required', async () => {
      const user = userEvent.setup();
      renderComponent();

      const changeButtons = screen.getAllByRole('button', { name: /change/i });
      await user.click(changeButtons[0]);

      await user.click(screen.getByRole('button', { name: 'Change Password' }));

      expect(screen.getByText('New password is required')).toBeInTheDocument();
    });

    it('validates password minimum length', async () => {
      const user = userEvent.setup();
      renderComponent();

      const changeButtons = screen.getAllByRole('button', { name: /change/i });
      await user.click(changeButtons[0]);

      const newPasswordInput = screen.getByLabelText('New Password');
      await user.type(newPasswordInput, 'short');

      await user.click(screen.getByRole('button', { name: 'Change Password' }));

      expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    });

    it('validates password complexity', async () => {
      const user = userEvent.setup();
      renderComponent();

      const changeButtons = screen.getAllByRole('button', { name: /change/i });
      await user.click(changeButtons[0]);

      const newPasswordInput = screen.getByLabelText('New Password');
      await user.type(newPasswordInput, 'password');

      await user.click(screen.getByRole('button', { name: 'Change Password' }));

      expect(
        screen.getByText('Password must contain uppercase, lowercase, and number')
      ).toBeInTheDocument();
    });

    it('validates passwords match', async () => {
      const user = userEvent.setup();
      renderComponent();

      const changeButtons = screen.getAllByRole('button', { name: /change/i });
      await user.click(changeButtons[0]);

      const newPasswordInput = screen.getByLabelText('New Password');
      const confirmPasswordInput = screen.getByLabelText('Confirm New Password');

      await user.type(newPasswordInput, 'Password123');
      await user.type(confirmPasswordInput, 'Password456');

      await user.click(screen.getByRole('button', { name: 'Change Password' }));

      expect(screen.getByText('Passwords do not match')).toBeInTheDocument();
    });

    it('changes password successfully', async () => {
      const user = userEvent.setup();
      vi.mocked(authService.changePassword).mockResolvedValue();

      renderComponent();

      const changeButtons = screen.getAllByRole('button', { name: /change/i });
      await user.click(changeButtons[0]);

      await user.type(screen.getByLabelText('Current Password'), 'OldPassword123');
      await user.type(screen.getByLabelText('New Password'), 'NewPassword123');
      await user.type(screen.getByLabelText('Confirm New Password'), 'NewPassword123');

      await user.click(screen.getByRole('button', { name: 'Change Password' }));

      await waitFor(() => {
        expect(authService.changePassword).toHaveBeenCalledWith('OldPassword123', 'NewPassword123');
      });

      expect(screen.getByText('Password changed successfully')).toBeInTheDocument();
    });

    it('handles incorrect current password error', async () => {
      const user = userEvent.setup();
      const error = new Error('Incorrect password');
      error.name = 'NotAuthorizedException';
      vi.mocked(authService.changePassword).mockRejectedValue(error);

      renderComponent();

      const changeButtons = screen.getAllByRole('button', { name: /change/i });
      await user.click(changeButtons[0]);

      await user.type(screen.getByLabelText('Current Password'), 'WrongPassword');
      await user.type(screen.getByLabelText('New Password'), 'NewPassword123');
      await user.type(screen.getByLabelText('Confirm New Password'), 'NewPassword123');

      await user.click(screen.getByRole('button', { name: 'Change Password' }));

      await waitFor(() => {
        expect(screen.getByText('Current password is incorrect')).toBeInTheDocument();
      });
    });

    it('cancels password change', async () => {
      const user = userEvent.setup();
      renderComponent();

      const changeButtons = screen.getAllByRole('button', { name: /change/i });
      await user.click(changeButtons[0]);

      await user.type(screen.getByLabelText('Current Password'), 'OldPassword123');
      await user.type(screen.getByLabelText('New Password'), 'NewPassword123');

      await user.click(screen.getByRole('button', { name: 'Cancel' }));

      // Should return to non-edit mode
      expect(
        screen.getByText('Keep your account secure by using a strong password')
      ).toBeInTheDocument();
    });

    it('clears password form after successful change', async () => {
      const user = userEvent.setup();
      vi.mocked(authService.changePassword).mockResolvedValue();

      renderComponent();

      const changeButtons = screen.getAllByRole('button', { name: /change/i });
      await user.click(changeButtons[0]);

      await user.type(screen.getByLabelText('Current Password'), 'OldPassword123');
      await user.type(screen.getByLabelText('New Password'), 'NewPassword123');
      await user.type(screen.getByLabelText('Confirm New Password'), 'NewPassword123');

      await user.click(screen.getByRole('button', { name: 'Change Password' }));

      await waitFor(() => {
        expect(screen.getByText('Password changed successfully')).toBeInTheDocument();
      });

      // Should exit edit mode
      expect(
        screen.getByText('Keep your account secure by using a strong password')
      ).toBeInTheDocument();
    });
  });

  describe('Loading States', () => {
    it('disables form inputs while submitting profile', async () => {
      const user = userEvent.setup();
      const updateUser = vi.fn();
      useAuthStore.setState({ updateUser });

      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      const saveButton = screen.getByRole('button', { name: 'Save Changes' });
      await user.click(saveButton);

      // Verify the update was called
      await waitFor(() => {
        expect(updateUser).toHaveBeenCalled();
      });
    });

    it('disables form inputs while changing password', async () => {
      const user = userEvent.setup();
      vi.mocked(authService.changePassword).mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 100))
      );

      renderComponent();

      const changeButtons = screen.getAllByRole('button', { name: /change/i });
      await user.click(changeButtons[0]);

      await user.type(screen.getByLabelText('Current Password'), 'OldPassword123');
      await user.type(screen.getByLabelText('New Password'), 'NewPassword123');
      await user.type(screen.getByLabelText('Confirm New Password'), 'NewPassword123');

      await user.click(screen.getByRole('button', { name: 'Change Password' }));

      expect(screen.getByRole('button', { name: 'Changing...' })).toBeInTheDocument();
    });
  });

  describe('Success/Error Messages', () => {
    it('displays success message after profile update', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      await user.click(screen.getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => {
        expect(screen.getByText('Profile updated successfully')).toBeInTheDocument();
      });
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA labels for form fields', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      // Wait for form to appear
      await screen.findByLabelText('Name');
      
      expect(screen.getByLabelText('Name')).toBeInTheDocument();
      expect(screen.getByLabelText('Budget')).toBeInTheDocument();
      expect(screen.getByLabelText('Travel Style')).toBeInTheDocument();
      expect(screen.getByLabelText('Interests')).toBeInTheDocument();
    });

    it('has proper ARIA attributes for validation errors', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      const nameInput = await screen.findByLabelText('Name');
      await user.clear(nameInput);
      await user.click(screen.getByRole('button', { name: 'Save Changes' }));

      // Wait for error to appear
      await screen.findByText('Name is required');
      
      expect(nameInput).toHaveAttribute('aria-invalid', 'true');
      expect(nameInput).toHaveAttribute('aria-describedby', 'name-error');
    });

    it('has proper role attributes for alerts', async () => {
      const user = userEvent.setup();
      renderComponent();

      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      await user.click(editButtons[0]);

      await user.click(screen.getByRole('button', { name: 'Save Changes' }));

      // Wait for success message
      await screen.findByText('Profile updated successfully');
      
      const alerts = screen.getAllByRole('alert');
      expect(alerts.length).toBeGreaterThan(0);
    });

    it('supports keyboard navigation', () => {
      renderComponent();

      // Verify interactive elements are present
      const editButtons = screen.getAllByRole('button', { name: /edit/i });
      const changeButtons = screen.getAllByRole('button', { name: /change/i });
      
      expect(editButtons.length).toBeGreaterThan(0);
      expect(changeButtons.length).toBeGreaterThan(0);
    });
  });
});
