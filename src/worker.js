/**
 * Musiai Backend — Cloudflare Worker
 * 
 * Serves song metadata from metadata.json in the format
 * the Musiai Android app expects (SongResponse).
 * 
 * Endpoints:
 *   GET /public/songs          — List all songs
 *   GET /public/songs/search?q= — Search by title or artist
 *   GET /public/songs/:id       — Get single song by ID (1-based index)
 */

// Import metadata at build time via wrangler's [vars] or assets binding.
// We inline it here so the worker is self-contained.
// In production, you can use KV or an assets binding instead.
import metadata from '../metadata.json';

// CORS headers for all responses (allows the Android app + any dev tools)
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

/**
 * Transform the raw metadata song into the SongResponse format
 * the Android app expects.
 */
function transformSong(raw, index) {
  return {
    id: index + 1,
    title: raw.song,
    artist: raw.artists || '',
    file_url: raw.file,
    album_art_url: raw.album_art || '',
    audio_lang: raw.language || '',
    lyrics: [],
    created_at: raw.year || '',
  };
}

/**
 * Search songs by query (matches against title & artist, case-insensitive).
 */
function searchSongs(query) {
  const q = query.toLowerCase();
  return metadata.songs
    .map((s, i) => ({ ...s, _index: i }))
    .filter(
      (s) =>
        s.song.toLowerCase().includes(q) ||
        (s.artists && s.artists.toLowerCase().includes(q)) ||
        (s.movie && s.movie.toLowerCase().includes(q)) ||
        (s.language && s.language.toLowerCase().includes(q))
    )
    .map((s) => transformSong(s, s._index));
}

/**
 * Handle an incoming HTTP request.
 */
async function handleRequest(request) {
  const url = new URL(request.url);
  const { pathname } = url;

  // Handle OPTIONS preflight
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: CORS_HEADERS,
    });
  }

  // Only GET requests
  if (request.method !== 'GET') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
    });
  }

  try {
    // GET /public/songs — list all
    if (pathname === '/public/songs') {
      const songs = metadata.songs.map((s, i) => transformSong(s, i));
      return new Response(JSON.stringify(songs), {
        headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
      });
    }

    // GET /public/songs/search?q= — search
    if (pathname === '/public/songs/search') {
      const query = url.searchParams.get('q') || '';
      if (!query.trim()) {
        // No query → return all songs
        const songs = metadata.songs.map((s, i) => transformSong(s, i));
        return new Response(JSON.stringify(songs), {
          headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
        });
      }
      const results = searchSongs(query);
      return new Response(JSON.stringify(results), {
        headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
      });
    }

    // GET /public/songs/:id — single song by ID
    const songMatch = pathname.match(/^\/public\/songs\/(\d+)$/);
    if (songMatch) {
      const id = parseInt(songMatch[1], 10);
      const index = id - 1;
      if (index < 0 || index >= metadata.songs.length) {
        return new Response(JSON.stringify({ error: 'Song not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
        });
      }
      const song = transformSong(metadata.songs[index], index);
      return new Response(JSON.stringify(song), {
        headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
      });
    }

    // Health check
    if (pathname === '/health' || pathname === '/') {
      return new Response(
        JSON.stringify({ status: 'ok', songs_count: metadata.songs.length }),
        {
          headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
        }
      );
    }

    // 404 for everything else
    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: 'Internal server error', details: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
    });
  }
}

// Cloudflare Workers fetch event handler
export default {
  async fetch(request) {
    return handleRequest(request);
  },
};
