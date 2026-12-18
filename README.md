# AI Song Checker MCP Server (`aisongchecker-mcp`)

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-northbeam-dev-aisongchecker-mcp-dec3600f/badge.svg)](https://www.tensorblock.co/mcp/servers/github-northbeam-dev-aisongchecker-mcp-dec3600f)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/Node.js-%3E%3D18-339933.svg)](https://nodejs.org/)
[![MCP](https://img.shields.io/badge/MCP-stdio-black.svg)](https://modelcontextprotocol.io/)

[![aisongchecker-mcp MCP server](https://glama.ai/mcp/servers/northbeam-dev/aisongchecker-mcp/badges/card.svg)](https://glama.ai/mcp/servers/northbeam-dev/aisongchecker-mcp)

A lightweight, **free, zero-API-key, zero-dependency, read-only** [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server for musicians, beat buyers, record label A&R teams, and audio producers preparing tracks for streaming distribution.

Built and maintained by [AI Song Checker](https://aisongchecker.me).

## Highlights

- **Zero API keys, zero runtime dependencies**: Pure Node.js ESM (`>= 18.0.0`) using built-in `node:fs`, `node:path`, and `node:readline` over `stdio` JSON-RPC 2.0.
- **Strictly read-only**: Every tool declares MCP `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, and `openWorldHint: false`.
- **Local binary header parsing + release compliance**: Inspect local `.wav`, `.mp3`, `.flac`, and `.ogg` binary headers and tags for Suno/Udio/C2PA metadata traces, audit distributor AI policies across 6 major platforms, and build scenario-specific pre-release verification checklists.
- **MIT licensed** open-source codebase.

---

## Available Tools

| Tool | Purpose | Input Highlights |
| --- | --- | --- |
| `inspect_audio_release_metadata` | Parse local WAV/MP3/FLAC/OGG binary headers (or metadata parameters) for audio specs, ID3/Vorbis/INFO tags, and Suno/Udio/AI/C2PA metadata traces | `file_path` or `format` + `tags` / `raw_metadata_text` |
| `audit_distributor_ai_policy` | Return structured AI music disclosure rules, copyright/Content ID risk levels, and pre-check steps across major distributors and DSPs | `platform` (`distrokid`, `tunecore`, `spotify`, `apple_music`, `youtube_content_id`, `cdbaby`, `all`), `ai_involvement`, `monetization_goal` |
| `build_ai_music_precheck_checklist` | Generate a prioritized pre-release verification checklist for singles, purchased beats, A&R intake, or commercial licensing | `scenario` (`indie_single`, `purchased_beat`, `label_ar_review`, `podcast_commercial_licensing`), `target_platforms`, `track_count` |

### 1. `inspect_audio_release_metadata`

Reads local `.wav`, `.mp3`, `.flac`, or `.ogg` files using pure Node.js `fs` binary parsing (bounded header/tail reads, no external binaries required) or evaluates passed metadata fields.

- **Extracts**: Format and codec detail, channels, sample rate (Hz), bit depth or bitrate (kbps), estimated duration (seconds), ID3v1/ID3v2, RIFF LIST/INFO, and Vorbis/Opus comment tags.
- **Checks**: Known AI generator markers (Suno, Udio, Stable Audio, Riffusion, MusicGen, Mubert, Boomy, Soundraw, AIVA, Beatoven, ElevenLabs, Lyria, ACE-Step), C2PA provenance hints, and DAW/encoder tags (FFmpeg, LAME, Logic Pro, Ableton Live, FL Studio, REAPER).
- **Important note**: Re-encoding or DAW bouncing strips file metadata, so clean tags alone do not prove human authorship. Pair local metadata checks with full waveform and spectral screening at [AI Song Checker](https://aisongchecker.me) or [Suno AI Detector](https://aisongchecker.me/suno-ai-detector).

### 2. `audit_distributor_ai_policy`

Evaluates AI disclosure expectations, YouTube Content ID and copyright eligibility risks, and concrete pre-release steps for:

- `distrokid` (DistroKid)
- `tunecore` (TuneCore)
- `spotify` (Spotify)
- `apple_music` (Apple Music)
- `youtube_content_id` (YouTube Content ID)
- `cdbaby` (CD Baby)
- `all` (full 6-platform summary)

Browser companion guides: [DistroKid & TuneCore AI Music Pre-Check](https://aisongchecker.me/distrokid-tunecore-ai-music-pre-check) and [Spotify AI Song Checker](https://aisongchecker.me/spotify-ai-song-checker).

### 3. `build_ai_music_precheck_checklist`

Produces a step-by-step pre-release audit checklist tailored to 4 real music workflows:

1. `indie_single`: Self-releasing artists preparing lossless masters and distributor submissions.
2. `purchased_beat`: Artists verifying outsourced or marketplace beats before paying for exclusives or opting into Content ID.
3. `label_ar_review`: Record labels, curators, and A&R teams screening multi-track demo intake with [Batch AI Music Detector](https://aisongchecker.me/batch-ai-music-detector).
4. `podcast_commercial_licensing`: Podcast teams, agencies, and editors clearing commercial cues and voiceovers.

---

## Quick Start & Client Configuration

Run directly with `npx` from GitHub (no global install or API key required):

```bash
npx -y github:northbeam-dev/aisongchecker-mcp
```

### Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "aisongchecker": {
      "command": "npx",
      "args": ["-y", "github:northbeam-dev/aisongchecker-mcp"]
    }
  }
}
```

### Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "aisongchecker": {
      "command": "npx",
      "args": ["-y", "github:northbeam-dev/aisongchecker-mcp"]
    }
  }
}
```

### Windsurf (`~/.codeium/windsurf/mcp_config.json`)

```json
{
  "mcpServers": {
    "aisongchecker": {
      "command": "npx",
      "args": ["-y", "github:northbeam-dev/aisongchecker-mcp"]
    }
  }
}
```

### Local Development & Testing

```bash
git clone https://github.com/northbeam-dev/aisongchecker-mcp.git
cd aisongchecker-mcp
npm test
npm run test:e2e
```

## Related AI Song Checker Browser Tools

- Homepage & Audio AI Detector: [https://aisongchecker.me](https://aisongchecker.me)
- DistroKid & TuneCore AI Music Pre-Check: [https://aisongchecker.me/distrokid-tunecore-ai-music-pre-check](https://aisongchecker.me/distrokid-tunecore-ai-music-pre-check)
- Suno AI Detector: [https://aisongchecker.me/suno-ai-detector](https://aisongchecker.me/suno-ai-detector)
- Spotify AI Song Checker: [https://aisongchecker.me/spotify-ai-song-checker](https://aisongchecker.me/spotify-ai-song-checker)
- Batch AI Music Detector: [https://aisongchecker.me/batch-ai-music-detector](https://aisongchecker.me/batch-ai-music-detector)

## Glama Directory Listing

Browse tools, inspect the Glama quality score, or test this server online with [MCP Inspector](https://glama.ai/mcp/inspector) on the [aisongchecker-mcp Glama server page](https://glama.ai/mcp/servers/northbeam-dev/aisongchecker-mcp).

## License

MIT License. Maintained by Northbeam Labs (`hello@aisongchecker.me`).
