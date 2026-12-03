const API = "https://api.aerobeat-workouts.com";
export const LIMITS = { name: 200, email: 320, address: 2000, phone: 80, work: 8000, locations: 12000, signature: 200, playlistId: 256, songKey: 256 };

// Query context is limited to public locator hints. Never read personal information from URLs.
export function queryContext(search) {
  const query = new URLSearchParams(search);
  return {
    playlistId: (query.get("playlistId") || query.get("playlist") || "").slice(0, LIMITS.playlistId),
    songKey: (query.get("songKey") || query.get("song") || "").slice(0, LIMITS.songKey)
  };
}

export function playlistSongs(playlist) {
  const seen = new Set();
  return (Array.isArray(playlist?.songs) ? playlist.songs : []).flatMap((song) => {
    if (typeof song?.provider !== "string" || typeof song.mapId !== "string") return [];
    const key = `${song.provider}:${song.provider === "beatsaver" ? song.mapId.toLowerCase() : song.mapId}`;
    if (!song.provider || !song.mapId || key.length > LIMITS.songKey || seen.has(key)) return [];
    seen.add(key);
    return [{ key, title: String(song.title || song.mapId).slice(0, 300) }];
  });
}

export function buildNotice(values, songs = []) {
  const text = (key) => String(values[key] || "").trim();
  for (const [key, limit] of Object.entries(LIMITS)) {
    if (text(key).length > limit) throw new Error(`${key} is too long (maximum ${limit} characters).`);
  }
  for (const key of ["name", "email", "address", "phone", "work", "locations", "signature"]) {
    if (!text(key)) throw new Error("Complete all required fields; fields cannot contain only spaces.");
  }
  if (values.goodFaith !== true || values.accuracyAuthority !== true) throw new Error("Confirm both required statements.");
  const context = {};
  if (text("playlistId")) context.playlistId = text("playlistId");
  if (text("songKey")) context.songKey = text("songKey");
  if (songs.length > 100) throw new Error("Select at most 100 songs in one notice.");
  if (songs.length) context.songKeys = [...new Set(songs.map((song) => song.key))];
  const details = songs.map((song) => `Song: ${song.title} (${song.key})`);
  if (context.playlistId) details.unshift(`AeroBeat playlist: ${context.playlistId}`);
  if (context.songKey) details.push(`AeroBeat song: ${context.songKey}`);
  const locations = [text("locations"), ...details].join("\n");
  if (locations.length > LIMITS.locations) throw new Error("Material locations, including selected songs, exceed the 12000-character limit. Shorten the description or select fewer songs.");
  const notice = {
    claimant: { name: text("name"), email: text("email"), address: text("address"), phone: text("phone") },
    work: text("work"), locations, signature: text("signature"),
    statements: { goodFaith: true, accuracyAuthority: true },
    ...(Object.keys(context).length ? { context } : {})
  };
  if (new TextEncoder().encode(JSON.stringify(notice)).length > 65536) throw new Error("Your notice exceeds the 64 KiB total limit. Shorten the descriptions or select fewer songs, then retry.");
  return notice;
}

async function fetchApi(path, options = {}) {
  return fetch(`${API}${path}`, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(20000), ...options });
}

