import { existsSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { addaPhoto, journalPhotoUrl } from "../src/lib/addaPhotos";

describe("Adda photography", () => {
  test.each([
    ["Chai after work", "food-0"],
    ["Dudh saah and conversation", "food-0"],
    ["চাহ", "food-0"],
    ["Meet at the café", "food-1"],
    ["Coffee catch-up", "food-1"],
    ["Pizza night", "food-2"],
    ["Burgers tonight", "food-3"],
    ["Steam momos", "food-4"],
    ["Masor tenga for dinner", "food-5"],
    ["Sunset on the Brahmaputra", "local-0"],
    ["Catch up on Zoo Road", "local-1"],
    ["Browse Fancy Bazaar", "local-2"],
    ["Walk by Dighalipukhuri", "local-3"],
    ["Badminton after work", "local-4"],
    ["A carrom match", "local-5"],
  ])("%s selects the matching published image", (content, filename) => {
    const path = journalPhotoUrl(addaPhoto({ content, activity: "Other", location: "Guwahati" }));
    expect(path).toBe(`/journal/${filename}.jpg`);
    expect(existsSync(`public${path}`)).toBe(true);
  });

  test("uses the activity or locality when a description has no matching keyword", () => {
    expect(addaPhoto({ content: "Come hang out", activity: "Chai", location: "Zoo Road" })).toEqual({ sheet: "food", tile: 0 });
    expect(addaPhoto({ content: "Come hang out", activity: "Other", location: "Zoo Road" })).toEqual({ sheet: "local", tile: 1 });
  });

  test("keeps the chai cover for a Chai Adda that mentions pizza", () => {
    const content = "Chai and maybe a pizza later";
    expect(journalPhotoUrl(addaPhoto({ content, activity: "Chai", location: "VIP Road" }))).toBe("/journal/food-0.jpg");
    expect(journalPhotoUrl(addaPhoto({ content, activity: "Food", location: "VIP Road" }))).toBe("/journal/food-2.jpg");
  });
});
