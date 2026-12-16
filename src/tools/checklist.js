const SCENARIO_TEMPLATES = {
  indie_single: {
    title: 'Independent Single Pre-Release AI Audio Verification Checklist',
    audience: 'Independent artists and self-releasing producers',
    steps: [
      {
        priority: 'P0',
        category: 'Rights & Provenance',
        action: 'Confirm 100% of beats, vocal takes, and samples are either original or covered by commercial distribution licenses; verify paid-tier rights if any AI helper tool was used.',
        verification: 'License PDFs, DAW project file, and bounced dry stems archived in release folder.',
      },
      {
        priority: 'P0',
        category: 'Binary Header & Metadata Audit',
        action: 'Inspect final 44.1 kHz / 16-24 bit WAV or FLAC master headers for stray AI generator tags (Suno/Udio), wrong sample rate, or accidental lossy MP3 transcoding.',
        verification: 'Run inspect_audio_release_metadata on the exact upload master.',
      },
      {
        priority: 'P1',
        category: 'Spectral & AI Signal Pre-Check',
        action: 'Screen the final stereo master for synthetic vocal/vocoder artifacts before uploading to DistroKid, TuneCore, or CD Baby.',
        verification: 'Run a full waveform/spectral check at https://aisongchecker.me and keep the report snapshot.',
      },
      {
        priority: 'P1',
        category: 'Distributor Disclosure & Content ID Gate',
        action: 'Set accurate DDEX/distributor AI disclosure flags where applicable, and disable YouTube Content ID if any non-exclusive beat, loop, or AI-generated element is present.',
        verification: 'Review platform rules via audit_distributor_ai_policy before clicking submit.',
      },
      {
        priority: 'P2',
        category: 'Release Proof Archive',
        action: 'Save dated DAW session exports, vocal comp screenshots, and contributor split sheets so you can answer any post-release distributor review quickly.',
        verification: 'Single release evidence folder ready before pitch submission.',
      },
    ],
  },
  purchased_beat: {
    title: 'Purchased Beat / Outsourced Instrumental AI Verification Checklist',
    audience: 'Vocalists, rappers, and artists buying beats from marketplaces or freelance producers',
    steps: [
      {
        priority: 'P0',
        category: 'Pre-Purchase Beat Screening',
        action: 'Inspect the delivered WAV/MP3 beat header for Suno/Udio/FFmpeg/C2PA metadata traces and run a spectral AI check before recording commercial vocals or paying for an exclusive buyout.',
        verification: 'Run inspect_audio_release_metadata plus https://aisongchecker.me/suno-ai-detector on the raw beat file.',
      },
      {
        priority: 'P0',
        category: 'Tracked-Out Stems Proof',
        action: 'Request separate multitrack WAV stems (kick, snare, bass, melody, FX) rather than a single 2-track bounce; genuine human producers can provide clean un-smeared stems without AI stem-splitter phasing.',
        verification: 'Solo individual stems and listen for stem-separation artifacts or phase swishing.',
      },
      {
        priority: 'P0',
        category: 'Written AI Warranty in Contract',
        action: 'Verify the lease or exclusive agreement explicitly states whether AI generators were used and confirms whether YouTube Content ID is permitted.',
        verification: 'Signed license specifies non-AI warranty or disclosed AI terms and Content ID rules.',
      },
      {
        priority: 'P1',
        category: 'Content ID Cross-Claim Protection',
        action: 'Never register a non-exclusive leased beat or unverified outsourced instrumental in YouTube Content ID or Meta Rights Manager.',
        verification: 'Content ID unchecked in distributor upload unless exclusive human-authored buyout is verified.',
      },
      {
        priority: 'P2',
        category: 'Final Vocal Mix Re-Check',
        action: 'After mixing human vocals onto the beat, run one final release pre-check on the mastered WAV to verify clean delivery headers and distributor readiness.',
        verification: 'Clean pre-upload report archived alongside the producer invoice.',
      },
    ],
  },
  label_ar_review: {
    title: 'Record Label & A&R Demo Intake AI Screening Checklist',
    audience: 'Independent labels, A&R teams, playlist curators, and music distributors',
    steps: [
      {
        priority: 'P0',
        category: 'Batch Intake Triage',
        action: 'Run incoming demo folders through automated header inspection and batch AI audio screening before scheduling A&R listening sessions or issuing advances.',
        verification: 'Flagged tracks separated via https://aisongchecker.me/batch-ai-music-detector for manual escalation.',
      },
      {
        priority: 'P0',
        category: 'Voice Cloning & Impersonation Gate',
        action: 'Verify lead and backing vocalists are real credited performers with signed releases; reject any unauthorized voice-model clones to prevent Spotify/Apple takedowns.',
        verification: 'Signed performer release and raw dry vocal take on file.',
      },
      {
        priority: 'P1',
        category: 'DAW Session & Stem Audit for Flagged Demos',
        action: 'For any borderline or high-signal demo, require a screen-recorded DAW walkthrough or clean multitrack stems before contract signature.',
        verification: 'A&R verification note logged in catalog intake tracker.',
      },
      {
        priority: 'P1',
        category: 'DDEX Metadata & Monetization Segmentation',
        action: 'Tag confirmed AI-assisted releases with compliant DDEX disclosure metadata and exclude non-exclusive or AI-heavy assets from Content ID and sync pitch pools.',
        verification: 'Catalog metadata sheet audited against audit_distributor_ai_policy.',
      },
      {
        priority: 'P2',
        category: 'Contractual Warranties & Indemnification',
        action: 'Include explicit AI-disclosure representations and copyright eligibility warranties in artist and producer agreements.',
        verification: 'Legal checklist signed off prior to master delivery.',
      },
    ],
  },
  podcast_commercial_licensing: {
    title: 'Podcast, Ad & Commercial Sync Audio Verification Checklist',
    audience: 'Podcast producers, video editors, agencies, and commercial music supervisors',
    steps: [
      {
        priority: 'P0',
        category: 'Commercial Rights & Exclusivity Verification',
        action: 'Confirm the audio asset was created or licensed under a commercial-use agreement covering broadcast, YouTube, podcast RSS, or paid social ads (free-tier AI plans typically prohibit commercial use).',
        verification: 'Commercial license receipt or work-for-hire agreement attached to project brief.',
      },
      {
        priority: 'P0',
        category: 'Metadata & Provenance Inspection',
        action: 'Inspect delivered WAV/MP3/FLAC/OGG files for AI generator tags, C2PA credentials, or third-party copyright notices before locking the edit.',
        verification: 'Run inspect_audio_release_metadata on every licensed cue and intro theme.',
      },
      {
        priority: 'P1',
        category: 'Synthetic Audio & Voice-Rights Check',
        action: 'Screen music beds and voiceovers for undeclared synthetic audio to comply with brand-safety guidelines and YouTube synthetic media disclosure rules.',
        verification: 'Run pre-broadcast check at https://aisongchecker.me and log outcome in cue sheet.',
      },
      {
        priority: 'P1',
        category: 'Content ID Whitelist Clearance',
        action: 'Confirm in writing whether the music cue is registered in YouTube Content ID and obtain channel whitelisting before publishing sponsored episodes or ads.',
        verification: 'Written clearance or non-Content-ID confirmation on file.',
      },
      {
        priority: 'P2',
        category: 'Final Cue Sheet & Archive',
        action: 'Record track title, composer, publisher, license ID, and AI-disclosure status in the production cue sheet for client compliance audits.',
        verification: 'Completed cue sheet delivered with final master.',
      },
    ],
  },
};

