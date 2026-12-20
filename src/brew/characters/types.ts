import type { SfxName, Situation } from "../engine/types";

export type Character = {
  id: string;
  name: string; // tên hiện trên bong bóng
  species: "cat" | "dog";
  special: boolean; // khách đặc biệt (cosplay/nhại câu nói của người nổi tiếng)
  concept: string; // mô tả để tìm ảnh và viết thoại (không hiện trong game)
  voice: SfxName; // tiếng kêu ngắn khi nói
};

/** Thoại theo tình huống; câu "order" có chỗ `{mon}` để chèn đơn (vd. "Trà sữa size L, 50% đường, ít đá"). */
export type Lines = Record<Situation, string[]>;
