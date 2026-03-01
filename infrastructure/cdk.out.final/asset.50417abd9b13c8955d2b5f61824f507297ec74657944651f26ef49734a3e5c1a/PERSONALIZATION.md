# Personalization Engine

## Overview

The Personalization Engine enhances AI-generated travel recommendations by applying intelligent scoring and filtering based on user travel history, preferences, and behavior patterns.

## Features

### 1. Multi-Factor Scoring System

Recommendations are scored based on five key factors:

#### Similarity Boost (-10 to +15 points)
- **+15 points**: Destination in user's preferred regions
- **+10 points**: Matches destination types user has visited
- **+5 points**: User has repeat visit patterns
- **0 points**: No travel history or no match

#### Budget Alignment (-15 to +10 points)
- **+10 points**: Within 20% of average spend
- **+5 points**: Within 40% of average spend
- **0 points**: Within 60% of average spend
- **-5 points**: Within 80% of average spend
- **-15 points**: More than 80% outside budget

#### Interest Matching (0 to +15 points)
- **+15 points**: 50%+ of user interests match
- **+10 points**: 30-49% of user interests match
- **+5 points**: 10-29% of user interests match
- **0 points**: Less than 10% match

#### Seasonal Preference (0 to +10 points)
- **+10 points**: Best time to visit matches user's preferred season
- **0 points**: No match or no seasonal data

#### Travel Style Compatibility (0 to +10 points)
- **+10 points**: 2+ style keywords match
- **+5 points**: 1 style keyword matches
- **0 points**: No style match

### 2. Recent Destination Filtering

Automatically filters out destinations visited within the last 6 months to:
- Encourage exploration of new places
- Avoid recommendation fatigue
- Provide fresh, diverse suggestions

### 3. Intelligent Sorting

Recommendations are sorted by personalization score (highest first), ensuring the most relevant suggestions appear at the top.

## Usage

### Basic Integration

```javascript
const { personalizeRecommendations } = require('./personalization-engine');

// Get raw recommendations from AI
const rawRecommendations = await generateRecommendations(context, limit * 2);

// Apply personalization
const personalizedRecommendations = personalizeRecommendations(
  rawRecommendations,
  userProfile,
  travelHistory,
  preferenceAnalysis
);

// Take top N results
const finalRecommendations = personalizedRecommendations.slice(0, limit);
```

### Getting Scoring Insights

```javascript
const { getPersonalizationInsights } = require('./personalization-engine');

const insights = getPersonalizationInsights(
  recommendation,
  userProfile,
  travelHistory,
  preferenceAnalysis
);

console.log(insights);
// {
//   recommendationId: 'rec-123',
//   title: 'Barcelona Adventure',
//   totalScore: 75,
//   breakdown: {
//     similarityBoost: 15,
//     budgetScore: 10,
//     interestScore: 15,
//     seasonalScore: 10,
//     styleScore: 5
//   }
// }
```

## Scoring Examples

### Example 1: Perfect Match
User who loves culture and has visited European cities:
- Recommendation: "Rome Cultural Tour"
- Similarity Boost: +15 (preferred region: Europe)
- Budget Score: +10 (matches average spend)
- Interest Score: +15 (culture, history, food all match)
- Seasonal Score: +10 (spring travel preference)
- Style Score: +10 (explorer style)
- **Total: 110 → Capped at 100**

