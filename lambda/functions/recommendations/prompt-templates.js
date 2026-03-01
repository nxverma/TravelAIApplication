/**
 * Prompt Templates for Amazon Bedrock (Claude 3 Sonnet)
 * 
 * This module provides structured prompt templates for different recommendation scenarios.
 * Templates are optimized for Claude 3 Sonnet model and follow best practices for:
 * - Clear instructions and context
 * - Structured JSON output
 * - Personalization based on user data
 * - Consistent formatting
 */

/**
 * Template types supported by this module
 */
const TEMPLATE_TYPES = {
  DESTINATION: 'destination',
  ACTIVITY: 'activity',
  HOTEL: 'hotel',
  ITINERARY: 'itinerary',
  GENERAL: 'general',
};

/**
 * Build a prompt for destination recommendations
 * 
 * @param {Object} context - User context including preferences and history
 * @param {number} limit - Number of recommendations to generate
 * @returns {string} Formatted prompt for Claude
 */
function buildDestinationPrompt(context, limit = 5) {
  const { user, travelHistory, additionalContext, preferenceSummary, preferenceAnalysis } = context;
  
  return `You are an expert travel advisor specializing in destination recommendations. Generate ${limit} personalized destination recommendations based on the user's profile and travel history.

USER PROFILE:
- Name: ${user.name}
- Budget: ${user.preferences.budget || 'Not specified'}
- Travel Style: ${user.preferences.travelStyle || 'Not specified'}
- Interests: ${user.preferences.interests?.join(', ') || 'Not specified'}

${formatTravelHistory(travelHistory)}

${preferenceSummary ? `PREFERENCE ANALYSIS:\n${preferenceSummary}\n` : ''}

${preferenceAnalysis ? formatPreferenceInsights(preferenceAnalysis) : ''}

${additionalContext ? `ADDITIONAL CONTEXT:\n${additionalContext}\n` : ''}

TASK:
Generate ${limit} diverse destination recommendations that match the user's preferences and complement their travel history. Avoid suggesting destinations they've recently visited unless there's a compelling reason.

OUTPUT FORMAT:
Return ONLY a valid JSON object with this exact structure:

{
  "recommendations": [
    {
      "title": "Destination name",
      "category": "destination",
      "location": "City, Country",
      "description": "Compelling 2-3 sentence description highlighting what makes this destination special",
      "highlights": ["Unique feature 1", "Unique feature 2", "Unique feature 3"],
      "bestTimeToVisit": "Specific months or season",
      "estimatedBudget": "Realistic budget range (e.g., $1500-2500 per person)",
      "duration": "Recommended trip duration (e.g., 7-10 days)",
      "matchReason": "Specific explanation of why this matches the user's preferences and interests"
    }
  ]
}

REQUIREMENTS:
- Ensure all ${limit} recommendations are unique and diverse
- Consider the user's budget constraints
- Match recommendations to stated interests and travel style
- Provide specific, actionable information
- Include realistic budget estimates
- Return ONLY valid JSON, no markdown formatting or additional text`;
}

/**
 * Build a prompt for activity recommendations
 * 
 * @param {Object} context - User context including preferences and history
 * @param {number} limit - Number of recommendations to generate
 * @param {string} destination - Optional destination to focus activities on
 * @returns {string} Formatted prompt for Claude
 */
function buildActivityPrompt(context, limit = 5, destination = null) {
  const { user, travelHistory, additionalContext } = context;
  
  const destinationContext = destination 
    ? `\nFOCUS DESTINATION: ${destination}\nProvide activities specifically available in or near ${destination}.`
    : '\nProvide activities from various popular destinations.';
  
  return `You are an expert travel advisor specializing in activity and experience recommendations. Generate ${limit} personalized activity recommendations based on the user's profile.

USER PROFILE:
- Name: ${user.name}
- Budget: ${user.preferences.budget || 'Not specified'}
- Travel Style: ${user.preferences.travelStyle || 'Not specified'}
- Interests: ${user.preferences.interests?.join(', ') || 'Not specified'}

${formatTravelHistory(travelHistory)}

${additionalContext ? `ADDITIONAL CONTEXT:\n${additionalContext}\n` : ''}
${destinationContext}

TASK:
Generate ${limit} unique activity recommendations that align with the user's interests and travel style. Include a mix of popular experiences and hidden gems.

OUTPUT FORMAT:
Return ONLY a valid JSON object with this exact structure:

{
  "recommendations": [
    {
      "title": "Activity or experience name",
      "category": "activity",
      "location": "City, Country or Region",
      "description": "Engaging 2-3 sentence description of the activity and what makes it special",
      "highlights": ["What to expect 1", "What to expect 2", "What to expect 3"],
      "bestTimeToVisit": "Best season or time of day",
      "estimatedBudget": "Cost per person (e.g., $50-100)",
      "duration": "Time required (e.g., 3-4 hours, Full day)",
      "matchReason": "Why this activity matches the user's interests and preferences"
    }
  ]
}

REQUIREMENTS:
- Ensure activities match the user's stated interests
- Consider physical activity level appropriate for travel style
- Provide realistic pricing and duration
- Include both popular and unique experiences
- Return ONLY valid JSON, no markdown formatting or additional text`;
}

