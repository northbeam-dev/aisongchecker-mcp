const PLATFORM_POLICIES = {
  distrokid: {
    platform: 'distrokid',
    display_name: 'DistroKid',
    disclosure_requirement: 'DistroKid requires uploaders to warrant they hold all necessary rights, prohibits unauthorized voice clones or misleading artist impersonation, and passes distributor/DDEX metadata flags to partner stores where required.',
    copyright_and_content_id_risks: [
      'YouTube Content ID add-on requires 100% exclusive rights to every sound in the recording; non-exclusive leased beats, royalty-free loops, or purely AI-generated stems without exclusive rights violate Content ID eligibility.',
      'Releases flagged for artificial streaming, bulk spam uploads, or unauthorized vocal cloning can trigger store takedowns or account suspension.',
      'In the U.S., purely AI-generated audio lacking sufficient human authorship generally cannot be registered for copyright protection under U.S. Copyright Office guidance.',
    ],
    recommended_precheck_steps: [
      'Verify lossless master format (44.1 kHz, 16-bit or 24-bit WAV/FLAC) and strip unintended generator tags only after confirming commercial rights.',
      'Screen purchased beats and vocal stems for undeclared AI generation before enabling YouTube Content ID or Social Media Pack.',
      'Retain DAW project files, stem bounce logs, and paid commercial-tier receipts (if AI tools were used lawfully) in case of store dispute.',
    ],
    reference_url: 'https://aisongchecker.me/distrokid-tunecore-ai-music-pre-check',
  },
  tunecore: {
    platform: 'tunecore',
    display_name: 'TuneCore',
    disclosure_requirement: 'TuneCore enforces strict originality, rights ownership, and anti-impersonation terms across distributed stores, and requires accurate contributor and rights declarations during release submission.',
    copyright_and_content_id_risks: [
      'TuneCore Social Platforms / YouTube Content ID monetization excludes non-exclusive beats, public-domain recordings, sound-alike imitations, and tracks whose ownership cannot be proven exclusively.',
      'Mass-uploaded generic or synthetic catalog dumps face elevated automated moderation and store rejection risk.',
      'Third-party producers selling undeclared AI beats can cause downstream royalty freezes or takedowns for the releasing artist.',
    ],
    recommended_precheck_steps: [
      'Inspect WAV/FLAC release metadata and run an independent AI audio check before paying release or distribution fees.',
      'Exclude tracks containing non-exclusive beats or unverified AI stems from YouTube Content ID and Meta Rights Manager opt-ins.',
      'Document human arrangement, vocal recording, and licensing agreements prior to upload.',
    ],
    reference_url: 'https://aisongchecker.me/distrokid-tunecore-ai-music-pre-check',
  },
  spotify: {
    platform: 'spotify',
    display_name: 'Spotify',
    disclosure_requirement: 'Spotify supports industry-standard DDEX AI disclosure metadata (covering vocals, instrumentation, and post-production) supplied through distributors, and explicitly prohibits unauthorized AI voice cloning, artist impersonation, and spam uploads.',
    copyright_and_content_id_risks: [
      'Tracks impersonating real artists or cloning protected voices without consent are subject to immediate removal under Spotify impersonation policies.',
      'High-volume duplicate, SEO-stuffed, or artificially streamed synthetic tracks face spam filter suppression, royalty forfeiture, and distributor penalties.',
      'Editorial playlists and third-party curators increasingly screen submissions for synthetic vocal and spectral artifacts before placement.',
    ],
    recommended_precheck_steps: [
      'Run a pre-submission AI audio screening check on the final master to anticipate curator or distributor flags.',
      'Ensure distributor metadata accurately reflects AI involvement using supported DDEX fields when applicable.',
      'Avoid deceptive artist naming, cover-art impersonation, or bulk upload bursts.',
    ],
    reference_url: 'https://aisongchecker.me/spotify-ai-song-checker',
  },
  apple_music: {
    platform: 'apple_music',
    display_name: 'Apple Music',
    disclosure_requirement: 'Apple Music expects accurate distributor metadata, strict compliance with Apple Music Style Guide naming rules, and prohibits unauthorized vocal clones, misleading metadata, or infringing synthetic content.',
    copyright_and_content_id_risks: [
      'Generic, repetitive, or misleadingly titled AI catalog releases risk rejection at distributor ingestion or removal for spam and quality violations.',
      'Any unauthorized likeness or cloned voice of an existing recording artist can trigger urgent legal takedowns.',
      'Misrepresenting AI-generated instrumentals as live acoustic or famous-artist collaborations violates Apple metadata integrity rules.',
    ],
    recommended_precheck_steps: [
      'Validate clean lossless WAV/FLAC specs (44.1 kHz or higher, 16/24-bit PCM) and verify ID3/INFO tags contain no stray generator artifacts.',
      'Verify every sample, loop, and vocal track has cleared commercial rights and zero unauthorized voice cloning.',
      'Screen masters before distributor delivery to avoid costly metadata redelivery delays.',
    ],
    reference_url: 'https://aisongchecker.me/distrokid-tunecore-ai-music-pre-check',
  },
  youtube_content_id: {
    platform: 'youtube_content_id',
    display_name: 'YouTube Content ID',
    disclosure_requirement: 'YouTube requires creators to disclose realistic altered or synthetic media where viewers could be misled, and Content ID strictly requires exclusive rights to the entire reference audio file.',
    copyright_and_content_id_risks: [
      'Submitting tracks containing non-exclusive leased beats, Splice/royalty-free loops, or purely AI-generated audio without exclusive copyrightable ownership can cause invalid claims, dispute losses, and Content ID revocation.',
      'Multiple artists uploading beats built from the same AI generation or sample pack trigger cross-claim conflicts across YouTube.',
      'Repeated invalid Content ID claims risk distributor account termination and withheld ad revenue.',
    ],
    recommended_precheck_steps: [
      'Do NOT opt a track into YouTube Content ID unless you hold 100% exclusive rights to both composition and master recording.',
      'Audit all third-party beats and stems for undeclared AI generation or non-exclusive sample packs before delivery.',
      'Keep timestamped DAW multitrack sessions and exclusive buyout contracts ready for Content ID dispute verification.',
    ],
    reference_url: 'https://aisongchecker.me/distrokid-tunecore-ai-music-pre-check',
  },
  cdbaby: {
    platform: 'cdbaby',
    display_name: 'CD Baby',
    disclosure_requirement: 'CD Baby requires artists to own or control all rights to submitted recordings, prohibits unauthorized AI voice cloning or copyright infringement, and restricts sync/Content ID programs to fully eligible exclusive works.',
    copyright_and_content_id_risks: [
      'CD Baby Sync Licensing and YouTube Content ID monetization require 100% cleared, exclusive ownership without unapproved AI-only or non-exclusive third-party elements.',
      'Submitting undeclared AI-generated tracks created on non-commercial free plans violates generator terms and exposes the release to takedown.',
      'Inaccurate songwriter/composer credits on AI-assisted tracks can cause publishing administration conflicts.',
    ],
    recommended_precheck_steps: [
      'Confirm paid commercial-rights eligibility if any AI tool contributed to demos or stems, and document human authorship.',
      'Opt out of YouTube Content ID and Sync Licensing for any release using non-exclusive beats or uncertain AI provenance.',
      'Inspect master file headers and run an AI audio pre-check prior to final CD Baby inspection.',
    ],
    reference_url: 'https://aisongchecker.me/distrokid-tunecore-ai-music-pre-check',
  },
};

