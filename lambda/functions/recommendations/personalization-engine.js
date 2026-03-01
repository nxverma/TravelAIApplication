/**
 * Personalization Engine
 * 
 * Applies personalization logic to recommendations based on travel history.
 * 
 * Key features:
 * - Filters out recently visited destinations
 * - Boosts recommendations similar to past trips
 * - Considers booking patterns and preferences
 * - Adapts scoring based on user behavior
 */

/**
 * Apply personalization to a list of recommendations
 * 
 * @param {Array} recommendations - Raw recommendations from AI
 * @param {Object} userProfile - User profile data
 * @param {Array} travelHistory - User's travel history
 * @param {Object} preferenceAnalysis - Analyzed preferences
 * @returns {Array} Personalized and scored recommendations
 */
function personalizeRecommendations(recommendations, userProfile, travelHistory, preferenceAnalysis) {
  if (!recommendations || recommendations.length === 0) {
    return [];
  }

  // Apply personalization scoring to each recommendation
  const scoredRecommendations = recommendations.map(rec => {
    const personalizationScore = calculatePersonalizationScore(
      rec,
      userProfile,
      travelHistory,
      preferenceAnalysis
    );

    return {
      ...rec,
      personalizationScore,
      originalIndex: recommendations.indexOf(rec),
    };
  });

  // Filter out recently visited destinations
  const filtered = filterRecentlyVisited(scoredRecommendations, travelHistory);

  // Sort by personalization score (highest first)
  const sorted = filtered.sort((a, b) => b.personalizationScore - a.personalizationScore);

  return sorted;
}

/**
 * Calculate personalization score for a recommendation
 * 
 * Score is based on multiple factors:
 * - Similarity to past trips (boost similar destinations)
 * - Budget alignment
 * - Interest matching
 * - Seasonal preferences
 * - Travel style compatibility
 * 
 * @param {Object} recommendation - Single recommendation
 * @param {Object} userProfile - User profile
 * @param {Array} travelHistory - Travel history
 * @param {Object} preferenceAnalysis - Preference analysis
 * @returns {number} Score from 0-100
 */
function calculatePersonalizationScore(recommendation, userProfile, travelHistory, preferenceAnalysis) {
  let score = 50; // Base score

  // Factor 1: Similarity to past trips (boost similar destinations)
  const similarityBoost = calculateSimilarityBoost(recommendation, travelHistory, preferenceAnalysis);
  score += similarityBoost;

  // Factor 2: Budget alignment
  const budgetScore = calculateBudgetScore(recommendation, preferenceAnalysis);
  score += budgetScore;

  // Factor 3: Interest matching
  const interestScore = calculateInterestScore(recommendation, userProfile, preferenceAnalysis);
  score += interestScore;

  // Factor 4: Seasonal preference alignment
  const seasonalScore = calculateSeasonalScore(recommendation, preferenceAnalysis);
  score += seasonalScore;

  // Factor 5: Travel style compatibility
  const styleScore = calculateStyleScore(recommendation, preferenceAnalysis);
  score += styleScore;

  // Ensure score is within bounds
  return Math.max(0, Math.min(100, score));
}

/**
 * Calculate similarity boost based on past trips
 * Boosts recommendations similar to destinations the user enjoyed
 * 
 * @param {Object} recommendation - Recommendation to score
 * @param {Array} travelHistory - Travel history
 * @param {Object} preferenceAnalysis - Preference analysis
 * @returns {number} Boost score (-10 to +15)
 */
function calculateSimilarityBoost(recommendation, travelHistory, preferenceAnalysis) {
  if (!travelHistory || travelHistory.length === 0) {
    return 0; // No history to compare
  }

  const recLocation = recommendation.location?.toLowerCase() || '';
  const recCategory = recommendation.category?.toLowerCase() || '';

  // Check if recommendation is in a preferred region
  const preferredRegions = preferenceAnalysis?.destinationPreferences?.preferredRegions || [];
  const isPreferredRegion = preferredRegions.some(region => 
    recLocation.includes(region.region?.toLowerCase())
  );

  if (isPreferredRegion) {
    return 15; // Strong boost for preferred regions
  }

  // Check if recommendation matches destination types user has visited
  const destinationTypes = preferenceAnalysis?.destinationPreferences?.destinationTypes || [];
  const matchesType = destinationTypes.some(type => {
    const typeKeywords = getTypeKeywords(type.type);
    return typeKeywords.some(keyword => 
      recLocation.includes(keyword) || recommendation.description?.toLowerCase().includes(keyword)
    );
  });

  if (matchesType) {
    return 10; // Moderate boost for matching destination type
  }

  // Check for repeat visit patterns
  const repeatVisits = preferenceAnalysis?.destinationPreferences?.repeatVisits || [];
  if (repeatVisits.length > 0) {
    // User likes to revisit places, boost similar destinations
    return 5;
  }

  return 0;
}

