import { describe, it, expect, beforeEach } from 'vitest';
import { useChatStore } from './chatStore';
import type { Recommendation } from '../types';

describe('chatStore', () => {
  beforeEach(() => {
    // Reset store before each test
    useChatStore.setState({
      messages: [],
      recommendations: [],
      isLoading: false,
      isTyping: false,
      error: null,
      isOpen: false,
    });
  });

  describe('initial state', () => {
    it('should have correct initial state', () => {
      const state = useChatStore.getState();

      expect(state.messages).toEqual([]);
      expect(state.recommendations).toEqual([]);
      expect(state.isLoading).toBe(false);
      expect(state.isTyping).toBe(false);
      expect(state.error).toBe(null);
      expect(state.isOpen).toBe(false);
    });
  });

  describe('addMessage', () => {
    it('should add a message with generated id and timestamp', () => {
      const { addMessage } = useChatStore.getState();

      addMessage({
        type: 'user',
        content: 'Hello',
      });

      const state = useChatStore.getState();
      expect(state.messages).toHaveLength(1);
      expect(state.messages[0]).toMatchObject({
        type: 'user',
        content: 'Hello',
      });
      expect(state.messages[0].id).toBeDefined();
      expect(state.messages[0].timestamp).toBeInstanceOf(Date);
    });

    it('should add multiple messages', () => {
      const { addMessage } = useChatStore.getState();

      addMessage({ type: 'user', content: 'Message 1' });
      addMessage({ type: 'ai', content: 'Message 2' });
      addMessage({ type: 'system', content: 'Message 3' });

      const state = useChatStore.getState();
      expect(state.messages).toHaveLength(3);
      expect(state.messages[0].content).toBe('Message 1');
      expect(state.messages[1].content).toBe('Message 2');
      expect(state.messages[2].content).toBe('Message 3');
    });

    it('should generate unique ids for each message', () => {
      const { addMessage } = useChatStore.getState();

      addMessage({ type: 'user', content: 'Message 1' });
      addMessage({ type: 'user', content: 'Message 2' });

      const state = useChatStore.getState();
      expect(state.messages[0].id).not.toBe(state.messages[1].id);
    });

    it('should support markdown flag', () => {
      const { addMessage } = useChatStore.getState();

      addMessage({
        type: 'ai',
        content: '**Bold text**',
        isMarkdown: true,
      });

      const state = useChatStore.getState();
      expect(state.messages[0].isMarkdown).toBe(true);
    });
  });

  describe('addRecommendations', () => {
    it('should add recommendations', () => {
      const { addRecommendations } = useChatStore.getState();

      const recommendations: Recommendation[] = [
        {
          id: 'rec-1',
          title: 'Destination 1',
          category: 'destination',
          location: 'Location 1',
          description: 'Description 1',
          highlights: [],
          bestTimeToVisit: 'Year-round',
          estimatedBudget: '$1000',
          duration: '5 days',
          matchReason: 'Reason 1',
          generatedAt: new Date().toISOString(),
        },
      ];

      addRecommendations(recommendations);

      const state = useChatStore.getState();
      expect(state.recommendations).toEqual(recommendations);
    });

    it('should append to existing recommendations', () => {
      const { addRecommendations } = useChatStore.getState();

      const rec1: Recommendation[] = [
        {
          id: 'rec-1',
          title: 'Destination 1',
          category: 'destination',
          location: 'Location 1',
          description: 'Description 1',
          highlights: [],
          bestTimeToVisit: 'Year-round',
          estimatedBudget: '$1000',
          duration: '5 days',
          matchReason: 'Reason 1',
          generatedAt: new Date().toISOString(),
        },
      ];

      const rec2: Recommendation[] = [
        {
          id: 'rec-2',
          title: 'Destination 2',
          category: 'destination',
          location: 'Location 2',
          description: 'Description 2',
          highlights: [],
          bestTimeToVisit: 'Summer',
          estimatedBudget: '$2000',
          duration: '7 days',
          matchReason: 'Reason 2',
          generatedAt: new Date().toISOString(),
        },
      ];

      addRecommendations(rec1);
      addRecommendations(rec2);

      const state = useChatStore.getState();
      expect(state.recommendations).toHaveLength(2);
      expect(state.recommendations[0].id).toBe('rec-1');
      expect(state.recommendations[1].id).toBe('rec-2');
    });
  });

  describe('setLoading', () => {
    it('should set loading state', () => {
      const { setLoading } = useChatStore.getState();

      setLoading(true);
      expect(useChatStore.getState().isLoading).toBe(true);

      setLoading(false);
      expect(useChatStore.getState().isLoading).toBe(false);
    });
  });

  describe('setTyping', () => {
    it('should set typing state', () => {
      const { setTyping } = useChatStore.getState();

      setTyping(true);
      expect(useChatStore.getState().isTyping).toBe(true);

      setTyping(false);
      expect(useChatStore.getState().isTyping).toBe(false);
    });
  });

  describe('setError', () => {
    it('should set error message', () => {
      const { setError } = useChatStore.getState();

      setError('Test error');
      expect(useChatStore.getState().error).toBe('Test error');
    });

    it('should clear error when set to null', () => {
      const { setError } = useChatStore.getState();

      setError('Test error');
      expect(useChatStore.getState().error).toBe('Test error');

      setError(null);
      expect(useChatStore.getState().error).toBe(null);
    });
  });

  describe('setOpen', () => {
    it('should set open state', () => {
      const { setOpen } = useChatStore.getState();

      setOpen(true);
      expect(useChatStore.getState().isOpen).toBe(true);

      setOpen(false);
      expect(useChatStore.getState().isOpen).toBe(false);
    });
  });

  describe('toggleOpen', () => {
    it('should toggle open state', () => {
      const { toggleOpen } = useChatStore.getState();

      expect(useChatStore.getState().isOpen).toBe(false);

      toggleOpen();
      expect(useChatStore.getState().isOpen).toBe(true);

      toggleOpen();
      expect(useChatStore.getState().isOpen).toBe(false);
    });
  });

  describe('clearMessages', () => {
    it('should clear all messages and recommendations', () => {
      const { addMessage, addRecommendations, setError, clearMessages } =
        useChatStore.getState();

      addMessage({ type: 'user', content: 'Test' });
      addRecommendations([
        {
          id: 'rec-1',
          title: 'Test',
          category: 'destination',
          location: 'Test',
          description: 'Test',
          highlights: [],
          bestTimeToVisit: 'Test',
          estimatedBudget: 'Test',
          duration: 'Test',
          matchReason: 'Test',
          generatedAt: new Date().toISOString(),
        },
      ]);
      setError('Test error');

      clearMessages();

      const state = useChatStore.getState();
      expect(state.messages).toEqual([]);
      expect(state.recommendations).toEqual([]);
      expect(state.error).toBe(null);
    });
  });

  describe('clearError', () => {
    it('should clear error without affecting other state', () => {
      const { addMessage, setError, clearError } = useChatStore.getState();

      addMessage({ type: 'user', content: 'Test' });
      setError('Test error');

      clearError();

      const state = useChatStore.getState();
      expect(state.error).toBe(null);
      expect(state.messages).toHaveLength(1);
    });
  });

  describe('persistence', () => {
    it('should persist messages and recommendations', () => {
      const { addMessage, addRecommendations } = useChatStore.getState();

      addMessage({ type: 'user', content: 'Test message' });
      addRecommendations([
        {
          id: 'rec-1',
          title: 'Test',
          category: 'destination',
          location: 'Test',
          description: 'Test',
          highlights: [],
          bestTimeToVisit: 'Test',
          estimatedBudget: 'Test',
          duration: 'Test',
          matchReason: 'Test',
          generatedAt: new Date().toISOString(),
        },
      ]);

      // Verify state is set
      const state = useChatStore.getState();
      expect(state.messages).toHaveLength(1);
      expect(state.recommendations).toHaveLength(1);
    });
  });
});

