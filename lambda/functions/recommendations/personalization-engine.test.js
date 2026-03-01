/**
 * Tests for Personalization Engine
 */

const {
  personalizeRecommendations,
  calculatePersonalizationScore,
  calculateSimilarityBoost,
  calculateBudgetScore,
  calculateInterestScore,
  calculateSeasonalScore,
  calculateStyleScore,
  filterRecentlyVisited,
  extractBudgetFromString,
  getPersonalizationInsights,
} = require('./personalization-engine');

describe('Personalization Engine', () => {
  // Mock data
  const mockUserProfile = {
    userId: 'user-123',
    name: 'John Doe',
    preferences: {
      budget: 'moderate',
      travelStyle: 'explorer',
      interests: ['culture', 'food', 'hiking'],
    },
  };

  const mockTravelHistory = [
    {
      bookingId: 'booking-1',
      userId: 'user-123',
      type: 'package',
      status: 'confirmed',
      details: {
        destination: 'Paris, France',
        startDate: '2024-01-15',
        endDate: '2024-01-22',
        travelers: 2,
        totalCost: 2500,
      },
      createdAt: '2023-12-01',
    },
    {
      bookingId: 'booking-2',
      userId: 'user-123',
      type: 'hotel',
      status: 'confirmed',
      details: {
        destination: 'Rome, Italy',
        startDate: '2023-06-10',
        endDate: '2023-06-17',
        travelers: 2,
        totalCost: 2200,
      },
      createdAt: '2023-05-01',
    },
  ];

  const mockPreferenceAnalysis = {
    explicitPreferences: {
      budget: 'moderate',
      travelStyle: 'explorer',
      interests: ['culture', 'food', 'hiking'],
    },
    destinationPreferences: {
      visitedDestinations: ['Paris, France', 'Rome, Italy'],
      preferredRegions: [
        { region: 'France', visits: 1 },
        { region: 'Italy', visits: 1 },
      ],
      destinationTypes: [
        { type: 'cultural', frequency: 2 },
      ],
      repeatVisits: [],
    },
    travelStyleInsights: {
      style: 'explorer',
      patterns: {
        averageDuration: 7,
        averageTravelers: 2,
        bookingLeadTime: 45,
      },
    },
    budgetPatterns: {
      averageSpend: 2350,
      budgetRange: 'moderate',
      spendingTrend: 'stable',
    },
    seasonalPreferences: {
      preferredSeasons: [
        { season: 'summer', trips: 1 },
        { season: 'winter', trips: 1 },
      ],
      preferredMonths: [
        { month: 'January', trips: 1 },
        { month: 'June', trips: 1 },
      ],
    },
    activityInterests: {
      combinedInterests: ['culture', 'food', 'hiking'],
    },
  };

  const mockRecommendations = [
    {
      id: 'rec-1',
      title: 'Barcelona Adventure',
      category: 'destination',
      location: 'Barcelona, Spain',
      description: 'Explore the vibrant culture and stunning architecture of Barcelona',
      highlights: ['Sagrada Familia', 'Gothic Quarter', 'Beach'],
      bestTimeToVisit: 'Spring and Fall',
      estimatedBudget: '$2000-2800 per person',
      duration: '7-10 days',
      matchReason: 'Matches your love for culture and food',
    },
    {
      id: 'rec-2',
      title: 'Tokyo Experience',
      category: 'destination',
      location: 'Tokyo, Japan',
      description: 'Discover the perfect blend of tradition and modernity',
      highlights: ['Temples', 'Food scene', 'Technology'],
      bestTimeToVisit: 'Spring (Cherry Blossoms)',
      estimatedBudget: '$3500-4500 per person',
      duration: '10-14 days',
      matchReason: 'Great for food lovers and cultural exploration',
    },
    {
      id: 'rec-3',
      title: 'Paris Getaway',
      category: 'destination',
      location: 'Paris, France',
      description: 'Return to the City of Light for more adventures',
      highlights: ['Eiffel Tower', 'Louvre', 'Cuisine'],
      bestTimeToVisit: 'Spring and Summer',
      estimatedBudget: '$2200-3000 per person',
      duration: '5-7 days',
      matchReason: 'You loved it before',
    },
  ];

  describe('personalizeRecommendations', () => {
    test('should return empty array for empty recommendations', () => {
      const result = personalizeRecommendations([], mockUserProfile, mockTravelHistory, mockPreferenceAnalysis);
      expect(result).toEqual([]);
    });

    test('should add personalization scores to recommendations', () => {
      const result = personalizeRecommendations(
        mockRecommendations,
        mockUserProfile,
        mockTravelHistory,
        mockPreferenceAnalysis
      );

      expect(result.length).toBeGreaterThan(0);
      result.forEach(rec => {
        expect(rec).toHaveProperty('personalizationScore');
        expect(typeof rec.personalizationScore).toBe('number');
        expect(rec.personalizationScore).toBeGreaterThanOrEqual(0);
        expect(rec.personalizationScore).toBeLessThanOrEqual(100);
      });
    });

    test('should sort recommendations by personalization score', () => {
      const result = personalizeRecommendations(
        mockRecommendations,
        mockUserProfile,
        mockTravelHistory,
        mockPreferenceAnalysis
      );

      for (let i = 0; i < result.length - 1; i++) {
        expect(result[i].personalizationScore).toBeGreaterThanOrEqual(result[i + 1].personalizationScore);
      }
    });

    test('should filter out recently visited destinations', () => {
      const recentHistory = [
        {
          details: {
            destination: 'Paris, France',
            startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days ago
          },
        },
      ];

      const result = personalizeRecommendations(
        mockRecommendations,
        mockUserProfile,
        recentHistory,
        mockPreferenceAnalysis
      );

      const parisRec = result.find(rec => rec.location.includes('Paris'));
      expect(parisRec).toBeUndefined();
    });
  });

  describe('calculatePersonalizationScore', () => {
    test('should return a score between 0 and 100', () => {
      const score = calculatePersonalizationScore(
        mockRecommendations[0],
        mockUserProfile,
        mockTravelHistory,
        mockPreferenceAnalysis
      );

      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    });

    test('should give higher scores to recommendations matching user preferences', () => {
      const culturalRec = {
        ...mockRecommendations[0],
        description: 'Explore museums, historic sites, and cultural landmarks',
        highlights: ['Museums', 'Historic sites', 'Cultural tours'],
      };

      const beachRec = {
        ...mockRecommendations[0],
        description: 'Relax on pristine beaches',
        highlights: ['Beach', 'Swimming', 'Sunbathing'],
      };

      const culturalScore = calculatePersonalizationScore(
        culturalRec,
        mockUserProfile,
        mockTravelHistory,
        mockPreferenceAnalysis
      );

      const beachScore = calculatePersonalizationScore(
        beachRec,
        mockUserProfile,
        mockTravelHistory,
        mockPreferenceAnalysis
      );

      expect(culturalScore).toBeGreaterThan(beachScore);
    });
  });

  describe('calculateSimilarityBoost', () => {
    test('should return 0 for empty travel history', () => {
      const boost = calculateSimilarityBoost(mockRecommendations[0], [], mockPreferenceAnalysis);
      expect(boost).toBe(0);
    });

    test('should boost recommendations in preferred regions', () => {
      const spainRec = {
        location: 'Barcelona, Spain',
        category: 'destination',
        description: 'Beautiful city',
      };

      const analysisWithSpain = {
        ...mockPreferenceAnalysis,
        destinationPreferences: {
          ...mockPreferenceAnalysis.destinationPreferences,
          preferredRegions: [{ region: 'Spain', visits: 2 }],
        },
      };

      const boost = calculateSimilarityBoost(spainRec, mockTravelHistory, analysisWithSpain);
      expect(boost).toBe(15);
    });

    test('should boost recommendations matching destination types', () => {
      const culturalRec = {
        location: 'Athens, Greece',
        category: 'destination',
        description: 'Ancient cultural heritage and historic sites',
      };

      const boost = calculateSimilarityBoost(culturalRec, mockTravelHistory, mockPreferenceAnalysis);
      expect(boost).toBeGreaterThan(0);
    });
  });

  describe('calculateBudgetScore', () => {
    test('should return 0 when no budget data available', () => {
      const emptyAnalysis = {
        budgetPatterns: {
          averageSpend: 0,
        },
      };

      const score = calculateBudgetScore(mockRecommendations[0], emptyAnalysis);
      expect(score).toBe(0);
    });

    test('should give high score for budget match', () => {
      const rec = {
        estimatedBudget: '$2300-2400 per person',
      };

      const score = calculateBudgetScore(rec, mockPreferenceAnalysis);
      expect(score).toBe(10); // Within 20% of average
    });

    test('should penalize recommendations far outside budget', () => {
      const expensiveRec = {
        estimatedBudget: '$10000-15000 per person',
      };

      const score = calculateBudgetScore(expensiveRec, mockPreferenceAnalysis);
      expect(score).toBeLessThan(0);
    });
  });

  describe('calculateInterestScore', () => {
    test('should return 0 when no interests specified', () => {
      const emptyProfile = {
        preferences: {},
      };

      const emptyAnalysis = {
        activityInterests: {
          combinedInterests: [],
        },
      };

      const score = calculateInterestScore(mockRecommendations[0], emptyProfile, emptyAnalysis);
      expect(score).toBe(0);
    });

    test('should give high score for strong interest match', () => {
      const culturalRec = {
        title: 'Cultural Tour',
        description: 'Explore culture, food, and hiking trails',
        highlights: ['Cultural sites', 'Food tours', 'Hiking'],
      };

      const score = calculateInterestScore(culturalRec, mockUserProfile, mockPreferenceAnalysis);
      expect(score).toBeGreaterThan(10);
    });

    test('should give low score for poor interest match', () => {
      const beachRec = {
        title: 'Beach Resort',
        description: 'Relax on the beach',
        highlights: ['Beach', 'Pool', 'Spa'],
      };

      const score = calculateInterestScore(beachRec, mockUserProfile, mockPreferenceAnalysis);
      expect(score).toBeLessThanOrEqual(5);
    });
  });

  describe('calculateSeasonalScore', () => {
    test('should return 0 when no seasonal preferences', () => {
      const emptyAnalysis = {
        seasonalPreferences: {
          preferredSeasons: [],
        },
      };

      const score = calculateSeasonalScore(mockRecommendations[0], emptyAnalysis);
      expect(score).toBe(0);
    });

    test('should give score for matching season', () => {
      const summerRec = {
        bestTimeToVisit: 'Summer months (June-August)',
      };

      const score = calculateSeasonalScore(summerRec, mockPreferenceAnalysis);
      expect(score).toBe(10);
    });

    test('should give 0 for non-matching season', () => {
      const autumnRec = {
        bestTimeToVisit: 'Autumn (September-November)',
      };

      const score = calculateSeasonalScore(autumnRec, mockPreferenceAnalysis);
      expect(score).toBe(0);
    });
  });

  describe('calculateStyleScore', () => {
    test('should return 0 when no style data', () => {
      const emptyAnalysis = {
        travelStyleInsights: {},
      };

      const score = calculateStyleScore(mockRecommendations[0], emptyAnalysis);
      expect(score).toBe(0);
    });

    test('should give score for explorer style match', () => {
      const explorerRec = {
        title: 'Adventure Expedition',
        description: 'Explore remote areas and discover unique experiences',
        duration: '10-14 days',
      };

      const score = calculateStyleScore(explorerRec, mockPreferenceAnalysis);
      expect(score).toBeGreaterThan(0);
    });
  });

  describe('filterRecentlyVisited', () => {
    test('should return all recommendations when no travel history', () => {
      const result = filterRecentlyVisited(mockRecommendations, []);
      expect(result.length).toBe(mockRecommendations.length);
    });

    test('should filter out recently visited destinations', () => {
      const recentHistory = [
        {
          details: {
            destination: 'Paris, France',
            startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          },
        },
      ];

      const result = filterRecentlyVisited(mockRecommendations, recentHistory);
      const parisRec = result.find(rec => rec.location.includes('Paris'));
      expect(parisRec).toBeUndefined();
    });

    test('should keep destinations visited more than 6 months ago', () => {
      const oldHistory = [
        {
          details: {
            destination: 'Paris, France',
            startDate: new Date(Date.now() - 200 * 24 * 60 * 60 * 1000).toISOString(),
          },
        },
      ];

      const result = filterRecentlyVisited(mockRecommendations, oldHistory);
      const parisRec = result.find(rec => rec.location.includes('Paris'));
      expect(parisRec).toBeDefined();
    });
  });

  describe('extractBudgetFromString', () => {
    test('should extract single number', () => {
      expect(extractBudgetFromString('$2500 per person')).toBe(2500);
    });

    test('should extract average from range', () => {
      expect(extractBudgetFromString('$2000-3000 per person')).toBe(2500);
    });

    test('should return null for no numbers', () => {
      expect(extractBudgetFromString('Contact for pricing')).toBeNull();
    });

    test('should handle various formats', () => {
      expect(extractBudgetFromString('1500-2500')).toBe(2000);
      expect(extractBudgetFromString('$1,500-$2,500')).toBe(2000);
      expect(extractBudgetFromString('Around 3000')).toBe(3000);
    });
  });

  describe('getPersonalizationInsights', () => {
    test('should return detailed scoring breakdown', () => {
      const recWithScore = {
        ...mockRecommendations[0],
        personalizationScore: 75,
      };

      const insights = getPersonalizationInsights(
        recWithScore,
        mockUserProfile,
        mockTravelHistory,
        mockPreferenceAnalysis
      );

      expect(insights).toHaveProperty('recommendationId');
      expect(insights).toHaveProperty('title');
      expect(insights).toHaveProperty('totalScore');
      expect(insights).toHaveProperty('breakdown');
      expect(insights.breakdown).toHaveProperty('similarityBoost');
      expect(insights.breakdown).toHaveProperty('budgetScore');
      expect(insights.breakdown).toHaveProperty('interestScore');
      expect(insights.breakdown).toHaveProperty('seasonalScore');
      expect(insights.breakdown).toHaveProperty('styleScore');
    });
  });

  describe('Edge Cases', () => {
    test('should handle null/undefined inputs gracefully', () => {
      expect(personalizeRecommendations(null, mockUserProfile, mockTravelHistory, mockPreferenceAnalysis)).toEqual([]);
      expect(filterRecentlyVisited(mockRecommendations, null)).toEqual(mockRecommendations);
    });

    test('should handle recommendations with missing fields', () => {
      const incompleteRec = {
        id: 'rec-incomplete',
        title: 'Incomplete Recommendation',
      };

      const score = calculatePersonalizationScore(
        incompleteRec,
        mockUserProfile,
        mockTravelHistory,
        mockPreferenceAnalysis
      );

      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    });

    test('should handle empty preference analysis', () => {
      const emptyAnalysis = {
        explicitPreferences: {},
        destinationPreferences: { visitedDestinations: [], preferredRegions: [], destinationTypes: [], repeatVisits: [] },
        travelStyleInsights: { style: 'unknown', patterns: {} },
        budgetPatterns: { averageSpend: 0 },
        seasonalPreferences: { preferredSeasons: [] },
        activityInterests: { combinedInterests: [] },
      };

      const result = personalizeRecommendations(
        mockRecommendations,
        mockUserProfile,
        mockTravelHistory,
        emptyAnalysis
      );

      expect(result.length).toBeGreaterThan(0);
    });
  });
});
