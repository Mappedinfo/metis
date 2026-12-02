---
name: mv-producer
description: >
  Create a Suno song package or audio from a theme, or produce a synchronized music video
  from a selected audio take and lyrics. Use for a requested song, lyric video or finished MV.
  Choose the song or video stage from the requested deliverable.
license: MIT
category: present
domain: [media]
action: [create]
uses: []
artifacts:
  - "Song stage: Style brief, tagged lyrics, and the selected audio take when generation is requested and available"
  - "Video stage: encoded MP4, renderer source and timing evidence"
---

# Music production

[中文说明](SKILL.zh.md)

## When to use

Choose the stage from the accepted deliverable. A song package or standalone generated song uses [song production](stage-song.md). A finished audio take and lyrics supplied for a video use [music video production](stage-music-video.md). For a request spanning both, hand the selected audio take and lyric sheet to the video stage when ready. Video captioning for arbitrary footage belongs to a captioning capability.

## Requirements

- [B] Load the method and acceptance checks for the current stage. Verification: compare the selected stage, the available inputs and its completed artifacts with the request.

## When to stop

Finish a song-only request at the song deliverable. If required audio generation is unavailable, deliver the feasible song package and name the affected missing output. For a video, inspect the encoded MP4 under the video-stage checks.

## Output contract

A song package and any requested, available audio; a requested music video also delivers the encoded file, renderer and measured timing material. Follow the selected stage's output contract.