/**
 * Build a prompt for hotel recommendations
 * 
 * @param {Object} context - User context including preferences and history
 * @param {number} limit - Number of recommendations to generate
 * @param {string} destination - Optional destination to focus hotels on
 * @returns {string} Formatted prompt for Claude
 */
function buildHotelPrompt(context, limit = 5, destination = null) {
  const { user, travelHistory, additionalContext } = context;
  
  const destinationContext = destination 
    ? `\nFOCUS DESTINATION: ${destination}\nProvide hotel recommendations specifically in ${destination}.`
    : '\nProvide hotel recommendations from various popular destinations.';
  
  return `You are an expert travel advisor specializing in accommodation recommendations. Generate ${limit} personalized hotel recommendations based on the user's profile and preferences.

USER PROFILE:
- Name: ${user.name}
- Budget: ${user.preferences.budget || 'Not specified'}
- Travel Style: ${user.preferences.travelStyle || 'Not specified'}
- Interests: ${user.preferences.interests?.join(', ') || 'Not specified'}

${formatTravelHistory(travelHistory)}

${additionalContext ? `ADDITIONAL CONTEXT:\n${additionalContext}\n` : ''}
${destinationContext}

TASK:
Generate ${limit} hotel recommendations that match the user's budget and travel style. Include a range of options from boutique to luxury, as appropriate.

OUTPUT FORMAT:
Return ONLY a valid JSON object with this exact structure:

{
  "recommendations": [
    {
      "title": "Hotel name",
      "category": "hotel",
      "location": "Neighborhood, City, Country",
      "description": "Compelling 2-3 sentence description of the hotel's unique features and atmosphere",
      "highlights": ["Key amenity 1", "Key amenity 2", "Key amenity 3"],
      "bestTimeToVisit": "Best season to visit this location",
      "estimatedBudget": "Nightly rate range (e.g., $150-250 per night)",
      "duration": "Recommended stay duration (e.g., 3-5 nights)",
      "matchReason": "Why this hotel matches the user's travel style and preferences"
    }
  ]
}

REQUIREMENTS:
- Match hotels to the user's budget level
- Consider travel style (luxury, budget, boutique, family-friendly, etc.)
- Provide realistic nightly rates
- Include specific amenities that match user interests
- Return ONLY valid JSON, no markdown formatting or additional text`;
}

/**
 * Build a prompt for complete itinerary planning
 * 
 * @param {Object} context - User context including preferences and history
 * @param {string} destination - Destination for the itinerary
 * @param {number} days - Number of days for the itinerary
 * @returns {string} Formatted prompt for Claude
 */
