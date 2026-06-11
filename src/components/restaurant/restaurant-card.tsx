'use client';

import { motion } from 'framer-motion';

import { Badge } from '@/components/shared/badge';
import { Card, CardContent, CardHeader } from '@/components/shared/card';
import type { Recommendation } from '@/services/recommendation/types';

interface RestaurantCardProps {
  recommendation: Recommendation;
  rank: number;
  onClick: () => void;
}

function RatingBadge({ rating }: { rating: number }) {
  const variant =
    rating >= 4.5 ? 'success' : rating >= 4.0 ? 'secondary' : 'warning';
  return (
    <Badge variant={variant} className="flex items-center gap-1 text-sm">
      <span aria-hidden="true">★</span>
      {rating.toFixed(1)}
    </Badge>
  );
}

export function RestaurantCard({ recommendation, rank, onClick }: RestaurantCardProps) {
  const { restaurant, cuisines, explanation } = recommendation;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: rank * 0.06, duration: 0.3 }}
    >
      <Card
        className="cursor-pointer transition-shadow hover:shadow-md focus-within:ring-2 focus-within:ring-ring"
        onClick={onClick}
        role="article"
        aria-label={`${restaurant.name}, ranked #${rank}`}
      >
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              {/* Rank badge */}
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                {rank}
              </span>
              <div>
                <h3 className="font-semibold text-card-foreground leading-snug">{restaurant.name}</h3>
                {restaurant.listed_in_city && (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {restaurant.listed_in_city}
                  </p>
                )}
              </div>
            </div>

            <div className="shrink-0">
              {restaurant.rating !== null && <RatingBadge rating={Number(restaurant.rating)} />}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {/* Metadata chips */}
          <div className="flex flex-wrap gap-1.5">
            {cuisines.slice(0, 3).map((c) => (
              <Badge key={c} variant="outline" className="text-xs">
                {c}
              </Badge>
            ))}
            {restaurant.cost_for_two && (
              <Badge variant="secondary" className="text-xs">
                ₹{restaurant.cost_for_two} for 2
              </Badge>
            )}
            {restaurant.votes && (
              <Badge variant="secondary" className="text-xs">
                {restaurant.votes.toLocaleString()} votes
              </Badge>
            )}
            {restaurant.online_order && (
              <Badge variant="secondary" className="text-xs">
                Online order
              </Badge>
            )}
          </div>

          {/* AI explanation */}
          {explanation && (
            <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{explanation}</p>
          )}

          {/* View details hint */}
          <p className="mt-3 text-xs text-primary">View details →</p>
        </CardContent>
      </Card>
    </motion.div>
  );
}
