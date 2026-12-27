"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

type ChartTheme = {
  grid: string
  tick: string
  label: string
  tooltip: React.CSSProperties
}

function useChartTheme(): ChartTheme {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === "dark"

  return {
    grid: dark ? "#3F4B5B" : "#D1D5DB",
    tick: dark ? "#E5E7EB" : "#1F2937",
    label: dark ? "#F8FAFC" : "#111827",
    tooltip: {
      backgroundColor: dark ? "#1F2937" : "#ffffff",
      border: dark ? "1px solid #4B5563" : "1px solid #D1D5DB",
      borderRadius: "8px",
      color: dark ? "#F9FAFB" : "#111827",
    },
  }
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-[280px] items-center justify-center text-muted-foreground">
      {message}
    </div>
  )
}

function CountLegend({
  items,
}: {
  items: { name: string; value: number; fill: string }[]
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0)

  return (
    <div className="mt-4 grid gap-2 sm:grid-cols-2">
      {items.map((item) => {
        const percent = total > 0 ? Math.round((item.value / total) * 100) : 0
        return (
          <div
            key={item.name}
            className="flex items-center justify-between gap-3 rounded-md border bg-muted/40 px-3 py-2 text-sm"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: item.fill }}
              />
              <span className="truncate font-medium">{item.name}</span>
            </span>
            <span className="shrink-0 font-semibold">
              {item.value} ({percent}%)
            </span>
          </div>
        )
      })}
    </div>
  )
}

