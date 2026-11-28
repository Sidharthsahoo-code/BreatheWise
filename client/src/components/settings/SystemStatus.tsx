import { CircleCheck, CircleX, LoaderCircle, RefreshCw, Server, TriangleAlert, type LucideIcon } from "lucide-react"
import { useApiHealth } from "@/hooks/useApiHealth"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { SettingRow, SettingsCard } from "./SettingRow"

type Tone = "ok" | "warn" | "error" | "pending"

const TONE_STYLES: Record<Tone, string> = {
  ok: "bg-aqi-good/15",
  warn: "bg-aqi-sensitive/20",
  error: "bg-destructive/10 text-destructive",
  pending: "bg-muted text-muted-foreground",
}

const TONE_ICONS: Record<Tone, LucideIcon> = {
  ok: CircleCheck,
  warn: TriangleAlert,
  error: CircleX,
  pending: LoaderCircle,
}

function StatusBadge({ tone, label }: { tone: Tone; label: string }) {
  const Icon = TONE_ICONS[tone]
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", TONE_STYLES[tone])}>
      <Icon
        className={cn(
          "size-3.5",
          tone === "ok" && "text-aqi-good",
          tone === "warn" && "text-aqi-sensitive",
          tone === "pending" && "animate-spin"
        )}
      />
      {label}
    </span>
  )
}

export function SystemStatus() {
  const { health, error, loading, recheck } = useApiHealth()

  const service: { tone: Tone; label: string } = loading
    ? { tone: "pending", label: "Checking" }
    : error || !health
      ? { tone: "error", label: "Unavailable" }
      : health.status === "ok"
        ? { tone: "ok", label: "Operational" }
        : { tone: "warn", label: "Degraded" }

  const ai: { tone: Tone; label: string } = loading
    ? { tone: "pending", label: "Checking" }
    : !health
      ? { tone: "error", label: "Unavailable" }
      : health.geminiConfigured
        ? { tone: "ok", label: "Available" }
        : { tone: "warn", label: "Unavailable" }

  return (
    <div className="space-y-4" aria-live="polite">
      <SettingsCard icon={Server} title="Service status" description="Whether the parts of BreatheWise you use are running.">
        <SettingRow label="Air quality service" description="Live data, forecasts and charts.">
          <StatusBadge {...service} />
        </SettingRow>

        <SettingRow label="AI assistant" description="Recommendations, chat answers and plans.">
          <StatusBadge {...ai} />
        </SettingRow>
      </SettingsCard>

      {error && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
          {error}
        </p>
      )}

      {loading && (
        <p role="status" className="text-xs text-muted-foreground">
          Checking the service. It can take up to a minute to wake up after a period of inactivity.
        </p>
      )}

      <Button variant="outline" size="sm" onClick={recheck} disabled={loading}>
        <RefreshCw className={cn("size-4", loading && "animate-spin")} />
        Re-check
      </Button>
    </div>
  )
}