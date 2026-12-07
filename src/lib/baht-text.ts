// Thai reading of a baht amount, same output as Excel's BAHTTEXT.
const DIGITS = ["ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
const PLACES = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];

function readBelowMillion(n: number): string {
  const s = String(n);
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const d = Number(s[i]);
    const place = s.length - i - 1;
    if (d === 0) continue;
    if (place === 0 && d === 1 && s.length > 1) out += "เอ็ด";
    else if (place === 1 && d === 2) out += "ยี่สิบ";
    else if (place === 1 && d === 1) out += "สิบ";
    else out += DIGITS[d] + PLACES[place];
  }
  return out;
}

function readInt(n: number): string {
  if (n === 0) return DIGITS[0];
  const million = Math.floor(n / 1_000_000);
  const rest = n % 1_000_000;
  return (million > 0 ? readInt(million) + "ล้าน" : "") + (rest > 0 ? readBelowMillion(rest) : "");
}

export function bahtText(amount: number): string {
  const satang = Math.round((amount - Math.trunc(amount)) * 100);
  const baht = Math.trunc(amount);
  if (baht === 0 && satang === 0) return "ศูนย์บาทถ้วน";
  let out = baht > 0 ? readInt(baht) + "บาท" : "";
  out += satang === 0 ? "ถ้วน" : readInt(satang) + "สตางค์";
  return out;
}
