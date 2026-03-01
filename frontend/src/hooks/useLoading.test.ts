import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useLoading, useAsyncLoading, useMultipleLoading, useLoadingOverlay } from './useLoading';
import { useUIStore } from '../store/uiStore';

describe('useLoading', () => {
  beforeEach(() => {
    useUIStore.setState({
      globalLoading: false,
      loadingStates: new Map(),
      loadingOverlay: false,
      loadingOverlayMessage: undefined,
    });
  });

  it('should start and stop loading', () => {
    const { result } = renderHook(() => useLoading('test-key'));

    expect(result.current.isLoading).toBe(false);

    act(() => {
      result.current.start('Loading...');
    });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.loadingState?.message).toBe('Loading...');

    act(() => {
      result.current.stop();
    });

    expect(result.current.isLoading).toBe(false);
  });

  it('should update progress', () => {
    const { result } = renderHook(() => useLoading('test-key'));

    act(() => {
      result.current.start('Loading...', 0);
    });

    act(() => {
      result.current.updateProgress(50);
    });

    expect(result.current.loadingState?.progress).toBe(50);

    act(() => {
      result.current.updateProgress(100);
    });

    expect(result.current.loadingState?.progress).toBe(100);
  });

  it('should cleanup on unmount', () => {
    const { result, unmount } = renderHook(() => useLoading('test-key'));

    act(() => {
      result.current.start();
    });

    expect(result.current.isLoading).toBe(true);

    unmount();

    const store = useUIStore.getState();
    expect(store.isLoadingKey('test-key')).toBe(false);
  });
});

describe('useAsyncLoading', () => {
  beforeEach(() => {
    useUIStore.setState({
      globalLoading: false,
      loadingStates: new Map(),
      toasts: [],
    });
  });

  it('should handle successful async operation', async () => {
    const asyncFn = vi.fn().mockResolvedValue('success');
    const onSuccess = vi.fn();

    const { result } = renderHook(() =>
      useAsyncLoading('test-key', asyncFn, { onSuccess })
    );

    expect(result.current.isLoading).toBe(false);

    let promise: Promise<any>;
    act(() => {
      promise = result.current.execute('arg1', 'arg2');
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await promise!;

    expect(asyncFn).toHaveBeenCalledWith('arg1', 'arg2');
    expect(onSuccess).toHaveBeenCalledWith('success');
  });

  it('should handle failed async operation', async () => {
    const error = new Error('Test error');
    const asyncFn = vi.fn().mockRejectedValue(error);
    const onError = vi.fn();

    const { result } = renderHook(() =>
      useAsyncLoading('test-key', asyncFn, { onError })
    );

    let promise: Promise<any>;
    act(() => {
      promise = result.current.execute();
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await expect(promise!).rejects.toThrow('Test error');
    expect(onError).toHaveBeenCalledWith(error);
  });

  it('should show success toast when enabled', async () => {
    const asyncFn = vi.fn().mockResolvedValue('success');

    const { result } = renderHook(() =>
      useAsyncLoading('test-key', asyncFn, { showToast: true })
    );

    let promise: Promise<any>;
    act(() => {
      promise = result.current.execute();
    });

    await promise!;

    const store = useUIStore.getState();
    expect(store.toasts).toHaveLength(1);
    expect(store.toasts[0].type).toBe('success');
  });

  it('should show error toast when enabled', async () => {
    const asyncFn = vi.fn().mockRejectedValue(new Error('Test error'));

    const { result } = renderHook(() =>
      useAsyncLoading('test-key', asyncFn, { showToast: true })
    );

    let promise: Promise<any>;
    act(() => {
      promise = result.current.execute();
    });

    await expect(promise!).rejects.toThrow();

    const store = useUIStore.getState();
    expect(store.toasts).toHaveLength(1);
    expect(store.toasts[0].type).toBe('error');
  });

  it('should set loading state during execution', async () => {
    const asyncFn = vi.fn().mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve('success'), 100))
    );

    const { result } = renderHook(() => useAsyncLoading('test-key', asyncFn));

    expect(result.current.isLoading).toBe(false);

    let promise: Promise<any>;
    act(() => {
      promise = result.current.execute();
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(true);
    });

    await promise!;

    expect(result.current.isLoading).toBe(false);
  });
});

describe('useMultipleLoading', () => {
  beforeEach(() => {
    useUIStore.setState({
      globalLoading: false,
      loadingStates: new Map(),
    });
  });

  it('should track multiple loading states', () => {
    const { result } = renderHook(() => useMultipleLoading(['key1', 'key2', 'key3']));

    expect(result.current.isAnyLoading).toBe(false);
    expect(result.current.isAllLoading).toBe(false);

    act(() => {
      useUIStore.getState().startLoading('key1');
    });

    expect(result.current.isAnyLoading).toBe(true);
    expect(result.current.isAllLoading).toBe(false);

    act(() => {
      useUIStore.getState().startLoading('key2');
      useUIStore.getState().startLoading('key3');
    });

    expect(result.current.isAnyLoading).toBe(true);
    expect(result.current.isAllLoading).toBe(true);
  });

  it('should provide individual loading states', () => {
    const { result } = renderHook(() => useMultipleLoading(['key1', 'key2']));

    act(() => {
      useUIStore.getState().startLoading('key1', 'Loading 1');
    });

    expect(result.current.loadingStates[0].isLoading).toBe(true);
    expect(result.current.loadingStates[0].state?.message).toBe('Loading 1');
    expect(result.current.loadingStates[1].isLoading).toBe(false);
  });
});

describe('useLoadingOverlay', () => {
  beforeEach(() => {
    useUIStore.setState({
      loadingOverlay: false,
      loadingOverlayMessage: undefined,
    });
  });

  it('should show and hide overlay', () => {
    const { result } = renderHook(() => useLoadingOverlay());

    expect(result.current.isVisible).toBe(false);

    act(() => {
      result.current.show('Processing...');
    });

    expect(result.current.isVisible).toBe(true);
    expect(result.current.message).toBe('Processing...');

    act(() => {
      result.current.hide();
    });

    expect(result.current.isVisible).toBe(false);
    expect(result.current.message).toBeUndefined();
  });

  it('should show overlay without message', () => {
    const { result } = renderHook(() => useLoadingOverlay());

    act(() => {
      result.current.show();
    });

    expect(result.current.isVisible).toBe(true);
    expect(result.current.message).toBeUndefined();
  });
});
