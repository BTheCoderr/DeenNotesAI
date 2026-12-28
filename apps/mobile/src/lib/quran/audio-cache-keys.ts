export function sanitizeReciterIdForDisk(reciterId: string): string {
  return encodeURIComponent(reciterId.replace(/\//g, "_"));
}

export function verseAudioDiskKey(reciterId: string, surah: number, ayah: number): string {
  return `${sanitizeReciterIdForDisk(reciterId)}:${surah}:${ayah}`;
}