import { expect, test } from "@playwright/test";
import { fakeApi, ids, page1, watchErrors } from "./fake-api";

const POST = "651000000000000000000001";
const C1 = "652000000000000000000001";
const C2 = "652000000000000000000002";
const post = (over: Record<string, unknown> = {}) => ({
  id: POST, title: "Three days in Cairo", body: "Day one we visited the pyramids.", author: { id: ids.other, name: "Sara" }, date: "2026-12-01T10:00:00.000Z",
  status: "Published", hidden: false, tags: ["egypt", "history"], images: [], likeCount: 3, commentCount: 2, likedByMe: false,
  comments: { items: [
    { id: C1, author: { id: ids.user, name: "Omar Raslan" }, body: "Great post", createdAt: "2026-12-02T10:00:00.000Z" },
    { id: C2, author: { id: ids.other, name: "Sara" }, body: "Thanks!", createdAt: "2026-12-02T11:00:00.000Z" },
  ], page: 1, pageSize: 10, total: 12, totalPages: 2 },
  ...over,
});

test("write: title and story required, more than 5 tags and long tags blocked", async ({ page }) => {
  const api = await fakeApi(page, "user");
  await page.goto("/blog/new");
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Give your post a title")).toBeVisible();
  await expect(page.getByText("Write something first")).toBeVisible();
  await page.getByLabel("Title").fill("Cairo");
  await page.getByLabel("Story").fill("Story");
  await page.getByLabel("Tags").fill("a, b, c, d, e, f");
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("At most 5 tags")).toBeVisible();
  await page.getByLabel("Tags").fill("x".repeat(31));
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Each tag can have at most 30 characters")).toBeVisible();
  expect(api.calls.filter((c) => c.method === "POST")).toHaveLength(0);
});

test("write: tags are cleaned (lowercase, no #, no duplicates) and publish redirects to the post", async ({ page }) => {
  const api = await fakeApi(page, "user", [
    { method: "POST", path: /^\/posts$/, reply: () => ({ status: 201, body: { id: POST } }) },
    { method: "GET", path: new RegExp(`^/posts/${POST}$`), reply: () => ({ body: post({ author: { id: ids.user, name: "Omar Raslan" } }) }) },
  ]);
  await page.goto("/blog/new");
  await page.getByLabel("Title").fill("  Cairo trip  ");
  await page.getByLabel("Story").fill("We loved it");
  await page.getByLabel("Tags").fill("#Egypt, egypt  History,,");
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page).toHaveURL(new RegExp(`/blog/${POST}$`));
  expect(api.last("POST", /^\/posts$/)!.body).toEqual({ title: "Cairo trip", body: "We loved it", tags: ["egypt", "history"], status: "Published" });
});

test("save draft goes to my posts", async ({ page }) => {
  const api = await fakeApi(page, "user", [
    { method: "POST", path: /^\/posts$/, reply: () => ({ status: 201, body: { id: POST } }) },
    { method: "GET", path: /^\/posts\/mine$/, reply: () => ({ body: page1([{ id: POST, title: "Cairo trip", status: "Draft", date: "2026-12-01", likeCount: 0, commentCount: 0, hidden: false }]) }) },
  ]);
  await page.goto("/blog/new");
  await page.getByLabel("Title").fill("Cairo trip");
  await page.getByLabel("Story").fill("Draft");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL(/\/blog\/mine$/);
  await expect(page.getByText("Draft", { exact: true })).toBeVisible();
  expect((api.last("POST", /^\/posts$/)!.body as { status: string }).status).toBe("Draft");
});

