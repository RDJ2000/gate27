import { expect, test, type Page } from "@playwright/test";
import { PDFDocument, StandardFonts } from "pdf-lib";

/** A small 2-page question paper: "Q.1" and "Q.2" labels in the left margin, so the mark tool can suggest boundaries. */
async function testPdf(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const H = 842;
  const p1 = doc.addPage([595, H]);
  p1.drawText("Q.1", { x: 50, y: H - 110, size: 12, font: bold });
  p1.drawText("Which one of the following is correct? (A) one (B) two (C) three (D) four", { x: 100, y: H - 110, size: 10, font });
  p1.drawText("Q.2", { x: 50, y: H - 420, size: 12, font: bold });
  p1.drawText("Select the right option. (A) red (B) green (C) blue (D) pink", { x: 100, y: H - 420, size: 10, font });
  const p2 = doc.addPage([595, H]);
  p2.drawText("(continued)", { x: 100, y: H - 120, size: 10, font });
  return Buffer.from(await doc.save());
}

async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Password").fill(process.env.APP_PASSWORD ?? "e2e-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
}

test("log in, link a PDF, mark two questions, key them, run a drill, submit, reload, then lose local storage", async ({ page }) => {
  const pdf = await testPdf();

  // -- the site is closed until you log in
  await page.goto("/papers");
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/login");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByText("Wrong password")).toBeVisible();
  await login(page);

  // -- link the PDF on this device (matched to 2018 by its filename)
  await page.goto("/papers");
  await page.locator('input[type="file"][accept*="pdf"]').setInputFiles({ name: "GATE2018.pdf", mimeType: "application/pdf", buffer: pdf });
  const row = page.locator("li", { hasText: "GATE 2018" }).first();
  await expect(row.getByText("Linked", { exact: true })).toBeVisible();

  // -- mark two questions with the keyboard flow (boundaries are suggested from the text layer)
  await page.goto("/papers/2018/mark");
  await expect(page.getByText(/2 suggested/)).toBeVisible();
  await page.locator("body").click({ position: { x: 2, y: 2 } }); // make sure focus is not in a field
  await page.keyboard.press("Enter");
  await expect(page.getByText("Q1 saved")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Q2 saved")).toBeVisible();
  await expect(page.getByText("2 saved ·")).toBeVisible();

  // -- enter an answer key
  await page.goto("/papers/2018/keys");
  await page.getByLabel("Key for Q1", { exact: true }).fill("A");
  await page.getByLabel("Key for Q2", { exact: true }).fill("B");
  await page.getByRole("button", { name: /^Save 2 changes/ }).click();
  await expect(page.getByText("Saved 2 key(s)")).toBeVisible();

  // -- run a drill from the linked paper
  await page.goto("/drill");
  await page.getByLabel("Questions").fill("2");
  await page.getByRole("button", { name: "Set up drill" }).click();
  await expect(page).toHaveURL(/\/exam\//);
  await expect(page.getByText("All questions are ready on this device.")).toBeVisible();
  await page.getByRole("button", { name: /^Start / }).click();
  await expect(page.getByRole("timer")).toBeVisible();

  // answer both (A, then B) whatever order they came in, then submit
  await page.keyboard.press("a");
  await page.keyboard.press("Enter");
  await page.keyboard.press("b");
  await page.getByText("Saved", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.getByRole("dialog", { name: "Submit the sitting" }).getByRole("button", { name: "Submit", exact: true }).click();
  const score = page.getByLabel("Score");
  await expect(score).toBeVisible();
  const resultUrl = page.url();
  const scoreText = (await score.innerText()).replace(/\s+/g, " ");
  expect(scoreText).toMatch(/\/ 2/); // 2 questions, 1 mark each (GA 1-5)

  // -- reload: the result persists (it lives in the database, not the page)
  await page.reload();
  await expect(page.getByLabel("Score")).toBeVisible();
  expect((await page.getByLabel("Score").innerText()).replace(/\s+/g, " ")).toBe(scoreText);

  // -- clear IndexedDB: progress still loads, and the paper now shows as not linked
  await page.evaluate(() => new Promise<void>((res) => { const r = indexedDB.deleteDatabase("gate-local"); r.onsuccess = r.onerror = r.onblocked = () => res(); }));
  await page.goto("/papers");
  const row2 = page.locator("li", { hasText: "GATE 2018" }).first();
  await expect(row2.getByText("Not linked", { exact: true })).toBeVisible();
  await expect(row2).toContainText(/2\/2\/\d of 65/); // marked / keyed / tagged survived on the server

  await page.goto(resultUrl);
  expect((await page.getByLabel("Score").innerText()).replace(/\s+/g, " ")).toBe(scoreText);
  await expect(page.getByText("This paper is not linked on this device").first()).toBeVisible();
  await page.goto("/sittings");
  await expect(page.getByText(/Drill/).first()).toBeVisible();
});
