export type DocContext = {
  orgName: string; // ผปบ.กฟส.แกลง
  feaName: string; // กฟส.แกลง
  signerLead: string;
  signerHead: string;
  signerManager: string;
};

export function buddhistDate(iso: string): Date {
  // The old reports store พ.ศ. in the year of a normal date cell (2569-11-01).
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y + 543, m - 1, d));
}

export function asNumberIfDigits(s: string): string | number {
  return /^\d+$/.test(s) ? Number(s) : s;
}

// "พชง.4" -> "พชง. ระดับ 4" (the leave report spells it this way)
export function positionLong(p: string): string {
  const m = /^(.*?)\.?\s*(\d+)$/.exec(p.trim());
  return m ? `${m[1]}. ระดับ ${m[2]}` : p;
}
