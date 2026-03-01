import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ChatMessage, Recommendation } from '../types';

export interface ChatSession {
  id: string;
  name: string;
  messages: ChatMessage[];
  recommendations: Recommendation[];
  createdAt: string;
  updatedAt: string;
}

export interface ChatHistoryExport {
  version: string;
  exportedAt: string;
  sessions: ChatSession[];
}

export interface ChatHistoryConfig {
  maxMessages: number;
  maxSessions: number;
  autoCleanupEnabled: boolean;
}

interface ChatState {
  // State
  messages: ChatMessage[];
  recommendations: Recommendation[];
  isLoading: boolean;
  isTyping: boolean;
  error: string | null;
  isOpen: boolean;
  currentSessionId: string | null;
  sessions: ChatSession[];
  config: ChatHistoryConfig;

  // Actions
  addMessage: (message: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  addRecommendations: (recommendations: Recommendation[]) => void;
  setLoading: (isLoading: boolean) => void;
  setTyping: (isTyping: boolean) => void;
  setError: (error: string | null) => void;
  setOpen: (isOpen: boolean) => void;
  clearMessages: () => void;
  clearError: () => void;
  toggleOpen: () => void;
  
  // Session management
  createSession: (name?: string) => string;
  switchSession: (sessionId: string) => void;
  deleteSession: (sessionId: string) => void;
  renameSession: (sessionId: string, name: string) => void;
  saveCurrentSession: () => void;
  
  // History management
  exportHistory: () => ChatHistoryExport;
  importHistory: (data: ChatHistoryExport) => void;
  clearAllHistory: () => void;
  getMessagesByDateRange: (startDate: Date, endDate: Date) => ChatMessage[];
  
  // Configuration
  updateConfig: (config: Partial<ChatHistoryConfig>) => void;
  cleanupOldMessages: () => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      // Initial state
      messages: [],
      recommendations: [],
      isLoading: false,
      isTyping: false,
      error: null,
      isOpen: false,
      currentSessionId: null,
      sessions: [],
      config: {
        maxMessages: 100,
        maxSessions: 10,
        autoCleanupEnabled: true,
      },

      // Actions
      addMessage: (message) =>
        set((state) => {
          const newMessage: ChatMessage = {
            ...message,
            id: `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            timestamp: new Date(),
          };
          
          const newMessages = [...state.messages, newMessage];
          
          // Auto-cleanup if enabled
          if (state.config.autoCleanupEnabled && newMessages.length > state.config.maxMessages) {
            return {
              messages: newMessages.slice(-state.config.maxMessages),
            };
          }
          
          return { messages: newMessages };
        }),

      addRecommendations: (recommendations) =>
        set((state) => ({
          recommendations: [...state.recommendations, ...recommendations],
        })),

      setLoading: (isLoading) =>
        set({
          isLoading,
        }),

      setTyping: (isTyping) =>
        set({
          isTyping,
        }),

      setError: (error) =>
        set({
          error,
        }),

      setOpen: (isOpen) =>
        set({
          isOpen,
        }),

      clearMessages: () =>
        set({
          messages: [],
          recommendations: [],
          error: null,
        }),

      clearError: () =>
        set({
          error: null,
        }),

      toggleOpen: () =>
        set((state) => ({
          isOpen: !state.isOpen,
        })),

      // Session management
      createSession: (name) => {
        const sessionId = `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const now = new Date().toISOString();
        
        set((state) => {
          // Save current session if exists
          let updatedSessions = [...state.sessions];
          if (state.currentSessionId) {
            const currentIndex = updatedSessions.findIndex(s => s.id === state.currentSessionId);
            if (currentIndex >= 0) {
              updatedSessions[currentIndex] = {
                ...updatedSessions[currentIndex],
                messages: state.messages,
                recommendations: state.recommendations,
                updatedAt: now,
              };
            } else {
              updatedSessions.push({
                id: state.currentSessionId,
                name: `Session ${updatedSessions.length + 1}`,
                messages: state.messages,
                recommendations: state.recommendations,
                createdAt: now,
                updatedAt: now,
              });
            }
          }
          
          // Limit number of sessions
          if (updatedSessions.length >= state.config.maxSessions) {
            updatedSessions = updatedSessions.slice(-state.config.maxSessions + 1);
          }
          
          return {
            currentSessionId: sessionId,
            sessions: updatedSessions,
            messages: [],
            recommendations: [],
          };
        });
        
        return sessionId;
      },

      switchSession: (sessionId) => {
        set((state) => {
          // Save current session
          let updatedSessions = [...state.sessions];
          if (state.currentSessionId) {
            const currentIndex = updatedSessions.findIndex(s => s.id === state.currentSessionId);
            if (currentIndex >= 0) {
              updatedSessions[currentIndex] = {
                ...updatedSessions[currentIndex],
                messages: state.messages,
                recommendations: state.recommendations,
                updatedAt: new Date().toISOString(),
              };
            }
          }
          
          // Load target session
          const targetSession = updatedSessions.find(s => s.id === sessionId);
          if (!targetSession) {
            return state;
          }
          
          return {
            currentSessionId: sessionId,
            sessions: updatedSessions,
            messages: targetSession.messages,
            recommendations: targetSession.recommendations,
          };
        });
      },

      deleteSession: (sessionId) => {
        set((state) => {
          const updatedSessions = state.sessions.filter(s => s.id !== sessionId);
          
          // If deleting current session, clear messages
          if (state.currentSessionId === sessionId) {
            return {
              sessions: updatedSessions,
              currentSessionId: null,
              messages: [],
              recommendations: [],
            };
          }
          
          return {
            sessions: updatedSessions,
          };
        });
      },

      renameSession: (sessionId, name) => {
        set((state) => ({
          sessions: state.sessions.map(s =>
            s.id === sessionId ? { ...s, name, updatedAt: new Date().toISOString() } : s
          ),
        }));
      },

      saveCurrentSession: () => {
        set((state) => {
          if (!state.currentSessionId) {
            return state;
          }
          
          const now = new Date().toISOString();
          const sessionIndex = state.sessions.findIndex(s => s.id === state.currentSessionId);
          
          if (sessionIndex >= 0) {
            const updatedSessions = [...state.sessions];
            updatedSessions[sessionIndex] = {
              ...updatedSessions[sessionIndex],
              messages: state.messages,
              recommendations: state.recommendations,
              updatedAt: now,
            };
            return { sessions: updatedSessions };
          } else {
            return {
              sessions: [
                ...state.sessions,
                {
                  id: state.currentSessionId,
                  name: `Session ${state.sessions.length + 1}`,
                  messages: state.messages,
                  recommendations: state.recommendations,
                  createdAt: now,
                  updatedAt: now,
                },
              ],
            };
          }
        });
      },

      // History management
      exportHistory: () => {
        const state = get();
        
        // Save current session before export
        let allSessions = [...state.sessions];
        if (state.currentSessionId && state.messages.length > 0) {
          const currentIndex = allSessions.findIndex(s => s.id === state.currentSessionId);
          const now = new Date().toISOString();
          
          if (currentIndex >= 0) {
            allSessions[currentIndex] = {
              ...allSessions[currentIndex],
              messages: state.messages,
              recommendations: state.recommendations,
              updatedAt: now,
            };
          } else {
            allSessions.push({
              id: state.currentSessionId,
              name: `Session ${allSessions.length + 1}`,
              messages: state.messages,
              recommendations: state.recommendations,
              createdAt: now,
              updatedAt: now,
            });
          }
        }
        
        return {
          version: '1.0',
          exportedAt: new Date().toISOString(),
          sessions: allSessions,
        };
      },

      importHistory: (data) => {
        set((state) => {
          // Validate version
          if (data.version !== '1.0') {
            console.warn('Unsupported history version:', data.version);
            return state;
          }
          
          // Merge sessions, avoiding duplicates
          const existingIds = new Set(state.sessions.map(s => s.id));
          const newSessions = data.sessions.filter(s => !existingIds.has(s.id));
          
          let allSessions = [...state.sessions, ...newSessions];
          
          // Limit to max sessions
          if (allSessions.length > state.config.maxSessions) {
            allSessions = allSessions.slice(-state.config.maxSessions);
          }
          
          return {
            sessions: allSessions,
          };
        });
      },

      clearAllHistory: () => {
        set({
          messages: [],
          recommendations: [],
          sessions: [],
          currentSessionId: null,
          error: null,
        });
      },

      getMessagesByDateRange: (startDate, endDate) => {
        const state = get();
        return state.messages.filter(msg => {
          const msgDate = new Date(msg.timestamp);
          return msgDate >= startDate && msgDate <= endDate;
        });
      },

      // Configuration
      updateConfig: (config) => {
        set((state) => ({
          config: { ...state.config, ...config },
        }));
      },

      cleanupOldMessages: () => {
        set((state) => {
          if (state.messages.length <= state.config.maxMessages) {
            return state;
          }
          
          return {
            messages: state.messages.slice(-state.config.maxMessages),
          };
        });
      },
    }),
    {
      name: 'chat-storage',
      version: 2, // Increment version to trigger migration
      partialize: (state) => ({
        messages: state.messages,
        recommendations: state.recommendations,
        sessions: state.sessions,
        currentSessionId: state.currentSessionId,
        config: state.config,
      }),
      storage: {
        getItem: (name) => {
          const str = localStorage.getItem(name);
          if (!str) return null;
          
          try {
            const { state } = JSON.parse(str);
            
            // Convert timestamp strings back to Date objects
            if (state.messages) {
              state.messages = state.messages.map((msg: any) => ({
                ...msg,
                timestamp: new Date(msg.timestamp),
              }));
            }
            
            if (state.sessions) {
              state.sessions = state.sessions.map((session: any) => ({
                ...session,
                messages: session.messages?.map((msg: any) => ({
                  ...msg,
                  timestamp: new Date(msg.timestamp),
                })) || [],
              }));
            }
            
            return { state };
          } catch (error) {
            console.error('Error parsing chat storage:', error);
            return null;
          }
        },
        setItem: (name, value) => {
          localStorage.setItem(name, JSON.stringify(value));
        },
        removeItem: (name) => {
          localStorage.removeItem(name);
        },
      },
      migrate: (persistedState: any, version: number) => {
        // Handle migration from version 0 (old format) to version 1
        if (version === 0 || version === 1) {
          // Convert timestamp strings back to Date objects
          if (persistedState.messages) {
            persistedState.messages = persistedState.messages.map((msg: any) => ({
              ...msg,
              timestamp: new Date(msg.timestamp),
            }));
          }
          
          if (persistedState.sessions) {
            persistedState.sessions = persistedState.sessions.map((session: any) => ({
              ...session,
              messages: session.messages?.map((msg: any) => ({
                ...msg,
                timestamp: new Date(msg.timestamp),
              })) || [],
            }));
          }
          
          return {
            ...persistedState,
            sessions: persistedState.sessions || [],
            currentSessionId: persistedState.currentSessionId || null,
            config: persistedState.config || {
              maxMessages: 100,
              maxSessions: 10,
              autoCleanupEnabled: true,
            },
          };
        }
        
        return persistedState;
      },
    }
  )
);
