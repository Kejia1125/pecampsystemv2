import { cn } from "@/lib/utils"

export function LoadingState({
  message,
  className,
}: {
  message: string
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex min-h-[40vh] items-center justify-center",
        className
      )}
    >
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  )
}
