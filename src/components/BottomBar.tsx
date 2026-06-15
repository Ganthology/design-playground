import React from 'react'

/** The single piece of chrome: a floating, frosted command rail. */
export function CommandRail({
  children,
  className = '',
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-5">
      <div
        className={`command-rail pointer-events-auto flex items-center gap-1.5 rounded-[18px] p-1.5 ${className}`}
      >
        {children}
      </div>
    </div>
  )
}
