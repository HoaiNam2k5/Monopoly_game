// Game state and saved rooms count thousands of VND.
const format = new Intl.NumberFormat("vi-VN");
export function vnd(units: number) {
  return format.format(units * 1000) + " ₫";
}
export function fromVnd(input: string) {
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(input)) return NaN;
  const amount = Number(input.replaceAll(".", ""));
  return Number.isSafeInteger(amount) && amount % 1000 === 0
    ? amount / 1000
    : NaN;
}
