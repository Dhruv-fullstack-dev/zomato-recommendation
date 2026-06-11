'use client';

import { useController } from 'react-hook-form';

import type { Control, FieldValues, Path } from 'react-hook-form';

interface PriceRangeSelectorProps<T extends FieldValues> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: Control<T, any, any>;
  minName: Path<T>;
  maxName: Path<T>;
  error?: string;
}

const PRICE_OPTIONS = [
  { label: 'Any', value: '' },
  { label: '< ₹300', value: '300', type: 'max' },
  { label: '₹300–₹600', min: '300', max: '600' },
  { label: '₹600–₹1000', min: '600', max: '1000' },
  { label: '₹1000+', value: '1000', type: 'min' },
];

export function PriceRangeSelector<T extends FieldValues>({
  control,
  minName,
  maxName,
  error,
}: PriceRangeSelectorProps<T>) {
  const { field: minField } = useController({ control, name: minName });
  const { field: maxField } = useController({ control, name: maxName });

  const currentMin = minField.value as number | undefined;
  const currentMax = maxField.value as number | undefined;

  function getActive(opt: (typeof PRICE_OPTIONS)[number]) {
    if (!opt.value && !('min' in opt)) {
      return !currentMin && !currentMax;
    }
    if ('min' in opt) {
      return currentMin === Number(opt.min) && currentMax === Number(opt.max);
    }
    if (opt.type === 'max') return currentMax === Number(opt.value) && !currentMin;
    if (opt.type === 'min') return currentMin === Number(opt.value) && !currentMax;
    return false;
  }

  function select(opt: (typeof PRICE_OPTIONS)[number]) {
    if (!opt.value && !('min' in opt)) {
      minField.onChange(undefined);
      maxField.onChange(undefined);
    } else if ('min' in opt) {
      minField.onChange(opt.min ? Number(opt.min) : undefined);
      maxField.onChange(opt.max ? Number(opt.max) : undefined);
    } else if (opt.type === 'max') {
      minField.onChange(undefined);
      maxField.onChange(Number(opt.value));
    } else if (opt.type === 'min') {
      minField.onChange(Number(opt.value));
      maxField.onChange(undefined);
    }
  }

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-foreground">
        Price Range <span className="text-xs text-muted-foreground">(optional)</span>
      </p>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Price range options">
        {PRICE_OPTIONS.map((opt) => {
          const label = opt.label;
          const active = getActive(opt);
          return (
            <button
              key={label}
              type="button"
              aria-pressed={active}
              onClick={() => select(opt)}
              className={[
                'rounded-lg border px-3 py-2 text-sm font-medium transition-all',
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-foreground hover:border-primary/50 hover:bg-accent',
              ].join(' ')}
            >
              {label}
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="mt-1.5 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
