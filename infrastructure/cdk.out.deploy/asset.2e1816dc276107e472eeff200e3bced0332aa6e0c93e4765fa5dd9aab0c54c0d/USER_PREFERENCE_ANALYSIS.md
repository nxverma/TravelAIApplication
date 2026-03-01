# User Preference Analysis

## Overview

The User Preference Analyzer is a comprehensive module that analyzes user profiles, travel history, and booking patterns to build a deep understanding of user preferences. This analysis enhances the quality of AI-powered travel recommendations by providing rich context about user behavior and preferences.

## Features

### 1. Explicit Preference Extraction
Extracts and normalizes preferences directly stated in the user profile:
- Budget level (budget, moderate, luxury)
- Travel style (adventure, relaxation, balanced, etc.)
- Interests and activities
- Preferred regions
- Travel pace
- Accommodation preferences

### 2. Destination Preference Analysis
Analyzes travel history to identify:
- **Visited Destinations**: Complete list of past destinations
- **Preferred Regions**: Most frequently visited countries/regions
- **Destination Types**: Urban, beach, mountain, cultural destinations
- **Repeat Visits**: Destinations visited multiple times (indicates strong preference)

### 3. Travel Style Insights
Infers travel style from booking patterns:
- **Average Trip Duration**: Typical length of trips
- **Group Size**: Solo, couple, family, or group travel
- **Booking Lead Time**: How far in advance trips are planned
- **Trip Frequency**: Number of trips per year
- **Travel Style Classification**:
  - Spontaneous: Short trips, last-minute bookings
  - Explorer: Long trips, planned well in advance
  - Social: Group travel
  - Balanced: Moderate duration and planning
  - Weekend Warrior: Frequent short trips

### 4. Budget Pattern Analysis
Analyzes spending behavior:
- **Average Spend**: Mean cost per trip
- **Budget Range**: Min to max spending
- **Budget Category**: Budget, moderate, or luxury traveler
- **Spending Trend**: Increasing, decreasing, or stable over time

### 5. Seasonal Preference Analysis
Identifies when users prefer to travel:
- **Preferred Seasons**: Winter, spring, summer, fall
- **Preferred Months**: Specific months with highest travel frequency
- **Seasonal Insights**: Travel timing patterns

### 6. Activity Interest Analysis
Combines explicit and inferred interests:
- **Explicit Interests**: Stated in user profile
- **Inferred Interests**: Derived from destination choices
  - Culture (museums, historical sites)
  - Beach (coastal destinations)
  - Adventure (mountains, hiking)
  - Food (culinary destinations)
  - Nightlife (entertainment hubs)
  - Nature (parks, wildlife)

### 7. Confidence Scoring
Calculates confidence in the analysis based on:
- Profile completeness (40 points max)
- Travel history depth (60 points max)
- Score ranges from 0-100%

## Usage

### Basic Analysis

```javascript
const { analyzeUserPreferences } = require('./user-preference-analyzer');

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
```

### Analysis Output Structure

