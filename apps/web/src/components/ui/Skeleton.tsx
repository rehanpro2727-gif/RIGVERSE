// RIGVERSE — Skeleton UI components for loading states.
// Lightweight animated placeholders that mirror real content shapes.

'use client';

import { motion } from 'framer-motion';

const pulse = {
  animate: {
    opacity: [0.4, 0.8, 0.4],
  },
  transition: {
    duration: 1.4,
    ease: 'ease-in-out',
    repeat: Infinity,
  },
};

// Base skeleton block.
function SkeletonBlock({
  className = '',
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <motion.div
      className={['rounded-lg bg-white/[0.06] border border-white/[0.04]', className].filter(Boolean).join(' ')}
      style={style as any}
      variants={pulse}
      initial="animate"
      animate="animate"
    />
  );
}

// Skeleton line (text).
export function SkeletonLine({ width = '100%', height = 16, className = '' }: { width?: string | number; height?: number; className?: string }) {
  return <SkeletonBlock className={className} style={{ width, height, minHeight: height }} />;
}

// Skeleton circle (avatar / avatar-like).
export function SkeletonCircle({ size = 40, className = '' }: { size?: number; className?: string }) {
  return <SkeletonBlock className={className} style={{ width: size, height: size, borderRadius: '9999px', minHeight: size }} />;
}

// Skeleton card — full card-shaped placeholder.
export function SkeletonCard({ className = '' }: { className?: string }) {
  return (
    <motion.div
      className={['p-5 rounded-xl border border-white/[0.06] glass-panel', className].filter(Boolean).join(' ')}
      variants={pulse}
      initial="animate"
      animate="animate"
    >
      <SkeletonLine width="40%" height={20} className="mb-3" />
      <SkeletonLine width="70%" height={14} className="mb-2" />
      <SkeletonLine width="100%" height={14} />
    </motion.div>
  );
}

// Skeleton grid — multiple cards in a grid.
export function SkeletonGrid({ count = 6, className = '' }: { count?: number; className?: string }) {
  return (
    <div className={['grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6', className].filter(Boolean).join(' ')}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

// Skeleton list — vertical list of skeleton items.
export function SkeletonList({ count = 5, className = '' }: { count?: number; className?: string }) {
  return (
    <div className={['space-y-3', className].filter(Boolean).join(' ')}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex gap-3 p-3 rounded-lg bg-white/[0.03] border border-white/[0.04]">
          <SkeletonCircle size={36} />
          <div className="flex-1">
            <SkeletonLine width="60%" height={14} className="mb-2" />
            <SkeletonLine width="100%" height={12} />
          </div>
        </div>
      ))}
    </div>
  );
}

// Skeleton price grid — mirrors the Live Price Calculator layout.
export function SkeletonPriceGrid({ className = '' }: { className?: string }) {
  return (
    <div className={['grid grid-cols-1 md:grid-cols-3 gap-6', className].filter(Boolean).join(' ')}>
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex flex-col gap-1">
          <SkeletonLine width="40%" height={14} className="text-rigverse-muted" />
          <SkeletonLine width="60%" height={24} />
        </div>
      ))}
    </div>
  );
}

export default SkeletonBlock;
