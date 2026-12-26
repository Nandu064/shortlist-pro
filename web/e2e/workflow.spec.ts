import { test, expect } from "@playwright/test";
import * as X from "@e965/xlsx";
test.use({viewport:{width:1660,height:950}})
test("new workspace and spreadsheet import", async ({ page }) => {
  await page.goto("http://localhost:3000");
  await page.getByLabel("Your name").fill("Test Person");
  await page.getByLabel("Email").fill("test@example.com");
  await page.getByLabel("Password").fill("disposable-test-only");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.locator(".avatar")).toHaveText("TP");
  await page.getByText("Import Excel").click();
  const book = X.utils.book_new();
  X.utils.book_append_sheet(
    book,
    X.utils.aoa_to_sheet([
      ["Company", "Role", "Status"],
      ["Test Example", "Engineer", "Applied"],
      ["Test Example", "Engineer", "Applied"],
    ]),
    "Application Tracker",
  );
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "example.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: X.write(book, { type: "buffer" }),
    });
  await page.getByText("Import 2 jobs").click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Board", exact: true }).click();
  await expect(page.getByText(/1 unchanged/)).toBeVisible()
  await page
    .locator("body")
    .locator(".lane button")
    .first()
    .dragTo(page.locator(".lane").nth(5));
  await expect(page.locator(".lane").nth(5)).toContainText("Test Example");
  // Each page has its own address, so a reload stays on the board.
  await page.reload();
  await expect(page.locator(".lane").nth(5)).toContainText("Test Example");
  await page.goto("http://localhost:3000/#overview");
  await expect(page.locator("tbody")).toContainText("Offer");
  // Quick Add asks for the basics and can save several jobs in a row.
  await page.getByRole("button", { name: "Add application" }).click();
  const form = page.getByRole("dialog");
  await expect(form.getByLabel("Role")).toBeVisible();
  await expect(form.getByLabel("Salary / rate")).toBeHidden();
  await form.getByLabel("Company").fill("Quick One");
  await form.getByRole("button", { name: "Save and add another" }).click();
  await expect(page.getByText("Quick One saved")).toBeVisible();
  await expect(form.getByLabel("Company")).toHaveValue("");
  // A job that was already added is pointed out, but can still be saved.
  await form.getByLabel("Company").fill("test example");
  await form.getByLabel("Role").fill("Engineer");
  await expect(form.getByText("You already added this job.")).toBeVisible();
  await form.getByLabel("Role").fill("");
  await expect(form.getByText("You already added this job.")).toBeHidden();
  await form.getByLabel("Company").fill("Quick Two");
  await form.getByText("More details").click();
  await form.getByLabel("Salary / rate").fill("$60/hour");
  await form.getByRole("button", { name: "Save application" }).click();
  await expect(form).toBeHidden();
  await expect(page.locator("tbody")).toContainText("Quick One");
  await expect(page.locator("tbody")).toContainText("Quick Two");
  // A silent application is suggested for a follow-up, and one press plans it.
  await page.getByRole("button", { name: "Add application" }).click();
  await form.getByLabel("Company").fill("Silent Co");
  await form.getByText("More details").click();
  await form.getByLabel("Date applied").fill("2026-01-05");
  await form.getByRole("button", { name: "Save application" }).click();
  await page.getByRole("button", { name: "Follow up today: Silent Co" }).click();
  await expect(page.locator(".mint")).toContainText("Silent Co");
  await expect(page.getByText("Suggested follow-ups")).toBeHidden();
  // Several jobs can be moved or deleted together.
  const question = page.getByRole("alertdialog");
  await page.getByRole("button", { name: "Applications", exact: true }).click();
  await page.getByLabel("Search applications").fill("Quick");
  await page.getByLabel("Select all 2 jobs").check();
  await page.getByLabel("Move selected jobs to").selectOption("Interview");
  await question.getByRole("button", { name: "Move" }).click();
  await expect(page.getByText("2 jobs moved to Interview")).toBeVisible();
  await page.getByLabel("Select Quick One").check();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(question).toContainText("Delete 1 job?");
  await question.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("1 selected")).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await question.getByRole("button", { name: "Delete" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await expect(page.locator("tbody")).toContainText("Interview");
  // The Overview counts what needs doing and opens the matching jobs.
  await page.getByRole("button", { name: "Overview", exact: true }).click();
  await expect(page.getByText("Response rate")).toBeVisible();
  await page.getByRole("button", { name: "Offers to decide" }).click();
  // Offers open side by side, and any other job can join them.
  const versus = page.locator(".versus thead");
  await expect(versus.locator("th")).toHaveCount(1);
  await expect(versus).toContainText("Test Example");
  await page.getByLabel("Add a job to compare").selectOption({ index: 1 });
  await expect(versus.locator("th")).toHaveCount(2);
  await page.getByLabel("Rate the location at Test Example").selectOption("Good");
  await expect(page.getByText("Saved", { exact: true }).last()).toBeVisible();
  await page.getByRole("button", { name: "Decline the offer from Test Example" }).click();
  await question.getByRole("button", { name: "Decline" }).click();
  await expect(versus).toContainText("Declined");
  await page.getByRole("button", { name: "Applications", exact: true }).click();
  // Filters can be saved with a name, and stay after a reload.
  await page.getByLabel("Search applications").fill("Quick");
  await page.getByRole("button", { name: "Save these filters" }).click();
  await form.getByLabel("Name").fill("My search");
  await form.getByRole("button", { name: "Save filter" }).click();
  await expect(form).toBeHidden();
  await page.reload();
  await page.getByRole("button", { name: "My search", exact: true }).click();
  await expect(page.getByLabel("Search applications")).toHaveValue("Quick");
  // Analytics compares resumes, and marks one with few applications.
  await page.getByRole("button", { name: "Resumes", exact: true }).click();
  await page.locator("input[type=file]").setInputFiles({
    name: "Resume A.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Example resume"),
  });
  await expect(page.locator(".file")).toContainText("Resume A.txt");
  await page.getByRole("button", { name: "Analytics", exact: true }).click();
  const resumes = page.locator(".scores").last();
  await expect(resumes).toContainText("Too few to judge");
  await expect(resumes).toContainText("No resume linked");
  await expect(page.getByText("Response rate by source")).toBeVisible();
});
test("the front page explains itself without scripts", async ({ request }) => {
  const home = await (await request.get("http://localhost:3000/")).text();
  expect(home).toContain("Keep track of every job application");
  expect(home).toContain("Common questions");
  // Only a copy on a public https address may be listed.
  expect(home).toContain('content="noindex, nofollow"');
  expect((await request.get("http://localhost:3000/robots.txt")).ok()).toBe(true);
  expect((await request.get("http://localhost:3000/sitemap.xml")).ok()).toBe(true);
});
