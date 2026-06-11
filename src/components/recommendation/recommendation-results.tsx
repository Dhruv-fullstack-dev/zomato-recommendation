'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';

import { RestaurantCard } from '@/components/restaurant/restaurant-card';
import { RestaurantDetailDrawer } from '@/components/restaurant/restaurant-detail-drawer';
import { Badge } from '@/components/shared/badge';
import type { Recommendation, RecommendationResponse } from '@/services/recommendation/types';

interface RecommendationResultsProps {
  data: RecommendationResponse;
}

export function RecommendationResults({ data }: RecommendationResultsProps) {
  const [selected, setSelected] = useState<Recommendation | null>(null);
  const { recommendations, totalMatches, aiGenerated, message } = data;

  return (
    <section aria-label="Recommendation results">
      {/* Summary bar */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="mb-5 flex flex-wrap items-center gap-2"
      >
        <span className="text-sm font-medium text-foreground">
          {recommendations.length} recommendations
        </span>
        {totalMatches > recommendations.length && (
          <span className="text-xs text-muted-foreground">
            (from {totalMatches} matches)
          </span>
        )}
        <Badge variant={aiGenerated ? 'default' : 'secondary'}>
          {aiGenerated ? '✨ AI-ranked' : 'Deterministic ranking'}
        </Badge>
        {message && (
          <span className="text-xs text-muted-foreground">{message}</span>
        )}
      </motion.div>

      {/* Cards */}
      <AnimatePresence>
        <div className="space-y-4">
          {recommendations.map((rec) => (
            <RestaurantCard
              key={rec.restaurant.id}
              recommendation={rec}
              rank={rec.rank}
              onClick={() => setSelected(rec)}
            />
          ))}
        </div>
      </AnimatePresence>

      {/* Detail drawer */}
      <RestaurantDetailDrawer
        recommendation={selected}
        open={!!selected}
        onClose={() => setSelected(null)}
        aiGenerated={aiGenerated}
      />
    </section>
  );
}
