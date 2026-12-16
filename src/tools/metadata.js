import fs from 'node:fs';
import path from 'node:path';

const MAX_HEADER_READ = 262144; // 256 KB
const MAX_TAIL_READ = 65536; // 64 KB

const AI_SIGNATURE_PATTERNS = [
  { generator: 'Suno', regex: /\b(suno(?:\.ai|\.com)?|suno\s*v[2-5]|chirp-v[0-9]|bark\s*audio)\b/i },
  { generator: 'Udio', regex: /\b(udio(?:\.com)?|uncharted\s*labs)\b/i },
  { generator: 'Stable Audio', regex: /\b(stable\s*audio|stability\.?ai)\b/i },
  { generator: 'Riffusion', regex: /\b(riffusion)\b/i },
  { generator: 'MusicGen / AudioCraft', regex: /\b(musicgen|audiocraft)\b/i },
  { generator: 'Mubert', regex: /\b(mubert)\b/i },
  { generator: 'Boomy', regex: /\b(boomy)\b/i },
  { generator: 'Soundraw', regex: /\b(soundraw)\b/i },
  { generator: 'AIVA', regex: /\b(aiva(?:\.ai)?)\b/i },
  { generator: 'Beatoven', regex: /\b(beatoven(?:\.ai)?)\b/i },
  { generator: 'Loudly', regex: /\b(loudly)\b/i },
  { generator: 'ElevenLabs Music', regex: /\b(elevenlabs)\b/i },
  { generator: 'Google Lyria', regex: /\b(lyria)\b/i },
  { generator: 'ACE-Step', regex: /\b(ace-?step)\b/i },
];

const PROVENANCE_PATTERNS = [
  { marker: 'C2PA / Content Credentials', regex: /(c2pa\.actions|c2pa|trainedAlgorithmicMedia|digitalSourceType|jumb)/i },
  { marker: 'AI Disclosure Tag', regex: /\b(ai[-_\s]?generated|synthetic\s*audio|generative\s*ai)\b/i },
];

const ENCODER_PATTERNS = [
  { encoder: 'FFmpeg / Lavf', regex: /(Lavf[0-9.]*|Lavc[0-9.]*|FFmpeg)/i },
  { encoder: 'LAME MP3', regex: /(LAME[0-9.]*)/i },
  { encoder: 'Logic Pro', regex: /(Logic Pro)/i },
  { encoder: 'Ableton Live', regex: /(Ableton Live)/i },
  { encoder: 'FL Studio', regex: /(FL Studio|Image-Line)/i },
  { encoder: 'Pro Tools', regex: /(Pro Tools|Digidesign|Avid)/i },
  { encoder: 'REAPER', regex: /(REAPER)/i },
  { encoder: 'Audacity', regex: /(Audacity)/i },
  { encoder: 'iZotope', regex: /(iZotope)/i },
  { encoder: 'Xiph libVorbis / libOpus / libFLAC', regex: /(libVorbis|libOpus|reference libFLAC)/i },
];

const WAV_FORMATS = {
  1: 'PCM',
  3: 'IEEE Float',
  6: 'A-law',
  7: 'mu-law',
  65534: 'WAVE_FORMAT_EXTENSIBLE',
};

const WAV_INFO_KEYS = {
  INAM: 'title',
  IART: 'artist',
  IPRD: 'album',
  ICRD: 'date',
  IGNR: 'genre',
  ICMT: 'comment',
  ISFT: 'software',
  ICOP: 'copyright',
  IENG: 'engineer',
  ISRC: 'isrc',
};

const ID3_FRAME_MAP = {
  TIT2: 'title',
  TPE1: 'artist',
  TALB: 'album',
  TCON: 'genre',
  TYER: 'year',
  TDRC: 'date',
  TSSE: 'encoder',
  TENC: 'encoded_by',
  TCOP: 'copyright',
  TPUB: 'publisher',
  TSRC: 'isrc',
  COMM: 'comment',
  TXXX: 'custom_tag',
  WOAR: 'artist_url',
};

const MPEG1_L3_BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const MPEG2_L3_BITRATES = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
const MPEG1_L2_BITRATES = [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384, 0];
const MPEG1_L1_BITRATES = [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448, 0];

