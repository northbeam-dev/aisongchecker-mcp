import { inspectAudioReleaseMetadata } from './tools/metadata.js';
import { auditDistributorAiPolicy } from './tools/policy.js';
import { buildAiMusicPrecheckChecklist } from './tools/checklist.js';

export const SERVER_INFO = {
  name: 'aisongchecker-mcp',
  version: '1.0.0',
};

export const SUPPORTED_PROTOCOL_VERSIONS = [
  '2025-06-18',
  '2025-03-26',
  '2024-11-05',
];

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export const TOOLS = [
  {
    name: 'inspect_audio_release_metadata',
    description:
      'Read local WAV, MP3, FLAC, or OGG binary headers (or metadata parameters) using pure Node.js fs to extract format, channels, sample rate, bit depth/bitrate, duration estimate, ID3/Vorbis/INFO tags, and Suno/Udio/AI generator or C2PA provenance metadata traces.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        file_path: {
          type: 'string',
          description: 'Absolute or relative path to a local WAV, MP3, FLAC, or OGG audio file.',
        },
        format: {
          type: 'string',
          enum: ['WAV', 'MP3', 'FLAC', 'OGG'],
          description: 'Optional audio format when inspecting pre-extracted metadata parameters instead of a local file.',
        },
        channels: {
          type: 'number',
          description: 'Optional channel count (1 for mono, 2 for stereo).',
        },
        sample_rate_hz: {
          type: 'number',
          description: 'Optional sample rate in Hz (e.g. 44100 or 48000).',
        },
        bit_depth: {
          type: 'number',
          description: 'Optional bit depth (e.g. 16 or 24).',
        },
        bitrate_kbps: {
          type: 'number',
          description: 'Optional bitrate in kbps (e.g. 320).',
        },
        duration_seconds: {
          type: 'number',
          description: 'Optional track duration in seconds.',
        },
        tags: {
          type: 'object',
          additionalProperties: { type: 'string' },
          description: 'Optional key-value tag dictionary (e.g. title, artist, software, comment).',
        },
        raw_metadata_text: {
          type: 'string',
          description: 'Optional raw metadata or encoder text to scan for AI generator or provenance markers.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'audit_distributor_ai_policy',
    description:
      'Audit structured AI music disclosure requirements, copyright and YouTube Content ID eligibility risks, and pre-release verification steps for DistroKid, TuneCore, Spotify, Apple Music, YouTube Content ID, and CD Baby.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        platform: {
          type: 'string',
          enum: ['distrokid', 'tunecore', 'spotify', 'apple_music', 'youtube_content_id', 'cdbaby', 'all'],
          description: 'Target distributor or streaming platform (default: "all").',
        },
        ai_involvement: {
          type: 'string',
          enum: ['fully_ai', 'ai_assisted', 'human_with_ai_mastering', 'purchased_beat_unknown', 'fully_human'],
          description: 'Level of AI involvement or provenance uncertainty (default: "purchased_beat_unknown").',
        },
        monetization_goal: {
          type: 'string',
          enum: ['streaming_only', 'content_id_monetization', 'sync_licensing', 'label_release'],
          description: 'Intended release or monetization channel (default: "streaming_only").',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'build_ai_music_precheck_checklist',
    description:
      'Generate an actionable pre-release AI audio verification checklist tailored to independent singles, purchased beats, record label A&R demo intake, or podcast and commercial sync licensing.',
    annotations: READ_ONLY_ANNOTATIONS,
    inputSchema: {
      type: 'object',
      properties: {
        scenario: {
          type: 'string',
          enum: ['indie_single', 'purchased_beat', 'label_ar_review', 'podcast_commercial_licensing'],
          description: 'Release or review workflow scenario (default: "indie_single").',
        },
        target_platforms: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of target platforms (e.g. ["distrokid", "spotify", "youtube_content_id"]).',
        },
        track_count: {
          type: 'number',
          description: 'Number of tracks being reviewed (default: 1). Values > 1 activate batch workflow guidance.',
        },
        include_batch_workflow: {
          type: 'boolean',
          description: 'Force inclusion of batch multi-track triage guidance.',
        },
      },
      additionalProperties: false,
    },
  },
];

function jsonRpcResult(id, result) {
  return { jsonrpc: '2.0', id, result };
}

function jsonRpcError(id, code, message) {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

export function handleJsonRpcMessage(msg) {
  if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    return jsonRpcError(msg?.id ?? null, -32600, 'Invalid Request: expected JSON-RPC 2.0 object with method.');
  }

  const isNotification = msg.id === undefined;

  if (msg.method === 'initialize') {
    const requested = msg.params?.protocolVersion;
    const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requested)
      ? requested
      : SUPPORTED_PROTOCOL_VERSIONS[0];

    return jsonRpcResult(msg.id, {
      protocolVersion,
      capabilities: {
        tools: { listChanged: false },
      },
      serverInfo: SERVER_INFO,
    });
  }

  if (msg.method === 'notifications/initialized' || msg.method === 'notifications/cancelled') {
    return null;
  }

  if (msg.method === 'ping') {
    return jsonRpcResult(msg.id, {});
  }

  if (msg.method === 'tools/list') {
    return jsonRpcResult(msg.id, { tools: TOOLS });
  }

  if (msg.method === 'tools/call') {
    const toolName = msg.params?.name;
    const toolArgs = msg.params?.arguments ?? {};
    try {
      let data;
      if (toolName === 'inspect_audio_release_metadata') {
        data = inspectAudioReleaseMetadata(toolArgs);
      } else if (toolName === 'audit_distributor_ai_policy') {
        data = auditDistributorAiPolicy(toolArgs);
      } else if (toolName === 'build_ai_music_precheck_checklist') {
        data = buildAiMusicPrecheckChecklist(toolArgs);
      } else {
        return jsonRpcError(msg.id, -32602, `Unknown tool: "${toolName}".`);
      }

      return jsonRpcResult(msg.id, {
        content: [
          {
            type: 'text',
            text: JSON.stringify(data, null, 2),
          },
        ],
        structuredContent: data,
        isError: false,
      });
    } catch (err) {
      return jsonRpcResult(msg.id, {
        content: [
          {
            type: 'text',
            text: `Error: ${err.message}`,
          },
        ],
        isError: true,
      });
    }
  }

  if (isNotification) {
    return null;
  }
  return jsonRpcError(msg.id, -32601, `Method not found: "${msg.method}".`);
}
