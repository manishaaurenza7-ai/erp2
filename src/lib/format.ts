export function formatMoney(n: number, currency = "INR") {
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
    }).format(n || 0);
  } catch {
    return (n || 0).toFixed(2);
  }
}
export function formatDate(d: string | number | Date) {
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return "";
  return dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
function below1000(n: number): string {
  let s = "";
  if (n >= 100) {
    s += ones[Math.floor(n / 100)] + " Hundred";
    n %= 100;
    if (n) s += " ";
  }
  if (n >= 20) {
    s += tens[Math.floor(n / 10)];
    if (n % 10) s += " " + ones[n % 10];
  } else if (n > 0) s += ones[n];
  return s;
}
function indianWords(n: number): string {
  if (n === 0) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(indianWords(crore) + " Crore");
  if (lakh) parts.push(below1000(lakh) + " Lakh");
  if (thousand) parts.push(below1000(thousand) + " Thousand");
  if (n) parts.push(below1000(n));
  return parts.join(" ");
}
/** Amount in words using the Indian numbering system (lakh/crore). */
export function amountInWords(amount: number, currency = "INR") {
  const total = Math.round(Math.abs(amount) * 100);
  const whole = Math.floor(total / 100);
  const minor = total % 100;
  const names: Record<string, [string, string]> = {
    INR: ["Rupees", "Paise"],
    USD: ["US Dollars", "Cents"],
    EUR: ["Euros", "Cents"],
    GBP: ["Pounds", "Pence"],
    AED: ["Dirhams", "Fils"],
  };
  const [major, sub] = names[currency] ?? [currency, "Minor"];
  let s = `${currency === "INR" ? "Indian " : ""}${major} ${indianWords(whole)}`;
  if (minor) s += ` and ${indianWords(minor)} ${sub}`;
  return s + " Only";
}

export function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
