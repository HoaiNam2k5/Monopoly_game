import { vnd } from "./currency.ts";
import type { Card, Effect, Tile } from "./shared";

export const config = {
  startingCash: 1500,
  salary: 200,
  duration: 45_000,
  bail: 50,
  auctionDuration: 20000,
  jailAttempts: 3,
  doublesLimit: 3,
  mortgagePercent: 50,
  redemptionPercent: 110,
  salePercent: 50,
  advanceSteps: 3,
  jail: 10,
  logLimit: 120,
  railPrice: 200,
  railRent: [25, 50, 100, 200],
  utilityPrice: 150,
  utilityRent: [4, 10],
};

type Spec = Omit<Tile, "id">;
const land = (
  name: string,
  group: number,
  price: number,
  build: number,
  rent: number[],
): Spec => ({
  kind: "land",
  name,
  group,
  price,
  build,
  rent: [...rent, Math.round((rent[4] * 1.5) / 25) * 25],
});
const rail = (name: string): Spec => ({
  kind: "rail",
  name,
  price: config.railPrice,
  rent: config.railRent,
});
const utility = (name: string): Spec => ({
  kind: "utility",
  name,
  price: config.utilityPrice,
  rent: config.utilityRent,
});
const chance: Spec = { name: "Cơ Hội", kind: "chance" };
const luck: Spec = { name: "Khí Vận", kind: "luck" };
const board: Spec[] = [
  { name: "Xuất phát", kind: "start" },
  land("Hẻm Trà Đá", 0, 60, 50, [14, 45, 100, 180, 270]),
  luck,
  land("Hẻm Trà Tắc", 0, 80, 50, [18, 50, 115, 200, 300]),
  { name: "Thuế ví dày", kind: "tax", tax: 200 },
  rail("Ga Vội Vã"),
  land("Ngõ Bún Riêu", 1, 100, 50, [24, 60, 140, 230, 345]),
  chance,
  land("Ngõ Bún Bò", 1, 100, 50, [24, 60, 140, 230, 345]),
  land("Ngõ Bún Đậu", 1, 120, 50, [28, 75, 160, 260, 375]),
  { name: "Thăm tù", kind: "visit" },
  land("Xóm Tám", 2, 140, 100, [34, 95, 200, 340, 475]),
  utility("Điện Chập Chờn"),
  land("Xóm Hóng", 2, 140, 100, [34, 95, 200, 340, 475]),
  land("Xóm Đồn", 2, 160, 100, [38, 110, 235, 375, 525]),
  rail("Ga Lỡ Nhịp"),
  land("Phố Sale", 3, 180, 100, [45, 130, 260, 400, 575]),
  luck,
  land("Phố Chốt Đơn", 3, 180, 100, [45, 130, 260, 400, 575]),
  land("Phố Hoàn Hàng", 3, 200, 100, [50, 150, 300, 450, 625]),
  { name: "Bãi đỗ xe", kind: "park" },
  land("Chợ Cóc", 4, 220, 150, [55, 170, 350, 530, 725]),
  chance,
  land("Chợ Me", 4, 220, 150, [55, 170, 350, 530, 725]),
  land("Chợ Xoài", 4, 240, 150, [60, 185, 380, 560, 765]),
  rail("Ga Lạc Lối"),
  land("Bến Mơ", 5, 260, 150, [65, 205, 420, 610, 820]),
  land("Bến Mộng", 5, 260, 150, [65, 205, 420, 610, 820]),
  utility("Nước Nhỏ Giọt"),
  land("Bến Tỉnh", 5, 280, 150, [70, 220, 455, 655, 875]),
  { name: "Vào tù", kind: "jail" },
  land("Đồi Hứa", 6, 300, 200, [75, 245, 515, 730, 950]),
  land("Đồi Hẹn", 6, 300, 200, [75, 245, 515, 730, 950]),
  luck,
  land("Đồi Bùng", 6, 320, 200, [80, 265, 550, 770, 1025]),
  rail("Ga Hết Vé"),
  chance,
  land("Đảo Giàu", 7, 350, 200, [90, 305, 650, 885, 1150]),
  { name: "Thuế sang chảnh", kind: "tax", tax: 100 },
  land("Đảo Sang", 7, 400, 200, [110, 375, 780, 1100, 1450]),
];
export const tiles: Tile[] = board.map((t, id) =>
  t.price
    ? { ...t, id, mortgage: (t.price * config.mortgagePercent) / 100 }
    : { ...t, id },
);

