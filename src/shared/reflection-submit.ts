export function createSubmissionGuard() {
  let busy = false;
  return async (task: () => Promise<void>) => {
    if (busy) return;
    busy = true;
    try { await task(); }
    finally { busy = false; }
  };
}

export function canCraft(text: string, needsAudio: boolean, hasAudio: boolean) {
  return text.trim().length > 0 && (!needsAudio || hasAudio);
}
