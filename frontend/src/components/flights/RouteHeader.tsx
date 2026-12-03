import { clock, dayShift, duration, localDay } from "@/lib/flights";

/** Big CAI ─── DXB header with local times, used on flight details and booking pages. */
export function RouteHeader({ from, to, depLocal, arrLocal, minutes, fromName, toName, compact }: { from: string; to: string; depLocal: string; arrLocal: string; minutes: number; fromName?: string; toName?: string; compact?: boolean }) {
  const shift = dayShift(depLocal, arrLocal);
  if (compact) {
    return (
      <div>
        <p className="text-xs text-muted">{localDay(depLocal)} · {duration(minutes)} nonstop</p>
        <div className="mt-2 grid grid-cols-[auto_1fr_auto] items-center gap-3 font-mono">
          <span className="text-xl font-medium">{from}</span>
          <span className="relative h-px bg-ink/15">
            <span className="absolute -top-[3px] left-0 size-[7px] rounded-full bg-ink" />
            <span className="absolute -top-[3px] right-0 size-[7px] rounded-full bg-brand-600" />
          </span>
          <span className="text-xl font-medium">{to}</span>
        </div>
        <p className="mt-1 flex justify-between font-mono text-sm text-ink-2 tabular-nums">
          <span>{clock(depLocal)}</span>
          <span>{clock(arrLocal)}{shift > 0 && <sup className="text-xs text-muted">+{shift}</sup>}</span>
        </p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-end gap-6">
      <div>
        <p className="font-mono text-[32px] leading-none font-medium">{from}</p>
        {fromName && <p className="mt-2 max-w-40 truncate text-sm text-ink-2">{fromName}</p>}
        <p className="mt-1 font-mono text-sm tabular-nums">{clock(depLocal)} <span className="text-muted">· {localDay(depLocal)}</span></p>
      </div>
      <div className="flex flex-col items-center gap-1.5 pb-2">
        <span className="text-xs text-muted">{duration(minutes)} · nonstop</span>
        <span className="relative h-px w-full bg-ink/15">
          <span className="absolute -top-[3px] left-0 size-[7px] rounded-full bg-ink" />
          <span className="absolute -top-[3px] right-0 size-[7px] rounded-full bg-brand-600" />
        </span>
      </div>
      <div className="text-right">
        <p className="font-mono text-[32px] leading-none font-medium">{to}</p>
        {toName && <p className="mt-2 ml-auto max-w-40 truncate text-sm text-ink-2">{toName}</p>}
        <p className="mt-1 font-mono text-sm tabular-nums">
          {clock(arrLocal)}
          {shift > 0 && <sup className="text-xs text-muted">+{shift}</sup>} <span className="text-muted">· {localDay(arrLocal)}</span>
        </p>
      </div>
    </div>
  );
}
