# Prompt Templates for Amazon Bedrock

This document describes the prompt template system used by the recommendation engine to generate personalized travel recommendations using Amazon Bedrock (Claude 3 Sonnet).

## Overview

The prompt template system provides structured, reusable prompts for different recommendation scenarios. Each template is optimized for Claude 3 Sonnet and follows best practices for:

- Clear instructions and context
- Structured JSON output
- Personalization based on user data
- Consistent formatting across all recommendation types

## Template Types

### 1. Destination Recommendations (`destination`)

Generates personalized destination recommendations based on user preferences and travel history.

**Use Case**: When users want to discover new places to visit

**Example Usage**:
```javascript
const { getPromptTemplate } = require('./prompt-templates');

const prompt = getPromptTemplate('destination', context, 5);
```

**Output Structure**:
```json
{
  "recommendations": [
    {
      "title": "Destination name",
      "category": "destination",
      "location": "City, Country",
      "description": "Compelling description",
      "highlights": ["Feature 1", "Feature 2", "Feature 3"],
      "bestTimeToVisit": "Season or months",
      "estimatedBudget": "$1500-2500 per person",
      "duration": "7-10 days",
      "matchReason": "Why this matches user preferences"
    }
  ]
}
```

### 2. Activity Recommendations (`activity`)

Generates activity and experience recommendations, optionally focused on a specific destination.

**Use Case**: When users want to find things to do at a destination

**Example Usage**:
```javascript
const prompt = getPromptTemplate('activity', context, 5, {
  destination: 'Bali, Indonesia'
});
```

**Output Structure**:
```json
{
  "recommendations": [
    {
      "title": "Activity name",
      "category": "activity",
      "location": "City, Country or Region",
      "description": "Engaging description",
      "highlights": ["What to expect 1", "What to expect 2", "What to expect 3"],
      "bestTimeToVisit": "Best season or time of day",
      "estimatedBudget": "$50-100 per person",
      "duration": "3-4 hours",
      "matchReason": "Why this matches user interests"
    }
  ]
}
```

### 3. Hotel Recommendations (`hotel`)

Generates accommodation recommendations matching user budget and travel style.

**Use Case**: When users need hotel suggestions

**Example Usage**:
```javascript
const prompt = getPromptTemplate('hotel', context, 5, {
  destination: 'London, UK'
});
```

**Output Structure**:
```json
{
  "recommendations": [
    {
      "title": "Hotel name",
      "category": "hotel",
      "location": "Neighborhood, City, Country",
      "description": "Hotel description",
      "highlights": ["Amenity 1", "Amenity 2", "Amenity 3"],
      "bestTimeToVisit": "Best season",
      "estimatedBudget": "$150-250 per night",
      "duration": "3-5 nights",
      "matchReason": "Why this matches travel style"
    }
  ]
}
```

### 4. Itinerary Planning (`itinerary`)

Generates complete day-by-day itineraries for a specific destination.

**Use Case**: When users want a detailed trip plan

**Example Usage**:
```javascript
const prompt = getPromptTemplate('itinerary', context, 1, {
  destination: 'Iceland',
  days: 7
});
```

**Output Structure**:
```json
{
  "recommendations": [
    {
      "title": "7-Day Iceland Itinerary",
      "category": "itinerary",
      "location": "Iceland",
      "description": "Overview of the itinerary",
      "highlights": ["Day 1-2: Summary", "Day 3-4: Summary"],
      "bestTimeToVisit": "Best season",
      "estimatedBudget": "$2000-3000 per person",
      "duration": "7 days",
      "matchReason": "How this matches preferences",
      "dailyPlan": [
        {
          "day": 1,
          "title": "Day 1 theme",
          "activities": [
            {
              "time": "Morning",
              "activity": "Specific activity",
              "description": "Details and tips"
            }
          ],
          "meals": {
            "breakfast": "Recommendation",
            "lunch": "Recommendation",
            "dinner": "Recommendation"
          },
          "accommodation": "Hotel recommendation"
        }
      ]
    }
  ]
}
```

### 5. General Recommendations (`general`)

Flexible template for mixed recommendations or when category is not specified.

**Use Case**: Default recommendation type, diverse mix of suggestions

**Example Usage**:
```javascript
const prompt = getPromptTemplate('general', context, 5);
// or with category filter
const prompt = getPromptTemplate('general', context, 5, { category: 'adventure' });
```

## Context Object

All templates require a context object with the following structure:

```javascript
const context = {
  user: {
    name: 'John Doe',
    preferences: {
      budget: 'moderate',           // e.g., 'budget', 'moderate', 'luxury'
      travelStyle: 'adventure',     // e.g., 'adventure', 'relaxation', 'cultural'
      interests: ['hiking', 'food'] // Array of interests
    }
  },
  travelHistory: [
    {
      destination: 'Tokyo, Japan',
      type: 'package',
      startDate: '2023-05-15',
      status: 'confirmed'
    }
  ],
  additionalContext: 'Optional additional context string'
};
```

### Context Validation

Use `validateContext()` to ensure your context object is properly formatted:

```javascript
const { validateContext } = require('./prompt-templates');

const validation = validateContext(context);
if (!validation.isValid) {
  console.error('Context validation errors:', validation.errors);
}
```

## API Reference

### `getPromptTemplate(category, context, limit, options)`

