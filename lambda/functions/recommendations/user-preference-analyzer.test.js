/**
 * Unit tests for User Preference Analyzer
 */

const {
  analyzeUserPreferences,
  extractExplicitPreferences,
  analyzeDestinationPreferences,
  analyzeTravelStyle,
  analyzeBudgetPatterns,
  analyzeSeasonalPreferences,
  analyzeActivityInterests,
  calculateConfidenceScore,
  generatePreferenceSummary,
} = require('./user-preference-analyzer');

describe('User Preference Analyzer', () => {
  describe('analyzeUserPreferences', () => {
    it('should analyze preferences with complete data', () => {
      const userProfile = {
        userId: 'user-123',
        name: 'John Doe',
        preferences: {
          budget: 'moderate',
          travelStyle: 'adventure',
          interests: ['hiking', 'culture'],
        },
      };

      const travelHistory = [
        {
          bookingId: 'booking-1',
          type: 'package',
          details: {
            destination: 'Paris, France',
            startDate: '2024-01-15',
            endDate: '2024-01-22',
            travelers: 2,
            totalCost: 2500,
          },
          createdAt: '2023-12-01',
        },
      ];

      const analysis = analyzeUserPreferences(userProfile, travelHistory);

      expect(analysis).toHaveProperty('explicitPreferences');
      expect(analysis).toHaveProperty('destinationPreferences');
      expect(analysis).toHaveProperty('travelStyleInsights');
      expect(analysis).toHaveProperty('budgetPatterns');
      expect(analysis).toHaveProperty('seasonalPreferences');
      expect(analysis).toHaveProperty('activityInterests');
      expect(analysis).toHaveProperty('analysisMetadata');
      
      expect(analysis.analysisMetadata.totalTrips).toBe(1);
      expect(analysis.analysisMetadata.hasHistory).toBe(true);
      expect(analysis.analysisMetadata.confidenceScore).toBeGreaterThan(0);
    });

    it('should handle user with no travel history', () => {
      const userProfile = {
        userId: 'user-456',
        preferences: {
          budget: 'luxury',
        },
      };

      const analysis = analyzeUserPreferences(userProfile, []);

      expect(analysis.analysisMetadata.totalTrips).toBe(0);
      expect(analysis.analysisMetadata.hasHistory).toBe(false);
      expect(analysis.destinationPreferences.visitedDestinations).toEqual([]);
      expect(analysis.travelStyleInsights.style).toBe('unknown');
    });
  });

  describe('extractExplicitPreferences', () => {
    it('should extract all explicit preferences', () => {
      const userProfile = {
        preferences: {
          budget: 'luxury',
          travelStyle: 'relaxation',
          interests: ['beach', 'spa'],
          preferredRegions: ['Europe', 'Asia'],
          travelPace: 'slow',
          accommodationType: 'resort',
        },
      };

      const prefs = extractExplicitPreferences(userProfile);

      expect(prefs.budget).toBe('luxury');
      expect(prefs.travelStyle).toBe('relaxation');
      expect(prefs.interests).toEqual(['beach', 'spa']);
      expect(prefs.preferredRegions).toEqual(['Europe', 'Asia']);
      expect(prefs.travelPace).toBe('slow');
      expect(prefs.accommodationType).toBe('resort');
    });

    it('should use defaults for missing preferences', () => {
      const userProfile = { preferences: {} };

      const prefs = extractExplicitPreferences(userProfile);

      expect(prefs.budget).toBe('moderate');
      expect(prefs.travelStyle).toBe('balanced');
      expect(prefs.interests).toEqual([]);
      expect(prefs.preferredRegions).toEqual([]);
    });

    it('should handle missing preferences object', () => {
      const userProfile = {};

      const prefs = extractExplicitPreferences(userProfile);

      expect(prefs.budget).toBe('moderate');
      expect(prefs.travelStyle).toBe('balanced');
    });
  });

  describe('analyzeDestinationPreferences', () => {
    it('should analyze destination patterns', () => {
      const travelHistory = [
        { details: { destination: 'Paris, France' } },
        { details: { destination: 'Rome, Italy' } },
        { details: { destination: 'Paris, France' } },
        { details: { destination: 'Barcelona, Spain' } },
      ];

      const analysis = analyzeDestinationPreferences(travelHistory);

      expect(analysis.visitedDestinations).toContain('Paris, France');
      expect(analysis.visitedDestinations).toContain('Rome, Italy');
      expect(analysis.repeatVisits).toHaveLength(1);
      expect(analysis.repeatVisits[0].destination).toBe('Paris, France');
      expect(analysis.repeatVisits[0].visits).toBe(2);
      expect(analysis.preferredRegions.length).toBeGreaterThan(0);
    });

    it('should identify preferred regions', () => {
      const travelHistory = [
        { details: { destination: 'Paris, France' } },
        { details: { destination: 'Rome, Italy' } },
        { details: { destination: 'Nice, France' } },
      ];

      const analysis = analyzeDestinationPreferences(travelHistory);

      expect(analysis.preferredRegions[0].region).toBe('France');
      expect(analysis.preferredRegions[0].visits).toBe(2);
    });

    it('should categorize destination types', () => {
      const travelHistory = [
        { details: { destination: 'New York City, USA' } },
        { details: { destination: 'Bali Beach, Indonesia' } },
        { details: { destination: 'Swiss Alps, Switzerland' } },
      ];

      const analysis = analyzeDestinationPreferences(travelHistory);

      expect(analysis.destinationTypes.length).toBeGreaterThan(0);
      expect(analysis.destinationTypes.some(dt => dt.type === 'urban')).toBe(true);
    });

    it('should handle empty travel history', () => {
      const analysis = analyzeDestinationPreferences([]);

      expect(analysis.visitedDestinations).toEqual([]);
      expect(analysis.preferredRegions).toEqual([]);
      expect(analysis.repeatVisits).toEqual([]);
    });

    it('should handle bookings without destination', () => {
      const travelHistory = [
        { details: {} },
        { details: { destination: 'Paris, France' } },
      ];

      const analysis = analyzeDestinationPreferences(travelHistory);

      expect(analysis.visitedDestinations).toEqual(['Paris, France']);
    });
  });

  describe('analyzeTravelStyle', () => {
    it('should analyze travel patterns', () => {
      const travelHistory = [
        {
          details: {
            startDate: '2024-01-01',
            endDate: '2024-01-08',
            travelers: 2,
          },
          createdAt: '2023-11-01',
        },
        {
          details: {
            startDate: '2024-06-01',
            endDate: '2024-06-05',
            travelers: 2,
          },
          createdAt: '2024-05-01',
        },
      ];

      const analysis = analyzeTravelStyle(travelHistory);

      expect(analysis.style).toBeDefined();
      expect(analysis.patterns.averageDuration).toBeGreaterThan(0);
      expect(analysis.patterns.averageTravelers).toBe(2);
      expect(analysis.insights.length).toBeGreaterThan(0);
    });

    it('should identify spontaneous travelers', () => {
      const travelHistory = [
        {
          details: {
            startDate: '2024-01-15',
            endDate: '2024-01-18',
            travelers: 1,
          },
          createdAt: '2024-01-10', // 5 days lead time
        },
      ];

      const analysis = analyzeTravelStyle(travelHistory);

      expect(analysis.style).toBe('spontaneous');
    });

    it('should identify explorer travelers', () => {
      const travelHistory = [
        {
          details: {
            startDate: '2024-06-01',
            endDate: '2024-06-15',
            travelers: 2,
          },
          createdAt: '2024-01-01', // 150+ days lead time
        },
      ];

      const analysis = analyzeTravelStyle(travelHistory);

      expect(analysis.style).toBe('explorer');
    });

    it('should identify social travelers', () => {
      const travelHistory = [
        {
          details: {
            startDate: '2024-01-01',
            endDate: '2024-01-07',
            travelers: 5,
          },
          createdAt: '2023-12-01',
        },
      ];

      const analysis = analyzeTravelStyle(travelHistory);

      expect(analysis.style).toBe('social');
    });

    it('should handle empty travel history', () => {
      const analysis = analyzeTravelStyle([]);

      expect(analysis.style).toBe('unknown');
      expect(analysis.patterns).toEqual([]);
      expect(analysis.insights).toEqual([]);
    });
  });

  describe('analyzeBudgetPatterns', () => {
    it('should analyze budget patterns', () => {
      const travelHistory = [
        { details: { totalCost: 1500 } },
        { details: { totalCost: 2000 } },
        { details: { totalCost: 2500 } },
      ];

      const analysis = analyzeBudgetPatterns(travelHistory);

      expect(analysis.averageSpend).toBe(2000);
      expect(analysis.budgetRange).toBe('moderate');
      expect(analysis.insights.length).toBeGreaterThan(0);
    });

    it('should identify budget travelers', () => {
      const travelHistory = [
        { details: { totalCost: 500 } },
        { details: { totalCost: 700 } },
      ];

      const analysis = analyzeBudgetPatterns(travelHistory);

      expect(analysis.budgetRange).toBe('budget');
    });

    it('should identify luxury travelers', () => {
      const travelHistory = [
        { details: { totalCost: 4000 } },
        { details: { totalCost: 5000 } },
      ];

      const analysis = analyzeBudgetPatterns(travelHistory);

      expect(analysis.budgetRange).toBe('luxury');
    });

    it('should detect increasing spending trend', () => {
      const travelHistory = [
        { details: { totalCost: 1000 } },
        { details: { totalCost: 1200 } },
        { details: { totalCost: 1500 } },
        { details: { totalCost: 2000 } },
      ];

      const analysis = analyzeBudgetPatterns(travelHistory);

      expect(analysis.spendingTrend).toBe('increasing');
    });

    it('should detect decreasing spending trend', () => {
      const travelHistory = [
        { details: { totalCost: 3000 } },
        { details: { totalCost: 2500 } },
        { details: { totalCost: 2000 } },
        { details: { totalCost: 1500 } },
      ];

      const analysis = analyzeBudgetPatterns(travelHistory);

      expect(analysis.spendingTrend).toBe('decreasing');
    });

    it('should handle empty travel history', () => {
      const analysis = analyzeBudgetPatterns([]);

      expect(analysis.averageSpend).toBe(0);
      expect(analysis.budgetRange).toBe('unknown');
    });

    it('should handle bookings without cost data', () => {
      const travelHistory = [
        { details: {} },
        { details: { totalCost: 2000 } },
      ];

      const analysis = analyzeBudgetPatterns(travelHistory);

      expect(analysis.averageSpend).toBe(2000);
    });
  });

  describe('analyzeSeasonalPreferences', () => {
    it('should identify seasonal preferences', () => {
      const travelHistory = [
        { details: { startDate: '2024-06-15' } }, // Summer
        { details: { startDate: '2024-07-20' } }, // Summer
        { details: { startDate: '2024-12-10' } }, // Winter
      ];

      const analysis = analyzeSeasonalPreferences(travelHistory);

      expect(analysis.preferredSeasons.length).toBeGreaterThan(0);
      expect(analysis.preferredSeasons[0].season).toBe('summer');
      expect(analysis.preferredSeasons[0].trips).toBe(2);
    });

    it('should identify preferred months', () => {
      const travelHistory = [
        { details: { startDate: '2024-06-15' } },
        { details: { startDate: '2023-06-20' } },
        { details: { startDate: '2024-07-10' } },
      ];

      const analysis = analyzeSeasonalPreferences(travelHistory);

      expect(analysis.preferredMonths.length).toBeGreaterThan(0);
      expect(analysis.preferredMonths[0].month).toBe('June');
      expect(analysis.preferredMonths[0].trips).toBe(2);
    });

    it('should categorize winter months correctly', () => {
      const travelHistory = [
        { details: { startDate: '2024-12-15' } },
        { details: { startDate: '2024-01-10' } },
        { details: { startDate: '2024-02-05' } },
      ];

      const analysis = analyzeSeasonalPreferences(travelHistory);

      expect(analysis.preferredSeasons[0].season).toBe('winter');
    });

    it('should handle empty travel history', () => {
      const analysis = analyzeSeasonalPreferences([]);

      expect(analysis.preferredSeasons).toEqual([]);
      expect(analysis.preferredMonths).toEqual([]);
      expect(analysis.insights).toEqual([]);
    });
  });

  describe('analyzeActivityInterests', () => {
    it('should combine explicit and inferred interests', () => {
      const userProfile = {
        preferences: {
          interests: ['hiking', 'photography'],
        },
      };

      const travelHistory = [
        { details: { destination: 'Paris, France' } },
        { details: { destination: 'Rome, Italy' } },
      ];

      const analysis = analyzeActivityInterests(userProfile, travelHistory);

      expect(analysis.explicitInterests).toEqual(['hiking', 'photography']);
      expect(analysis.inferredInterests).toContain('culture');
      expect(analysis.combinedInterests.length).toBeGreaterThan(0);
    });

    it('should infer beach interest from destinations', () => {
      const userProfile = { preferences: {} };
      const travelHistory = [
        { details: { destination: 'Bali Beach, Indonesia' } },
        { details: { destination: 'Maldives Island' } },
      ];

      const analysis = analyzeActivityInterests(userProfile, travelHistory);

      expect(analysis.inferredInterests).toContain('beach');
    });

    it('should infer adventure interest from destinations', () => {
      const userProfile = { preferences: {} };
      const travelHistory = [
        { details: { destination: 'Swiss Alps, Switzerland' } },
        { details: { destination: 'Mountain Hiking, Nepal' } },
      ];

      const analysis = analyzeActivityInterests(userProfile, travelHistory);

      expect(analysis.inferredInterests).toContain('adventure');
    });

    it('should handle empty interests', () => {
      const userProfile = { preferences: {} };
      const travelHistory = [];

      const analysis = analyzeActivityInterests(userProfile, travelHistory);

      expect(analysis.explicitInterests).toEqual([]);
      expect(analysis.inferredInterests).toEqual([]);
      expect(analysis.combinedInterests).toEqual([]);
    });
  });

  describe('calculateConfidenceScore', () => {
    it('should calculate high confidence with complete data', () => {
      const userProfile = {
        preferences: {
          budget: 'moderate',
          travelStyle: 'adventure',
          interests: ['hiking', 'culture'],
          preferredRegions: ['Europe'],
        },
      };

      const travelHistory = Array(10).fill({
        details: { destination: 'Paris, France' },
      });

      const score = calculateConfidenceScore(userProfile, travelHistory);

      expect(score).toBe(100);
    });

    it('should calculate low confidence with minimal data', () => {
      const userProfile = { preferences: {} };
      const travelHistory = [];

      const score = calculateConfidenceScore(userProfile, travelHistory);

      expect(score).toBe(0);
    });

    it('should give partial credit for incomplete profile', () => {
      const userProfile = {
        preferences: {
          budget: 'moderate',
          interests: ['hiking'],
        },
      };

      const travelHistory = [
        { details: { destination: 'Paris' } },
      ];

      const score = calculateConfidenceScore(userProfile, travelHistory);

      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThan(100);
    });
  });

  describe('generatePreferenceSummary', () => {
    it('should generate comprehensive summary', () => {
      const analysis = {
        explicitPreferences: {
          budget: 'moderate',
          travelStyle: 'adventure',
          interests: ['hiking', 'culture'],
        },
        travelStyleInsights: {
          patterns: {
            averageDuration: 7,
          },
        },
        destinationPreferences: {
          preferredRegions: [
            { region: 'Europe', visits: 3 },
            { region: 'Asia', visits: 2 },
          ],
        },
        budgetPatterns: {
          averageSpend: 2500,
        },
        seasonalPreferences: {
          preferredSeasons: [
            { season: 'summer', trips: 4 },
          ],
        },
        analysisMetadata: {
          confidenceScore: 85,
        },
      };

      const summary = generatePreferenceSummary(analysis);

      expect(summary).toContain('Budget: moderate');
      expect(summary).toContain('Travel style: adventure');
      expect(summary).toContain('Interests: hiking, culture');
      expect(summary).toContain('Typical trip duration: 7 days');
      expect(summary).toContain('Preferred regions: Europe, Asia');
      expect(summary).toContain('Average spend: $2500');
      expect(summary).toContain('Preferred season: summer');
      expect(summary).toContain('Analysis confidence: 85%');
    });

    it('should handle minimal data gracefully', () => {
      const analysis = {
        explicitPreferences: {
          budget: 'moderate',
          travelStyle: 'balanced',
          interests: [],
        },
        travelStyleInsights: {
          patterns: {
            averageDuration: 0,
          },
        },
        destinationPreferences: {
          preferredRegions: [],
        },
        budgetPatterns: {
          averageSpend: 0,
        },
        seasonalPreferences: {
          preferredSeasons: [],
        },
        analysisMetadata: {
          confidenceScore: 20,
        },
      };

      const summary = generatePreferenceSummary(analysis);

      expect(summary).toContain('Budget: moderate');
      expect(summary).toContain('Travel style: balanced');
      expect(summary).toContain('Analysis confidence: 20%');
    });
  });
});
