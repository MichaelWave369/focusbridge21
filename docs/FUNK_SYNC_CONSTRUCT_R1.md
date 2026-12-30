# Funk-Sync × ΦConstruct — R1

A pure, manual synthetic proposal producer for evaluation in the PhiMadaPrime Office. It is intentionally separate from FocusBridge21's existing shared output audio engine: no browser audio nodes, no changes to sessions, no automatic export, no network calls.

`makeFunkSyncProposal(id, leftHz, rightHz, durationSeconds)` computes the absolute channel frequency difference and returns an inert JSON object with authority none and status proposal-only. These are synthetic test-vector limits, not listening recommendations. The result does not establish neural entrainment or any health outcome.

The reference consumer is pinned to [PhiMadaPrime R1 commit](https://github.com/MichaelWave369/PhiMadaPrime/tree/b1d574cc10f71ccc99ba1eceb4aa662a271b27a9) (review branch at publication); the fixture matches its `integrations/construct/funk-sync.synthetic.json`. The repositories do not fetch one another at runtime. Review schema changes together and add a new version when compatibility breaks.

Run `node --test tests/funk-sync-proposal.test.mjs`. Future playback must use the existing shared engine, explicit consent, immediate stop and device QA, in a separately reviewed change. No TMC storage or deployment is enabled by this proposal.
