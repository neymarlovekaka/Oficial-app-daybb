export const DEFAULT_USER_AVATAR = '/assets/ivi/ivi_avatar_clean.png';

export const PRESET_AVATARS = [
  { id: 'ivi-clean', label: 'Ivi', url: '/assets/ivi/ivi_avatar_clean.png' },
  { id: 'ivi-happy', label: 'Corações', url: '/assets/ivi/ivi_hearts_happy.png' },
  { id: 'ivi-peace', label: 'Focada', url: '/assets/ivi/ivi_peace_stand.png' },
  { id: 'ivi-cloud', label: 'Nuvem', url: '/assets/ivi/ivi_cloud_think.png' },
  { id: 'ivi-sleep', label: 'Sono', url: '/assets/ivi/ivi_sleep.png' },
];

export const MAX_BIO_LENGTH = 140;
export const MAX_USERNAME_LENGTH = 24;
export const MAX_DISPLAY_NAME_LENGTH = 48;

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, MAX_USERNAME_LENGTH);
}

export function sanitizeBio(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_BIO_LENGTH);
}

export function sanitizeAvatarUrl(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/assets/')) return trimmed;
  if (trimmed.startsWith('data:image/jpeg;base64,') || trimmed.startsWith('data:image/webp;base64,') || trimmed.startsWith('data:image/png;base64,')) {
    // Cap data URL size (~80 KB max) so storage and sync stay lightweight
    return trimmed.length <= 90_000 ? trimmed : undefined;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return trimmed;
  } catch {
    return undefined;
  }
  return undefined;
}

export function getUserAvatarSrc(avatarUrl?: string | null): string {
  return sanitizeAvatarUrl(avatarUrl) ?? DEFAULT_USER_AVATAR;
}

/**
 * Center-crops and compresses a user-selected image to a compact square JPEG data URL.
 * Keeps uploads fast and lightweight without needing a separate Storage bucket.
 */
export async function compressProfilePhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Escolha um arquivo de imagem válido (JPG, PNG ou WebP).');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('A imagem é muito grande. Escolha uma foto menor que 12 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Não foi possível processar esta imagem.'));
    el.src = dataUrl;
  });

  const targetSize = 192;
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Seu navegador não suportou redimensionar a imagem.');
  }

  const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
  const sx = Math.max(0, Math.floor(((img.naturalWidth || img.width) - side) / 2));
  const sy = Math.max(0, Math.floor(((img.naturalHeight || img.height) - side) / 2));

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetSize, targetSize);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);

  let compressed = canvas.toDataURL('image/jpeg', 0.78);
  if (compressed.length > 60_000) {
    compressed = canvas.toDataURL('image/jpeg', 0.62);
  }
  if (compressed.length > 85_000) {
    const smaller = document.createElement('canvas');
    smaller.width = 144;
    smaller.height = 144;
    const sCtx = smaller.getContext('2d');
    if (sCtx) {
      sCtx.fillStyle = '#FFFFFF';
      sCtx.fillRect(0, 0, 144, 144);
      sCtx.drawImage(canvas, 0, 0, 144, 144);
      compressed = smaller.toDataURL('image/jpeg', 0.6);
    }
  }
  return compressed;
}
