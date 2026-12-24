import { CARD_LIST } from "@asterism/game";
import { expect, test } from "vite-plus/test";
import { paintingOf } from "./paintings.ts";

test("every card has a painting, small and large", () => {
  const missing = CARD_LIST.filter((c) => !paintingOf(c.id) || !paintingOf(c.id, "lg"));
  expect(missing.map((c) => c.id)).toEqual([]);
});
