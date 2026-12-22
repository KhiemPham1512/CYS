// Hợp đồng lõi game Pha Lẹ Kẻo Trễ: TS thuần, không React, không mạng. Một reducer xác định
// (cùng seed + cùng chuỗi action → cùng kết quả) để test được và sau này đồng bộ nhiều người chơi.
import type { IngredientId, StationId } from "../../recipes/ingredients";
import type {
  Amount,
  DrinkOptions,
  LidKind,
  Recipe,
  ResolvedStep,
  Size,
  ToppingDose,
} from "../../recipes/types";

export type Difficulty = "de" | "vua" | "kho";

// Vạch "đầy ly" của ly PP (user xác nhận 21/12/2026: M 700 ml, L 1000 ml).
export const CUP_FULL_MARK: Record<Size, number> = { M: 700, L: 1000 };

/** Cách người chơi nhập lượng (do màn chơi hiện; lõi chỉ nhận lượng cuối). */
export type InputMode =
  | "buttons" // Dễ: chọn số bằng nút
  | "guided" // Vừa: chạm từng vá, giữ để rót, có vạch đích
  | "free"; // Khó: giữ để rót, chỉ có vạch chia của ly

export type DifficultyConfig = {
  difficulty: Difficulty;
  shiftMs: number; // độ dài một ca
  maxCustomers: number; // khách đứng chờ cùng lúc
  maxCups: number; // ly làm song song
  patienceMs: number; // khách chờ được bao lâu
  tolerance: number; // sai số lượng cho phép (tỉ lệ, vd. 0.15)
  inputMode: InputMode;
  hint: "always" | "peek"; // thẻ công thức luôn hiện / chạm mới xem
  peekPenalty: number; // điểm trừ mỗi lần xem thẻ (0 khi hint = always)
  manualDoors: boolean; // phải tự đóng cửa tủ, nắp khay
  doorOpenLimitMs: number; // mở quá lâu thì trừ điểm
  addonRate: number; // xác suất một đơn có topping gọi thêm
  specialEvery: number; // trung bình cứ N khách có một khách đặc biệt
  specials: boolean; // có ca đặc biệt (vd. không đá → kem để hộp riêng)
};

export type DoorId =
  | "cua_tu_da"
  | "cua_ngan_sot"
  | "cua_tu_lanh"
  | "cua_tu_dong"
  | "cua_tu_tra_trai" // tủ trà mát nằm, 2 cánh kính kéo trên mặt
  | "cua_tu_tra_phai"
  | `nap_khay_${number}`; // nắp khay topping theo ô 0..8

export type CustomerState = "ordering" | "waiting" | "served" | "left";
export type Mood = "calm" | "happy" | "impatient" | "angry" | "huh" | "crying";

export type Customer = {
  id: string;
  characterId: string;
  special: boolean;
  state: CustomerState;
  mood: Mood;
  arrivedAt: number;
  patienceMs: number;
  orderId: string;
  doneAt?: number; // lúc nhận ly/bỏ đi (để biến mất sau một lúc)
};

export type Order = {
  id: string;
  recipeId: string;
  options: DrinkOptions;
  customerId: string;
  labelPrinted: boolean; // đã chạm khách → tem in ra
  cupId?: string;
  steps: ResolvedStep[]; // tính sẵn bằng resolveRecipe lúc tạo đơn
};

/** Một thao tác người chơi đã làm lên ly (để chấm và vẽ). */
export type PerformedStep = {
  kind: ResolvedStep["kind"];
  item?: IngredientId;
  amount?: Amount;
  into?: "cup" | "pitcher";
  direct?: true;
  lid?: LidKind;
  at: number;
};

export type Cup = {
  id: string;
  size: Size;
  orderId: string; // ly luôn có tem: lấy ly = dán tem của một đơn
  done: PerformedStep[];
  part?: PerformedStep; // lượng đang góp, chưa chấm
  pitcher: PerformedStep[]; // những gì đang trong ca trà gắn với ly này
  sealed: boolean;
  matched?: number[]; // chỉ số các bước của đơn đã làm (lõi chấm theo đây)
  quality?: number; // điểm bước tích lũy, cộng khi giao đúng
};

export type GameEvent =
  | { type: "sfx"; name: SfxName }
  | { type: "say"; customerId: string; situation: Situation }
  | { type: "penalty"; points: number; reason: PenaltyReason; cupId?: string }
  | { type: "score"; points: number; cupId?: string }
  | { type: "vibrate" }
  | { type: "shiftOver" };