export function MembershipGrowthChart({
  data,
}: {
  data: { month: string; members: number; newMembers: number }[]
}) {
  const theme = useChartTheme()

  if (data.length === 0) {
    return <EmptyChart message="No membership growth data yet" />
  }

  return (
    <div className="h-[320px]">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 16, right: 16, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={theme.grid} />
          <XAxis dataKey="month" tick={{ fill: theme.tick, fontSize: 12 }} />
          <YAxis
            yAxisId="left"
            allowDecimals={false}
            tick={{ fill: theme.tick, fontSize: 12 }}
            label={{
              value: "Total members",
              angle: -90,
              position: "insideLeft",
              fill: theme.tick,
              fontSize: 12,
            }}
          />
          <YAxis
            yAxisId="right"
            orientation="right"
            allowDecimals={false}
            tick={{ fill: theme.tick, fontSize: 12 }}
            label={{
              value: "New members",
              angle: 90,
              position: "insideRight",
              fill: theme.tick,
              fontSize: 12,
            }}
          />
          <Tooltip contentStyle={theme.tooltip} />
          <Legend />
          <Line
            yAxisId="left"
            type="monotone"
            dataKey="members"
            name="Total members"
            stroke="#76C046"
            strokeWidth={3}
            dot={{ r: 5, fill: "#76C046" }}
            activeDot={{ r: 7 }}
          >
            <LabelList dataKey="members" position="top" fill={theme.label} fontSize={11} />
          </Line>
          <Line
            yAxisId="right"
            type="monotone"
            dataKey="newMembers"
            name="New members"
            stroke="#26AAE1"
            strokeWidth={3}
            dot={{ r: 5, fill: "#26AAE1" }}
            activeDot={{ r: 7 }}
          >
            <LabelList dataKey="newMembers" position="bottom" fill={theme.label} fontSize={11} />
          </Line>
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function DistributionPieChart({
  data,
  nameKey,
  emptyMessage,
}: {
  data: { value: number; fill: string; [key: string]: string | number }[]
  nameKey: string
  emptyMessage: string
}) {
  const theme = useChartTheme()
  const items = data.map((entry) => ({
    name: String(entry[nameKey] ?? "Unknown"),
    value: Number(entry.value) || 0,
    fill: String(entry.fill),
  }))

  if (items.length === 0) {
    return <EmptyChart message={emptyMessage} />
  }

  return (
    <div>
      <div className="h-[240px]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={items}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={58}
              outerRadius={92}
              paddingAngle={3}
              label={({ name, value }) => `${name}: ${value}`}
              labelLine
            >
              {items.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Pie>
            <Tooltip contentStyle={theme.tooltip} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <CountLegend items={items} />
    </div>
  )
}

export function OrganisationBarChart({
  data,
}: {
  data: { organisation: string; fullOrganisation?: string; members: number; fill: string }[]
}) {
  const theme = useChartTheme()

  if (data.length === 0) {
    return <EmptyChart message="No organisation data yet" />
  }

  return (
    <div className="h-[320px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 8, right: 36, left: 8, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={theme.grid} />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={{ fill: theme.tick, fontSize: 12 }}
          />
          <YAxis
            type="category"
            dataKey="organisation"
            width={170}
            tick={{ fill: theme.tick, fontSize: 12 }}
          />
          <Tooltip
            contentStyle={theme.tooltip}
            formatter={(value) => [value, "Members"]}
            labelFormatter={(_, payload) =>
              String(payload?.[0]?.payload?.fullOrganisation ?? payload?.[0]?.payload?.organisation ?? "")
            }
          />
          <Bar dataKey="members" name="Members" radius={[0, 8, 8, 0]}>
            {data.map((entry, index) => (
              <Cell key={`org-${index}`} fill={entry.fill} />
            ))}
            <LabelList dataKey="members" position="right" fill={theme.label} fontSize={12} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function EventParticipationChart({
  data,
}: {
  data: {
    title: string
    fullTitle?: string
    registered: number
    capacity: number
  }[]
}) {
  const theme = useChartTheme()

  if (data.length === 0) {
    return <EmptyChart message="No event data yet" />
  }

  return (
    <div className="space-y-4">
      <div className="h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 16, right: 8, left: 0, bottom: 48 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={theme.grid} />
            <XAxis
              dataKey="title"
              interval={0}
              angle={-25}
              textAnchor="end"
              height={70}
              tick={{ fill: theme.tick, fontSize: 11 }}
            />
            <YAxis allowDecimals={false} tick={{ fill: theme.tick, fontSize: 12 }} />
            <Tooltip
              contentStyle={theme.tooltip}
              labelFormatter={(_, payload) =>
                String(payload?.[0]?.payload?.fullTitle ?? payload?.[0]?.payload?.title ?? "")
              }
              formatter={(value, name, item) => {
                if (name === "Registered") {
                  const capacity = Number(item?.payload?.capacity ?? 0)
                  return [`${value} registered / ${capacity} capacity`, "Registered"]
                }
                return [value, name]
              }}
            />
            <Bar dataKey="registered" name="Registered" fill="#26AAE1" radius={[8, 8, 0, 0]}>
              <LabelList dataKey="registered" position="top" fill={theme.label} fontSize={12} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="py-2 pr-3 font-medium">Event</th>
              <th className="py-2 pr-3 font-medium">Registered</th>
              <th className="py-2 pr-3 font-medium">Capacity</th>
              <th className="py-2 font-medium">Fill rate</th>
            </tr>
          </thead>
          <tbody>
            {data.map((event) => {
              const fillRate =
                event.capacity > 0
                  ? Math.round((event.registered / event.capacity) * 100)
                  : 0
              return (
                <tr key={event.fullTitle ?? event.title} className="border-b last:border-0">
                  <td className="py-2 pr-3 font-medium">{event.fullTitle ?? event.title}</td>
                  <td className="py-2 pr-3">{event.registered}</td>
                  <td className="py-2 pr-3">{event.capacity}</td>
                  <td className="py-2">{fillRate}%</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function EngagementBarChart({
  data,
}: {
  data: { category: string; threads: number; replies: number; likes: number }[]
}) {
  const theme = useChartTheme()

  if (data.length === 0) {
    return <EmptyChart message="No forum activity yet" />
  }

  return (
    <div className="h-[300px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 16, right: 8, left: 0, bottom: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={theme.grid} />
          <XAxis dataKey="category" tick={{ fill: theme.tick, fontSize: 12 }} />
          <YAxis allowDecimals={false} tick={{ fill: theme.tick, fontSize: 12 }} />
          <Tooltip contentStyle={theme.tooltip} />
          <Legend />
          <Bar dataKey="threads" name="Threads" fill="#8B5CF6" radius={[8, 8, 0, 0]}>
            <LabelList dataKey="threads" position="top" fill={theme.label} fontSize={11} />
          </Bar>
          <Bar dataKey="replies" name="Replies" fill="#F59E0B" radius={[8, 8, 0, 0]}>
            <LabelList dataKey="replies" position="top" fill={theme.label} fontSize={11} />
          </Bar>
          <Bar dataKey="likes" name="Likes" fill="#EF4444" radius={[8, 8, 0, 0]}>
            <LabelList dataKey="likes" position="top" fill={theme.label} fontSize={11} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
