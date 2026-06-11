import Link from 'next/link';

import { Footer } from '@/components/layout/footer';
import { Header } from '@/components/layout/header';

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex flex-1 flex-col">
        {/* Hero */}
        <section className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 py-24 text-center sm:px-6">
          {/* Background gradient */}
          <div
            className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-b from-primary/5 via-transparent to-transparent"
            aria-hidden="true"
          />

          <div className="mx-auto max-w-3xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-sm font-medium text-primary">
              <span aria-hidden="true">✨</span>
              AI-Powered Recommendations
            </div>

            <h1 className="mt-4 text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Find Your Next Favourite{' '}
              <span className="text-primary">Bengaluru Restaurant</span>
            </h1>

            <p className="mt-6 text-lg leading-8 text-muted-foreground sm:text-xl">
              Get personalised restaurant recommendations powered by Gemini AI.
              Filter by location, rating, cuisine, and price — and let AI explain
              why each pick is perfect for you.
            </p>

            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                href="/recommend"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 text-base font-medium text-primary-foreground transition-all hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto"
              >
                Get Recommendations
                <span aria-hidden="true">→</span>
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-border bg-transparent px-6 text-base font-medium text-foreground transition-all hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-auto"
              >
                How it works
              </a>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="how-it-works" className="border-t border-border bg-muted/30 py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="mb-12 text-center text-3xl font-bold text-foreground">How it works</h2>

            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f, i) => (
                <div
                  key={f.title}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-card p-6"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-2xl">
                    {f.icon}
                  </div>
                  <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {i + 1}
                  </div>
                  <h3 className="text-lg font-semibold text-foreground">{f.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{f.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="py-20">
          <div className="mx-auto max-w-2xl px-4 text-center sm:px-6">
            <h2 className="text-3xl font-bold text-foreground">
              Ready to discover great food?
            </h2>
            <p className="mt-4 text-muted-foreground">
              Join thousands of food lovers finding hidden gems across Bengaluru.
            </p>
            <div className="mt-8">
              <Link
                href="/recommend"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-base font-medium text-primary-foreground transition-all hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Start Exploring
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

const FEATURES = [
  {
    icon: '📍',
    title: 'Choose your area',
    description:
      'Select any neighbourhood in Bengaluru. Our database covers 100+ locations from Koramangala to Whitefield.',
  },
  {
    icon: '🎯',
    title: 'Set your preferences',
    description:
      'Filter by minimum rating, cuisine type, and price range so you only see restaurants that match your mood.',
  },
  {
    icon: '✨',
    title: 'Get AI-ranked results',
    description:
      'Gemini AI analyses your preferences and ranks restaurants with personalised explanations for every pick.',
  },
];
