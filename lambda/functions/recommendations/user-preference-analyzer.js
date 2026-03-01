/**
 * User Preference Analyzer
 * 
 * Analyzes user profiles, travel history, and booking patterns to build
 * a comprehensive understanding of user preferences for enhanced recommendations.
 * 
 * Extracts insights including:
 * - Preferred destinations and regions
 * - Travel styles and patterns
 * - Budget patterns and spending habits
 * - Seasonal preferences
 * - Interests and activity preferences
 */

/**
 * Analyze user preferences from profile and travel history
 * 
 * @param {Object} userProfile - User profile from DynamoDB
 * @param {Array} travelHistory - Array of past bookings
 * @returns {Object} Comprehensive preference analysis
 */
function analyzeUserPreferences(userProfile, travelHistory = []) {
  const analysis = {
    // Core preferences from profile
    explicitPreferences: extractExplicitPreferences(userProfile),
    
    // Inferred from travel history
    destinationPreferences: analyzeDestinationPreferences(travelHistory),
    travelStyleInsights: analyzeTravelStyle(travelHistory),
    budgetPatterns: analyzeBudgetPatterns(travelHistory),
    seasonalPreferences: analyzeSeasonalPreferences(travelHistory),
    activityInterests: analyzeActivityInterests(userProfile, travelHistory),
    
    // Metadata
    analysisMetadata: {
      totalTrips: travelHistory.length,
      hasHistory: travelHistory.length > 0,
      confidenceScore: calculateConfidenceScore(userProfile, travelHistory),
      analyzedAt: new Date().toISOString(),
    },
  };

  return analysis;
}

/**
 * Extract explicit preferences from user profile
 */
function extractExplicitPreferences(userProfile) {
  const preferences = userProfile.preferences || {};
  
  return {
    budget: preferences.budget || 'moderate',
    travelStyle: preferences.travelStyle || 'balanced',
    interests: Array.isArray(preferences.interests) ? preferences.interests : [],
    preferredRegions: preferences.preferredRegions || [],
    travelPace: preferences.travelPace || 'moderate',
    accommodationType: preferences.accommodationType || 'hotel',
  };
}

/**
 * Analyze destination preferences from travel history
 */
function analyzeDestinationPreferences(travelHistory) {
  if (travelHistory.length === 0) {
    return {
      visitedDestinations: [],
      preferredRegions: [],
      destinationTypes: [],
      repeatVisits: [],
    };
  }

  const destinations = travelHistory
    .map(booking => booking.details?.destination)
    .filter(Boolean);

  // Count destination frequency
  const destinationCounts = {};
  destinations.forEach(dest => {
    destinationCounts[dest] = (destinationCounts[dest] || 0) + 1;
  });

  // Identify repeat visits
  const repeatVisits = Object.entries(destinationCounts)
    .filter(([_, count]) => count > 1)
    .map(([dest, count]) => ({ destination: dest, visits: count }))
    .sort((a, b) => b.visits - a.visits);

  // Extract regions (simplified - assumes format "City, Country")
  const regions = destinations
    .map(dest => {
      const parts = dest.split(',');
      return parts.length > 1 ? parts[parts.length - 1].trim() : dest;
    })
    .filter(Boolean);

  const regionCounts = {};
  regions.forEach(region => {
    regionCounts[region] = (regionCounts[region] || 0) + 1;
  });

  const preferredRegions = Object.entries(regionCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([region, count]) => ({ region, visits: count }));

  // Categorize destination types (urban, beach, mountain, etc.)
  const destinationTypes = categorizeDestinations(destinations);

  return {
    visitedDestinations: [...new Set(destinations)],
    preferredRegions,
    destinationTypes,
    repeatVisits,
  };
}

/**
 * Categorize destinations by type (simplified heuristic)
 */
