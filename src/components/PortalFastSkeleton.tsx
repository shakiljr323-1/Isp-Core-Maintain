import React from 'react';

interface PortalFastSkeletonProps {
  fullScreen?: boolean;
  label?: string;
}

export const PortalFastSkeleton: React.FC<PortalFastSkeletonProps> = ({
  fullScreen = false,
  label = 'Loading portal view…',
}) => {
  if (fullScreen) {
    return (
      <div className="portal-glass-3d-canvas flex min-h-screen w-full items-center justify-center p-6 text-slate-200">
        <div className="noc-card w-full max-w-md rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="glass-neu-shimmer h-5 w-40 rounded-lg" />
            <div className="glass-neu-shimmer h-5 w-16 rounded-lg" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="glass-neu-shimmer h-20 rounded-xl" />
            <div className="glass-neu-shimmer h-20 rounded-xl" />
          </div>
          <div className="glass-neu-shimmer h-28 rounded-xl" />
          <p className="text-center font-mono text-[11px] text-slate-400">{label}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4" aria-busy="true" aria-label={label}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="noc-card rounded-2xl p-4 space-y-3">
          <div className="glass-neu-shimmer h-3.5 w-24 rounded-md" />
          <div className="glass-neu-shimmer h-7 w-32 rounded-lg" />
          <div className="glass-neu-shimmer h-3 w-36 rounded-md" />
        </div>
        <div className="noc-card rounded-2xl p-4 space-y-3">
          <div className="glass-neu-shimmer h-3.5 w-24 rounded-md" />
          <div className="glass-neu-shimmer h-7 w-28 rounded-lg" />
          <div className="glass-neu-shimmer h-3 w-40 rounded-md" />
        </div>
        <div className="noc-card rounded-2xl p-4 space-y-3">
          <div className="glass-neu-shimmer h-3.5 w-24 rounded-md" />
          <div className="glass-neu-shimmer h-7 w-36 rounded-lg" />
          <div className="glass-neu-shimmer h-3 w-32 rounded-md" />
        </div>
        <div className="noc-card rounded-2xl p-4 space-y-3">
          <div className="glass-neu-shimmer h-3.5 w-24 rounded-md" />
          <div className="glass-neu-shimmer h-7 w-24 rounded-lg" />
          <div className="glass-neu-shimmer h-3 w-36 rounded-md" />
        </div>
      </div>

      <div className="noc-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="glass-neu-shimmer h-5 w-48 rounded-lg" />
          <span className="font-mono text-[11px] text-slate-400">{label}</span>
        </div>
        <div className="glass-neu-shimmer h-44 rounded-xl" />
      </div>
    </div>
  );
};