/**
 * Get keywords for destination type
 */
function getTypeKeywords(type) {
  const keywords = {
    urban: ['city', 'urban', 'metropolitan', 'downtown'],
    beach: ['beach', 'coast', 'island', 'seaside', 'ocean'],
    mountain: ['mountain', 'alpine', 'peak', 'hiking', 'ski'],
    cultural: ['museum', 'historic', 'heritage', 'cultural', 'ancient'],
  };
  return keywords[type] || [];
}

/**
 * Calculate budget alignment score
 * 
 * @param {Object} recommendation - Recommendation to score
 * @param {Object} preferenceAnalysis - Preference analysis
 * @returns {number} Score (-15 to +10)
 */
function calculateBudgetScore(recommendation, preferenceAnalysis) {
  const budgetPattern = preferenceAnalysis?.budgetPatterns;
  if (!budgetPattern || budgetPattern.averageSpend === 0) {
    return 0; // No budget data
  }

  const recBudget = extractBudgetFromString(recommendation.estimatedBudget);
  if (!recBudget) {
    return 0; // Can't determine budget
  }

  const avgSpend = budgetPattern.averageSpend;
  const budgetRange = budgetPattern.budgetRange;

  // Calculate percentage difference
  const percentDiff = Math.abs((recBudget - avgSpend) / avgSpend) * 100;

  if (percentDiff <= 20) {
    return 10; // Perfect match
  } else if (percentDiff <= 40) {
    return 5; // Good match
  } else if (percentDiff <= 60) {
    return 0; // Acceptable
  } else if (percentDiff <= 80) {
    return -5; // Stretching budget
  } else {
    return -15; // Way outside budget
  }
}

/**
 * Extract numeric budget from string (e.g., "$1500-2500" -> 2000)
 */
function extractBudgetFromString(budgetStr) {
  if (!budgetStr) return null;

  // Remove commas from the string first
  const cleanStr = budgetStr.replace(/,/g, '');

  // Extract numbers from string
  const numbers = cleanStr.match(/\d+/g);
  if (!numbers || numbers.length === 0) return null;

  // If range, take average
  if (numbers.length >= 2) {
    const min = parseInt(numbers[0], 10);
    const max = parseInt(numbers[1], 10);
    return (min + max) / 2;
  }

  return parseInt(numbers[0], 10);
}

/**
 * Calculate interest matching score
 * 
 * @param {Object} recommendation - Recommendation to score
 * @param {Object} userProfile - User profile
 * @param {Object} preferenceAnalysis - Preference analysis
 * @returns {number} Score (0 to +15)
 */
function calculateInterestScore(recommendation, userProfile, preferenceAnalysis) {
  const userInterests = preferenceAnalysis?.activityInterests?.combinedInterests || 
                        userProfile?.preferences?.interests || [];
  
  if (userInterests.length === 0) {
    return 0; // No interests to match
  }

  const recText = `${recommendation.title} ${recommendation.description} ${recommendation.highlights?.join(' ')}`.toLowerCase();

  // Count matching interests
  let matches = 0;
  userInterests.forEach(interest => {
    if (recText.includes(interest.toLowerCase())) {
      matches++;
    }
  });

  // Score based on match percentage
  const matchPercentage = (matches / userInterests.length) * 100;

  if (matchPercentage >= 50) {
    return 15; // Strong match
  } else if (matchPercentage >= 30) {
    return 10; // Good match
  } else if (matchPercentage >= 10) {
    return 5; // Some match
  }

  return 0;
}

/**
 * Calculate seasonal preference score
 * 
 * @param {Object} recommendation - Recommendation to score
 * @param {Object} preferenceAnalysis - Preference analysis
 * @returns {number} Score (0 to +10)
 */
