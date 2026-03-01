import type { ChatHistoryExport, ChatSession } from '../store/chatStore';

/**
 * Download chat history as JSON file
 */
export function downloadChatHistory(data: ChatHistoryExport, filename?: string): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || `chat-history-${new Date().toISOString().split('T')[0]}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  URL.revokeObjectURL(url);
}

/**
 * Parse and validate imported chat history
 */
export function parseChatHistory(jsonString: string): ChatHistoryExport | null {
  try {
    const data = JSON.parse(jsonString);
    
    // Validate structure
    if (!data.version || !data.exportedAt || !Array.isArray(data.sessions)) {
      console.error('Invalid chat history format');
      return null;
    }
    
    // Validate sessions
    for (const session of data.sessions) {
      if (!session.id || !session.name || !Array.isArray(session.messages)) {
        console.error('Invalid session format');
        return null;
      }
    }
    
    return data;
  } catch (error) {
    console.error('Failed to parse chat history:', error);
    return null;
  }
}

/**
 * Read file as text
 */
export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        resolve(e.target.result as string);
      } else {
        reject(new Error('Failed to read file'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

/**
 * Format session statistics
 */
export function getSessionStats(session: ChatSession) {
  const messageCount = session.messages.length;
  const userMessages = session.messages.filter(m => m.type === 'user').length;
  const aiMessages = session.messages.filter(m => m.type === 'ai').length;
  const recommendationCount = session.recommendations.length;
  
  return {
    messageCount,
    userMessages,
    aiMessages,
    recommendationCount,
    duration: calculateSessionDuration(session),
  };
}

/**
 * Calculate session duration
 */
function calculateSessionDuration(session: ChatSession): string {
  const start = new Date(session.createdAt);
  const end = new Date(session.updatedAt);
  const diffMs = end.getTime() - start.getTime();
  
  const minutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m`;
  return 'Just now';
}

/**
 * Format file size
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Estimate export size
 */
export function estimateExportSize(data: ChatHistoryExport): number {
  return new Blob([JSON.stringify(data)]).size;
}

/**
 * Filter sessions by date range
 */
export function filterSessionsByDateRange(
  sessions: ChatSession[],
  startDate: Date,
  endDate: Date
): ChatSession[] {
  return sessions.filter(session => {
    const sessionDate = new Date(session.createdAt);
    return sessionDate >= startDate && sessionDate <= endDate;
  });
}

/**
 * Search sessions by content
 */
export function searchSessions(sessions: ChatSession[], query: string): ChatSession[] {
  const lowerQuery = query.toLowerCase();
  
  return sessions.filter(session => {
    // Search in session name
    if (session.name.toLowerCase().includes(lowerQuery)) {
      return true;
    }
    
    // Search in messages
    return session.messages.some(msg =>
      msg.content.toLowerCase().includes(lowerQuery)
    );
  });
}