const MPEG_SAMPLE_RATES = {
  3: [44100, 48000, 32000], // MPEG 1
  2: [22050, 24000, 16000], // MPEG 2
  0: [11025, 12000, 8000],  // MPEG 2.5
};

function cleanPrintable(str) {
  return str
    .replace(/\u0000+/g, ' ')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function decodeId3Text(buf) {
  if (!buf || buf.length === 0) return '';
  const encoding = buf[0];
  const payload = buf.subarray(1);
  if (encoding === 0) {
    return cleanPrintable(payload.toString('latin1'));
  }
  if (encoding === 1 || encoding === 2) {
    if (payload.length >= 2 && payload[0] === 0xff && payload[1] === 0xfe) {
      return cleanPrintable(payload.subarray(2).toString('utf16le'));
    }
    if (payload.length >= 2 && payload[0] === 0xfe && payload[1] === 0xff) {
      const swapped = Buffer.alloc(payload.length - 2);
      for (let i = 0; i + 1 < swapped.length; i += 2) {
        swapped[i] = payload[i + 3];
        swapped[i + 1] = payload[i + 2];
      }
      return cleanPrintable(swapped.toString('utf16le'));
    }
    return cleanPrintable(payload.toString('utf16le'));
  }
  if (encoding === 3) {
    return cleanPrintable(payload.toString('utf8'));
  }
  return cleanPrintable(buf.toString('utf8'));
}

function readSyncsafe32(buf, offset) {
  return (
    ((buf[offset] & 0x7f) << 21) |
    ((buf[offset + 1] & 0x7f) << 14) |
    ((buf[offset + 2] & 0x7f) << 7) |
    (buf[offset + 3] & 0x7f)
  );
}

function parseId3v2(buf, startOffset = 0) {
  const tags = {};
  if (buf.length < startOffset + 10) return { tags, endOffset: startOffset };
  if (buf.toString('ascii', startOffset, startOffset + 3) !== 'ID3') {
    return { tags, endOffset: startOffset };
  }
  const major = buf[startOffset + 3];
  const minor = buf[startOffset + 4];
  const flags = buf[startOffset + 5];
  const size = readSyncsafe32(buf, startOffset + 6);
  const tagEnd = Math.min(buf.length, startOffset + 10 + size);
  tags.id3_version = `2.${major}.${minor}`;

  let offset = startOffset + 10;
  if ((flags & 0x40) !== 0 && offset + 4 <= tagEnd) {
    const extSize = major === 4 ? readSyncsafe32(buf, offset) : buf.readUInt32BE(offset);
    offset += major === 4 ? extSize : extSize + 4;
  }

  if (major === 3 || major === 4) {
    while (offset + 10 <= tagEnd) {
      const frameId = buf.toString('ascii', offset, offset + 4);
      if (!/^[A-Z0-9]{4}$/.test(frameId)) break;
      const frameSize = major === 4 ? readSyncsafe32(buf, offset + 4) : buf.readUInt32BE(offset + 4);
      if (frameSize <= 0 || offset + 10 + frameSize > tagEnd) break;
      const framePayload = buf.subarray(offset + 10, offset + 10 + frameSize);
      const mapped = ID3_FRAME_MAP[frameId];

      if (frameId === 'COMM' && framePayload.length > 4) {
        const enc = framePayload[0];
        const lang = framePayload.toString('ascii', 1, 4);
        const text = decodeId3Text(Buffer.concat([Buffer.from([enc]), framePayload.subarray(4)]));
        if (text) tags.comment = tags.comment ? `${tags.comment}; [${lang}] ${text}` : text;
      } else if (frameId === 'TXXX' && framePayload.length > 1) {
        const text = decodeId3Text(framePayload);
        if (text) tags.custom_tag = tags.custom_tag ? `${tags.custom_tag}; ${text}` : text;
      } else if (frameId.startsWith('W')) {
        const urlVal = cleanPrintable(framePayload.toString('latin1'));
        if (urlVal) tags[mapped || frameId] = urlVal;
      } else if (frameId.startsWith('T')) {
        const text = decodeId3Text(framePayload);
        if (text) tags[mapped || frameId] = text;
      }
      offset += 10 + frameSize;
    }
  }

  return { tags, endOffset: startOffset + 10 + size };
}

function parseWav(headBuf, tailBuf, fileSize) {
  if (headBuf.length < 12 || headBuf.toString('ascii', 0, 4) !== 'RIFF' || headBuf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Invalid WAV header: missing RIFF/WAVE signature.');
  }
  let channels = null;
  let sampleRate = null;
  let bitDepth = null;
  let byteRate = null;
  let audioFormatCode = null;
  let dataSize = null;
  const tags = {};
  const chunks = [];

  let offset = 12;
  while (offset + 8 <= headBuf.length) {
    const id = headBuf.toString('ascii', offset, offset + 4);
    const size = headBuf.readUInt32LE(offset + 4);
    chunks.push(id);
    const bodyStart = offset + 8;
    const bodyEnd = Math.min(headBuf.length, bodyStart + size);

    if (id === 'fmt ' && bodyStart + 16 <= headBuf.length) {
      audioFormatCode = headBuf.readUInt16LE(bodyStart);
      channels = headBuf.readUInt16LE(bodyStart + 2);
      sampleRate = headBuf.readUInt32LE(bodyStart + 4);
      byteRate = headBuf.readUInt32LE(bodyStart + 8);
      bitDepth = headBuf.readUInt16LE(bodyStart + 14);
    } else if (id === 'data') {
      dataSize = size;
    } else if (id === 'LIST' && bodyStart + 4 <= bodyEnd) {
      const listType = headBuf.toString('ascii', bodyStart, bodyStart + 4);
      if (listType === 'INFO') {
        let sub = bodyStart + 4;
        while (sub + 8 <= bodyEnd) {
          const subId = headBuf.toString('ascii', sub, sub + 4);
          const subSize = headBuf.readUInt32LE(sub + 4);
          const valStart = sub + 8;
          const valEnd = Math.min(bodyEnd, valStart + subSize);
          const val = cleanPrintable(headBuf.toString('utf8', valStart, valEnd));
          if (val) tags[WAV_INFO_KEYS[subId] || subId] = val;
          sub = valStart + subSize + (subSize % 2);
        }
      }
    } else if ((id === 'id3 ' || id === 'ID3 ') && bodyStart + 10 <= bodyEnd) {
      const id3 = parseId3v2(headBuf.subarray(bodyStart, bodyEnd), 0);
      Object.assign(tags, id3.tags);
    } else if (id === 'bext' && bodyStart + 256 <= bodyEnd) {
      const desc = cleanPrintable(headBuf.toString('ascii', bodyStart, bodyStart + 256));
      if (desc) tags.bext_description = desc;
    }

    const step = 8 + size + (size % 2);
    if (step <= 8 || offset + step > headBuf.length) break;
    offset += step;
  }

  // Also check tail for appended LIST/INFO or ID3 chunks in WAV files
  if (tailBuf && tailBuf.length > 16) {
    const infoIdx = tailBuf.indexOf(Buffer.from('LIST'));
    if (infoIdx >= 0 && infoIdx + 12 <= tailBuf.length && tailBuf.toString('ascii', infoIdx + 8, infoIdx + 12) === 'INFO') {
      const listSize = tailBuf.readUInt32LE(infoIdx + 4);
      const listEnd = Math.min(tailBuf.length, infoIdx + 8 + listSize);
      let sub = infoIdx + 12;
      while (sub + 8 <= listEnd) {
        const subId = tailBuf.toString('ascii', sub, sub + 4);
        const subSize = tailBuf.readUInt32LE(sub + 4);
        const valStart = sub + 8;
        const valEnd = Math.min(listEnd, valStart + subSize);
        const val = cleanPrintable(tailBuf.toString('utf8', valStart, valEnd));
        if (val && !tags[WAV_INFO_KEYS[subId] || subId]) {
          tags[WAV_INFO_KEYS[subId] || subId] = val;
        }
        sub = valStart + subSize + (subSize % 2);
      }
    }
  }

  const bitrateKbps = byteRate ? Number(((byteRate * 8) / 1000).toFixed(1)) : null;
  const effectiveDataBytes = dataSize ?? Math.max(0, fileSize - 44);
  const durationSeconds = byteRate && byteRate > 0
    ? Number((effectiveDataBytes / byteRate).toFixed(2))
    : null;

  return {
    format: 'WAV',
    codec_detail: WAV_FORMATS[audioFormatCode] || (audioFormatCode != null ? `Format ${audioFormatCode}` : 'Unknown'),
    channels,
    sample_rate_hz: sampleRate,
    bit_depth: bitDepth,
    bitrate_kbps: bitrateKbps,
    duration_seconds: durationSeconds,
    tags,
    extra_chunks: chunks,
  };
}

function parseMp3(headBuf, tailBuf, fileSize) {
  const { tags, endOffset } = parseId3v2(headBuf, 0);

  // Check ID3v1 tail (last 128 bytes)
  let id3v1Size = 0;
  if (tailBuf && tailBuf.length >= 128) {
    const v1 = tailBuf.subarray(tailBuf.length - 128);
    if (v1.toString('ascii', 0, 3) === 'TAG') {
      id3v1Size = 128;
      const title = cleanPrintable(v1.toString('latin1', 3, 33));
      const artist = cleanPrintable(v1.toString('latin1', 33, 63));
      const album = cleanPrintable(v1.toString('latin1', 63, 93));
      const year = cleanPrintable(v1.toString('latin1', 93, 97));
      const comment = cleanPrintable(v1.toString('latin1', 97, 125));
      if (title && !tags.title) tags.title = title;
      if (artist && !tags.artist) tags.artist = artist;
      if (album && !tags.album) tags.album = album;
      if (year && !tags.year) tags.year = year;
      if (comment && !tags.comment) tags.comment = comment;
    }
  }

  // Locate first valid MPEG frame sync header
  const scanStart = Math.min(endOffset, headBuf.length);
  let frameInfo = null;
  for (let i = scanStart; i + 4 <= headBuf.length; i += 1) {
    if (headBuf[i] === 0xff && (headBuf[i + 1] & 0xe0) === 0xe0) {
      const versionBits = (headBuf[i + 1] >> 3) & 0x03;
      const layerBits = (headBuf[i + 1] >> 1) & 0x03;
      const bitrateIdx = (headBuf[i + 2] >> 4) & 0x0f;
      const sampleRateIdx = (headBuf[i + 2] >> 2) & 0x03;
      const channelMode = (headBuf[i + 3] >> 6) & 0x03;

      if (versionBits === 1 || layerBits === 0 || bitrateIdx === 0 || bitrateIdx === 15 || sampleRateIdx === 3) {
        continue;
      }

      const srTable = MPEG_SAMPLE_RATES[versionBits];
      if (!srTable) continue;
      const sampleRate = srTable[sampleRateIdx];

      let bitrateKbps = null;
      if (layerBits === 1) {
        bitrateKbps = versionBits === 3 ? MPEG1_L3_BITRATES[bitrateIdx] : MPEG2_L3_BITRATES[bitrateIdx];
      } else if (layerBits === 2) {
        bitrateKbps = MPEG1_L2_BITRATES[bitrateIdx];
      } else if (layerBits === 3) {
        bitrateKbps = MPEG1_L1_BITRATES[bitrateIdx];
      }
      if (!bitrateKbps) continue;

      const channels = channelMode === 3 ? 1 : 2;
      const versionName = versionBits === 3 ? 'MPEG-1' : versionBits === 2 ? 'MPEG-2' : 'MPEG-2.5';
      const layerName = layerBits === 1 ? 'Layer III' : layerBits === 2 ? 'Layer II' : 'Layer I';
      frameInfo = {
        offset: i,
        sampleRate,
        bitrateKbps,
        channels,
        codec_detail: `${versionName} ${layerName}`,
      };
      break;
    }
  }

  const audioBytes = Math.max(0, fileSize - endOffset - id3v1Size);
  const durationSeconds = frameInfo && frameInfo.bitrateKbps > 0
    ? Number(((audioBytes * 8) / (frameInfo.bitrateKbps * 1000)).toFixed(2))
    : null;

  return {
    format: 'MP3',
    codec_detail: frameInfo ? frameInfo.codec_detail : 'MP3 (frame header not found in initial window)',
    channels: frameInfo ? frameInfo.channels : null,
    sample_rate_hz: frameInfo ? frameInfo.sampleRate : null,
    bit_depth: null,
    bitrate_kbps: frameInfo ? frameInfo.bitrateKbps : null,
    duration_seconds: durationSeconds,
    tags,
  };
}

function parseFlac(headBuf, fileSize) {
  if (headBuf.length < 42 || headBuf.toString('ascii', 0, 4) !== 'fLaC') {
    throw new Error('Invalid FLAC header: missing fLaC signature.');
  }
  let sampleRate = null;
  let channels = null;
  let bitDepth = null;
  let totalSamples = null;
  const tags = {};

  let offset = 4;
  while (offset + 4 <= headBuf.length) {
    const headerByte = headBuf[offset];
    const isLast = (headerByte & 0x80) !== 0;
    const blockType = headerByte & 0x7f;
    const length = (headBuf[offset + 1] << 16) | (headBuf[offset + 2] << 8) | headBuf[offset + 3];
    const bodyStart = offset + 4;
    const bodyEnd = Math.min(headBuf.length, bodyStart + length);

    if (blockType === 0 && bodyStart + 18 <= bodyEnd) {
      // STREAMINFO: bytes 10..17 hold sampleRate (20b), channels (3b), bps (5b), totalSamples (36b)
      const b10 = headBuf[bodyStart + 10];
      const b11 = headBuf[bodyStart + 11];
      const b12 = headBuf[bodyStart + 12];
      const b13 = headBuf[bodyStart + 13];
      const b14 = headBuf[bodyStart + 14];
      const b15 = headBuf[bodyStart + 15];
      const b16 = headBuf[bodyStart + 16];
      const b17 = headBuf[bodyStart + 17];

      sampleRate = (b10 << 12) | (b11 << 4) | (b12 >> 4);
      channels = ((b12 >> 1) & 0x07) + 1;
      bitDepth = (((b12 & 0x01) << 4) | (b13 >> 4)) + 1;
      const high4 = b13 & 0x0f;
      const low32 = (((b14 << 24) >>> 0) + (b15 << 16) + (b16 << 8) + b17);
      totalSamples = high4 * 4294967296 + low32;
    } else if (blockType === 4 && bodyStart + 8 <= bodyEnd) {
      // VORBIS_COMMENT
      let pos = bodyStart;
      const vendorLen = headBuf.readUInt32LE(pos);
      pos += 4;
      if (pos + vendorLen <= bodyEnd) {
        const vendor = cleanPrintable(headBuf.toString('utf8', pos, pos + vendorLen));
        if (vendor) tags.vendor = vendor;
        pos += vendorLen;
      }
      if (pos + 4 <= bodyEnd) {
        const count = headBuf.readUInt32LE(pos);
        pos += 4;
        for (let i = 0; i < count && pos + 4 <= bodyEnd; i += 1) {
          const cLen = headBuf.readUInt32LE(pos);
          pos += 4;
          if (pos + cLen > bodyEnd) break;
          const entry = headBuf.toString('utf8', pos, pos + cLen);
          pos += cLen;
          const eq = entry.indexOf('=');
          if (eq > 0) {
            const k = entry.slice(0, eq).toLowerCase();
            const v = cleanPrintable(entry.slice(eq + 1));
            if (v) tags[k] = v;
          }
        }
      }
    }

    offset = bodyStart + length;
    if (isLast) break;
  }

  const durationSeconds = sampleRate && totalSamples ? Number((totalSamples / sampleRate).toFixed(2)) : null;
  const bitrateKbps = durationSeconds && durationSeconds > 0
    ? Number(((fileSize * 8) / (durationSeconds * 1000)).toFixed(1))
    : null;

  return {
    format: 'FLAC',
    codec_detail: 'FLAC Lossless',
    channels,
    sample_rate_hz: sampleRate,
    bit_depth: bitDepth,
    bitrate_kbps: bitrateKbps,
    duration_seconds: durationSeconds,
    tags,
  };
}

function parseVorbisCommentBlock(buf, start, end, tags) {
  let pos = start;
  if (pos + 4 > end) return;
  const vendorLen = buf.readUInt32LE(pos);
  pos += 4;
  if (pos + vendorLen <= end) {
    const vendor = cleanPrintable(buf.toString('utf8', pos, pos + vendorLen));
    if (vendor) tags.vendor = vendor;
    pos += vendorLen;
  }
  if (pos + 4 > end) return;
  const count = buf.readUInt32LE(pos);
  pos += 4;
  for (let i = 0; i < count && pos + 4 <= end; i += 1) {
    const cLen = buf.readUInt32LE(pos);
    pos += 4;
    if (pos + cLen > end) break;
    const entry = buf.toString('utf8', pos, pos + cLen);
    pos += cLen;
    const eq = entry.indexOf('=');
    if (eq > 0) {
      const k = entry.slice(0, eq).toLowerCase();
      const v = cleanPrintable(entry.slice(eq + 1));
      if (v) tags[k] = v;
    }
  }
}

function parseOgg(headBuf, tailBuf, fileSize) {
  if (headBuf.length < 28 || headBuf.toString('ascii', 0, 4) !== 'OggS') {
    throw new Error('Invalid OGG header: missing OggS signature.');
  }
  let codecDetail = 'OGG';
  let channels = null;
  let sampleRate = null;
  let nominalBitrateKbps = null;
  const tags = {};

  // Parse first few Ogg pages for identification and comment packets
  let offset = 0;
  let pagesRead = 0;
  while (offset + 27 <= headBuf.length && pagesRead < 6) {
    if (headBuf.toString('ascii', offset, offset + 4) !== 'OggS') break;
    const pageSegments = headBuf[offset + 26];
    if (offset + 27 + pageSegments > headBuf.length) break;
    let payloadLen = 0;
    for (let i = 0; i < pageSegments; i += 1) {
      payloadLen += headBuf[offset + 27 + i];
    }
    const payloadStart = offset + 27 + pageSegments;
    const payloadEnd = Math.min(headBuf.length, payloadStart + payloadLen);
    const payload = headBuf.subarray(payloadStart, payloadEnd);

    if (payload.length >= 28 && payload[0] === 0x01 && payload.toString('ascii', 1, 7) === 'vorbis') {
      codecDetail = 'Ogg Vorbis';
      channels = payload[11];
      sampleRate = payload.readUInt32LE(12);
      const nomBr = payload.readInt32LE(20);
      if (nomBr > 0) nominalBitrateKbps = Number((nomBr / 1000).toFixed(1));
    } else if (payload.length >= 16 && payload[0] === 0x03 && payload.toString('ascii', 1, 7) === 'vorbis') {
      parseVorbisCommentBlock(payload, 7, payload.length, tags);
    } else if (payload.length >= 19 && payload.toString('ascii', 0, 8) === 'OpusHead') {
      codecDetail = 'Ogg Opus';
      channels = payload[9];
      sampleRate = 48000; // Opus granule position always runs at 48 kHz
      const origSr = payload.readUInt32LE(12);
      if (origSr > 0) tags.input_sample_rate_hz = String(origSr);
    } else if (payload.length >= 16 && payload.toString('ascii', 0, 8) === 'OpusTags') {
      parseVorbisCommentBlock(payload, 8, payload.length, tags);
    }

    offset = payloadStart + payloadLen;
    pagesRead += 1;
  }

  // Estimate duration from last OggS granule position in tailBuf
  let durationSeconds = null;
  if (tailBuf && tailBuf.length >= 27 && sampleRate) {
    const lastIdx = tailBuf.lastIndexOf(Buffer.from('OggS'));
    if (lastIdx >= 0 && lastIdx + 14 <= tailBuf.length) {
      const low = tailBuf.readUInt32LE(lastIdx + 6);
      const high = tailBuf.readUInt32LE(lastIdx + 10);
      if (high !== 0xffffffff || low !== 0xffffffff) {
        const granule = high * 4294967296 + low;
        if (granule > 0) {
          durationSeconds = Number((granule / sampleRate).toFixed(2));
        }
      }
    }
  }

  const bitrateKbps = nominalBitrateKbps || (
    durationSeconds && durationSeconds > 0
      ? Number(((fileSize * 8) / (durationSeconds * 1000)).toFixed(1))
      : null
  );

  return {
    format: 'OGG',
    codec_detail: codecDetail,
    channels,
    sample_rate_hz: sampleRate,
    bit_depth: null,
    bitrate_kbps: bitrateKbps,
    duration_seconds: durationSeconds,
    tags,
  };
}

function detectFormat(headBuf, filePath) {
  if (headBuf.length >= 12 && headBuf.toString('ascii', 0, 4) === 'RIFF' && headBuf.toString('ascii', 8, 12) === 'WAVE') {
    return 'WAV';
  }
  if (headBuf.length >= 4 && headBuf.toString('ascii', 0, 4) === 'fLaC') {
    return 'FLAC';
  }
  if (headBuf.length >= 4 && headBuf.toString('ascii', 0, 4) === 'OggS') {
    return 'OGG';
  }
  if (headBuf.length >= 3 && headBuf.toString('ascii', 0, 3) === 'ID3') {
    return 'MP3';
  }
  if (headBuf.length >= 2 && headBuf[0] === 0xff && (headBuf[1] & 0xe0) === 0xe0) {
    return 'MP3';
  }
  const ext = path.extname(filePath || '').toLowerCase();
  if (ext === '.wav') return 'WAV';
  if (ext === '.mp3') return 'MP3';
  if (ext === '.flac') return 'FLAC';
  if (ext === '.ogg' || ext === '.oga' || ext === '.opus') return 'OGG';
  throw new Error('Unsupported or unrecognized audio format. Supported formats: WAV, MP3, FLAC, OGG.');
}

function scanAiTraces(tags, extraTextParts = []) {
  const haystackParts = [];
  for (const [k, v] of Object.entries(tags || {})) {
    haystackParts.push(`${k}: ${v}`);
  }
  for (const part of extraTextParts) {
    if (part) haystackParts.push(part);
  }
  const haystack = haystackParts.join(' | ');

  const matchedGenerators = [];
  for (const rule of AI_SIGNATURE_PATTERNS) {
    const m = haystack.match(rule.regex);
    if (m) {
      matchedGenerators.push({
        generator: rule.generator,
        matched_token: m[0],
      });
    }
  }

  const provenanceMarkers = [];
  for (const rule of PROVENANCE_PATTERNS) {
    const m = haystack.match(rule.regex);
    if (m) {
      provenanceMarkers.push({
        marker: rule.marker,
        matched_token: m[0],
      });
    }
  }

  const encoderHints = [];
  for (const rule of ENCODER_PATTERNS) {
    const m = haystack.match(rule.regex);
    if (m) {
      encoderHints.push({
        encoder: rule.encoder,
        matched_token: m[0],
      });
    }
  }

  const detected = matchedGenerators.length > 0 || provenanceMarkers.some((p) => p.marker === 'AI Disclosure Tag');

  return {
    ai_metadata_detected: detected,
    matched_ai_generators: matchedGenerators,
    provenance_markers: provenanceMarkers,
    encoder_hints: encoderHints,
    risk_summary: detected
      ? 'Explicit AI generator or synthetic audio metadata markers were found in file tags/headers. Review distributor disclosure rules and licensing rights before release.'
      : 'No explicit Suno/Udio/AI generator strings were found in parsed headers or tags. Note: re-encoding or DAW export strips metadata, so clean metadata alone does not prove human authorship.',
  };
}

export function inspectAudioReleaseMetadata(args = {}) {
  const { file_path: filePath } = args;

  if (filePath) {
    if (typeof filePath !== 'string' || !filePath.trim()) {
      throw new Error('file_path must be a non-empty string when provided.');
    }
    const resolved = path.resolve(filePath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Audio file not found: ${resolved}`);
    }
    const stat = fs.statSync(resolved);
    if (!stat.isFile()) {
      throw new Error(`Path is not a regular file: ${resolved}`);
    }
    if (stat.size < 12) {
      throw new Error(`File is too small (${stat.size} bytes) to contain a valid audio header.`);
    }

    const headLen = Math.min(stat.size, MAX_HEADER_READ);
    const tailLen = Math.min(stat.size, MAX_TAIL_READ);
    const headBuf = Buffer.alloc(headLen);
    const tailBuf = Buffer.alloc(tailLen);

    const fd = fs.openSync(resolved, 'r');
    try {
      fs.readSync(fd, headBuf, 0, headLen, 0);
      fs.readSync(fd, tailBuf, 0, tailLen, Math.max(0, stat.size - tailLen));
    } finally {
      fs.closeSync(fd);
    }

    const format = detectFormat(headBuf, resolved);
    let parsed;
    if (format === 'WAV') parsed = parseWav(headBuf, tailBuf, stat.size);
    else if (format === 'MP3') parsed = parseMp3(headBuf, tailBuf, stat.size);
    else if (format === 'FLAC') parsed = parseFlac(headBuf, stat.size);
    else if (format === 'OGG') parsed = parseOgg(headBuf, tailBuf, stat.size);

    // Extract printable ASCII chunks from header/tail metadata region (capped) to catch raw C2PA/Suno strings
    const headerStrings = cleanPrintable(headBuf.subarray(0, Math.min(headBuf.length, 16384)).toString('latin1'));
    const tailStrings = cleanPrintable(tailBuf.subarray(Math.max(0, tailBuf.length - 4096)).toString('latin1'));
    const aiTraces = scanAiTraces(parsed.tags, [path.basename(resolved), headerStrings, tailStrings]);

    const releaseReadinessNotes = [];
    if (parsed.format === 'MP3' || parsed.format === 'OGG') {
      releaseReadinessNotes.push('Lossy container detected. Major distributors (DistroKid, TuneCore, CD Baby) recommend lossless 44.1 kHz / 16-24 bit WAV or FLAC masters for release.');
    }
    if (parsed.sample_rate_hz && parsed.sample_rate_hz < 44100) {
      releaseReadinessNotes.push(`Sample rate (${parsed.sample_rate_hz} Hz) is below standard 44.1 kHz distribution specs.`);
    }
    if (parsed.channels === 1) {
      releaseReadinessNotes.push('Mono channel layout detected. Confirm whether mono is intentional (common for podcasts/audiobooks, unusual for commercial stereo singles).');
    }

    return {
      source_mode: 'local_file',
      file_name: path.basename(resolved),
      file_size_bytes: stat.size,
      metadata: {
        format: parsed.format,
        codec_detail: parsed.codec_detail,
        channels: parsed.channels,
        sample_rate_hz: parsed.sample_rate_hz,
        bit_depth: parsed.bit_depth,
        bitrate_kbps: parsed.bitrate_kbps,
        duration_seconds: parsed.duration_seconds,
      },
      tags: parsed.tags,
      ai_metadata_traces: aiTraces,
      release_readiness_notes: releaseReadinessNotes,
      next_step_tools: {
        spectral_ai_check: 'https://aisongchecker.me',
        suno_udio_detector: 'https://aisongchecker.me/suno-ai-detector',
        distributor_precheck_guide: 'https://aisongchecker.me/distrokid-tunecore-ai-music-pre-check',
      },
    };
  }

  // Fallback: metadata parameter inspection mode (when caller passes pre-extracted fields instead of a local file)
  const format = typeof args.format === 'string' ? args.format.toUpperCase() : 'UNKNOWN';
  const tags = (args.tags && typeof args.tags === 'object' && !Array.isArray(args.tags)) ? { ...args.tags } : {};
  const rawText = typeof args.raw_metadata_text === 'string' ? args.raw_metadata_text : '';

  if (format === 'UNKNOWN' && Object.keys(tags).length === 0 && !rawText) {
    throw new Error('Provide either file_path (local WAV/MP3/FLAC/OGG file) or metadata parameters (format, tags, or raw_metadata_text).');
  }

  const aiTraces = scanAiTraces(tags, [rawText]);
  const releaseReadinessNotes = [];
  if (format === 'MP3' || format === 'OGG') {
    releaseReadinessNotes.push('Lossy format reported. Export lossless 44.1 kHz / 16-24 bit WAV or FLAC before uploading to streaming distributors.');
  }
  if (typeof args.sample_rate_hz === 'number' && args.sample_rate_hz < 44100) {
    releaseReadinessNotes.push(`Sample rate (${args.sample_rate_hz} Hz) is below standard 44.1 kHz distribution specs.`);
  }

  return {
    source_mode: 'metadata_params',
    metadata: {
      format,
      channels: typeof args.channels === 'number' ? args.channels : null,
      sample_rate_hz: typeof args.sample_rate_hz === 'number' ? args.sample_rate_hz : null,
      bit_depth: typeof args.bit_depth === 'number' ? args.bit_depth : null,
      bitrate_kbps: typeof args.bitrate_kbps === 'number' ? args.bitrate_kbps : null,
      duration_seconds: typeof args.duration_seconds === 'number' ? args.duration_seconds : null,
    },
    tags,
    ai_metadata_traces: aiTraces,
    release_readiness_notes: releaseReadinessNotes,
    next_step_tools: {
      spectral_ai_check: 'https://aisongchecker.me',
      suno_udio_detector: 'https://aisongchecker.me/suno-ai-detector',
      distributor_precheck_guide: 'https://aisongchecker.me/distrokid-tunecore-ai-music-pre-check',
    },
  };
}
