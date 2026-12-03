export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function formatReadableDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDay(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
  });
}

export function formatMinutesToHours(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

export function formatHoursDecimal(minutes: number): string {
  return (minutes / 60).toFixed(1);
}

export type UrgencyState = 'cracked' | 'overdue' | 'critical' | 'approaching' | 'scheduled';

export interface DeadlineCountdown {
  label: string;
  liveClock: string;
  urgency: UrgencyState;
  hoursRemaining: number;
}

export function getDeadlineCountdown(
  dueAt: string,
  cracked: boolean,
  crackedAt?: string,
  nowMs: number = Date.now()
): DeadlineCountdown {
  if (cracked) {
    const crackedLabel = crackedAt
      ? `Cracked ${new Date(crackedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
      : 'Cracked';
    return {
      label: crackedLabel,
      liveClock: '00:00:00',
      urgency: 'cracked',
      hoursRemaining: 0,
    };
  }

  const targetMs = new Date(dueAt).getTime();
  const diffMs = targetMs - nowMs;
  const diffHours = diffMs / (1000 * 60 * 60);

  if (diffMs <= 0) {
    const absSec = Math.floor(Math.abs(diffMs) / 1000);
    const days = Math.floor(absSec / 86400);
    const hrs = Math.floor((absSec % 86400) / 3600);
    const mins = Math.floor((absSec % 3600) / 60);
    const secs = absSec % 60;
    const hms = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const liveClock = days > 0 ? `-${days}d ${hms}` : `-${hms}`;
    const label =
      days > 0
        ? `Overdue ${days}d ${hrs}h`
        : hrs > 0
        ? `Overdue ${hrs}h ${mins}m`
        : `Overdue ${Math.max(1, mins)}m`;

    return {
      label,
      liveClock,
      urgency: 'overdue',
      hoursRemaining: diffHours,
    };
  }

  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const hms = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const liveClock = days > 0 ? `${days}d ${hms}` : hms;

  if (diffHours < 24) {
    return {
      label: hrs > 0 ? `${hrs}h ${mins}m left` : `${mins}m ${secs}s left`,
      liveClock,
      urgency: 'critical',
      hoursRemaining: diffHours,
    };
  }

  if (days <= 3) {
    return {
      label: `${days}d ${hrs}h left`,
      liveClock,
      urgency: 'approaching',
      hoursRemaining: diffHours,
    };
  }

  return {
    label: `${days}d left`,
    liveClock,
    urgency: 'scheduled',
    hoursRemaining: diffHours,
  };
}

export function formatTime12h(time24?: string): string {
  if (!time24) return 'Unscheduled';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
}
