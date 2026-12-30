// Creates a synthetic proposal, not a playback command or a session receipt.
export function makeFunkSyncProposal(id, leftHz, rightHz, durationSeconds) {
  const integer = (n,min,max) => Number.isSafeInteger(n) && n >= min && n <= max;
  const offsetHz = Math.abs(rightHz - leftHz);
  if (typeof id !== "string" || !/^[a-z][a-z0-9-]{0,39}$/.test(id) ||
      !integer(leftHz,40,400) || !integer(rightHz,40,400) ||
      !integer(offsetHz,0,40) || !integer(durationSeconds,1,30)) throw new RangeError("Invalid synthetic proposal");
  return {format:"phi.construct.handoff/1",id,producer:"focusbridge21",capability:"audio.funk-sync.describe",
    authority:"none",evidence:"synthetic",parameters:{leftHz,rightHz,offsetHz,durationSeconds},status:"proposal-only"};
}