describe('Session Management', () => {
  beforeEach(() => {
    useChatStore.setState({
      messages: [],
      recommendations: [],
      sessions: [],
      currentSessionId: null,
      config: {
        maxMessages: 100,
        maxSessions: 10,
        autoCleanupEnabled: true,
      },
    });
  });

  describe('createSession', () => {
    it('should create a new session', () => {
      const { createSession } = useChatStore.getState();

      const sessionId = createSession('Test Session');

      const state = useChatStore.getState();
      expect(sessionId).toBeDefined();
      expect(state.currentSessionId).toBe(sessionId);
      expect(state.messages).toHaveLength(0);
    });

    it('should save current session when creating new one', () => {
      const { createSession, addMessage } = useChatStore.getState();

      createSession('Session 1');
      addMessage({ type: 'user', content: 'Test message' });
      createSession('Session 2');

      const state = useChatStore.getState();
      expect(state.sessions).toHaveLength(1);
      expect(state.sessions[0].messages).toHaveLength(1);
      expect(state.messages).toHaveLength(0);
    });

    it('should limit number of sessions', () => {
      const { createSession, addMessage, updateConfig } = useChatStore.getState();

      updateConfig({ maxSessions: 3 });

      for (let i = 0; i < 5; i++) {
        createSession(`Session ${i}`);
        addMessage({ type: 'user', content: `Message ${i}` });
      }

      const state = useChatStore.getState();
      expect(state.sessions.length).toBeLessThanOrEqual(3);
    });
  });

  describe('switchSession', () => {
    it('should switch between sessions', () => {
      const { createSession, addMessage, switchSession } = useChatStore.getState();

      const session1Id = createSession('Session 1');
      addMessage({ type: 'user', content: 'Message in session 1' });
      
      const session2Id = createSession('Session 2');
      addMessage({ type: 'user', content: 'Message in session 2' });

      switchSession(session1Id);

      const state = useChatStore.getState();
      expect(state.currentSessionId).toBe(session1Id);
      expect(state.messages).toHaveLength(1);
      expect(state.messages[0].content).toBe('Message in session 1');
    });

    it('should save current session before switching', () => {
      const { createSession, addMessage, switchSession, saveCurrentSession } = useChatStore.getState();

      const session1Id = createSession('Session 1');
      addMessage({ type: 'user', content: 'Original message' });
      
      const session2Id = createSession('Session 2');
      addMessage({ type: 'user', content: 'New message' });
      
      // Save session 2 before switching
      saveCurrentSession();

      switchSession(session1Id);
      
      const state = useChatStore.getState();
      const session2 = state.sessions.find(s => s.id === session2Id);
      expect(session2?.messages).toHaveLength(1);
      expect(session2?.messages[0].content).toBe('New message');
    });
  });

  describe('deleteSession', () => {
    it('should delete a session', () => {
      const { createSession, addMessage, saveCurrentSession, deleteSession } = useChatStore.getState();

      const sessionId = createSession('Test Session');
      addMessage({ type: 'user', content: 'Test' });
      saveCurrentSession();

      deleteSession(sessionId);

      const state = useChatStore.getState();
      expect(state.sessions).toHaveLength(0);
    });

    it('should clear messages when deleting current session', () => {
      const { createSession, addMessage, deleteSession } = useChatStore.getState();

      const sessionId = createSession('Test Session');
      addMessage({ type: 'user', content: 'Test' });

      deleteSession(sessionId);

      const state = useChatStore.getState();
      expect(state.currentSessionId).toBeNull();
      expect(state.messages).toHaveLength(0);
    });
  });

  describe('renameSession', () => {
    it('should rename a session', () => {
      const { createSession, saveCurrentSession, renameSession } = useChatStore.getState();

      const sessionId = createSession('Old Name');
      saveCurrentSession();

      renameSession(sessionId, 'New Name');

      const state = useChatStore.getState();
      expect(state.sessions[0].name).toBe('New Name');
    });
  });

  describe('saveCurrentSession', () => {
    it('should save current session', () => {
      const { createSession, addMessage, saveCurrentSession } = useChatStore.getState();

      createSession('Test Session');
      addMessage({ type: 'user', content: 'Test message' });
      saveCurrentSession();

      const state = useChatStore.getState();
      expect(state.sessions).toHaveLength(1);
      expect(state.sessions[0].messages).toHaveLength(1);
    });
  });
});