```javascript
{
  explicitPreferences: {
    budget: 'moderate',
    travelStyle: 'adventure',
    interests: ['hiking', 'culture'],
    preferredRegions: [],
    travelPace: 'moderate',
    accommodationType: 'hotel'
  },
  
  destinationPreferences: {
    visitedDestinations: ['Paris, France'],
    preferredRegions: [
      { region: 'France', visits: 1 }
    ],
    destinationTypes: [
      { type: 'urban', frequency: 1 }
    ],
    repeatVisits: []
  },
  
  travelStyleInsights: {
    style: 'balanced',
    patterns: {
      averageDuration: 7,
      averageTravelers: 2,
      bookingLeadTime: 45,
      tripFrequency: 1,
      preferredBookingType: 'package'
    },
    insights: [
      'Typically travels for 7 days',
      'Usually travels with 2 people',
      'Plans trips well in advance'
    ]
  },
  
  budgetPatterns: {
    averageSpend: 2500,
    budgetRange: 'moderate',
    spendingTrend: 'stable',
    insights: [
      'Average trip cost: $2500',
      'Budget range: $2500 - $2500'
    ]
  },
  
  seasonalPreferences: {
    preferredSeasons: [
      { season: 'winter', trips: 1 }
    ],
    preferredMonths: [
      { month: 'January', trips: 1 }
    ],
    insights: [
      'Most travels in winter',
      'Favorite travel month: January'
    ]
  },
  
  activityInterests: {
    explicitInterests: ['hiking', 'culture'],
    inferredInterests: ['culture'],
    combinedInterests: ['hiking', 'culture'],
    topInterests: ['hiking', 'culture']
  },
  
  analysisMetadata: {
    totalTrips: 1,
    hasHistory: true,
    confidenceScore: 55,
    analyzedAt: '2024-01-15T10:30:00.000Z'
  }
}
```

### Generate Summary for AI Prompts

```javascript
const { generatePreferenceSummary } = require('./user-preference-analyzer');

const summary = generatePreferenceSummary(analysis);
// Returns: "Budget: moderate | Travel style: adventure | Interests: hiking, culture | 
//           Typical trip duration: 7 days | Average spend: $2500 | 
//           Preferred season: winter | Analysis confidence: 55%"
```

## Integration with Recommendation Engine

The preference analyzer is automatically integrated into the recommendation engine:

1. **Context Building**: When generating recommendations, the engine calls `analyzeUserPreferences()` to create a comprehensive analysis
2. **Prompt Enhancement**: The analysis is included in AI prompts via:
   - `preferenceSummary`: Concise one-line summary
   - `preferenceAnalysis`: Full detailed analysis object
3. **Improved Recommendations**: AI model receives rich context about user behavior, leading to more personalized suggestions

## Key Functions

### `analyzeUserPreferences(userProfile, travelHistory)`
Main entry point that performs complete analysis.

### `extractExplicitPreferences(userProfile)`
Extracts preferences directly from user profile.

### `analyzeDestinationPreferences(travelHistory)`
Analyzes destination patterns from booking history.

### `analyzeTravelStyle(travelHistory)`
Infers travel style from booking patterns.

### `analyzeBudgetPatterns(travelHistory)`
Analyzes spending behavior and trends.

### `analyzeSeasonalPreferences(travelHistory)`
Identifies seasonal travel patterns.

### `analyzeActivityInterests(userProfile, travelHistory)`
Combines explicit and inferred activity interests.

### `calculateConfidenceScore(userProfile, travelHistory)`
Calculates confidence in the analysis (0-100%).

### `generatePreferenceSummary(analysis)`
Creates a concise summary for AI prompts.

## Benefits

1. **Personalization**: Recommendations are tailored to actual user behavior, not just stated preferences
2. **Pattern Recognition**: Identifies trends and patterns users may not explicitly state
3. **Confidence Tracking**: Provides transparency about analysis reliability
4. **Comprehensive Context**: AI receives rich context for better decision-making
5. **Scalable**: Works with any amount of travel history (from 0 to hundreds of trips)

## Future Enhancements

- Machine learning models for more sophisticated pattern recognition
- Collaborative filtering based on similar user profiles
- Real-time preference updates as users interact with recommendations
- Integration with external data sources (weather preferences, event attendance)
- A/B testing framework to measure recommendation quality improvements

## Testing

Comprehensive unit tests cover:
- All analysis functions with various data scenarios
- Edge cases (empty history, missing data)
- Confidence score calculations
- Summary generation
- Integration with recommendation engine

Run tests:
```bash
npm test user-preference-analyzer.test.js
```

## Performance Considerations

- Analysis is performed in-memory with O(n) complexity for most operations
- Suitable for real-time request processing
- No external API calls required
- Minimal memory footprint even with extensive travel history