test("someone else's post: like, comment, report; my comment can be edited and deleted; others' cannot", async ({ page }) => {
  const errors = watchErrors(page);
  const api = await fakeApi(page, "user", [
    { method: "GET", path: new RegExp(`^/posts/${POST}$`), reply: () => ({ body: post() }) },
    { method: "POST", path: /\/like$/, reply: () => ({ body: { postId: POST, liked: true, likeCount: 4 } }) },
    { method: "PATCH", path: /^\/comments\//, reply: (r) => ({ body: { id: C1, body: (r.postDataJSON() as { body: string }).body } }) },
    { method: "DELETE", path: /^\/comments\//, reply: () => ({ body: { deleted: true, id: C1 } }) },
    { method: "POST", path: /^\/reports$/, reply: () => ({ status: 201, body: { id: "x", status: "open" } }) },
    { method: "GET", path: /\/comments$/, reply: () => ({ body: { items: [{ id: "652000000000000000000003", author: { id: ids.other, name: "Ali" }, body: "Page two comment", createdAt: "2026-12-03T10:00:00.000Z" }], page: 2, pageSize: 10, total: 12, totalPages: 2 } }) },
  ]);
  await page.goto(`/blog/${POST}`);
  await expect(page.getByRole("link", { name: "Edit" })).toHaveCount(0);
  await page.getByRole("button", { name: "Like" }).click();
  await expect(page.getByRole("button", { name: "Remove like" })).toContainText("4");

  await expect(page.getByRole("button", { name: "Edit comment" })).toHaveCount(1);
  await page.getByRole("button", { name: "Edit comment" }).click();
  await page.locator("li textarea").fill("   ");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Comment cannot be empty")).toBeVisible();
  await page.locator("li textarea").fill("Great post, edited");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Great post, edited")).toBeVisible();

  await page.getByRole("button", { name: "Show more comments" }).click();
  await expect(page.getByText("Page two comment")).toBeVisible();
  expect(api.last("GET", /\/comments$/)!.query).toEqual({ page: "2" });
  await expect(page.getByRole("button", { name: "Show more comments" })).toHaveCount(0);

  await page.getByRole("button", { name: "Delete comment" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Great post, edited")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /Comments/ })).toContainText("1");

  await page.getByRole("button", { name: "Report post" }).click();
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Tell us what is wrong")).toBeVisible();
  await page.getByLabel("Reason").fill("Spam");
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("Thanks, a moderator will review it")).toBeVisible();
  expect(api.last("POST", /^\/reports$/)!.body).toEqual({ targetType: "post", targetId: POST, reason: "Spam" });
  expect(errors).toEqual([]);
});

test("a duplicate report shows the backend message", async ({ page }) => {
  await fakeApi(page, "user", [
    { method: "GET", path: new RegExp(`^/posts/${POST}$`), reply: () => ({ body: post() }) },
    { method: "POST", path: /^\/reports$/, reply: () => ({ status: 409, body: { message: "You have already reported this content" } }) },
  ]);
  await page.goto(`/blog/${POST}`);
  await page.getByRole("button", { name: "Report post" }).click();
  await page.getByLabel("Reason").fill("Spam");
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page.getByText("You have already reported this content")).toBeVisible();
});

test("my own post: edit and delete, no report button", async ({ page }) => {
  const api = await fakeApi(page, "user", [
    { method: "GET", path: new RegExp(`^/posts/${POST}$`), reply: () => ({ body: post({ author: { id: ids.user, name: "Omar Raslan" } }) }) },
    { method: "DELETE", path: /^\/posts\//, reply: () => ({ body: { deleted: true } }) },
    { method: "GET", path: /^\/posts\/mine$/, reply: () => ({ body: page1([]) }) },
  ]);
  await page.goto(`/blog/${POST}`);
  await expect(page.getByRole("button", { name: "Report post" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Edit" })).toHaveAttribute("href", `/blog/${POST}/edit`);
  await page.getByRole("button", { name: "Delete post" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/blog\/mine$/);
  expect(api.last("DELETE", /./)!.path).toBe(`/posts/${POST}`);
});

test("draft view: banner and no likes or comments", async ({ page }) => {
  await fakeApi(page, "user", [{ method: "GET", path: new RegExp(`^/posts/${POST}$`), reply: () => ({ body: post({ status: "Draft", author: { id: ids.user, name: "Omar Raslan" } }) }) }]);
  await page.goto(`/blog/${POST}`);
  await expect(page.getByText("This is a draft. Only you can see it")).toBeVisible();
  await expect(page.getByRole("button", { name: "Like" })).toHaveCount(0);
});

test("editing someone else's post is refused in the UI", async ({ page }) => {
  await fakeApi(page, "user", [{ method: "GET", path: new RegExp(`^/posts/${POST}$`), reply: () => ({ body: post() }) }]);
  await page.goto(`/blog/${POST}/edit`);
  await expect(page.getByText("You can only edit your own posts")).toBeVisible();
});

test("admins and moderators can read but not like, comment or report", async ({ page }) => {
  await fakeApi(page, "admin", [{ method: "GET", path: new RegExp(`^/posts/${POST}$`), reply: () => ({ body: post() }) }]);
  await page.goto(`/blog/${POST}`);
  await expect(page.getByRole("button", { name: "Like" })).toBeDisabled();
  await expect(page.getByLabel("Add a comment")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Report/ })).toHaveCount(0);
});

test("tag links filter the list", async ({ page }) => {
  const api = await fakeApi(page, null, [{ method: "GET", path: /^\/posts$/, reply: () => ({ body: page1([]) }) }]);
  await page.goto("/blog?tag=egypt");
  await expect(page.getByText(/#egypt/)).toBeVisible();
  await expect.poll(() => api.last("GET", /^\/posts$/)?.query.tag).toBe("egypt");
});