describe('History Management', () => {
  beforeEach(() => {
    useChatStore.setState({
      messages: [],
      recommendations: [],
      sessions: [],
      currentSessionId: null,
      config: {
        maxMessages: 100,
        maxSessions: 10,
        autoCleanupEnabled: true,
      },
    });
  });

  describe('exportHistory', () => {
    it('should export history with correct structure', () => {
      const { addMessage, exportHistory } = useChatStore.getState();

      addMessage({ type: 'user', content: 'Test message' });

      const exportData = exportHistory();

      expect(exportData.version).toBe('1.0');
      expect(exportData.exportedAt).toBeDefined();
      expect(exportData.sessions).toBeDefined();
      expect(Array.isArray(exportData.sessions)).toBe(true);
    });

    it('should include current session in export', () => {
      const { createSession, addMessage, exportHistory } = useChatStore.getState();

      createSession('Test Session');
      addMessage({ type: 'user', content: 'Test message' });

      const exportData = exportHistory();

      expect(exportData.sessions.length).toBeGreaterThan(0);
    });
  });

  describe('importHistory', () => {
    it('should import history', () => {
      const { importHistory } = useChatStore.getState();

      const importData = {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        sessions: [
          {
            id: 'session-1',
            name: 'Imported Session',
            messages: [
              {
                id: 'msg-1',
                type: 'user' as const,
                content: 'Imported message',
                timestamp: new Date(),
                isMarkdown: false,
              },
            ],
            recommendations: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
      };

      importHistory(importData);

      const state = useChatStore.getState();
      expect(state.sessions).toHaveLength(1);
      expect(state.sessions[0].name).toBe('Imported Session');
    });

    it('should not import duplicate sessions', () => {
      const { importHistory } = useChatStore.getState();

      const importData = {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        sessions: [
          {
            id: 'session-1',
            name: 'Session 1',
            messages: [],
            recommendations: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
      };

      importHistory(importData);
      importHistory(importData);

      const state = useChatStore.getState();
      expect(state.sessions).toHaveLength(1);
    });

    it('should respect max sessions limit on import', () => {
      const { importHistory, updateConfig } = useChatStore.getState();

      updateConfig({ maxSessions: 2 });

      const importData = {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        sessions: Array.from({ length: 5 }, (_, i) => ({
          id: `session-${i}`,
          name: `Session ${i}`,
          messages: [],
          recommendations: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })),
      };

      importHistory(importData);

      const state = useChatStore.getState();
      expect(state.sessions.length).toBeLessThanOrEqual(2);
    });
  });

  describe('clearAllHistory', () => {
    it('should clear all history', () => {
      const { addMessage, createSession, clearAllHistory } = useChatStore.getState();

      addMessage({ type: 'user', content: 'Test' });
      createSession('Test Session');
      clearAllHistory();

      const state = useChatStore.getState();
      expect(state.messages).toHaveLength(0);
      expect(state.sessions).toHaveLength(0);
      expect(state.currentSessionId).toBeNull();
    });
  });

  describe('getMessagesByDateRange', () => {
    it('should filter messages by date range', () => {
      const { addMessage, getMessagesByDateRange } = useChatStore.getState();

      const now = new Date();
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      addMessage({ type: 'user', content: 'Today message' });

      const filteredMessages = getMessagesByDateRange(yesterday, tomorrow);

      expect(filteredMessages.length).toBe(1);
    });

    it('should return empty array when no messages in range', () => {
      const { addMessage, getMessagesByDateRange } = useChatStore.getState();

      const now = new Date();
      const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      addMessage({ type: 'user', content: 'Today message' });

      const filteredMessages = getMessagesByDateRange(twoDaysAgo, yesterday);

      expect(filteredMessages.length).toBe(0);
    });
  });
});

describe('Configuration', () => {
  beforeEach(() => {
    useChatStore.setState({
      messages: [],
      config: {
        maxMessages: 100,
        maxSessions: 10,
        autoCleanupEnabled: true,
      },
    });
  });

  describe('updateConfig', () => {
    it('should update configuration', () => {
      const { updateConfig } = useChatStore.getState();

      updateConfig({
        maxMessages: 50,
        autoCleanupEnabled: false,
      });

      const state = useChatStore.getState();
      expect(state.config.maxMessages).toBe(50);
      expect(state.config.autoCleanupEnabled).toBe(false);
      expect(state.config.maxSessions).toBe(10); // unchanged
    });
  });

  describe('auto-cleanup', () => {
    it('should auto-cleanup old messages when enabled', () => {
      const { updateConfig, addMessage } = useChatStore.getState();

      updateConfig({
        maxMessages: 5,
        autoCleanupEnabled: true,
      });

      for (let i = 0; i < 10; i++) {
        addMessage({ type: 'user', content: `Message ${i}` });
      }

      const state = useChatStore.getState();
      expect(state.messages.length).toBeLessThanOrEqual(5);
    });

    it('should not auto-cleanup when disabled', () => {
      const { updateConfig, addMessage } = useChatStore.getState();

      updateConfig({
        maxMessages: 5,
        autoCleanupEnabled: false,
      });

      for (let i = 0; i < 10; i++) {
        addMessage({ type: 'user', content: `Message ${i}` });
      }

      const state = useChatStore.getState();
      expect(state.messages.length).toBe(10);
    });
  });

  describe('cleanupOldMessages', () => {
    it('should manually cleanup old messages', () => {
      const { updateConfig, addMessage, cleanupOldMessages } = useChatStore.getState();

      updateConfig({
        maxMessages: 3,
        autoCleanupEnabled: false,
      });

      for (let i = 0; i < 5; i++) {
        addMessage({ type: 'user', content: `Message ${i}` });
      }

      expect(useChatStore.getState().messages).toHaveLength(5);

      cleanupOldMessages();

      const state = useChatStore.getState();
      expect(state.messages).toHaveLength(3);
      expect(state.messages[0].content).toBe('Message 2');
    });

    it('should not cleanup if under limit', () => {
      const { updateConfig, addMessage, cleanupOldMessages } = useChatStore.getState();

      updateConfig({ maxMessages: 10 });

      for (let i = 0; i < 5; i++) {
        addMessage({ type: 'user', content: `Message ${i}` });
      }

      cleanupOldMessages();

      const state = useChatStore.getState();
      expect(state.messages).toHaveLength(5);
    });
  });
});
