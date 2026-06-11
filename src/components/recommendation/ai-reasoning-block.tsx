'use client';

import { motion } from 'framer-motion';

interface AIReasoningBlockProps {
  explanation: string;
  aiGenerated: boolean;
  score?: number;
}

export function AIReasoningBlock({ explanation, aiGenerated, score }: AIReasoningBlockProps) {
  if (!explanation) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="rounded-lg border border-primary/20 bg-primary/5 p-4"
      aria-label="AI reasoning"
    >
      <div className="mb-2 flex items-center gap-2">
        <span className="text-base" role="img" aria-label="AI sparkle">✨</span>
        <span className="text-xs font-semibold uppercase tracking-wider text-primary">
          {aiGenerated ? 'AI Reasoning' : 'Why this pick'}
        </span>
        {score !== undefined && (
          <span className="ml-auto text-xs text-muted-foreground">
            Score: {score.toFixed(2)}
          </span>
        )}
      </div>
      <p className="text-sm leading-relaxed text-foreground">{explanation}</p>
    </motion.div>
  );
}
