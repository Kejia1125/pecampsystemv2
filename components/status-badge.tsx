import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { MemberStatus, EventStatus, AnnouncementPriority } from "@/lib/types"

type StatusType = MemberStatus | EventStatus | AnnouncementPriority | "approved" | "rejected"

interface StatusBadgeProps {
  status: StatusType
  className?: string
}

const statusConfig: Record<StatusType, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; className?: string }> = {
  // Member Status
  active: { label: "Active", variant: "default", className: "bg-emerald-500/15 text-emerald-500 border-emerald-500/20" },
  inactive: { label: "Inactive", variant: "secondary", className: "bg-muted text-muted-foreground" },
  expired: { label: "Expired", variant: "outline", className: "bg-amber-500/15 text-amber-600 border-amber-500/20" },
  pending: { label: "Pending", variant: "outline", className: "bg-amber-500/15 text-amber-500 border-amber-500/20" },
  suspended: { label: "Suspended", variant: "destructive", className: "bg-red-500/15 text-red-500 border-red-500/20" },
  
  // Event Status
  upcoming: { label: "Upcoming", variant: "default", className: "bg-blue-500/15 text-blue-500 border-blue-500/20" },
  ongoing: { label: "Ongoing", variant: "default", className: "bg-emerald-500/15 text-emerald-500 border-emerald-500/20" },
  completed: { label: "Completed", variant: "secondary", className: "bg-muted text-muted-foreground" },
  cancelled: { label: "Cancelled", variant: "destructive", className: "bg-red-500/15 text-red-500 border-red-500/20" },
  
  // Announcement Priority
  low: { label: "Low", variant: "secondary", className: "bg-muted text-muted-foreground" },
  medium: { label: "Medium", variant: "outline", className: "bg-blue-500/15 text-blue-500 border-blue-500/20" },
  high: { label: "High", variant: "outline", className: "bg-amber-500/15 text-amber-500 border-amber-500/20" },
  urgent: { label: "Urgent", variant: "destructive", className: "bg-red-500/15 text-red-500 border-red-500/20" },
  
  // Application Status
  approved: { label: "Approved", variant: "default", className: "bg-emerald-500/15 text-emerald-500 border-emerald-500/20" },
  rejected: { label: "Rejected", variant: "destructive", className: "bg-red-500/15 text-red-500 border-red-500/20" },
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusConfig[status]
  
  if (!config) {
    return <Badge variant="outline" className={className}>{status}</Badge>
  }
  
  return (
    <Badge 
      variant={config.variant} 
      className={cn(config.className, className)}
    >
      {config.label}
    </Badge>
  )
}