function computeRiskLevel(platformKey, aiInvolvement, monetizationGoal) {
  if (aiInvolvement === 'fully_human') {
    return {
      level: 'low',
      rationale: 'Fully human-created original work carries low AI policy risk, provided all samples and beats are cleared and exclusive if using Content ID.',
    };
  }
  if (platformKey === 'youtube_content_id' || monetizationGoal === 'content_id_monetization') {
    if (aiInvolvement === 'fully_ai' || aiInvolvement === 'purchased_beat_unknown') {
      return {
        level: 'critical',
        rationale: 'YouTube Content ID requires 100% exclusive copyrightable ownership. Purely AI tracks and unverified leased beats carry high risk of invalid claims, dispute losses, and monetization revocation.',
      };
    }
    return {
      level: 'high',
      rationale: 'Content ID monetization requires verifying exclusive rights over every stem; opt out unless human authorship and exclusive rights are fully documented.',
    };
  }
  if (aiInvolvement === 'fully_ai') {
    return {
      level: 'high',
      rationale: 'Fully AI-generated tracks face heightened copyrightability limits, distributor disclosure obligations, spam-filter scrutiny, and sync/Content ID exclusions.',
    };
  }
  if (aiInvolvement === 'purchased_beat_unknown') {
    return {
      level: 'high',
      rationale: 'Purchased beats with unverified provenance frequently trigger unexpected AI flags, Content ID cross-claims, or license disputes if the seller used non-exclusive AI generations.',
    };
  }
  if (aiInvolvement === 'ai_assisted') {
    return {
      level: 'medium',
      rationale: 'AI-assisted tracks with substantial human authorship are generally distributable when commercial tool rights, disclosure accuracy, and non-impersonation rules are met.',
    };
  }
  return {
    level: 'low',
    rationale: 'Human recordings using standard AI-assisted mastering/mixing tools generally remain eligible for distribution and copyright protection as long as musical authorship is human.',
  };
}

