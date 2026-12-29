import type { DiagnoseResponse } from "./types";

export const fixture: DiagnoseResponse = {
  lines: [
    { id: 1, text: "2(x+3)=14", box_2d: [100, 100, 220, 800] },
    { id: 2, text: "2x+3=14", box_2d: [300, 100, 420, 800] },
    { id: 3, text: "x=5.5", box_2d: [500, 100, 620, 800] },
  ],
  errorLineId: 2,
  hints: [
    "Look closely at how you expanded the brackets in line 2.",
    "Distributing 2 across (x + 3) means multiplying both terms inside the parentheses by 2.",
    "2x + 6 = 14",
  ],
  summary: "The 2 was not distributed to the constant term inside the parentheses on line 2.",
  model: "gemma-4-26b-a4b-it",
  ms: 420,
};
