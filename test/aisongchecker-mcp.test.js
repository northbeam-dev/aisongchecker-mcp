import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inspectAudioReleaseMetadata } from '../src/tools/metadata.js';
import { auditDistributorAiPolicy } from '../src/tools/policy.js';
import { buildAiMusicPrecheckChecklist } from '../src/tools/checklist.js';
import { handleJsonRpcMessage } from '../src/server.js';

function buildWavWithInfo(softwareTag = 'Suno v4') {
  const sr = 44100;
  const ch = 2;
  const bps = 16;
  const frames = 4410;
  const blockAlign = ch * (bps / 8);
  const dataSize = frames * blockAlign;

  const isftStr = Buffer.from(`${softwareTag}\0`, 'ascii');
  const isftPad = isftStr.length % 2;
  const listBodySize = 4 + 8 + isftStr.length + isftPad;
  const totalRiffSize = 4 + (8 + 16) + (8 + listBodySize) + (8 + dataSize);

  const buf = Buffer.alloc(8 + totalRiffSize);
  let off = 0;
  buf.write('RIFF', off, 'ascii'); off += 4;
  buf.writeUInt32LE(totalRiffSize, off); off += 4;
  buf.write('WAVE', off, 'ascii'); off += 4;

  buf.write('fmt ', off, 'ascii'); off += 4;
  buf.writeUInt32LE(16, off); off += 4;
  buf.writeUInt16LE(1, off); off += 2;
  buf.writeUInt16LE(ch, off); off += 2;
  buf.writeUInt32LE(sr, off); off += 4;
  buf.writeUInt32LE(sr * blockAlign, off); off += 4;
  buf.writeUInt16LE(blockAlign, off); off += 2;
  buf.writeUInt16LE(bps, off); off += 2;

  buf.write('LIST', off, 'ascii'); off += 4;
  buf.writeUInt32LE(listBodySize, off); off += 4;
  buf.write('INFO', off, 'ascii'); off += 4;
  buf.write('ISFT', off, 'ascii'); off += 4;
  buf.writeUInt32LE(isftStr.length, off); off += 4;
  isftStr.copy(buf, off); off += isftStr.length + isftPad;

  buf.write('data', off, 'ascii'); off += 4;
  buf.writeUInt32LE(dataSize, off); off += 4;
  for (let i = 0; i < frames; i += 1) {
    const sample = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * 14000);
    buf.writeInt16LE(sample, off + i * 4);
    buf.writeInt16LE(sample, off + i * 4 + 2);
  }
  return buf;
}

function buildMinimalMp3WithId3(encoderText = 'Udio Lavf60.16') {
  const payload = Buffer.concat([Buffer.from([0x03]), Buffer.from(encoderText, 'utf8')]);
  const frameHeader = Buffer.alloc(10);
  frameHeader.write('TSSE', 0, 'ascii');
  frameHeader.writeUInt32BE(payload.length, 4);
  const tagSize = frameHeader.length + payload.length;

  const id3Header = Buffer.alloc(10);
  id3Header.write('ID3', 0, 'ascii');
  id3Header[3] = 3;
  id3Header[4] = 0;
  id3Header[5] = 0;
  id3Header[6] = (tagSize >> 21) & 0x7f;
  id3Header[7] = (tagSize >> 14) & 0x7f;
  id3Header[8] = (tagSize >> 7) & 0x7f;
  id3Header[9] = tagSize & 0x7f;

  // MPEG-1 Layer III, 128 kbps (idx 9), 44100 Hz (idx 0), Stereo (mode 0)
  const mpegFrame = Buffer.alloc(417);
  mpegFrame[0] = 0xff;
  mpegFrame[1] = 0xfb;
  mpegFrame[2] = 0x90;
  mpegFrame[3] = 0x00;
  return Buffer.concat([id3Header, frameHeader, payload, mpegFrame]);
}

