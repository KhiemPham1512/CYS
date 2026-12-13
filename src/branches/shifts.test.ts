import { describe, expect, it } from "vitest";
import { parseShifts, shiftText } from "./shifts";

describe("parseShifts", () => {
  it("nhận 7h, 7:30, 07:30, 23h30 và 24:00", () => {
    expect(parseShifts(["7h", "12", "12:00", "17h", "17:00", "23h30"])).toEqual(
      {
        shifts: ["07:00", "12:00", "12:00", "17:00", "17:00", "23:30"],
      }
    );
    expect(parseShifts(["8", "12", "12", "17", "17", "24:00"])).toMatchObject({
      shifts: expect.arrayContaining(["24:00"]),
    });
  });

  it("báo giờ sai dạng hoặc quá 24h", () => {
    expect(parseShifts(["25", "12", "12", "17", "17", "23"])).toEqual({
      error: "Ca 1: giờ bắt đầu không hợp lệ",
    });
    expect(parseShifts(["8", "12", "12", "17", "17", "24:30"])).toEqual({
      error: "Ca 3: giờ kết thúc không hợp lệ",
    });
    expect(parseShifts(["8", "12", "", "17", "17", "23"])).toEqual({
      error: "Ca 2: giờ bắt đầu không hợp lệ",
    });
    expect(parseShifts(["8", "12:60", "12", "17", "17", "23"])).toEqual({
      error: "Ca 1: giờ kết thúc không hợp lệ",
    });
  });

  it("bắt đầu phải trước kết thúc, ca sau không chen vào ca trước", () => {
    expect(parseShifts(["12", "8", "12", "17", "17", "23"])).toEqual({
      error: "Ca 1: giờ kết thúc phải sau giờ bắt đầu",
    });
    expect(parseShifts(["8", "12", "11", "17", "17", "23"])).toEqual({
      error: "Ca 2 bắt đầu trước khi Ca 1 kết thúc",
    });
  });
});

it("shiftText bỏ giây máy chủ trả về", () => {
  expect(shiftText("07:00:00")).toBe("07:00");
});
