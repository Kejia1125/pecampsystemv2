"use client"

import { Card, CardContent } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { 
  TrendingUp, 
  TrendingDown,
  type LucideIcon 
} from "lucide-react"

interface StatsCardProps {
  title: string
  value: string | number
  description?: string
  trend?: number
  trendLabel?: string
  icon?: LucideIcon
  className?: string
}

export function StatsCard({
  title,
  value,
  description,
  trend,
  trendLabel,
  icon: Icon,
  className,
}: StatsCardProps) {
  const isPositive = trend && trend > 0
  const isNegative = trend && trend < 0

  return (
    <Card className={cn("relative overflow-hidden", className)}>
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-3xl font-bold tracking-tight">{value}</p>
            {(trend !== undefined || description) && (
              <div className="flex items-center gap-2">
                {trend !== undefined && (
                  <span
                    className={cn(
                      "flex items-center text-sm font-medium",
                      isPositive && "text-emerald-500",
                      isNegative && "text-red-500",
                      !isPositive && !isNegative && "text-muted-foreground"
                    )}
                  >
                    {isPositive && <TrendingUp className="mr-1 h-4 w-4" />}
                    {isNegative && <TrendingDown className="mr-1 h-4 w-4" />}
                    {isPositive && "+"}
                    {trend}%
                  </span>
                )}
                {(trendLabel || description) && (
                  <span className="text-sm text-muted-foreground">
                    {trendLabel || description}
                  </span>
                )}
              </div>
            )}
          </div>
          {Icon && (
            <div className="rounded-lg bg-primary/10 p-3">
              <Icon className="h-6 w-6 text-primary" />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
