/**
 * Unit tests for prompt-templates.js
 */

const {
  TEMPLATE_TYPES,
  getPromptTemplate,
  buildDestinationPrompt,
  buildActivityPrompt,
  buildHotelPrompt,
  buildItineraryPrompt,
  buildGeneralPrompt,
  formatTravelHistory,
  validateContext,
} = require('./prompt-templates');

describe('Prompt Templates', () => {
  // Sample context for testing
  const mockContext = {
    user: {
      name: 'John Doe',
      preferences: {
        budget: 'moderate',
        travelStyle: 'adventure',
        interests: ['hiking', 'photography', 'local cuisine'],
      },
    },
    travelHistory: [
      {
        destination: 'Tokyo, Japan',
        type: 'package',
        startDate: '2023-05-15',
        status: 'confirmed',
      },
      {
        destination: 'Paris, France',
        type: 'hotel',
        startDate: '2023-08-20',
        status: 'completed',
      },
    ],
    additionalContext: 'Looking for off-the-beaten-path experiences',
  };

  describe('validateContext', () => {
    test('should validate a valid context', () => {
      const result = validateContext(mockContext);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test('should reject null context', () => {
      const result = validateContext(null);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Context is required');
    });

    test('should reject context without user', () => {
      const result = validateContext({ travelHistory: [] });
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Context must include user object');
    });

    test('should reject context without user name', () => {
      const result = validateContext({
        user: { preferences: {} },
        travelHistory: [],
      });
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('User name is required');
    });

    test('should reject context without user preferences', () => {
      const result = validateContext({
        user: { name: 'Test' },
        travelHistory: [],
      });
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('User preferences are required');
    });

    test('should reject context with non-array travel history', () => {
      const result = validateContext({
        user: { name: 'Test', preferences: {} },
        travelHistory: 'not an array',
      });
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Travel history must be an array (can be empty)');
    });

    test('should accept context with empty travel history', () => {
      const result = validateContext({
        user: { name: 'Test', preferences: {} },
        travelHistory: [],
      });
      expect(result.isValid).toBe(true);
    });
  });

  describe('formatTravelHistory', () => {
    test('should format travel history with multiple trips', () => {
      const formatted = formatTravelHistory(mockContext.travelHistory);
      expect(formatted).toContain('TRAVEL HISTORY (2 past trips)');
      expect(formatted).toContain('Tokyo, Japan');
      expect(formatted).toContain('Paris, France');
      expect(formatted).toContain('2023-05-15');
      expect(formatted).toContain('[confirmed]');
    });

    test('should handle empty travel history', () => {
      const formatted = formatTravelHistory([]);
      expect(formatted).toContain('No previous trips recorded');
      expect(formatted).toContain('new traveler');
    });

    test('should handle null travel history', () => {
      const formatted = formatTravelHistory(null);
      expect(formatted).toContain('No previous trips recorded');
    });

    test('should handle trips without all fields', () => {
      const partialHistory = [
        { destination: 'Rome, Italy' },
        { destination: 'Barcelona, Spain', type: 'flight' },
      ];
      const formatted = formatTravelHistory(partialHistory);
      expect(formatted).toContain('Rome, Italy');
      expect(formatted).toContain('Barcelona, Spain');
    });
  });

  describe('buildDestinationPrompt', () => {
    test('should build a valid destination prompt', () => {
      const prompt = buildDestinationPrompt(mockContext, 5);
      
      expect(prompt).toContain('destination recommendations');
      expect(prompt).toContain('John Doe');
      expect(prompt).toContain('moderate');
      expect(prompt).toContain('adventure');
      expect(prompt).toContain('hiking, photography, local cuisine');
      expect(prompt).toContain('Tokyo, Japan');
      expect(prompt).toContain('off-the-beaten-path');
      expect(prompt).toContain('"category": "destination"');
      expect(prompt).toContain('valid JSON');
    });

    test('should handle context without additional context', () => {
      const contextWithoutAdditional = { ...mockContext, additionalContext: null };
      const prompt = buildDestinationPrompt(contextWithoutAdditional, 3);
      
      expect(prompt).toContain('destination recommendations');
      expect(prompt).not.toContain('ADDITIONAL CONTEXT');
    });

    test('should respect the limit parameter', () => {
      const prompt = buildDestinationPrompt(mockContext, 10);
      expect(prompt).toContain('Generate 10');
      expect(prompt).toContain('all 10 recommendations');
    });
  });

  describe('buildActivityPrompt', () => {
    test('should build a valid activity prompt', () => {
      const prompt = buildActivityPrompt(mockContext, 5);
      
      expect(prompt).toContain('activity recommendations');
      expect(prompt).toContain('John Doe');
      expect(prompt).toContain('"category": "activity"');
      expect(prompt).toContain('various popular destinations');
    });

    test('should include destination when provided', () => {
      const prompt = buildActivityPrompt(mockContext, 5, 'Bali, Indonesia');
      
      expect(prompt).toContain('FOCUS DESTINATION: Bali, Indonesia');
      expect(prompt).toContain('specifically available in or near Bali, Indonesia');
    });

    test('should handle null destination', () => {
      const prompt = buildActivityPrompt(mockContext, 5, null);
      expect(prompt).toContain('various popular destinations');
      expect(prompt).not.toContain('FOCUS DESTINATION');
    });
  });

  describe('buildHotelPrompt', () => {
    test('should build a valid hotel prompt', () => {
      const prompt = buildHotelPrompt(mockContext, 5);
      
      expect(prompt).toContain('accommodation recommendations');
      expect(prompt).toContain('hotel recommendations');
      expect(prompt).toContain('"category": "hotel"');
      expect(prompt).toContain('Nightly rate range');
    });

    test('should include destination when provided', () => {
      const prompt = buildHotelPrompt(mockContext, 3, 'London, UK');
      
      expect(prompt).toContain('FOCUS DESTINATION: London, UK');
      expect(prompt).toContain('specifically in London, UK');
    });

    test('should mention travel style considerations', () => {
      const prompt = buildHotelPrompt(mockContext, 5);
      expect(prompt).toContain('travel style');
      expect(prompt).toContain('boutique to luxury');
    });
  });

  describe('buildItineraryPrompt', () => {
    test('should build a valid itinerary prompt', () => {
      const prompt = buildItineraryPrompt(mockContext, 'Iceland', 7);
      
      expect(prompt).toContain('7-day itinerary');
      expect(prompt).toContain('Iceland');
      expect(prompt).toContain('"category": "itinerary"');
      expect(prompt).toContain('dailyPlan');
      expect(prompt).toContain('Morning');
      expect(prompt).toContain('Afternoon');
      expect(prompt).toContain('Evening');
    });

    test('should handle different day counts', () => {
      const prompt = buildItineraryPrompt(mockContext, 'New Zealand', 14);
      
      expect(prompt).toContain('14-day');
      expect(prompt).toContain('all 14 days');
    });

    test('should include meal and accommodation sections', () => {
      const prompt = buildItineraryPrompt(mockContext, 'Thailand', 10);
      
      expect(prompt).toContain('meals');
      expect(prompt).toContain('breakfast');
      expect(prompt).toContain('lunch');
      expect(prompt).toContain('dinner');
      expect(prompt).toContain('accommodation');
    });

    test('should use default days when not specified', () => {
      const prompt = buildItineraryPrompt(mockContext, 'Portugal');
      expect(prompt).toContain('7-day');
    });
  });

  describe('buildGeneralPrompt', () => {
    test('should build a valid general prompt', () => {
      const prompt = buildGeneralPrompt(mockContext, 5);
      
      expect(prompt).toContain('travel recommendations');
      expect(prompt).toContain('John Doe');
      expect(prompt).toContain('diverse mix');
    });

    test('should include category when provided', () => {
      const prompt = buildGeneralPrompt(mockContext, 5, 'adventure');
      
      expect(prompt).toContain('FOCUS CATEGORY: adventure');
      expect(prompt).toContain('Prioritize adventure recommendations');
    });

    test('should handle null category', () => {
      const prompt = buildGeneralPrompt(mockContext, 5, null);
      expect(prompt).toContain('diverse mix of destinations, activities, and experiences');
      expect(prompt).not.toContain('FOCUS CATEGORY');
    });
  });

  describe('getPromptTemplate', () => {
    test('should return destination prompt for destination category', () => {
      const prompt = getPromptTemplate('destination', mockContext, 5);
      expect(prompt).toContain('destination recommendations');
      expect(prompt).toContain('"category": "destination"');
    });

    test('should return activity prompt for activity category', () => {
      const prompt = getPromptTemplate('activity', mockContext, 5);
      expect(prompt).toContain('activity recommendations');
      expect(prompt).toContain('"category": "activity"');
    });

    test('should return hotel prompt for hotel category', () => {
      const prompt = getPromptTemplate('hotel', mockContext, 5);
      expect(prompt).toContain('hotel recommendations');
      expect(prompt).toContain('"category": "hotel"');
    });

    test('should return itinerary prompt for itinerary category', () => {
      const prompt = getPromptTemplate('itinerary', mockContext, 1, {
        destination: 'Greece',
        days: 10,
      });
      expect(prompt).toContain('10-day itinerary');
      expect(prompt).toContain('Greece');
    });

    test('should return general prompt for unknown category', () => {
      const prompt = getPromptTemplate('unknown', mockContext, 5);
      expect(prompt).toContain('travel recommendations');
      expect(prompt).toContain('diverse mix');
    });

    test('should return general prompt when category is null', () => {
      const prompt = getPromptTemplate(null, mockContext, 5);
      expect(prompt).toContain('travel recommendations');
    });

    test('should handle case-insensitive category names', () => {
      const prompt1 = getPromptTemplate('DESTINATION', mockContext, 5);
      const prompt2 = getPromptTemplate('Destination', mockContext, 5);
      const prompt3 = getPromptTemplate('destination', mockContext, 5);
      
      expect(prompt1).toContain('destination recommendations');
      expect(prompt2).toContain('destination recommendations');
      expect(prompt3).toContain('destination recommendations');
    });

    test('should pass options to itinerary template', () => {
      const prompt = getPromptTemplate('itinerary', mockContext, 1, {
        destination: 'Japan',
        days: 14,
      });
      expect(prompt).toContain('14-day');
      expect(prompt).toContain('Japan');
    });

    test('should pass destination option to activity template', () => {
      const prompt = getPromptTemplate('activity', mockContext, 5, {
        destination: 'Costa Rica',
      });
      expect(prompt).toContain('Costa Rica');
    });
  });

  describe('TEMPLATE_TYPES constant', () => {
    test('should export all template types', () => {
      expect(TEMPLATE_TYPES).toHaveProperty('DESTINATION');
      expect(TEMPLATE_TYPES).toHaveProperty('ACTIVITY');
      expect(TEMPLATE_TYPES).toHaveProperty('HOTEL');
      expect(TEMPLATE_TYPES).toHaveProperty('ITINERARY');
      expect(TEMPLATE_TYPES).toHaveProperty('GENERAL');
    });

    test('should have correct values', () => {
      expect(TEMPLATE_TYPES.DESTINATION).toBe('destination');
      expect(TEMPLATE_TYPES.ACTIVITY).toBe('activity');
      expect(TEMPLATE_TYPES.HOTEL).toBe('hotel');
      expect(TEMPLATE_TYPES.ITINERARY).toBe('itinerary');
      expect(TEMPLATE_TYPES.GENERAL).toBe('general');
    });
  });

  describe('Prompt structure validation', () => {
    test('all prompts should request JSON output', () => {
      const prompts = [
        buildDestinationPrompt(mockContext, 5),
        buildActivityPrompt(mockContext, 5),
        buildHotelPrompt(mockContext, 5),
        buildItineraryPrompt(mockContext, 'Test', 7),
        buildGeneralPrompt(mockContext, 5),
      ];

      prompts.forEach(prompt => {
        expect(prompt).toContain('JSON');
        expect(prompt).toContain('recommendations');
      });
    });

    test('all prompts should include user preferences', () => {
      const prompts = [
        buildDestinationPrompt(mockContext, 5),
        buildActivityPrompt(mockContext, 5),
        buildHotelPrompt(mockContext, 5),
        buildItineraryPrompt(mockContext, 'Test', 7),
        buildGeneralPrompt(mockContext, 5),
      ];

      prompts.forEach(prompt => {
        expect(prompt).toContain('USER PROFILE');
        expect(prompt).toContain('Budget');
        expect(prompt).toContain('Travel Style');
        expect(prompt).toContain('Interests');
      });
    });

    test('all prompts should include travel history', () => {
      const prompts = [
        buildDestinationPrompt(mockContext, 5),
        buildActivityPrompt(mockContext, 5),
        buildHotelPrompt(mockContext, 5),
        buildItineraryPrompt(mockContext, 'Test', 7),
        buildGeneralPrompt(mockContext, 5),
      ];

      prompts.forEach(prompt => {
        expect(prompt).toContain('TRAVEL HISTORY');
      });
    });
  });
});
