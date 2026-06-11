'use client';

import { Badge } from '@/components/shared/badge';
import { Drawer } from '@/components/shared/drawer';
import type { Recommendation } from '@/services/recommendation/types';

import { AIReasoningBlock } from '../recommendation/ai-reasoning-block';

interface RestaurantDetailDrawerProps {
  recommendation: Recommendation | null;
  open: boolean;
  onClose: () => void;
  aiGenerated: boolean;
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border py-2.5 text-sm last:border-0">
      <span className="font-medium text-muted-foreground">{label}</span>
      <span className="text-right text-foreground">{value}</span>
    </div>
  );
}

export function RestaurantDetailDrawer({
  recommendation,
  open,
  onClose,
  aiGenerated,
}: RestaurantDetailDrawerProps) {
  if (!recommendation) return null;
  const { restaurant, cuisines, explanation, rank, score } = recommendation;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={restaurant.name}
    >
      <div className="space-y-6">
        {/* Rating + rank */}
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <span className="text-2xl font-bold text-primary">#{rank}</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold text-foreground">
                {restaurant.rating !== null ? Number(restaurant.rating).toFixed(1) : 'N/A'}
              </span>
              <span className="text-sm text-muted-foreground">/ 5.0</span>
            </div>
            <p className="text-xs text-muted-foreground">{restaurant.votes?.toLocaleString()} votes</p>
          </div>
        </div>

        {/* AI reasoning */}
        <AIReasoningBlock explanation={explanation} aiGenerated={aiGenerated} score={score} />

        {/* Details */}
        <div className="rounded-lg border border-border bg-muted/30 px-4">
          {restaurant.listed_in_city && (
            <DetailRow label="City" value={restaurant.listed_in_city} />
          )}
          {restaurant.address && (
            <DetailRow label="Address" value={restaurant.address} />
          )}
          {restaurant.cost_for_two && (
            <DetailRow label="Cost for two" value={`₹${restaurant.cost_for_two}`} />
          )}
          {restaurant.rest_type && (
            <DetailRow label="Type" value={restaurant.rest_type} />
          )}
          <DetailRow
            label="Online order"
            value={restaurant.online_order ? '✓ Available' : '✗ Not available'}
          />
          <DetailRow
            label="Table booking"
            value={restaurant.book_table ? '✓ Available' : '✗ Not available'}
          />
        </div>

        {/* Cuisines */}
        {cuisines.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Cuisines
            </p>
            <div className="flex flex-wrap gap-2">
              {cuisines.map((c) => (
                <Badge key={c} variant="outline">
                  {c}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {/* Dish liked */}
        {restaurant.dish_liked && (
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Popular dishes
            </p>
            <p className="text-sm text-foreground">{restaurant.dish_liked}</p>
          </div>
        )}
      </div>
    </Drawer>
  );
}
