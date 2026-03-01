import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ThemeMode, Toast, Modal } from '../types';

export interface LoadingState {
  isLoading: boolean;
  message?: string;
  progress?: number; // 0-100 for progress bars
  startTime: number;
}

interface UIState {
  // State
  theme: ThemeMode;
  isSidebarOpen: boolean;
  isMobileMenuOpen: boolean;
  toasts: Toast[];
  modals: Modal[];
  isOnline: boolean;
  
  // Loading states
  globalLoading: boolean;
  loadingStates: Map<string, LoadingState>;
  loadingOverlay: boolean;
  loadingOverlayMessage?: string;

  // Actions
  setTheme: (theme: ThemeMode) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (isOpen: boolean) => void;
  toggleMobileMenu: () => void;
  setMobileMenuOpen: (isOpen: boolean) => void;
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
  clearToasts: () => void;
  openModal: (modal: Omit<Modal, 'id'>) => void;
  closeModal: (id: string) => void;
  closeAllModals: () => void;
  setOnlineStatus: (isOnline: boolean) => void;
  
  // Loading actions
  setGlobalLoading: (isLoading: boolean) => void;
  startLoading: (key: string, message?: string, progress?: number) => void;
  updateLoadingProgress: (key: string, progress: number) => void;
  stopLoading: (key: string) => void;
  isLoadingKey: (key: string) => boolean;
  getLoadingState: (key: string) => LoadingState | undefined;
  clearAllLoading: () => void;
  showLoadingOverlay: (message?: string) => void;
  hideLoadingOverlay: () => void;
}

let toastIdCounter = 0;
let modalIdCounter = 0;

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      // Initial state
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

      // Actions
      setTheme: (theme) =>
        set({
          theme,
        }),

      toggleSidebar: () =>
        set((state) => ({
          isSidebarOpen: !state.isSidebarOpen,
        })),

      setSidebarOpen: (isOpen) =>
        set({
          isSidebarOpen: isOpen,
        }),

      toggleMobileMenu: () =>
        set((state) => ({
          isMobileMenuOpen: !state.isMobileMenuOpen,
        })),

      setMobileMenuOpen: (isOpen) =>
        set({
          isMobileMenuOpen: isOpen,
        }),

      addToast: (toast) =>
        set((state) => {
          const id = `toast-${++toastIdCounter}`;
          const newToast = { ...toast, id };

          // Auto-remove toast after duration (default 5 seconds)
          if (toast.duration !== 0) {
            setTimeout(() => {
              set((state) => ({
                toasts: state.toasts.filter((t) => t.id !== id),
              }));
            }, toast.duration || 5000);
          }

          return {
            toasts: [...state.toasts, newToast],
          };
        }),

      removeToast: (id) =>
        set((state) => ({
          toasts: state.toasts.filter((toast) => toast.id !== id),
        })),

      clearToasts: () =>
        set({
          toasts: [],
        }),

      openModal: (modal) =>
        set((state) => {
          const id = `modal-${++modalIdCounter}`;
          const newModal = { ...modal, id };
          return {
            modals: [...state.modals, newModal],
          };
        }),

      closeModal: (id) =>
        set((state) => ({
          modals: state.modals.filter((modal) => modal.id !== id),
        })),

      closeAllModals: () =>
        set({
          modals: [],
        }),

      setOnlineStatus: (isOnline) =>
        set({
          isOnline,
        }),

      // Loading actions
      setGlobalLoading: (isLoading) =>
        set({
          globalLoading: isLoading,
        }),

      startLoading: (key, message, progress) =>
        set((state) => {
          const newLoadingStates = new Map(state.loadingStates);
          newLoadingStates.set(key, {
            isLoading: true,
            message,
            progress,
            startTime: Date.now(),
          });
          return {
            loadingStates: newLoadingStates,
            globalLoading: true,
          };
        }),

      updateLoadingProgress: (key, progress) =>
        set((state) => {
          const newLoadingStates = new Map(state.loadingStates);
          const existingState = newLoadingStates.get(key);
          if (existingState) {
            newLoadingStates.set(key, {
              ...existingState,
              progress,
            });
          }
          return {
            loadingStates: newLoadingStates,
          };
        }),

      stopLoading: (key) =>
        set((state) => {
          const newLoadingStates = new Map(state.loadingStates);
          newLoadingStates.delete(key);
          return {
            loadingStates: newLoadingStates,
            globalLoading: newLoadingStates.size > 0,
          };
        }),

      isLoadingKey: (key) => {
        const state = get();
        return state.loadingStates.has(key);
      },

      getLoadingState: (key) => {
        const state = get();
        return state.loadingStates.get(key);
      },

      clearAllLoading: () =>
        set({
          loadingStates: new Map(),
          globalLoading: false,
          loadingOverlay: false,
          loadingOverlayMessage: undefined,
        }),

      showLoadingOverlay: (message) =>
        set({
          loadingOverlay: true,
          loadingOverlayMessage: message,
        }),

      hideLoadingOverlay: () =>
        set({
          loadingOverlay: false,
          loadingOverlayMessage: undefined,
        }),
    }),
    {
      name: 'ui-storage',
      partialize: (state) => ({
        theme: state.theme,
        isSidebarOpen: state.isSidebarOpen,
      }),
    }
  )
);