Main function to get the appropriate prompt template.

**Parameters**:
- `category` (string): Template type ('destination', 'activity', 'hotel', 'itinerary', 'general')
- `context` (object): User context with preferences and history
- `limit` (number): Number of recommendations to generate (default: 5)
- `options` (object): Additional options
  - `destination` (string): Focus destination for activity/hotel templates
  - `days` (number): Number of days for itinerary template

**Returns**: Formatted prompt string ready for Bedrock

### `buildDestinationPrompt(context, limit)`

Build a destination-specific prompt.

### `buildActivityPrompt(context, limit, destination)`

Build an activity-specific prompt, optionally focused on a destination.

### `buildHotelPrompt(context, limit, destination)`

Build a hotel-specific prompt, optionally focused on a destination.

### `buildItineraryPrompt(context, destination, days)`

Build an itinerary prompt for a specific destination and duration.

### `buildGeneralPrompt(context, limit, category)`

Build a general recommendation prompt with optional category filter.

### `formatTravelHistory(travelHistory)`

Format travel history array into a readable string for prompts.

### `validateContext(context)`

Validate that a context object has all required fields.

**Returns**: 
```javascript
{
  isValid: boolean,
  errors: string[]
}
```

## Best Practices

### 1. Always Validate Context

```javascript
const validation = validateContext(context);
if (!validation.isValid) {
  throw new Error(`Invalid context: ${validation.errors.join(', ')}`);
}
```

### 2. Use Appropriate Template Types

Choose the most specific template for your use case:
- Use `destination` for place recommendations
- Use `activity` for things to do
- Use `hotel` for accommodations
- Use `itinerary` for complete trip plans
- Use `general` only when category is unknown

### 3. Provide Rich Context

The more information you provide in the context, the better the recommendations:
- Include detailed user preferences
- Provide travel history when available
- Add additional context for specific requests

### 4. Handle Empty Travel History

The templates gracefully handle users with no travel history:
```javascript
const context = {
  user: { name: 'New User', preferences: {} },
  travelHistory: [], // Empty array is fine
  additionalContext: null
};
```

### 5. Limit Recommendations Appropriately

- Use 3-5 recommendations for quick suggestions
- Use 5-10 for comprehensive options
- Use 1 for itineraries (they're detailed)

## Integration with Recommendation Engine

The recommendation engine automatically uses these templates:

```javascript
// In recommendation-engine.js
const { getPromptTemplate } = require('./prompt-templates');

function buildPrompt(context, limit, category) {
  return getPromptTemplate(category || 'general', context, limit);
}
```

## Testing

Comprehensive unit tests are available in `prompt-templates.test.js`:

```bash
npm test -- prompt-templates.test.js
```

Tests cover:
- Context validation
- Travel history formatting
- All template types
- Edge cases and error handling
- Prompt structure validation

## Example: Complete Workflow

```javascript
const { getPromptTemplate, validateContext } = require('./prompt-templates');

// 1. Build context from user data
const context = {
  user: {
    name: 'Alice Smith',
    preferences: {
      budget: 'moderate',
      travelStyle: 'cultural',
      interests: ['museums', 'local cuisine', 'history']
    }
  },
  travelHistory: [
    {
      destination: 'Rome, Italy',
      type: 'package',
      startDate: '2023-06-01',
      status: 'completed'
    }
  ],
  additionalContext: 'Interested in European destinations'
};

// 2. Validate context
const validation = validateContext(context);
if (!validation.isValid) {
  throw new Error('Invalid context');
}

// 3. Generate prompt
const prompt = getPromptTemplate('destination', context, 5);

// 4. Send to Bedrock
const response = await bedrockClient.send(new InvokeModelCommand({
  modelId: 'anthropic.claude-3-sonnet-20240229-v1:0',
  body: JSON.stringify({
    anthropic_version: 'bedrock-2023-05-31',
    max_tokens: 4000,
    temperature: 0.7,
    messages: [{ role: 'user', content: prompt }]
  })
}));

// 5. Parse recommendations
const recommendations = parseRecommendations(response);
```

## Troubleshooting

### Issue: Recommendations don't match user preferences

**Solution**: Ensure you're providing detailed preferences in the context:
```javascript
preferences: {
  budget: 'luxury',              // Be specific
  travelStyle: 'adventure',      // Clear style
  interests: ['hiking', 'photography', 'wildlife'] // Multiple interests
}
```

### Issue: Generic recommendations

**Solution**: Use the most specific template type and provide additional context:
```javascript
const prompt = getPromptTemplate('activity', context, 5, {
  destination: 'Costa Rica'
});
```

### Issue: Context validation fails

**Solution**: Check that all required fields are present:
- `user.name` (string)
- `user.preferences` (object)
- `travelHistory` (array, can be empty)

## Future Enhancements

Potential improvements to the template system:

1. Multi-language support
2. Seasonal recommendations
3. Budget-aware filtering
4. Accessibility considerations
5. Family-friendly options
6. Group travel templates
7. Business travel templates
8. Sustainable travel focus

## Related Documentation

- [Recommendation Engine README](./README.md)
- [Amazon Bedrock Documentation](https://docs.aws.amazon.com/bedrock/)
- [Claude 3 Prompt Engineering Guide](https://docs.anthropic.com/claude/docs/prompt-engineering)
