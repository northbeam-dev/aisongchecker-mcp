import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

const runtime = process.execPath;
const serverPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/index.js');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aisongchecker-e2e-'));
const wavPath = path.join(tmpDir, 'smoke.wav');

// Build minimal valid 44.1 kHz / 16-bit / stereo PCM WAV (0.1s) with LIST/INFO software tag
{
  const sr = 44100;
  const ch = 2;
  const bps = 16;
  const frames = 4410;
  const blockAlign = ch * (bps / 8);
  const dataSize = frames * blockAlign;
  const isft = Buffer.from('Suno v4\0', 'ascii');
  const isftPad = isft.length % 2;
  const listBodySize = 4 + 8 + isft.length + isftPad;
  const riffSize = 4 + 24 + (8 + listBodySize) + (8 + dataSize);

  const buf = Buffer.alloc(8 + riffSize);
  let o = 0;
  buf.write('RIFF', o, 'ascii'); o += 4;
  buf.writeUInt32LE(riffSize, o); o += 4;
  buf.write('WAVE', o, 'ascii'); o += 4;
  buf.write('fmt ', o, 'ascii'); o += 4;
  buf.writeUInt32LE(16, o); o += 4;
  buf.writeUInt16LE(1, o); o += 2;
  buf.writeUInt16LE(ch, o); o += 2;
  buf.writeUInt32LE(sr, o); o += 4;
  buf.writeUInt32LE(sr * blockAlign, o); o += 4;
  buf.writeUInt16LE(blockAlign, o); o += 2;
  buf.writeUInt16LE(bps, o); o += 2;
  buf.write('LIST', o, 'ascii'); o += 4;
  buf.writeUInt32LE(listBodySize, o); o += 4;
  buf.write('INFO', o, 'ascii'); o += 4;
  buf.write('ISFT', o, 'ascii'); o += 4;
  buf.writeUInt32LE(isft.length, o); o += 4;
  isft.copy(buf, o); o += isft.length + isftPad;
  buf.write('data', o, 'ascii'); o += 4;
  buf.writeUInt32LE(dataSize, o); o += 4;
  for (let i = 0; i < frames; i += 1) {
    const sample = Math.round(Math.sin((2 * Math.PI * 440 * i) / sr) * 16000);
    buf.writeInt16LE(sample, o + i * 4);
    buf.writeInt16LE(sample, o + i * 4 + 2);
  }
  fs.writeFileSync(wavPath, buf);
}

const child = spawn(runtime, [serverPath], {
  stdio: ['pipe', 'pipe', 'pipe'],
});

const rl = readline.createInterface({ input: child.stdout });
const pending = new Map();

rl.on('line', (line) => {
  const msg = JSON.parse(line);
  if (pending.has(msg.id)) {
    const resolve = pending.get(msg.id);
    pending.delete(msg.id);
    resolve(msg);
  }
});

function rpc(id, method, params) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for id=${id} (${method})`)), 5000);
    pending.set(id, (msg) => {
      clearTimeout(timer);
      resolve(msg);
    });
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  });
}

try {
  const initResp = await rpc(1, 'initialize', {
    protocolVersion: '2025-03-26',
    capabilities: {},
    clientInfo: { name: 'e2e-smoke', version: '1.0.0' },
  });
  assert.equal(initResp.result.serverInfo.name, 'aisongchecker-mcp');

  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);

  const listResp = await rpc(2, 'tools/list', {});
  const names = listResp.result.tools.map((t) => t.name);
  assert.deepEqual(names, [
    'inspect_audio_release_metadata',
    'audit_distributor_ai_policy',
    'build_ai_music_precheck_checklist',
  ]);

  const metaResp = await rpc(3, 'tools/call', {
    name: 'inspect_audio_release_metadata',
    arguments: { file_path: wavPath },
  });
  assert.equal(metaResp.result.isError, false);
  assert.equal(metaResp.result.structuredContent.metadata.sample_rate_hz, 44100);
  assert.equal(metaResp.result.structuredContent.ai_metadata_traces.ai_metadata_detected, true);

  const policyResp = await rpc(4, 'tools/call', {
    name: 'audit_distributor_ai_policy',
    arguments: { platform: 'distrokid', ai_involvement: 'purchased_beat_unknown', monetization_goal: 'content_id_monetization' },
  });
  assert.equal(policyResp.result.isError, false);
  assert.equal(policyResp.result.structuredContent.audits[0].risk_assessment.level, 'critical');

  const checklistResp = await rpc(5, 'tools/call', {
    name: 'build_ai_music_precheck_checklist',
    arguments: { scenario: 'label_ar_review', track_count: 10 },
  });
  assert.equal(checklistResp.result.isError, false);
  assert.equal(checklistResp.result.structuredContent.checklist.length, 5);

  console.log('E2E_STDIO_PASS: initialize, tools/list (3 tools), and tools/call (3/3 with real binary WAV) verified cleanly.');
} finally {
  child.stdin.end();
  child.kill();
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
