# Song delivery

### 0a. Song stage (theme → audio)

1. Lock the direction and the full-song length. A song for an MV defaults to
   1:50–2:10; at 144 BPM the tested sheet is 62 bars (Intro 2, Verse 1 8,
   Pre-Chorus 8, Chorus 8, Stutter 4, Verse 2 8, Pre-Chorus 2 8, Bridge 4,
   Final Chorus 8, Outro 4); the first chorus lands around 0:30. A 30–55 s
   hook is a named short-form deliverable, not a shortened full song.
2. Write the Style brief (English, 4–7 items, 150–300 characters, main genre
   first), the tagged lyrics (one rhyme family per section; the last line
   lands on the title/hook; timbre in Style), and the title. Full craft:
   references/song-stage.md.
3. If an API is configured, read the key from the environment; never print,
   log or commit it. Create the generation task, poll it with a bounded
   timeout, download the chosen take and keep taskId/audioId. Endpoints and
   request shapes: references/suno-api.md.
4. Get timestamped lyrics and a vocal stem from the same API when available;
   otherwise use the local separation + ASR in 2a. Keep the original mix for
   the MV.
5. Let the user choose the take. Do not remix it; only a level/true-peak
   safety pass is allowed.

A generated MP3 is a mix, not stems. The API may change BPM/key or produce
free vocal timing; do not assume the 62-bar grid is the performance.

## Song-stage requirements (S1–S11)

Used only when Stage A is requested; mark n/a when starting from finished
audio.

- [B] S1 One musical center: the main genre is the first Style item and no
  descriptor contradicts it — Verification: read the first item; scan the
  rest.
- [B] S2 The Style brief is English, 4–7 items, 150–300 characters, with a
  concrete tempo and an explicit vocal direction — Verification: count
  items/characters; check tempo and vocal.
- [B] S3 No real artist names in either field — Verification: scan both
  blocks.
- [B] S4 The lyrics sheet carries at least Verse and Chorus tags; an
  instrumental request carries no vocal lines — Verification: scan the tags.
- [B] S5 The chorus contains one extractable hook phrase; a full-song request
  is 1:50–2:10 with the first chorus around 0:30 — Verification: read the
  chorus; walk the tag/bar order.
- [B] S6 The delivery matches the song-stage deliverable — Verification:
  compare the reply with references/song-stage.md.
- [A] S7 Bar counts match between the Style narrative and the lyric tags when
  a precise arrangement is requested — Verification: cross-check.
- [A] S8 Up to three direction options were offered when the theme supports
  distinct genres; the pick is recorded — Verification: conversation record.
- [A] S9 In the meme-chant genre, chant lines are ≤7 syllables, the chorus is
  the shortest catchphrase, and the stutter has its own tag with per-word
  lines — Verification: count; scan.
- [B] S10 A full-song request is 1:50–2:10 (or the user's stated length), not
  a 30–55 s skeleton; a short-form request is explicitly named — Verification:
  the budget totals 60–64 bars for the 2-minute default; the delivery names
  the length.
- [B] S11 API generation, when used, reads the key from the environment and
  never prints/logs/commits it; creates a task, polls with a bounded timeout,
  downloads and verifies the chosen take; no remix. The platform music-video
  endpoint is not part of this workflow and must not be called unless the
  user explicitly asks for that separate deliverable — Verification: no key in
  transcript/commit; taskId/audioId and ffprobe evidence recorded.