function buildItineraryPrompt(context, destination, days = 7) {
  const { user, travelHistory, additionalContext } = context;
  
  return `You are an expert travel planner creating a detailed day-by-day itinerary. Create a ${days}-day itinerary for ${destination} based on the user's profile.

USER PROFILE:
- Name: ${user.name}
- Budget: ${user.preferences.budget || 'Not specified'}
- Travel Style: ${user.preferences.travelStyle || 'Not specified'}
- Interests: ${user.preferences.interests?.join(', ') || 'Not specified'}

${formatTravelHistory(travelHistory)}

${additionalContext ? `ADDITIONAL CONTEXT:\n${additionalContext}\n` : ''}

DESTINATION: ${destination}
DURATION: ${days} days

TASK:
Create a comprehensive ${days}-day itinerary that balances activities, rest time, and travel logistics. Include specific recommendations for each day.

OUTPUT FORMAT:
Return ONLY a valid JSON object with this exact structure:

{
  "recommendations": [
    {
      "title": "${days}-Day ${destination} Itinerary",
      "category": "itinerary",
      "location": "${destination}",
      "description": "Overview of the itinerary highlighting the main experiences and flow",
      "highlights": ["Day 1-2: Brief summary", "Day 3-4: Brief summary", "Day 5-${days}: Brief summary"],
      "bestTimeToVisit": "Best season for this itinerary",
      "estimatedBudget": "Total estimated cost per person (e.g., $2000-3000)",
      "duration": "${days} days",
      "matchReason": "How this itinerary matches the user's preferences",
      "dailyPlan": [
        {
          "day": 1,
          "title": "Day 1 theme or focus",
          "activities": [
            {
              "time": "Morning",
              "activity": "Specific activity or location",
              "description": "Brief description and tips"
            },
            {
              "time": "Afternoon",
              "activity": "Specific activity or location",
              "description": "Brief description and tips"
            },
            {
              "time": "Evening",
              "activity": "Specific activity or location",
              "description": "Brief description and tips"
            }
          ],
          "meals": {
            "breakfast": "Recommendation",
            "lunch": "Recommendation",
            "dinner": "Recommendation"
          },
          "accommodation": "Hotel or area recommendation"
        }
      ]
    }
  ]
}

REQUIREMENTS:
- Create detailed plans for all ${days} days
- Balance activity with rest time
- Consider travel time between locations
- Include specific restaurant and accommodation recommendations
- Match pace to the user's travel style
- Stay within budget constraints
- Return ONLY valid JSON, no markdown formatting or additional text`;
}

/**
 * Build a general recommendation prompt (flexible for any category)
 * 
 * @param {Object} context - User context including preferences and history
 * @param {number} limit - Number of recommendations to generate
 * @param {string} category - Optional category filter
 * @returns {string} Formatted prompt for Claude
 */
function buildGeneralPrompt(context, limit = 5, category = null) {
  const { user, travelHistory, additionalContext, preferenceSummary, preferenceAnalysis } = context;
  
  const categoryContext = category 
    ? `\nFOCUS CATEGORY: ${category}\nPrioritize ${category} recommendations.`
    : '\nProvide a diverse mix of destinations, activities, and experiences.';
  
  return `You are an expert travel advisor. Generate ${limit} personalized travel recommendations based on the user's profile and travel history.

USER PROFILE:
- Name: ${user.name}
- Budget: ${user.preferences.budget || 'Not specified'}
- Travel Style: ${user.preferences.travelStyle || 'Not specified'}
- Interests: ${user.preferences.interests?.join(', ') || 'Not specified'}

${formatTravelHistory(travelHistory)}

${preferenceSummary ? `PREFERENCE ANALYSIS:\n${preferenceSummary}\n` : ''}

${preferenceAnalysis ? formatPreferenceInsights(preferenceAnalysis) : ''}

${additionalContext ? `ADDITIONAL CONTEXT:\n${additionalContext}\n` : ''}
${categoryContext}

TASK:
Generate ${limit} personalized recommendations that match the user's preferences. Include a diverse mix of options that would appeal to this traveler.

OUTPUT FORMAT:
Return ONLY a valid JSON object with this exact structure:

{
  "recommendations": [
    {
      "title": "Recommendation name",
      "category": "destination|activity|hotel",
      "location": "City, Country or Region",
      "description": "Compelling 2-3 sentence description",
      "highlights": ["Key feature 1", "Key feature 2", "Key feature 3"],
      "bestTimeToVisit": "Season or months",
      "estimatedBudget": "Budget range with currency",
      "duration": "Recommended duration",
      "matchReason": "Why this matches the user's preferences"
    }
  ]
}

REQUIREMENTS:
- Ensure all ${limit} recommendations are unique and diverse
- Match recommendations to user preferences and interests
- Consider budget constraints
- Provide specific, actionable information
- Include realistic estimates
- Return ONLY valid JSON, no markdown formatting or additional text`;
}

/**
 * Format travel history for inclusion in prompts
 * 
 * @param {Array} travelHistory - Array of past bookings
 * @returns {string} Formatted travel history text
 */