### Example 2: Budget Mismatch
Budget traveler receiving luxury recommendation:
- Recommendation: "Luxury Maldives Resort"
- Similarity Boost: 0 (no beach history)
- Budget Score: -15 (way over budget)
- Interest Score: 5 (some beach interest)
- Seasonal Score: 0 (no seasonal match)
- Style Score: 0 (doesn't match budget style)
- **Total: 40**

### Example 3: New Traveler
User with no travel history:
- Recommendation: "Tokyo Experience"
- Similarity Boost: 0 (no history)
- Budget Score: 0 (no budget data)
- Interest Score: 10 (matches stated interests)
- Seasonal Score: 0 (no seasonal data)
- Style Score: 0 (no style data)
- **Total: 60**

## Algorithm Details

### Budget Extraction

The engine extracts budget values from various string formats:
- `"$2500 per person"` → 2500
- `"$2000-3000"` → 2500 (average)
- `"$1,500-$2,500"` → 2000 (handles commas)
- `"Contact for pricing"` → null (no numeric value)

### Destination Type Categorization

Destinations are categorized using keyword matching:
- **Urban**: city, york, london, tokyo, paris, berlin
- **Beach**: beach, coast, island, bali, maldives, hawaii
- **Mountain**: mountain, alps, himalaya, rockies, andes
- **Cultural**: rome, athens, kyoto, cairo, jerusalem

### Travel Style Inference

Travel styles are inferred from booking patterns:
- **Spontaneous**: Short trips (≤4 days), small groups (≤2), last-minute booking (<30 days)
- **Explorer**: Long trips (≥10 days), planned ahead (>60 days)
- **Social**: Group travel (≥3 people)
- **Balanced**: Moderate duration (5-9 days), moderate planning
- **Weekend Warrior**: Short frequent trips (≤4 days, >4 trips/year)

## Performance Considerations

### Request Multiplier

The engine requests 2x the desired number of recommendations from the AI to allow for filtering:
```javascript
const rawRecommendations = await generateRecommendations(
  context,
  params.limit * 2  // Request double to allow for filtering
);
```

### Scoring Complexity

- Time Complexity: O(n) where n is number of recommendations
- Space Complexity: O(n) for scored recommendations array
- Typical execution time: <5ms for 10 recommendations

## Testing

The personalization engine includes comprehensive test coverage:
- 31 unit tests covering all scoring functions
- Edge case handling (null inputs, missing fields)
- Integration tests with recommendation engine
- 100% code coverage

Run tests:
```bash
npm test personalization-engine.test.js
```

## Future Enhancements

Potential improvements for future iterations:

1. **Machine Learning Integration**
   - Train models on user feedback
   - Predict user preferences from behavior
   - Dynamic weight adjustment for scoring factors

2. **Collaborative Filtering**
   - "Users like you also enjoyed..."
   - Cluster similar users for recommendations
   - Social proof signals

3. **Time-Based Personalization**
   - Adjust recommendations based on time of year
   - Consider upcoming holidays and events
   - Seasonal trend analysis

4. **Advanced Filtering**
   - Configurable recency window (not just 6 months)
   - User-controlled filters (e.g., "show me places I've been")
   - Diversity controls (ensure variety in recommendations)

5. **A/B Testing Framework**
   - Test different scoring weights
   - Measure conversion rates
   - Optimize for user engagement

## Related Modules

- `user-preference-analyzer.js`: Analyzes user preferences and travel patterns
- `recommendation-engine.js`: Main recommendation generation logic
- `prompt-templates.js`: AI prompt construction with user context

## API Reference

### `personalizeRecommendations(recommendations, userProfile, travelHistory, preferenceAnalysis)`

Main function to apply personalization to recommendations.

**Parameters:**
- `recommendations` (Array): Raw recommendations from AI
- `userProfile` (Object): User profile with preferences
- `travelHistory` (Array): Past bookings
- `preferenceAnalysis` (Object): Analyzed preferences from user-preference-analyzer

**Returns:** Array of personalized recommendations sorted by score

### `calculatePersonalizationScore(recommendation, userProfile, travelHistory, preferenceAnalysis)`

Calculate personalization score for a single recommendation.

**Returns:** Number between 0-100

### `filterRecentlyVisited(recommendations, travelHistory)`

Filter out destinations visited in the last 6 months.

**Returns:** Filtered array of recommendations

### `getPersonalizationInsights(recommendation, userProfile, travelHistory, preferenceAnalysis)`

Get detailed scoring breakdown for debugging.

**Returns:** Object with score breakdown

## License

Part of the Travel AI Application - Internal Use Only
