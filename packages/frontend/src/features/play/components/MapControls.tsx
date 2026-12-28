import { ArrowLeft, LocateFixed } from "lucide-react"
import type { ReactElement } from "react"
import { Button } from "@/components/button.tsx"

export function MapControls({
  back,
  onReset,
}: {
  back?: { label: "Galaxy" | "System"; onClick: () => void } | undefined
  onReset?: () => void
}): ReactElement {
  return (
    <div className="absolute top-4 left-4 flex gap-2 [@media(max-height:640px)]:left-[calc(var(--dock,0px)+1rem)]">
      {back !== undefined && (
        <Button className="bg-background/85 backdrop-blur-sm" size="sm" variant="outline" onClick={back.onClick}>
          <ArrowLeft />
          {back.label}
        </Button>
      )}
      {onReset !== undefined && (
        <Button className="bg-background/85 backdrop-blur-sm" size="sm" variant="outline" onClick={onReset}>
          <LocateFixed />
          Reset view
        </Button>
      )}
    </div>
  )
}
