import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useUIStore } from './uiStore';

describe('uiStore', () => {
  beforeEach(() => {
    // Reset store to initial state
    useUIStore.setState({
      theme: 'system',
      isSidebarOpen: true,
      isMobileMenuOpen: false,
      toasts: [],
      modals: [],
      isOnline: true,
      globalLoading: false,
      loadingStates: new Map(),
      loadingOverlay: false,
      loadingOverlayMessage: undefined,
    });

    // Clear all timers
    vi.clearAllTimers();
  });

  it('should have initial state', () => {
    const { result } = renderHook(() => useUIStore());

    expect(result.current.theme).toBe('system');
    expect(result.current.isSidebarOpen).toBe(true);
    expect(result.current.isMobileMenuOpen).toBe(false);
    expect(result.current.toasts).toEqual([]);
    expect(result.current.modals).toEqual([]);
    expect(result.current.isOnline).toBe(true);
  });

  it('should set theme', () => {
    const { result } = renderHook(() => useUIStore());

    act(() => {
      result.current.setTheme('dark');
    });

    expect(result.current.theme).toBe('dark');
  });

  it('should toggle sidebar', () => {
    const { result } = renderHook(() => useUIStore());

    expect(result.current.isSidebarOpen).toBe(true);

    act(() => {
      result.current.toggleSidebar();
    });

    expect(result.current.isSidebarOpen).toBe(false);

    act(() => {
      result.current.toggleSidebar();
    });

    expect(result.current.isSidebarOpen).toBe(true);
  });

  it('should set sidebar open', () => {
    const { result } = renderHook(() => useUIStore());

    act(() => {
      result.current.setSidebarOpen(false);
    });

    expect(result.current.isSidebarOpen).toBe(false);

    act(() => {
      result.current.setSidebarOpen(true);
    });

    expect(result.current.isSidebarOpen).toBe(true);
  });

  it('should toggle mobile menu', () => {
    const { result } = renderHook(() => useUIStore());

    expect(result.current.isMobileMenuOpen).toBe(false);

    act(() => {
      result.current.toggleMobileMenu();
    });

    expect(result.current.isMobileMenuOpen).toBe(true);

    act(() => {
      result.current.toggleMobileMenu();
    });

    expect(result.current.isMobileMenuOpen).toBe(false);
  });

  it('should set mobile menu open', () => {
    const { result } = renderHook(() => useUIStore());

    act(() => {
      result.current.setMobileMenuOpen(true);
    });

    expect(result.current.isMobileMenuOpen).toBe(true);

    act(() => {
      result.current.setMobileMenuOpen(false);
    });

    expect(result.current.isMobileMenuOpen).toBe(false);
  });

  it('should add toast', () => {
    const { result } = renderHook(() => useUIStore());

    act(() => {
      result.current.addToast({
        type: 'success',
        message: 'Operation successful',
      });
    });

    expect(result.current.toasts).toHaveLength(1);
    expect(result.current.toasts[0].type).toBe('success');
    expect(result.current.toasts[0].message).toBe('Operation successful');
    expect(result.current.toasts[0].id).toBeDefined();
  });

  it('should add multiple toasts', () => {
    const { result } = renderHook(() => useUIStore());

    act(() => {
      result.current.addToast({ type: 'success', message: 'Success' });
      result.current.addToast({ type: 'error', message: 'Error' });
    });

    expect(result.current.toasts).toHaveLength(2);
    expect(result.current.toasts[0].type).toBe('success');
    expect(result.current.toasts[1].type).toBe('error');
  });

  it('should remove toast', () => {
    const { result } = renderHook(() => useUIStore());

    act(() => {
      result.current.addToast({ type: 'success', message: 'Success' });
    });

    const toastId = result.current.toasts[0].id;

    act(() => {
      result.current.removeToast(toastId);
    });

    expect(result.current.toasts).toHaveLength(0);
  });

  it('should clear all toasts', () => {
    const { result } = renderHook(() => useUIStore());

    act(() => {
      result.current.addToast({ type: 'success', message: 'Success' });
      result.current.addToast({ type: 'error', message: 'Error' });
    });

    expect(result.current.toasts).toHaveLength(2);

    act(() => {
      result.current.clearToasts();
    });

    expect(result.current.toasts).toHaveLength(0);
  });

  it('should open modal', () => {
    const { result } = renderHook(() => useUIStore());

    act(() => {
      result.current.openModal({
        component: 'ConfirmDialog',
        props: { title: 'Confirm' },
      });
    });

    expect(result.current.modals).toHaveLength(1);
    expect(result.current.modals[0].component).toBe('ConfirmDialog');
    expect(result.current.modals[0].props).toEqual({ title: 'Confirm' });
    expect(result.current.modals[0].id).toBeDefined();
  });

  it('should open multiple modals', () => {
    const { result } = renderHook(() => useUIStore());

    act(() => {
      result.current.openModal({ component: 'Dialog1' });
      result.current.openModal({ component: 'Dialog2' });
    });

    expect(result.current.modals).toHaveLength(2);
    expect(result.current.modals[0].component).toBe('Dialog1');
    expect(result.current.modals[1].component).toBe('Dialog2');
  });

  it('should close modal', () => {
    const { result } = renderHook(() => useUIStore());

    act(() => {
      result.current.openModal({ component: 'Dialog' });
    });

    const modalId = result.current.modals[0].id;

    act(() => {
      result.current.closeModal(modalId);
    });

    expect(result.current.modals).toHaveLength(0);
  });

  it('should close all modals', () => {
    const { result } = renderHook(() => useUIStore());

    act(() => {
      result.current.openModal({ component: 'Dialog1' });
      result.current.openModal({ component: 'Dialog2' });
    });

    expect(result.current.modals).toHaveLength(2);

    act(() => {
      result.current.closeAllModals();
    });

    expect(result.current.modals).toHaveLength(0);
  });

  it('should set online status', () => {
    const { result } = renderHook(() => useUIStore());

    expect(result.current.isOnline).toBe(true);

    act(() => {
      result.current.setOnlineStatus(false);
    });

    expect(result.current.isOnline).toBe(false);

    act(() => {
      result.current.setOnlineStatus(true);
    });

    expect(result.current.isOnline).toBe(true);
  });

  describe('Loading States', () => {
    it('should start loading', () => {
      const { result } = renderHook(() => useUIStore());

      act(() => {
        result.current.startLoading('test-key', 'Loading test...');
      });

      expect(result.current.isLoadingKey('test-key')).toBe(true);
      expect(result.current.globalLoading).toBe(true);
      
      const state = result.current.getLoadingState('test-key');
      expect(state?.isLoading).toBe(true);
      expect(state?.message).toBe('Loading test...');
    });

    it('should stop loading', () => {
      const { result } = renderHook(() => useUIStore());

      act(() => {
        result.current.startLoading('test-key');
      });

      expect(result.current.isLoadingKey('test-key')).toBe(true);

      act(() => {
        result.current.stopLoading('test-key');
      });

      expect(result.current.isLoadingKey('test-key')).toBe(false);
      expect(result.current.globalLoading).toBe(false);
    });

    it('should update loading progress', () => {
      const { result } = renderHook(() => useUIStore());

      act(() => {
        result.current.startLoading('test-key', 'Loading...', 0);
      });

      act(() => {
        result.current.updateLoadingProgress('test-key', 50);
      });

      const state = result.current.getLoadingState('test-key');
      expect(state?.progress).toBe(50);

      act(() => {
        result.current.updateLoadingProgress('test-key', 100);
      });

      const updatedState = result.current.getLoadingState('test-key');
      expect(updatedState?.progress).toBe(100);
    });

    it('should manage multiple loading states', () => {
      const { result } = renderHook(() => useUIStore());

      act(() => {
        result.current.startLoading('key1', 'Loading 1');
        result.current.startLoading('key2', 'Loading 2');
      });

      expect(result.current.isLoadingKey('key1')).toBe(true);
      expect(result.current.isLoadingKey('key2')).toBe(true);
      expect(result.current.globalLoading).toBe(true);

      act(() => {
        result.current.stopLoading('key1');
      });

      expect(result.current.isLoadingKey('key1')).toBe(false);
      expect(result.current.isLoadingKey('key2')).toBe(true);
      expect(result.current.globalLoading).toBe(true);

      act(() => {
        result.current.stopLoading('key2');
      });

      expect(result.current.isLoadingKey('key2')).toBe(false);
      expect(result.current.globalLoading).toBe(false);
    });

    it('should clear all loading states', () => {
      const { result } = renderHook(() => useUIStore());

      act(() => {
        result.current.startLoading('key1');
        result.current.startLoading('key2');
        result.current.showLoadingOverlay('Processing...');
      });

      expect(result.current.globalLoading).toBe(true);
      expect(result.current.loadingOverlay).toBe(true);

      act(() => {
        result.current.clearAllLoading();
      });

      expect(result.current.isLoadingKey('key1')).toBe(false);
      expect(result.current.isLoadingKey('key2')).toBe(false);
      expect(result.current.globalLoading).toBe(false);
      expect(result.current.loadingOverlay).toBe(false);
    });

    it('should show and hide loading overlay', () => {
      const { result } = renderHook(() => useUIStore());

      expect(result.current.loadingOverlay).toBe(false);

      act(() => {
        result.current.showLoadingOverlay('Processing payment...');
      });

      expect(result.current.loadingOverlay).toBe(true);
      expect(result.current.loadingOverlayMessage).toBe('Processing payment...');

      act(() => {
        result.current.hideLoadingOverlay();
      });

      expect(result.current.loadingOverlay).toBe(false);
      expect(result.current.loadingOverlayMessage).toBeUndefined();
    });

    it('should set global loading', () => {
      const { result } = renderHook(() => useUIStore());

      expect(result.current.globalLoading).toBe(false);

      act(() => {
        result.current.setGlobalLoading(true);
      });

      expect(result.current.globalLoading).toBe(true);

      act(() => {
        result.current.setGlobalLoading(false);
      });

      expect(result.current.globalLoading).toBe(false);
    });

    it('should track loading start time', () => {
      const { result } = renderHook(() => useUIStore());
      const beforeTime = Date.now();

      act(() => {
        result.current.startLoading('test-key');
      });

      const state = result.current.getLoadingState('test-key');
      const afterTime = Date.now();

      expect(state?.startTime).toBeGreaterThanOrEqual(beforeTime);
      expect(state?.startTime).toBeLessThanOrEqual(afterTime);
    });
  });
});
