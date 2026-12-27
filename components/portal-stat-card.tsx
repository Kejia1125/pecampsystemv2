import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import type { LucideIcon } from "lucide-react"

export function PortalStatCard({
  title,
  value,
  icon: Icon,
  iconClassName = "bg-primary/10 text-primary",
  href,
}: {
  title: string
  value: string | number
  icon: LucideIcon
  iconClassName?: string
  href?: string
}) {
  const card = (
    <Card
      className={cn(
        "shadow-sm",
        href && "transition-colors hover:border-primary/30"
      )}
    >
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-3xl font-bold tracking-tight">{value}</p>
          </div>
          <div className={cn("rounded-lg p-3", iconClassName)}>
            <Icon className="h-6 w-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  )

  if (!href) return card

  return (
    <Link href={href} className="block">
      {card}
    </Link>
  )
}
