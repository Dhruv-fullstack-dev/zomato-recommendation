'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Button } from '@/components/shared/button';

import { CuisineSelector } from './cuisine-selector';
import { LocationInput } from './location-input';
import { PriceRangeSelector } from './price-range-selector';
import { RatingSelector } from './rating-selector';

const SearchSchema = z.object({
  location: z.string().trim().min(1, 'Please enter a location'),
  minRating: z
    .string()
    .min(1, 'Please select a minimum rating')
    .transform(Number)
    .pipe(z.number().min(0).max(5)),
  cuisine: z.string().optional(),
  priceMin: z.number().positive().optional(),
  priceMax: z.number().positive().optional(),
});

/** The INPUT type (what the HTML form fields hold before Zod transforms). */
type SearchFormInput = z.input<typeof SearchSchema>;

/** The OUTPUT type (what the submit handler receives after Zod transforms). */
export type SearchFormValues = z.output<typeof SearchSchema>;

interface RecommendationSearchFormProps {
  defaultValues?: Partial<SearchFormValues>;
  onSubmit: (values: SearchFormValues) => void;
  loading?: boolean;
}

export function RecommendationSearchForm({
  defaultValues,
  onSubmit,
  loading = false,
}: RecommendationSearchFormProps) {
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<SearchFormInput, unknown, SearchFormValues>({
    resolver: zodResolver(SearchSchema),
    defaultValues: {
      location: defaultValues?.location ?? '',
      minRating: defaultValues?.minRating !== undefined ? String(defaultValues.minRating) : '',
      cuisine: defaultValues?.cuisine ?? '',
      priceMin: defaultValues?.priceMin,
      priceMax: defaultValues?.priceMax,
    },
  });

  return (
    <motion.form
      onSubmit={handleSubmit(onSubmit)}
      aria-label="Restaurant search form"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-5"
      noValidate
    >
      {/* Row 1: Location + Rating */}
      <div className="grid gap-5 sm:grid-cols-2">
        <LocationInput
          registration={register('location')}
          error={errors.location?.message}
          value={defaultValues?.location}
          onSelect={(loc) => setValue('location', loc, { shouldValidate: true })}
        />
        <RatingSelector
          registration={register('minRating')}
          error={errors.minRating?.message}
        />
      </div>

      {/* Row 2: Cuisine */}
      <CuisineSelector
        registration={register('cuisine')}
        error={errors.cuisine?.message}
      />

      {/* Row 3: Price range */}
      <PriceRangeSelector
        control={control}
        minName="priceMin"
        maxName="priceMax"
        error={errors.priceMin?.message ?? errors.priceMax?.message}
      />

      {/* Submit */}
      <Button type="submit" loading={loading} size="lg" className="w-full">
        {loading ? 'Finding restaurants…' : 'Get AI Recommendations'}
      </Button>
    </motion.form>
  );
}
