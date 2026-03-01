import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  downloadChatHistory,
  parseChatHistory,
  readFileAsText,
  getSessionStats,
  formatFileSize,
  estimateExportSize,
  filterSessionsByDateRange,
  searchSessions,
} from './chatHistory';
import type { ChatHistoryExport, ChatSession } from '../store/chatStore';

describe('chatHistory utilities', () => {
  describe('downloadChatHistory', () => {
    let createElementSpy: any;
    let appendChildSpy: any;
    let removeChildSpy: any;
    let clickSpy: any;

    beforeEach(() => {
      clickSpy = vi.fn();
      const mockLink = {
        href: '',
        download: '',
        click: clickSpy,
      };

      createElementSpy = vi.spyOn(document, 'createElement').mockReturnValue(mockLink as any);
      appendChildSpy = vi.spyOn(document.body, 'appendChild').mockImplementation(() => mockLink as any);
      removeChildSpy = vi.spyOn(document.body, 'removeChild').mockImplementation(() => mockLink as any);
      
      global.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
      global.URL.revokeObjectURL = vi.fn();
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('should download chat history as JSON file', () => {
      const data: ChatHistoryExport = {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        sessions: [],
      };

      downloadChatHistory(data);

      expect(createElementSpy).toHaveBeenCalledWith('a');
      expect(appendChildSpy).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalled();
      expect(removeChildSpy).toHaveBeenCalled();
    });

    it('should use custom filename if provided', () => {
      const data: ChatHistoryExport = {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        sessions: [],
      };

      downloadChatHistory(data, 'custom-filename.json');

      const mockLink = createElementSpy.mock.results[0].value;
      expect(mockLink.download).toBe('custom-filename.json');
    });
  });

  describe('parseChatHistory', () => {
    it('should parse valid chat history JSON', () => {
      const validJson = JSON.stringify({
        version: '1.0',
        exportedAt: new Date().toISOString(),
        sessions: [
          {
            id: 'session-1',
            name: 'Test Session',
            messages: [],
            recommendations: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
      });

      const result = parseChatHistory(validJson);

      expect(result).not.toBeNull();
      expect(result?.version).toBe('1.0');
      expect(result?.sessions).toHaveLength(1);
    });

    it('should return null for invalid JSON', () => {
      const invalidJson = 'not valid json';

      const result = parseChatHistory(invalidJson);

      expect(result).toBeNull();
    });

    it('should return null for missing required fields', () => {
      const invalidData = JSON.stringify({
        version: '1.0',
        // missing exportedAt and sessions
      });

      const result = parseChatHistory(invalidData);

      expect(result).toBeNull();
    });

    it('should return null for invalid session format', () => {
      const invalidData = JSON.stringify({
        version: '1.0',
        exportedAt: new Date().toISOString(),
        sessions: [
          {
            // missing required fields
            id: 'session-1',
          },
        ],
      });

      const result = parseChatHistory(invalidData);

      expect(result).toBeNull();
    });
  });

  describe('readFileAsText', () => {
    it('should read file as text', async () => {
      const fileContent = 'test content';
      const file = new File([fileContent], 'test.txt', { type: 'text/plain' });

      const result = await readFileAsText(file);

      expect(result).toBe(fileContent);
    });

    it('should reject on read error', async () => {
      const file = new File(['test'], 'test.txt');
      
      // Mock FileReader to simulate error
      const originalFileReader = global.FileReader;
      global.FileReader = class {
        readAsText() {
          setTimeout(() => {
            if (this.onerror) {
              this.onerror(new Event('error'));
            }
          }, 0);
        }
      } as any;

      await expect(readFileAsText(file)).rejects.toThrow('Failed to read file');

      global.FileReader = originalFileReader;
    });
  });

  describe('getSessionStats', () => {
    it('should calculate session statistics', () => {
      const session: ChatSession = {
        id: 'session-1',
        name: 'Test Session',
        messages: [
          {
            id: 'msg-1',
            type: 'user',
            content: 'User message',
            timestamp: new Date(),
            isMarkdown: false,
          },
          {
            id: 'msg-2',
            type: 'ai',
            content: 'AI message',
            timestamp: new Date(),
            isMarkdown: true,
          },
          {
            id: 'msg-3',
            type: 'system',
            content: 'System message',
            timestamp: new Date(),
            isMarkdown: false,
          },
        ],
        recommendations: [
          {
            id: 'rec-1',
            title: 'Test',
            category: 'test',
            location: 'Test',
            description: 'Test',
            highlights: [],
            bestTimeToVisit: 'Test',
            estimatedBudget: 'Test',
            duration: 'Test',
            matchReason: 'Test',
            generatedAt: new Date().toISOString(),
          },
        ],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const stats = getSessionStats(session);

      expect(stats.messageCount).toBe(3);
      expect(stats.userMessages).toBe(1);
      expect(stats.aiMessages).toBe(1);
      expect(stats.recommendationCount).toBe(1);
      expect(stats.duration).toBeDefined();
    });
  });

  describe('formatFileSize', () => {
    it('should format bytes correctly', () => {
      expect(formatFileSize(0)).toBe('0 Bytes');
      expect(formatFileSize(1024)).toBe('1 KB');
      expect(formatFileSize(1024 * 1024)).toBe('1 MB');
      expect(formatFileSize(1536)).toBe('1.5 KB');
    });
  });

  describe('estimateExportSize', () => {
    it('should estimate export size', () => {
      const data: ChatHistoryExport = {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        sessions: [],
      };

      const size = estimateExportSize(data);

      expect(size).toBeGreaterThan(0);
      expect(typeof size).toBe('number');
    });
  });

  describe('filterSessionsByDateRange', () => {
    it('should filter sessions by date range', () => {
      const now = new Date();
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      const sessions: ChatSession[] = [
        {
          id: 'session-1',
          name: 'Recent Session',
          messages: [],
          recommendations: [],
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
        {
          id: 'session-2',
          name: 'Old Session',
          messages: [],
          recommendations: [],
          createdAt: lastWeek.toISOString(),
          updatedAt: lastWeek.toISOString(),
        },
      ];

      const filtered = filterSessionsByDateRange(sessions, yesterday, tomorrow);

      expect(filtered).toHaveLength(1);
      expect(filtered[0].id).toBe('session-1');
    });
  });

  describe('searchSessions', () => {
    it('should search sessions by name', () => {
      const sessions: ChatSession[] = [
        {
          id: 'session-1',
          name: 'Paris Trip',
          messages: [],
          recommendations: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'session-2',
          name: 'Tokyo Adventure',
          messages: [],
          recommendations: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];

      const results = searchSessions(sessions, 'paris');

      expect(results).toHaveLength(1);
      expect(results[0].id).toBe('session-1');
    });

    it('should search sessions by message content', () => {
      const sessions: ChatSession[] = [
        {
          id: 'session-1',
          name: 'Session 1',
          messages: [
            {
              id: 'msg-1',
              type: 'user',
              content: 'Looking for beaches in Thailand',
              timestamp: new Date(),
              isMarkdown: false,
            },
          ],
          recommendations: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'session-2',
          name: 'Session 2',
          messages: [
            {
              id: 'msg-2',
              type: 'user',
              content: 'Mountain hiking in Switzerland',
              timestamp: new Date(),
              isMarkdown: false,
            },
          ],
          recommendations: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];

      const results = searchSessions(sessions, 'beaches');

      expect(results).toHaveLength(1);
      expect(results[0].id).toBe('session-1');
    });

    it('should be case-insensitive', () => {
      const sessions: ChatSession[] = [
        {
          id: 'session-1',
          name: 'Paris Trip',
          messages: [],
          recommendations: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];

      const results = searchSessions(sessions, 'PARIS');

      expect(results).toHaveLength(1);
    });

    it('should return empty array when no matches', () => {
      const sessions: ChatSession[] = [
        {
          id: 'session-1',
          name: 'Paris Trip',
          messages: [],
          recommendations: [],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];

      const results = searchSessions(sessions, 'nonexistent');

      expect(results).toHaveLength(0);
    });
  });
});