if (typeof document !== "undefined") {
  const form = document.querySelector("#copyright-form");
  const field = (name) => form.elements.namedItem(name);
  const error = document.querySelector("#form-error");
  const status = document.querySelector("#form-status");
  const submit = document.querySelector("#submit-button");
  const list = document.querySelector("#playlist-songs");
  const playlistStatus = document.querySelector("#playlist-status");
  const loadButton = document.querySelector("#load-playlist");
  let songs = [];
  let loadedPlaylist = "";
  let loadVersion = 0;
  const context = queryContext(location.search);
  field("playlistId").value = context.playlistId;
  field("songKey").value = context.songKey;
  form.hidden = false;

  function clearSongs() {
    loadVersion++;
    songs = [];
    loadedPlaylist = "";
    list.replaceChildren();
    playlistStatus.textContent = "";
    loadButton.disabled = false;
  }
  field("playlistId").addEventListener("input", clearSongs);
  async function loadPlaylist() {
    clearSongs();
    const id = field("playlistId").value.trim();
    if (!id) { playlistStatus.textContent = "Enter a playlist ID first. You can also describe the material above without one."; return; }
    const version = loadVersion;
    loadButton.disabled = true;
    playlistStatus.textContent = "Loading public playlist songs…";
    try {
      // Deliberately anonymous: do not expose private/admin playlist contents on a legal form.
      const response = await fetchApi(`/v1/playlists/${encodeURIComponent(id)}`);
      if (!response.ok) throw new Error("unavailable");
      const playlist = await response.json();
      if (version !== loadVersion) return;
      songs = playlistSongs(playlist);
      loadedPlaylist = id;
      for (const [index, song] of songs.entries()) {
        const label = document.createElement("label");
        label.className = "song-choice";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.value = song.key;
        checkbox.name = "selectedSong";
        checkbox.id = `playlist-song-${index}`;
        checkbox.checked = song.key === field("songKey").value.trim();
        const text = document.createElement("span");
        text.textContent = `${song.title} (${song.key})`;
        label.append(checkbox, text);
        list.append(label);
      }
      playlistStatus.textContent = songs.length ? `Select the affected songs from ${String(playlist.title || id).slice(0, 300)}. Unselected songs are not included.` : "No public songs are available. Describe the material and locations above instead.";
    } catch {
      if (version === loadVersion) playlistStatus.textContent = "This playlist is unavailable publicly or could not be loaded. Retry, or describe the songs and locations above; you can still submit without loading a playlist.";
    } finally { if (version === loadVersion) loadButton.disabled = false; }
  }
  loadButton.addEventListener("click", loadPlaylist);
  if (context.playlistId) void loadPlaylist();

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    error.textContent = "";
    status.textContent = "";
    try {
      const values = Object.fromEntries(new FormData(form));
      values.goodFaith = field("goodFaith").checked;
      values.accuracyAuthority = field("accuracyAuthority").checked;
      const selected = new Set([...form.querySelectorAll('[name="selectedSong"]:checked')].map((input) => input.value));
      const payload = buildNotice(values, loadedPlaylist === field("playlistId").value.trim() ? songs.filter((song) => selected.has(song.key)) : []);
      submit.disabled = true;
      status.textContent = "Submitting your notice…";
      const response = await fetchApi("/v1/dmca/notices", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      if (response.status !== 201) {
        if (response.status === 400) throw new Error("The server could not accept this notice. Check the required fields and shorten long descriptions (64 KiB total limit), then retry. Your entries are still here.");
        throw new Error(response.status === 429 ? "Too many requests. Please wait before trying again, or use the email fallback." : "Your notice was not confirmed. Your entries are still here. Please retry or use the email fallback.");
      }
      const receipt = await response.json().catch(() => ({}));
      if (receipt?.status !== "received" || typeof receipt.id !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(receipt.id)) throw new Error("The server did not return a valid receipt. Please contact support before retrying; your notice may have been received.");
      status.textContent = `Notice received. Reference: ${receipt.id}. Pending review: no automatic takedown or other action has occurred. Keep this reference for your records.`;
      submit.textContent = "Notice received";
      status.focus();
    } catch (failure) {
      status.textContent = "";
      error.textContent = failure instanceof TypeError || failure?.name === "TimeoutError" || failure?.name === "AbortError"
        ? "Connection failed or timed out. Your entries are still here. Your notice may have reached us; contact support if unsure, or retry."
        : failure instanceof Error ? failure.message : "Unable to submit. Please retry or use the email fallback.";
      error.focus();
      submit.disabled = false;
    }
  });
}