export function buildAiMusicPrecheckChecklist(args = {}) {
  const scenario = (args.scenario || 'indie_single').toLowerCase();
  const template = SCENARIO_TEMPLATES[scenario];
  if (!template) {
    throw new Error(`Unsupported scenario "${args.scenario}". Choose one of: ${Object.keys(SCENARIO_TEMPLATES).join(', ')}.`);
  }

  const targetPlatforms = Array.isArray(args.target_platforms) && args.target_platforms.length > 0
    ? args.target_platforms.map((p) => String(p).toLowerCase())
    : ['distrokid', 'spotify', 'youtube_content_id'];

  const trackCount = typeof args.track_count === 'number' && args.track_count > 0 ? Math.floor(args.track_count) : 1;
  const useBatch = Boolean(args.include_batch_workflow) || trackCount > 1 || scenario === 'label_ar_review';

  const checklist = template.steps.map((step, idx) => ({
    step_number: idx + 1,
    ...step,
  }));

  if (useBatch && scenario !== 'label_ar_review') {
    checklist.push({
      step_number: checklist.length + 1,
      priority: 'P1',
      category: 'Batch Catalog Screening',
      action: `Screen all ${trackCount} tracks in one consistent pass and log per-track flags before distributor delivery.`,
      verification: 'Use https://aisongchecker.me/batch-ai-music-detector for multi-track triage.',
    });
  }

  return {
    scenario,
    title: template.title,
    audience: template.audience,
    track_count: trackCount,
    target_platforms: targetPlatforms,
    batch_workflow_recommended: useBatch,
    checklist,
    companion_links: {
      detector_home: 'https://aisongchecker.me',
      suno_detector: 'https://aisongchecker.me/suno-ai-detector',
      spotify_checker: 'https://aisongchecker.me/spotify-ai-song-checker',
      distributor_precheck: 'https://aisongchecker.me/distrokid-tunecore-ai-music-pre-check',
      batch_detector: 'https://aisongchecker.me/batch-ai-music-detector',
    },
  };
}
