// Synced lyrics via LRCLib (https://lrclib.net) — free, no API key, LRC format.
// Falls back to plain lyrics if synced aren't available, and to search if exact match misses.
const cache = new Map();

function parseLRC(text) {
  if (!text) return [];
  const out = [];
  const lineRe = /\[(\d+):(\d+(?:\.\d+)?)\]/g;
  for (const rawLine of text.split('\n')) {
    const timestamps = [...rawLine.matchAll(lineRe)];
    if (!timestamps.length) continue;
    const lyric = rawLine.replace(lineRe, '').trim();
    for (const t of timestamps) {
      const time = parseInt(t[1], 10) * 60 + parseFloat(t[2]);
      out.push({ time, text: lyric });
    }
  }
  return out.sort((a, b) => a.time - b.time);
}

function cleanTitle(s) {
  return s.replace(/\s*[-–(\[].*?(remaster|remastered|version|edit|feat\.?|ft\.?)[^)\]]*[)\]]?/gi, '')
          .replace(/\s*\([^)]*\)\s*/g, '')
          .replace(/\s*\[[^\]]*\]\s*/g, '')
          .trim();
}

export async function fetchLyrics({ artist, title, album, durationSec }) {
  if (!artist || !title) return null;
  const key = `${artist}::${title}`.toLowerCase();
  if (cache.has(key)) return cache.get(key);

  const tryGet = async (t, a, opts = {}) => {
    const params = new URLSearchParams({ artist_name: a, track_name: t });
    if (opts.album) params.set('album_name', opts.album);
    if (opts.duration) params.set('duration', String(Math.round(opts.duration)));
    const res = await fetch(`https://lrclib.net/api/get?${params}`);
    return res.ok ? res.json() : null;
  };

  const trySearch = async (t, a) => {
    const params = new URLSearchParams({ track_name: t, artist_name: a });
    const res = await fetch(`https://lrclib.net/api/search?${params}`);
    if (!res.ok) return null;
    const arr = await res.json();
    // Prefer a result that actually has syncedLyrics
    return arr?.find((x) => x.syncedLyrics) || arr?.[0] || null;
  };

  let data = null;
  try {
    data =
      (await tryGet(title, artist, { album, duration: durationSec })) ||
      (await tryGet(cleanTitle(title), artist)) ||
      (await trySearch(cleanTitle(title), artist)) ||
      (await trySearch(title, artist));
  } catch {
    data = null;
  }

  if (!data) { cache.set(key, null); return null; }

  const result = {
    plain: data.plainLyrics || null,
    synced: parseLRC(data.syncedLyrics || ''),
    instrumental: !!data.instrumental,
  };
  cache.set(key, result);
  return result;
}