function buildMinimalFlac() {
  const magic = Buffer.from('fLaC', 'ascii');
  // STREAMINFO block (type 0, not last -> 0x00, length 34)
  const siHeader = Buffer.from([0x00, 0x00, 0x00, 34]);
  const siBody = Buffer.alloc(34);
  // 48000 Hz, 2 channels (1), 24-bit (23), totalSamples = 48000 (1.00s)
  const sr = 48000;
  const chMinus1 = 1;
  const bpsMinus1 = 23;
  siBody[10] = (sr >> 12) & 0xff;
  siBody[11] = (sr >> 4) & 0xff;
  siBody[12] = ((sr & 0x0f) << 4) | (chMinus1 << 1) | ((bpsMinus1 >> 4) & 0x01);
  siBody[13] = ((bpsMinus1 & 0x0f) << 4);
  siBody.writeUInt32BE(48000, 14);

  // VORBIS_COMMENT block (type 4, last -> 0x84)
  const vendor = Buffer.from('reference libFLAC 1.4.3', 'utf8');
  const comment = Buffer.from('ENCODER=Ableton Live', 'utf8');
  const vcBody = Buffer.alloc(4 + vendor.length + 4 + 4 + comment.length);
  let p = 0;
  vcBody.writeUInt32LE(vendor.length, p); p += 4;
  vendor.copy(vcBody, p); p += vendor.length;
  vcBody.writeUInt32LE(1, p); p += 4;
  vcBody.writeUInt32LE(comment.length, p); p += 4;
  comment.copy(vcBody, p);
  const vcHeader = Buffer.from([0x84, 0x00, 0x00, vcBody.length]);

  return Buffer.concat([magic, siHeader, siBody, vcHeader, vcBody]);
}

function buildMinimalOggVorbis() {
  // Page 1: Vorbis identification header (30 bytes)
  const idPacket = Buffer.alloc(30);
  idPacket[0] = 0x01;
  idPacket.write('vorbis', 1, 'ascii');
  idPacket.writeUInt32LE(0, 7);
  idPacket[11] = 2; // stereo
  idPacket.writeUInt32LE(44100, 12);
  idPacket.writeInt32LE(192000, 20); // 192 kbps nominal

  const page1 = Buffer.alloc(28 + idPacket.length);
  page1.write('OggS', 0, 'ascii');
  page1[4] = 0;
  page1[5] = 0x02; // BOS
  page1.writeUInt32LE(0, 6);
  page1.writeUInt32LE(0, 10);
  page1[26] = 1;
  page1[27] = idPacket.length;
  idPacket.copy(page1, 28);

  // Page 2: Vorbis comment header + granule 44100 (1.0s)
  const vendor = Buffer.from('Xiph.Org libVorbis', 'utf8');
  const tag = Buffer.from('COMMENT=Generated with Riffusion', 'utf8');
  const commentPacket = Buffer.alloc(7 + 4 + vendor.length + 4 + 4 + tag.length);
  commentPacket[0] = 0x03;
  commentPacket.write('vorbis', 1, 'ascii');
  let p = 7;
  commentPacket.writeUInt32LE(vendor.length, p); p += 4;
  vendor.copy(commentPacket, p); p += vendor.length;
  commentPacket.writeUInt32LE(1, p); p += 4;
  commentPacket.writeUInt32LE(tag.length, p); p += 4;
  tag.copy(commentPacket, p);

  const page2 = Buffer.alloc(28 + commentPacket.length);
  page2.write('OggS', 0, 'ascii');
  page2[4] = 0;
  page2[5] = 0x04; // EOS
  page2.writeUInt32LE(44100, 6);
  page2.writeUInt32LE(0, 10);
  page2[26] = 1;
  page2[27] = commentPacket.length;
  commentPacket.copy(page2, 28);

  return Buffer.concat([page1, page2]);
}

