export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function showBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/assets/ivi/ivi_avatar_clean.png',
      badge: '/assets/ivi/ivi_avatar_clean.png',
      tag: `daybb-${title}`,
    });
  } catch {
    // Ignore restricted iframe Notification errors gracefully
  }
}

export function playGentleChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Soft two-note bell chime (C6 -> E6) matching DAYBB's gentle identity
    const notes = [
      { freq: 880, start: 0, dur: 0.28 },
      { freq: 1174.66, start: 0.14, dur: 0.42 },
    ];

    notes.forEach(({ freq, start, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + start);

      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.075, now + start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.05);
    });
  } catch {
    // AudioContext blocked until user interaction
  }
}

export function ptBedtimeToHHMM(bedtime: string): string {
  const [hRaw, mRaw] = bedtime.split('h');
  const h = String(parseInt(hRaw, 10) || 22).padStart(2, '0');
  const m = String(parseInt(mRaw, 10) || 0).padStart(2, '0');
  return `${h}:${m}`;
}
