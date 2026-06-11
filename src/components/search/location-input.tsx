'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';


import { apiClient } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

import type { UseFormRegisterReturn } from 'react-hook-form';

interface LocationInputProps {
  registration: UseFormRegisterReturn;
  error?: string;
  value?: string;
  onSelect: (location: string) => void;
}

export function LocationInput({ registration, error, value = '', onSelect }: LocationInputProps) {
  const [inputValue, setInputValue] = useState(value);
  const [open, setOpen] = useState(false);

  const { data } = useQuery({
    queryKey: queryKeys.locations.search(inputValue),
    queryFn: () => apiClient.getLocations({ search: inputValue, pageSize: 10 }),
    enabled: inputValue.length >= 2,
    staleTime: 30_000,
  });

  const suggestions = data?.items ?? [];

  return (
    <div className="relative">
      <label
        htmlFor="location"
        className="mb-1.5 block text-sm font-medium text-foreground"
      >
        Location <span className="text-destructive" aria-hidden="true">*</span>
      </label>

      <div className="relative">
        <svg
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
          <circle cx="12" cy="10" r="3" />
        </svg>

        <input
          {...registration}
          id="location"
          type="text"
          autoComplete="off"
          placeholder="e.g. Koramangala, Indiranagar…"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            registration.onChange(e);
            setOpen(true);
          }}
          onBlur={(e) => {
            registration.onBlur(e);
            setTimeout(() => setOpen(false), 150);
          }}
          onFocus={() => setOpen(true)}
          aria-invalid={!!error}
          aria-describedby={error ? 'location-error' : undefined}
          className={[
            'h-11 w-full rounded-lg border bg-card pl-10 pr-4 text-sm text-foreground',
            'placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring',
            'transition-colors',
            error ? 'border-destructive focus:ring-destructive' : 'border-border',
          ].join(' ')}
        />
      </div>

      {/* Suggestions dropdown */}
      {open && suggestions.length > 0 && (
        <ul
          role="listbox"
          aria-label="Location suggestions"
          className="absolute z-10 mt-1 max-h-52 w-full overflow-auto rounded-lg border border-border bg-card shadow-lg"
        >
          {suggestions.map((loc) => (
            <li
              key={loc.id}
              role="option"
              aria-selected={inputValue === loc.name}
              className="cursor-pointer px-4 py-2.5 text-sm text-foreground transition-colors hover:bg-accent"
              onMouseDown={() => {
                setInputValue(loc.name);
                onSelect(loc.name);
                setOpen(false);
              }}
            >
              <span className="font-medium">{loc.name}</span>
              <span className="ml-2 text-xs text-muted-foreground">{loc.city}</span>
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p id="location-error" role="alert" className="mt-1.5 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
