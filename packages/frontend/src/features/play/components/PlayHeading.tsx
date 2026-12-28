import type { ReactElement, ReactNode } from "react"

export function PlayHeading({ title, subtitle }: { title: string; subtitle: string }): ReactElement {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 mx-auto flex h-19 w-[calc(100%-2*var(--panel,0px))] flex-col items-center justify-center px-2 text-center text-shadow-[0_1px_4px_var(--background),0_0_12px_var(--background)] max-[1100px]:top-[calc(var(--hud,60px)-60px)] max-[1100px]:h-15 max-[1100px]:w-full">
      <h1
        className={`max-w-full truncate font-heading leading-tight font-bold tracking-wide text-foreground max-[1100px]:text-xl ${title.length > 15 ? "text-[22px]" : "text-[28px]"}`}
      >
        {title}
      </h1>
      <p aria-live="polite" className="max-w-full truncate text-sm font-medium tracking-wide text-muted-foreground">
        {subtitle}
      </p>
    </div>
  )
}

export function formatCount(total: number, noun: "star" | "planet" | "ship" | "player", matches = total): string {
  const count = `${total.toLocaleString("en-US")} ${noun}${total === 1 ? "" : "s"}`
  return matches === total ? count : `${matches.toLocaleString("en-US")} of ${count}`
}

export function PlayView({
  title,
  subtitle,
  children,
  label,
}: {
  title: string
  subtitle: string
  children: ReactNode
  label?: string
}): ReactElement {
  return (
    <section
      aria-label={label ?? title}
      className="relative flex min-h-0 min-w-0 flex-1 flex-col pt-[var(--hud,76px)] pl-[var(--dock,0px)]"
    >
      <PlayHeading title={title} subtitle={subtitle} />
      {children}
    </section>
  )
}