export type PenaltyReason =
  | "wrong_order" // sai thứ tự bước
  | "missed_action" // bỏ qua thao tác (khuấy/dầm/lắc)
  | "wrong_item" // sai nguyên liệu
  | "amount_off" // lệch lượng quá sai số
  | "wrong_size"
  | "missing_step" // giao ly thiếu bước
  | "wrong_customer"
  | "customer_left"
  | "door_open"
  | "peek"
  | "discard";

export type Situation =
  "arrive" | "order" | "waitLong" | "happy" | "wrong" | "leave";

export type SfxName =
  | "tap"
  | "scoop"
  | "ice"
  | "pour"
  | "print"
  | "stick"
  | "door"
  | "stir"
  | "muddle"
  | "shake"
  | "seal"
  | "serve"
  | "correct"
  | "wrong"
  | "coin"
  | "arrive"
  | "angry"
  | "trash"
  | "tick"
  | "timeUp"
  | "meow"
  | "woof"
  | "chirp";

export type MusicTrack =
  | "splash"
  | "lofi"
  | "vpop"
  | "fantasyMeadow"
  | "fantasyEast"
  | "fantasyJapan"
  | "synthSpace"
  | "jpopFast"
  | "jpopGroove"
  | "jpopBallad"
  | "vpopEdm"
  | "vpopBolero"
  | "vpopChill"
  | "result";

export type GameState = {
  config: DifficultyConfig;
  seed: number; // trạng thái RNG hiện tại
  now: number; // ms kể từ đầu ca
  paused: boolean;
  over: boolean;
  score: number;
  served: number; // ly giao đúng
  mistakes: number;
  customers: Customer[];
  orders: Order[];
  cups: Cup[];
  selectedCupId?: string;
  openDoors: Partial<Record<DoorId, number>>; // cửa đang mở → mở từ lúc nào
  deck: string[]; // recipeId còn lại trong lượt xáo (hết thì xáo lại)
  events: GameEvent[]; // sự kiện do action vừa rồi sinh ra (UI đọc rồi bỏ)
  // Dữ liệu ca chép từ GameSetup (createGame luôn đặt) để reducer thuần:
  recipes?: Recipe[];
  toppingDoses?: ToppingDose[];
  characterIds?: GameSetup["characterIds"];
  toppingLayout?: IngredientId[];
  nextId?: number;
  nextArrivalAt?: number;
};

export type GameAction =
  | { type: "tick"; ms: number }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "takeOrder"; customerId: string } // chạm khách/bong bóng → tem in ra
  | { type: "takeCup"; size: Size; orderId: string } // lấy ly + dán tem
  | { type: "selectCup"; cupId: string }
  | { type: "topping"; item: IngredientId; amount: Amount; part?: true }
  | {
      type: "pour";
      item: IngredientId;
      amount: Amount;
      into: "cup" | "pitcher";
      direct?: true;
    }
  | { type: "ice"; amount: Amount; part?: true }
  | { type: "muddle" }
  | { type: "stir"; into: "cup" | "pitcher" }
  | { type: "transfer" }
  | { type: "add"; item: IngredientId; amount: Amount; part?: true }
  | { type: "lid"; lid: LidKind }
  | { type: "seal" }
  | { type: "shake" }
  | { type: "serve"; cupId: string; customerId: string }
  | { type: "discard"; cupId: string }
  | { type: "door"; door: DoorId; open: boolean }
  | { type: "peek"; orderId: string };

/** Dữ liệu vào một ca (đã tải từ DB). */
export type GameSetup = {
  config: DifficultyConfig;
  recipes: Recipe[];
  toppingDoses: ToppingDose[];
  characterIds: { regular: string[]; special: string[] };
  seed: number;
  toppingLayout?: IngredientId[]; // 9 khay theo Chi nhánh; thiếu = DEFAULT_TOPPING_LAYOUT
};

/** Kết quả một ca (bảng kết quả + kỷ lục). */
export type ShiftResult = {
  difficulty: Difficulty;
  score: number;
  served: number;
  mistakes: number;
  stars: 0 | 1 | 2 | 3;
};

/** Trạm nào cần cửa nào mở (khi manualDoors). */
export type StationDoor = Partial<Record<StationId, DoorId>>;
