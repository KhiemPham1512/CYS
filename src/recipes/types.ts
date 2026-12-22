// Hợp đồng dữ liệu Công thức (ADR 0004): dạng JSON lưu ở cột `steps` trên Supabase và dạng đã
// tính sẵn cho một đơn cụ thể. Mọi phiên (chép công thức, lõi, game, Sổ công thức) dựa vào file này;
// đổi tên/kiểu ở đây phải báo phiên tích hợp. Số liệu thật KHÔNG nằm trong code (repo công khai).
import type { IngredientId } from "./ingredients";

export type Size = "M" | "L";
export type SugarLevel = 100 | 70 | 50 | 30 | 0;
export type IceLevel = "nhieu" | "binhthuong" | "it" | "khong";

export const SIZES: Size[] = ["M", "L"];
export const SUGAR_LEVELS: SugarLevel[] = [100, 70, 50, 30, 0];
export const ICE_LEVELS: IceLevel[] = ["nhieu", "binhthuong", "it", "khong"];

export type Unit =
  | "va" // vá (muỗng múc topping)
  | "cc" // sốt đong bằng cúp
  | "ml" // trà/sữa đong bằng ca trà
  | "g"
  | "mieng"
  | "lat"
  | "vien"
  | "tam"
  | "cai"; // nguyên một cái (vd. pudding đóng hộp)

export type Amount =
  | { n: number; unit: Unit }
  | { mark: number } // tới vạch chia của ly PP (đá, hoặc trà khi pha theo vạch)
  | { full: true }; // đầy ly

/** Điều kiện của một dòng lượng; trường bỏ trống = mọi giá trị. */
export type When = {
  size?: Size[];
  sugar?: SugarLevel[];
  ice?: IceLevel[];
  /** Đơn có ít nhất một topping gọi thêm trong danh sách này. */
  addon?: IngredientId[];
};

/** Lượng cố định, hoặc bảng điều kiện: dòng đầu tiên khớp thắng; `amount: null` = bỏ bước này. */
export type AmountRule =
  Amount | { cases: { when: When; amount: Amount | null }[] };

export type LidKind = "bang" | "cheese"; // nắp bằng đậy kín / nắp kem cheese chuyên dụng (đều dán chéo băng keo)

export type StepKind =
  | "cup" // lấy ly PP đúng size + dán tem (luôn là bước đầu)
  | "topping" // múc topping vào ly (coat: tráng ly)
  | "pour" // rót/đong chất lỏng: sốt, trà, sữa, cà phê, nước lọc, nước ép
  | "ice" // cho đá tới vạch
  | "muddle" // dầm bằng chày
  | "stir" // khuấy
  | "transfer" // đổ ca trà vào ly
  | "add" // thêm món rời: kem vani viên, kem cheese, lát chanh, tấm lót chống tràn
  | "lid" // đậy nắp riêng + dán băng keo
  | "seal" // ép ly
  | "shake"; // lắc đều

/** Một bước như lưu trong DB (JSON). */
export type Step = {
  kind: StepKind;
  item?: IngredientId;
  amount?: AmountRule;
  /** Đích của `pour`/`stir`: ly (mặc định) hay ca trà. */
  into?: "cup" | "pitcher";
  coat?: boolean;
  lid?: LidKind;
  /** Bước chỉ có khi đơn khớp điều kiện (vd. không đá → kem để hộp riêng). */
  when?: When;
  note?: string;
};

/** Một món như lưu trong DB. */
export type Recipe = {
  id: string;
  name: string;
  group: string; // nhóm món để xếp Sổ công thức (Thuần trà, Trà sữa, ...)
  sort: number;
  sizes: Size[];
  sugars: SugarLevel[]; // một giá trị = độ ngọt cố định
  ices: IceLevel[]; // mức đá cho phép (không có "nhieu" = không cho nhiều đá)
  addons: boolean; // nhận topping gọi thêm
  steps: Step[];
  notes: string[];
};

/** Liều chuẩn của một topping khi khách gọi thêm (bảng riêng trên DB). */
export type ToppingDose = {
  item: IngredientId;
  amount: Amount;
  coat?: boolean;
  grams?: number; // cả liều `amount` nặng chừng này gram
};

export type DrinkOptions = {
  size: Size;
  sugar: SugarLevel;
  ice: IceLevel;
  addons: IngredientId[];
};

/** Bước đã tính cho một đơn: lượng cụ thể, đã bỏ bước không áp dụng, đã chèn topping gọi thêm. */
export type ResolvedStep = {
  kind: StepKind;
  item?: IngredientId;
  amount?: Amount;
  into?: "cup" | "pitcher";
  coat?: boolean;
  lid?: LidKind;
  addon?: boolean; // bước sinh ra từ topping gọi thêm
  note?: string;
};