function categorizeDestinations(destinations) {
  const categories = {
    urban: 0,
    beach: 0,
    mountain: 0,
    cultural: 0,
  };

  // Simple keyword-based categorization
  const keywords = {
    urban: ['city', 'york', 'london', 'tokyo', 'paris', 'berlin'],
    beach: ['beach', 'coast', 'island', 'bali', 'maldives', 'hawaii'],
    mountain: ['mountain', 'alps', 'himalaya', 'rockies', 'andes'],
    cultural: ['rome', 'athens', 'kyoto', 'cairo', 'jerusalem'],
  };

  destinations.forEach(dest => {
    const lowerDest = dest.toLowerCase();
    Object.entries(keywords).forEach(([category, words]) => {
      if (words.some(word => lowerDest.includes(word))) {
        categories[category]++;
      }
    });
  });

  return Object.entries(categories)
    .filter(([_, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([type, count]) => ({ type, frequency: count }));
}

/**
 * Analyze travel style from booking patterns
 */
function analyzeTravelStyle(travelHistory) {
  if (travelHistory.length === 0) {
    return {
      style: 'unknown',
      patterns: [],
      insights: [],
    };
  }

  const patterns = {
    averageDuration: calculateAverageDuration(travelHistory),
    averageTravelers: calculateAverageTravelers(travelHistory),
    bookingLeadTime: calculateBookingLeadTime(travelHistory),
    tripFrequency: calculateTripFrequency(travelHistory),
    preferredBookingType: analyzeBookingTypes(travelHistory),
  };

  // Infer travel style from patterns
  const style = inferTravelStyle(patterns);
  const insights = generateStyleInsights(patterns, style);

  return {
    style,
    patterns,
    insights,
  };
}

/**
 * Calculate average trip duration in days
 */
function calculateAverageDuration(travelHistory) {
  const durations = travelHistory
    .filter(booking => booking.details?.startDate && booking.details?.endDate)
    .map(booking => {
      const start = new Date(booking.details.startDate);
      const end = new Date(booking.details.endDate);
      return Math.ceil((end - start) / (1000 * 60 * 60 * 24));
    })
    .filter(duration => duration > 0);

  if (durations.length === 0) return 0;

  const avg = durations.reduce((sum, d) => sum + d, 0) / durations.length;
  return Math.round(avg);
}

/**
 * Calculate average number of travelers
 */
function calculateAverageTravelers(travelHistory) {
  const travelerCounts = travelHistory
    .map(booking => booking.details?.travelers)
    .filter(count => typeof count === 'number' && count > 0);

  if (travelerCounts.length === 0) return 1;

  const avg = travelerCounts.reduce((sum, c) => sum + c, 0) / travelerCounts.length;
  return Math.round(avg * 10) / 10; // Round to 1 decimal
}

/**
 * Calculate average booking lead time in days
 */
function calculateBookingLeadTime(travelHistory) {
  const leadTimes = travelHistory
    .filter(booking => booking.createdAt && booking.details?.startDate)
    .map(booking => {
      const booked = new Date(booking.createdAt);
      const travel = new Date(booking.details.startDate);
      return Math.ceil((travel - booked) / (1000 * 60 * 60 * 24));
    })
    .filter(days => days > 0);

  if (leadTimes.length === 0) return 0;

  const avg = leadTimes.reduce((sum, d) => sum + d, 0) / leadTimes.length;
  return Math.round(avg);
}

/**
 * Calculate trip frequency (trips per year)
 */
function calculateTripFrequency(travelHistory) {
  if (travelHistory.length === 0) return 0;

  const dates = travelHistory
    .map(booking => booking.details?.startDate)
    .filter(Boolean)
    .map(date => new Date(date))
    .sort((a, b) => a - b);

  if (dates.length < 2) return travelHistory.length;

  const firstTrip = dates[0];
  const lastTrip = dates[dates.length - 1];
  const yearsDiff = (lastTrip - firstTrip) / (1000 * 60 * 60 * 24 * 365);

  if (yearsDiff < 0.1) return travelHistory.length; // Less than a month

  return Math.round((travelHistory.length / yearsDiff) * 10) / 10;
}

/**
 * Analyze booking type preferences
 */
function analyzeBookingTypes(travelHistory) {
  const typeCounts = {};
  
  travelHistory.forEach(booking => {
    const type = booking.type || 'unknown';
    typeCounts[type] = (typeCounts[type] || 0) + 1;
  });

  const sorted = Object.entries(typeCounts)
    .sort((a, b) => b[1] - a[1]);

  return sorted.length > 0 ? sorted[0][0] : 'package';
}

/**
 * Infer travel style from patterns
 */
function inferTravelStyle(patterns) {
  const { averageDuration, averageTravelers, bookingLeadTime } = patterns;

  // Short trips, solo/couple, last-minute = spontaneous
  if (averageDuration <= 4 && averageTravelers <= 2 && bookingLeadTime < 30) {
    return 'spontaneous';
  }

  // Long trips, planned ahead = explorer
  if (averageDuration >= 10 && bookingLeadTime > 60) {
    return 'explorer';
  }

  // Group travel = social
  if (averageTravelers >= 3) {
    return 'social';
  }

  // Moderate duration, moderate planning = balanced
  if (averageDuration >= 5 && averageDuration <= 9) {
    return 'balanced';
  }

  // Short, frequent trips = weekend warrior
  if (averageDuration <= 4 && patterns.tripFrequency > 4) {
    return 'weekend-warrior';
  }

  return 'balanced';
}

/**
 * Generate insights about travel style
 */
function generateStyleInsights(patterns, style) {
  const insights = [];

  if (patterns.averageDuration > 0) {
    insights.push(`Typically travels for ${patterns.averageDuration} days`);
  }

  if (patterns.averageTravelers > 1) {
    insights.push(`Usually travels with ${Math.floor(patterns.averageTravelers)} people`);
  } else {
    insights.push('Prefers solo or couple travel');
  }

  if (patterns.bookingLeadTime > 90) {
    insights.push('Plans trips well in advance');
  } else if (patterns.bookingLeadTime < 30) {
    insights.push('Tends to book trips last-minute');
  }

  if (patterns.tripFrequency >= 4) {
    insights.push('Frequent traveler');
  } else if (patterns.tripFrequency < 2) {
    insights.push('Occasional traveler');
  }

  return insights;
}

/**
 * Analyze budget patterns from travel history
 */
function analyzeBudgetPatterns(travelHistory) {
  if (travelHistory.length === 0) {
    return {
      averageSpend: 0,
      budgetRange: 'unknown',
      spendingTrend: 'stable',
      insights: [],
    };
  }

  const costs = travelHistory
    .map(booking => booking.details?.totalCost)
    .filter(cost => typeof cost === 'number' && cost > 0);

  if (costs.length === 0) {
    return {
      averageSpend: 0,
      budgetRange: 'unknown',
      spendingTrend: 'stable',
      insights: [],
    };
  }

  const averageSpend = costs.reduce((sum, c) => sum + c, 0) / costs.length;
  const minSpend = Math.min(...costs);
  const maxSpend = Math.max(...costs);

  // Categorize budget range
  let budgetRange = 'moderate';
  if (averageSpend < 1000) {
    budgetRange = 'budget';
  } else if (averageSpend > 3000) {
    budgetRange = 'luxury';
  }

  // Analyze spending trend (increasing, decreasing, stable)
  const spendingTrend = analyzeSpendingTrend(costs);

  const insights = [];
  insights.push(`Average trip cost: $${Math.round(averageSpend)}`);
  insights.push(`Budget range: $${Math.round(minSpend)} - $${Math.round(maxSpend)}`);
  
  if (spendingTrend === 'increasing') {
    insights.push('Spending on travel has been increasing');
  } else if (spendingTrend === 'decreasing') {
    insights.push('Spending on travel has been decreasing');
  }

  return {
    averageSpend: Math.round(averageSpend),
    budgetRange,
    spendingTrend,
    insights,
  };
}

/**
 * Analyze spending trend
 */
function analyzeSpendingTrend(costs) {
  if (costs.length < 3) return 'stable';

  const midpoint = Math.floor(costs.length / 2);
  const firstHalf = costs.slice(0, midpoint);
  const secondHalf = costs.slice(midpoint);

  const avgFirst = firstHalf.reduce((sum, c) => sum + c, 0) / firstHalf.length;
  const avgSecond = secondHalf.reduce((sum, c) => sum + c, 0) / secondHalf.length;

  const percentChange = ((avgSecond - avgFirst) / avgFirst) * 100;

  if (percentChange > 15) return 'increasing';
  if (percentChange < -15) return 'decreasing';
  return 'stable';
}

/**
 * Analyze seasonal preferences from travel history
 */
function analyzeSeasonalPreferences(travelHistory) {
  if (travelHistory.length === 0) {
    return {
      preferredSeasons: [],
      preferredMonths: [],
      insights: [],
    };
  }

  const months = travelHistory
    .map(booking => booking.details?.startDate)
    .filter(Boolean)
    .map(date => new Date(date).getMonth()); // 0-11

  const monthCounts = {};
  months.forEach(month => {
    monthCounts[month] = (monthCounts[month] || 0) + 1;
  });

  // Map months to seasons
  const seasonCounts = {
    winter: 0,
    spring: 0,
    summer: 0,
    fall: 0,
  };

  months.forEach(month => {
    if (month === 11 || month === 0 || month === 1) seasonCounts.winter++;
    else if (month >= 2 && month <= 4) seasonCounts.spring++;
    else if (month >= 5 && month <= 7) seasonCounts.summer++;
    else seasonCounts.fall++;
  });

  const preferredSeasons = Object.entries(seasonCounts)
    .filter(([_, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([season, count]) => ({ season, trips: count }));

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const preferredMonths = Object.entries(monthCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([month, count]) => ({ month: monthNames[parseInt(month)], trips: count }));

  const insights = [];
  if (preferredSeasons.length > 0) {
    insights.push(`Most travels in ${preferredSeasons[0].season}`);
  }
  if (preferredMonths.length > 0) {
    insights.push(`Favorite travel month: ${preferredMonths[0].month}`);
  }

  return {
    preferredSeasons,
    preferredMonths,
    insights,
  };
}

/**
 * Analyze activity interests from profile and history
 */
function analyzeActivityInterests(userProfile, travelHistory) {
  const explicitInterests = userProfile.preferences?.interests || [];
  
  // In a real implementation, we would extract activities from booking details
  // For now, we'll use explicit interests and infer from destination types
  const inferredInterests = inferInterestsFromHistory(travelHistory);

  // Combine and deduplicate
  const allInterests = [...new Set([...explicitInterests, ...inferredInterests])];

  return {
    explicitInterests,
    inferredInterests,
    combinedInterests: allInterests,
    topInterests: allInterests.slice(0, 5),
  };
}

/**
 * Infer interests from travel history
 */
function inferInterestsFromHistory(travelHistory) {
  const interests = [];
  
  // Simple heuristic based on destinations
  const destinations = travelHistory
    .map(booking => booking.details?.destination?.toLowerCase())
    .filter(Boolean);

  const interestKeywords = {
    'culture': ['rome', 'paris', 'kyoto', 'athens', 'museum'],
    'beach': ['beach', 'island', 'coast', 'maldives', 'bali'],
    'adventure': ['mountain', 'hiking', 'alps', 'trek'],
    'food': ['tokyo', 'bangkok', 'italy', 'france'],
    'nightlife': ['vegas', 'ibiza', 'bangkok', 'berlin'],
    'nature': ['national park', 'safari', 'wildlife'],
  };

  Object.entries(interestKeywords).forEach(([interest, keywords]) => {
    const matches = destinations.filter(dest => 
      keywords.some(keyword => dest.includes(keyword))
    );
    if (matches.length > 0) {
      interests.push(interest);
    }
  });

  return interests;
}

/**
 * Calculate confidence score for the analysis
 * Based on amount of data available
 */
function calculateConfidenceScore(userProfile, travelHistory) {
  let score = 0;

  // Profile completeness (max 40 points)
  const preferences = userProfile.preferences || {};
  if (preferences.budget) score += 10;
  if (preferences.travelStyle) score += 10;
  if (preferences.interests && preferences.interests.length > 0) score += 10;
  if (preferences.preferredRegions && preferences.preferredRegions.length > 0) score += 10;

  // Travel history (max 60 points)
  const historyCount = travelHistory.length;
  if (historyCount >= 1) score += 15;
  if (historyCount >= 3) score += 15;
  if (historyCount >= 5) score += 15;
  if (historyCount >= 10) score += 15;

  return Math.min(score, 100);
}

/**
 * Generate a summary of user preferences for AI prompts
 */
function generatePreferenceSummary(analysis) {
  const parts = [];

  // Explicit preferences
  const explicit = analysis.explicitPreferences;
  parts.push(`Budget: ${explicit.budget}`);
  parts.push(`Travel style: ${explicit.travelStyle}`);
  
  if (explicit.interests.length > 0) {
    parts.push(`Interests: ${explicit.interests.join(', ')}`);
  }

  // Travel patterns
  if (analysis.travelStyleInsights.patterns.averageDuration > 0) {
    parts.push(`Typical trip duration: ${analysis.travelStyleInsights.patterns.averageDuration} days`);
  }

  // Destinations
  if (analysis.destinationPreferences.preferredRegions.length > 0) {
    const topRegions = analysis.destinationPreferences.preferredRegions
      .slice(0, 3)
      .map(r => r.region)
      .join(', ');
    parts.push(`Preferred regions: ${topRegions}`);
  }

  // Budget insights
  if (analysis.budgetPatterns.averageSpend > 0) {
    parts.push(`Average spend: $${analysis.budgetPatterns.averageSpend}`);
  }

  // Seasonal preferences
  if (analysis.seasonalPreferences.preferredSeasons.length > 0) {
    parts.push(`Preferred season: ${analysis.seasonalPreferences.preferredSeasons[0].season}`);
  }

  // Confidence
  parts.push(`Analysis confidence: ${analysis.analysisMetadata.confidenceScore}%`);

  return parts.join(' | ');
}

module.exports = {
  analyzeUserPreferences,
  extractExplicitPreferences,
  analyzeDestinationPreferences,
  analyzeTravelStyle,
  analyzeBudgetPatterns,
  analyzeSeasonalPreferences,
  analyzeActivityInterests,
  calculateConfidenceScore,
  generatePreferenceSummary,
};
