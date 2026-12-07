export function buildDescription(i: { job_type: string; circuit: string; substation: string }): string {
  const parts = [i.job_type.trim()];
  if (i.circuit.trim()) parts.push(`วงจร ${i.circuit.trim()}`);
  if (i.substation.trim()) parts.push(`สฟฟ.${i.substation.trim()}`);
  return parts.join(" ");
}

// Collapse whitespace and put a space between Thai letters and digits ("แกลง4" -> "แกลง 4")
// so the duplicate check does not miss near-identical spellings.
export function norm(s: string): string {
  return s.replace(/\s+/g, " ").replace(/([ก-๛])(\d)/g, "$1 $2").trim();
}
