import { tiles } from "./data";
const names: Record<string, string> = {
  dalat:
    "Dốc Mơ|Dốc Sương|Vườn Dâu|Vườn Hồng|Vườn Cúc|Hồ Than Thở|Hồ Xuân Hương|Hồ Mây|Ga Cổ|Dinh Vua|Nhà Thờ Gà|Đồi Chè|Đồi Thông|Đồi Cỏ|Chợ Đêm|Phố Sữa|Phố Len|Thác Voi|Thác Bạc|Thác Mơ|Đỉnh Mây|Đỉnh Gió",
  hoian:
    "Ngõ Đèn|Ngõ Hoa|Bến Ghe|Bến Hội|Bến Cá|Chợ Vải|Chợ Gốm|Chợ Lụa|Phố Cổ|Phố Đèn|Phố Mộc|Cầu Chùa|Cầu Trăng|Cầu Gỗ|Làng Rau|Làng Gốm|Làng Chài|Nhà Cổ|Hội Quán|Sân Đình|Cửa Đại|An Bàng",
  space:
    "Sao Kem|Sao Kẹo|Trạm Mây|Trạm Gió|Trạm Băng|Hố Đen|Hố Hồng|Hố Vàng|Vành Sao|Vành Đá|Vành Đai|Cụm Tím|Cụm Lam|Cụm Đỏ|Phi Thuyền|Tàu Mẹ|Tàu Con|Tinh Vân|Ngân Hà|Sao Chổi|Mặt Trăng|Mặt Trời",
  dragon:
    "Đảo Mây|Đảo Mưa|Đầm Ngọc|Đầm Sen|Đầm Rồng|Hang Gió|Hang Lửa|Hang Vàng|Tháp Mây|Tháp Ngọc|Tháp Rồng|Cổng Trời|Cổng Mưa|Cổng Sấm|Đền Cổ|Đền Vàng|Đền Ngọc|Suối Mơ|Suối Tiên|Suối Thần|Long Cung|Thiên Cung",
};
export function themedTiles(id: string) {
  const list = names[id].split("|");
  return tiles.map((t) =>
    t.kind === "land" ? { ...t, name: list.shift()! } : t,
  );
}
export function localLog(line: string, local: typeof tiles) {
  return tiles.reduce((s, t) => s.replaceAll(t.name, local[t.id].name), line);
}