export function auditDistributorAiPolicy(args = {}) {
  const platform = (args.platform || 'all').toLowerCase();
  const aiInvolvement = (args.ai_involvement || 'purchased_beat_unknown').toLowerCase();
  const monetizationGoal = (args.monetization_goal || 'streaming_only').toLowerCase();

  const validPlatforms = [...Object.keys(PLATFORM_POLICIES), 'all'];
  if (!validPlatforms.includes(platform)) {
    throw new Error(`Unsupported platform "${args.platform}". Choose one of: ${validPlatforms.join(', ')}.`);
  }

  const validInvolvements = ['fully_ai', 'ai_assisted', 'human_with_ai_mastering', 'purchased_beat_unknown', 'fully_human'];
  if (!validInvolvements.includes(aiInvolvement)) {
    throw new Error(`Unsupported ai_involvement "${args.ai_involvement}". Choose one of: ${validInvolvements.join(', ')}.`);
  }

  const validGoals = ['streaming_only', 'content_id_monetization', 'sync_licensing', 'label_release'];
  if (!validGoals.includes(monetizationGoal)) {
    throw new Error(`Unsupported monetization_goal "${args.monetization_goal}". Choose one of: ${validGoals.join(', ')}.`);
  }

  const targetKeys = platform === 'all' ? Object.keys(PLATFORM_POLICIES) : [platform];
  const audits = targetKeys.map((key) => {
    const base = PLATFORM_POLICIES[key];
    const risk = computeRiskLevel(key, aiInvolvement, monetizationGoal);
    return {
      ...base,
      risk_assessment: risk,
    };
  });

  return {
    context: {
      platform,
      ai_involvement: aiInvolvement,
      monetization_goal: monetizationGoal,
    },
    audits,
    policy_disclaimer: 'Informational pre-release workflow summary based on publicly documented platform and distributor guidelines. Platform terms evolve frequently and this output is not legal advice; confirm current terms directly with your distributor before release.',
    resources: {
      main_detector: 'https://aisongchecker.me',
      distrokid_tunecore_guide: 'https://aisongchecker.me/distrokid-tunecore-ai-music-pre-check',
      spotify_checker: 'https://aisongchecker.me/spotify-ai-song-checker',
      suno_detector: 'https://aisongchecker.me/suno-ai-detector',
    },
  };
}