function formatTravelHistory(travelHistory) {
  if (!travelHistory || travelHistory.length === 0) {
    return 'TRAVEL HISTORY:\nNo previous trips recorded. This is a new traveler.';
  }
  
  let formatted = `TRAVEL HISTORY (${travelHistory.length} past trips):\n`;
  
  travelHistory.forEach((trip, index) => {
    if (trip.destination) {
      formatted += `${index + 1}. ${trip.destination}`;
      if (trip.type) {
        formatted += ` (${trip.type})`;
      }
      if (trip.startDate) {
        formatted += ` - ${trip.startDate}`;
      }
      if (trip.status) {
        formatted += ` [${trip.status}]`;
      }
      formatted += '\n';
    }
  });
  
  return formatted;
}

/**
 * Format preference analysis insights for inclusion in prompts
 * 
 * @param {Object} preferenceAnalysis - Analyzed user preferences
 * @returns {string} Formatted insights text
 */
function formatPreferenceInsights(preferenceAnalysis) {
  if (!preferenceAnalysis) return '';
  
  let formatted = 'DETAILED INSIGHTS:\n';
  
  // Travel style insights
  if (preferenceAnalysis.travelStyleInsights?.insights?.length > 0) {
    formatted += 'Travel Patterns:\n';
    preferenceAnalysis.travelStyleInsights.insights.forEach(insight => {
      formatted += `- ${insight}\n`;
    });
  }
  
  // Budget insights
  if (preferenceAnalysis.budgetPatterns?.insights?.length > 0) {
    formatted += 'Budget Patterns:\n';
    preferenceAnalysis.budgetPatterns.insights.forEach(insight => {
      formatted += `- ${insight}\n`;
    });
  }
  
  // Seasonal preferences
  if (preferenceAnalysis.seasonalPreferences?.insights?.length > 0) {
    formatted += 'Seasonal Preferences:\n';
    preferenceAnalysis.seasonalPreferences.insights.forEach(insight => {
      formatted += `- ${insight}\n`;
    });
  }
  
  // Destination preferences
  if (preferenceAnalysis.destinationPreferences?.preferredRegions?.length > 0) {
    formatted += 'Preferred Regions:\n';
    preferenceAnalysis.destinationPreferences.preferredRegions.slice(0, 3).forEach(region => {
      formatted += `- ${region.region} (${region.visits} visits)\n`;
    });
  }
  
  return formatted;
}

/**
 * Get the appropriate prompt template based on category
 * 
 * @param {string} category - Category of recommendation
 * @param {Object} context - User context
 * @param {number} limit - Number of recommendations
 * @param {Object} options - Additional options (destination, days, etc.)
 * @returns {string} Formatted prompt
 */
function getPromptTemplate(category, context, limit = 5, options = {}) {
  const normalizedCategory = category?.toLowerCase();
  
  switch (normalizedCategory) {
    case TEMPLATE_TYPES.DESTINATION:
      return buildDestinationPrompt(context, limit);
    
    case TEMPLATE_TYPES.ACTIVITY:
      return buildActivityPrompt(context, limit, options.destination);
    
    case TEMPLATE_TYPES.HOTEL:
      return buildHotelPrompt(context, limit, options.destination);
    
    case TEMPLATE_TYPES.ITINERARY:
      return buildItineraryPrompt(
        context, 
        options.destination || 'the selected destination', 
        options.days || 7
      );
    
    case TEMPLATE_TYPES.GENERAL:
    default:
      return buildGeneralPrompt(context, limit, category);
  }
}

/**
 * Validate that a context object has required fields
 * 
 * @param {Object} context - Context to validate
 * @returns {Object} Validation result with isValid and errors
 */
function validateContext(context) {
  const errors = [];
  
  if (!context) {
    errors.push('Context is required');
    return { isValid: false, errors };
  }
  
  if (!context.user) {
    errors.push('Context must include user object');
  } else {
    if (!context.user.name) {
      errors.push('User name is required');
    }
    if (!context.user.preferences) {
      errors.push('User preferences are required');
    }
  }
  
  if (!Array.isArray(context.travelHistory)) {
    errors.push('Travel history must be an array (can be empty)');
  }
  
  return {
    isValid: errors.length === 0,
    errors,
  };
}

module.exports = {
  TEMPLATE_TYPES,
  getPromptTemplate,
  buildDestinationPrompt,
  buildActivityPrompt,
  buildHotelPrompt,
  buildItineraryPrompt,
  buildGeneralPrompt,
  formatTravelHistory,
  formatPreferenceInsights,
  validateContext,
};