function card(
  deck: Card["deck"],
  id: string,
  title: string,
  text: string,
  value: number | Effect,
): Card {
  return {
    deck,
    id,
    title,
    text,
    effect:
      typeof value === "number" ? { kind: "money", amount: value } : value,
  };
}
export const releaseCard = card(
  "chance",
  "c13",
  "Thẻ ra tù",
  "Giữ thẻ này để ra tù miễn phí trước khi đổ xúc xắc.",
  { kind: "free" },
);
export const cards: Card[] = [
  releaseCard,
  card(
    "chance",
    "c01",
    "Khách trong mơ",
    "Khách chuyển khoản trước cả khi bạn gửi hóa đơn.",
    150,
  ),
  card(
    "chance",
    "c02",
    "Gật đầu ra tiền",
    "Bạn gật đầu quá tự tin, đối tác ký luôn.",
    100,
  ),
  card(
    "chance",
    "c03",
    "Khai trương",
    "Khách xếp hàng dài. Ai cũng chỉ lấy bánh miễn phí.",
    -80,
  ),
  card("chance", "c04", "Quảng cáo nhầm", "Cả xóm biết, chẳng ai mua.", -100),
  card("chance", "c05", "Hoàn thuế", "Hôm nay ví tin vào phép màu.", 120),
  card("chance", "c06", "Họp đầu năm", "Đối tác hẹn ở vạch Xuất phát.", {
    kind: "start",
  }),
  card("chance", "c07", "Tăng ca", "Bạn ở lại vì mưa. Sếp tưởng bạn chăm.", 80),
  card(
    "chance",
    "c08",
    "Họp khẩn",
    "Phòng họp miễn phí. Trà sữa thì không.",
    -90,
  ),
  card(
    "chance",
    "c09",
    "In nhầm",
    "Ba nghìn tờ rơi thiếu số điện thoại.",
    -120,
  ),
  card(
    "chance",
    "c10",
    "Giao siêu tốc",
    "Quên gửi quà cho khách, thuê xe đi ngay.",
    -130,
  ),
  card(
    "chance",
    "c11",
    "Bán sáng kiến",
    "Đề xuất bỏ họp được duyệt sau chín buổi họp.",
    90,
  ),
  card(
    "chance",
    "c12",
    "Du lịch công ty",
    "Công ty tài trợ áo, bạn tài trợ phần còn lại.",
    -160,
  ),
  card(
    "luck",
    "k01",
    "Quỹ bí mật",
    "Lục túi áo cũ. Chính bạn tài trợ cho bạn.",
    100,
  ),
  card(
    "luck",
    "k02",
    "Thiệp hồng",
    "Đúng tháng ví mỏng thì bạn thân cưới.",
    -100,
  ),
  card("luck", "k03", "Trúng thưởng", "Lần đầu quay số mà quà đến thật.", 150),
  card("luck", "k04", "Rơi tự do", "Điện thoại vừa hôn mặt đường.", -120),
  card(
    "luck",
    "k05",
    "Đường tắt",
    "Bản đồ rất tự tin. Qua mốc có lương, xử lý ô đến trừ rút thêm.",
    { kind: "advance" },
  ),
  card(
    "luck",
    "k06",
    "Bảo trì vận may",
    "Tạm nghỉ kinh doanh. Không nhận lương.",
    { kind: "jail" },
  ),
  card(
    "luck",
    "k07",
    "Mèo chọn chủ",
    "Một bé mèo nhận bạn làm người trả tiền hạt.",
    -80,
  ),
  card(
    "luck",
    "k08",
    "Được mùa",
    "Cây xoài ban công bỗng thành nguồn thu nhập.",
    120,
  ),
  card(
    "luck",
    "k09",
    "Mưa bất chợt",
    "Bạn phải mua áo mưa ở khu du lịch.",
    -70,
  ),
  card(
    "luck",
    "k10",
    "Nhặt được vàng",
    "Mở hộp bánh cũ thấy nhẫn của mình.",
    110,
  ),
  card("luck", "k11", "Vé may mắn", "Ô cuối trên thẻ cào cứu cả ngày.", 90),
  card("luck", "k12", "Vỡ kế hoạch", "Mua một tặng một. Bạn mua mười.", -140),
];

export function effectText(e: Effect) {
  switch (e.kind) {
    case "money":
      return e.amount > 0 ? "NHẬN " + vnd(e.amount) : "TRẢ " + vnd(-e.amount);
    case "start":
      return "VỀ XUẤT PHÁT +" + vnd(config.salary);
    case "advance":
      return "TIẾN " + config.advanceSteps + " Ô";
    case "free":
      return "GIỮ THẺ RA TÙ";
    case "jail":
      return "VÀO TÙ";
  }
}