function calculateSeasonalScore(recommendation, preferenceAnalysis) {
  const seasonalPrefs = preferenceAnalysis?.seasonalPreferences;
  if (!seasonalPrefs || seasonalPrefs.preferredSeasons.length === 0) {
    return 0;
  }

  const bestTime = recommendation.bestTimeToVisit?.toLowerCase() || '';
  const preferredSeasons = seasonalPrefs.preferredSeasons.map(s => s.season.toLowerCase());

  // Check if recommendation's best time matches preferred seasons
  const matches = preferredSeasons.some(season => bestTime.includes(season));

  return matches ? 10 : 0;
}

/**
 * Calculate travel style compatibility score
 * 
 * @param {Object} recommendation - Recommendation to score
 * @param {Object} preferenceAnalysis - Preference analysis
 * @returns {number} Score (0 to +10)
 */
function calculateStyleScore(recommendation, preferenceAnalysis) {
  const travelStyle = preferenceAnalysis?.travelStyleInsights?.style;
  if (!travelStyle) {
    return 0;
  }

  const recText = `${recommendation.title} ${recommendation.description}`.toLowerCase();
  const duration = recommendation.duration?.toLowerCase() || '';

  // Match style characteristics
  const styleMatches = {
    'spontaneous': ['quick', 'short', 'weekend', 'easy', 'accessible'],
    'explorer': ['adventure', 'discover', 'explore', 'remote', 'unique'],
    'social': ['group', 'social', 'nightlife', 'vibrant', 'lively'],
    'balanced': ['relaxing', 'mix', 'variety', 'balanced', 'moderate'],
    'weekend-warrior': ['short', 'quick', 'weekend', 'nearby', 'accessible'],
  };

  const keywords = styleMatches[travelStyle] || [];
  const matches = keywords.filter(keyword => 
    recText.includes(keyword) || duration.includes(keyword)
  ).length;

  if (matches >= 2) {
    return 10;
  } else if (matches === 1) {
    return 5;
  }

  return 0;
}

/**
 * Filter out recently visited destinations
 * Removes destinations visited within the last 6 months
 * 
 * @param {Array} recommendations - Recommendations to filter
 * @param {Array} travelHistory - Travel history
 * @returns {Array} Filtered recommendations
 */
function filterRecentlyVisited(recommendations, travelHistory) {
  if (!travelHistory || travelHistory.length === 0) {
    return recommendations;
  }

  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

  // Get recently visited destinations
  const recentDestinations = travelHistory
    .filter(booking => {
      if (!booking.details?.startDate) return false;
      const tripDate = new Date(booking.details.startDate);
      return tripDate >= sixMonthsAgo;
    })
    .map(booking => booking.details?.destination?.toLowerCase())
    .filter(Boolean);

  if (recentDestinations.length === 0) {
    return recommendations;
  }

  // Filter out recommendations matching recent destinations
  return recommendations.filter(rec => {
    const recLocation = rec.location?.toLowerCase() || '';
    
    // Check if recommendation matches any recent destination
    const isRecent = recentDestinations.some(dest => {
      // Extract city/country from both strings for comparison
      const destParts = dest.split(',').map(p => p.trim());
      return destParts.some(part => recLocation.includes(part));
    });

    return !isRecent;
  });
}

/**
 * Get personalization insights for debugging/logging
 * 
 * @param {Object} recommendation - Recommendation with personalization score
 * @param {Object} userProfile - User profile
 * @param {Array} travelHistory - Travel history
 * @param {Object} preferenceAnalysis - Preference analysis
 * @returns {Object} Detailed scoring breakdown
 */
function getPersonalizationInsights(recommendation, userProfile, travelHistory, preferenceAnalysis) {
  return {
    recommendationId: recommendation.id,
    title: recommendation.title,
    totalScore: recommendation.personalizationScore,
    breakdown: {
      similarityBoost: calculateSimilarityBoost(recommendation, travelHistory, preferenceAnalysis),
      budgetScore: calculateBudgetScore(recommendation, preferenceAnalysis),
      interestScore: calculateInterestScore(recommendation, userProfile, preferenceAnalysis),
      seasonalScore: calculateSeasonalScore(recommendation, preferenceAnalysis),
      styleScore: calculateStyleScore(recommendation, preferenceAnalysis),
    },
  };
}

module.exports = {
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
};