test('inspect_audio_release_metadata parses WAV binary headers and detects Suno tag', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asc-wav-'));
  try {
    const wavPath = path.join(dir, 'demo.wav');
    fs.writeFileSync(wavPath, buildWavWithInfo('Suno v4'));
    const res = inspectAudioReleaseMetadata({ file_path: wavPath });
    assert.equal(res.metadata.format, 'WAV');
    assert.equal(res.metadata.sample_rate_hz, 44100);
    assert.equal(res.metadata.channels, 2);
    assert.equal(res.metadata.bit_depth, 16);
    assert.equal(res.metadata.duration_seconds, 0.1);
    assert.equal(res.tags.software, 'Suno v4');
    assert.equal(res.ai_metadata_traces.ai_metadata_detected, true);
    assert.equal(res.ai_metadata_traces.matched_ai_generators[0].generator, 'Suno');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('inspect_audio_release_metadata parses MP3 ID3v2 + MPEG frame and detects Udio', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asc-mp3-'));
  try {
    const mp3Path = path.join(dir, 'track.mp3');
    fs.writeFileSync(mp3Path, buildMinimalMp3WithId3('Udio Lavf60.16'));
    const res = inspectAudioReleaseMetadata({ file_path: mp3Path });
    assert.equal(res.metadata.format, 'MP3');
    assert.equal(res.metadata.sample_rate_hz, 44100);
    assert.equal(res.metadata.bitrate_kbps, 128);
    assert.equal(res.metadata.channels, 2);
    assert.equal(res.ai_metadata_traces.ai_metadata_detected, true);
    assert.equal(res.ai_metadata_traces.matched_ai_generators[0].generator, 'Udio');
    assert.ok(res.release_readiness_notes.length >= 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('inspect_audio_release_metadata parses FLAC STREAMINFO and Vorbis comments', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asc-flac-'));
  try {
    const flacPath = path.join(dir, 'master.flac');
    fs.writeFileSync(flacPath, buildMinimalFlac());
    const res = inspectAudioReleaseMetadata({ file_path: flacPath });
    assert.equal(res.metadata.format, 'FLAC');
    assert.equal(res.metadata.sample_rate_hz, 48000);
    assert.equal(res.metadata.channels, 2);
    assert.equal(res.metadata.bit_depth, 24);
    assert.equal(res.metadata.duration_seconds, 1);
    assert.equal(res.tags.encoder, 'Ableton Live');
    assert.equal(res.ai_metadata_traces.ai_metadata_detected, false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('inspect_audio_release_metadata parses OGG Vorbis header and detects Riffusion tag', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'asc-ogg-'));
  try {
    const oggPath = path.join(dir, 'clip.ogg');
    fs.writeFileSync(oggPath, buildMinimalOggVorbis());
    const res = inspectAudioReleaseMetadata({ file_path: oggPath });
    assert.equal(res.metadata.format, 'OGG');
    assert.equal(res.metadata.sample_rate_hz, 44100);
    assert.equal(res.metadata.channels, 2);
    assert.equal(res.metadata.duration_seconds, 1);
    assert.equal(res.ai_metadata_traces.ai_metadata_detected, true);
    assert.equal(res.ai_metadata_traces.matched_ai_generators[0].generator, 'Riffusion');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('inspect_audio_release_metadata supports metadata parameter mode without file_path', () => {
  const res = inspectAudioReleaseMetadata({
    format: 'WAV',
    sample_rate_hz: 44100,
    channels: 2,
    bit_depth: 24,
    tags: { software: 'Logic Pro' },
  });
  assert.equal(res.source_mode, 'metadata_params');
  assert.equal(res.ai_metadata_traces.ai_metadata_detected, false);
  assert.equal(res.ai_metadata_traces.encoder_hints[0].encoder, 'Logic Pro');
});

test('audit_distributor_ai_policy flags critical risk for Content ID with purchased unknown beat', () => {
  const res = auditDistributorAiPolicy({
    platform: 'youtube_content_id',
    ai_involvement: 'purchased_beat_unknown',
    monetization_goal: 'content_id_monetization',
  });
  assert.equal(res.audits.length, 1);
  assert.equal(res.audits[0].platform, 'youtube_content_id');
  assert.equal(res.audits[0].risk_assessment.level, 'critical');
});

test('audit_distributor_ai_policy covers all 6 platforms when platform="all"', () => {
  const res = auditDistributorAiPolicy({ platform: 'all', ai_involvement: 'ai_assisted' });
  assert.equal(res.audits.length, 6);
  const keys = res.audits.map((a) => a.platform);
  assert.deepEqual(keys, ['distrokid', 'tunecore', 'spotify', 'apple_music', 'youtube_content_id', 'cdbaby']);
});

test('build_ai_music_precheck_checklist builds scenario checklist and activates batch step for multi-track', () => {
  const res = buildAiMusicPrecheckChecklist({
    scenario: 'purchased_beat',
    track_count: 5,
    target_platforms: ['distrokid', 'spotify'],
  });
  assert.equal(res.batch_workflow_recommended, true);
  assert.equal(res.checklist.length, 6);
  assert.equal(res.companion_links.batch_detector, 'https://aisongchecker.me/batch-ai-music-detector');
});

test('JSON-RPC initialize and tools/list expose all 3 read-only tools', () => {
  const init = handleJsonRpcMessage({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: '2025-03-26' },
  });
  assert.equal(init.result.serverInfo.name, 'aisongchecker-mcp');

  const listed = handleJsonRpcMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
  assert.equal(listed.result.tools.length, 3);
  for (const t of listed.result.tools) {
    assert.equal(t.annotations.readOnlyHint, true);
    assert.equal(t.annotations.destructiveHint, false);
  }
});
