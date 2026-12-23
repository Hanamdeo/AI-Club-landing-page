# Private Admin Page Tutorial (`/manali`)

This guide explains how to launch, sign in to, and use the local content admin console on the `admin-page` branch.

> **Important:** The admin console is designed for **local development only**. Admin API routes are enabled only when running `next dev` (`NODE_ENV === 'development'`) and bind to `127.0.0.1`. The `/manali` route is excluded from public navigation and search engine indexing.

---

## 1. Prerequisites

Install dependencies once from the repository root if you haven't already:

```bash
pnpm install
```

---

## 2. Launching the Admin Page

You can start the admin console in any of three ways:

### Option A: Windows One-Click Launcher
Double-click **`Start Admin.bat`** in the project root. Keep the terminal window open while using the admin page. It runs `pnpm admin`, waits for the server to come up, and opens `/manali` in your browser automatically.

### Option B: CLI Shortcut (Windows / macOS / Linux)
```bash
pnpm admin
```
This runs `scripts/start-admin.js`, starts `next dev --hostname 127.0.0.1`, and opens `http://127.0.0.1:<port>/manali` as soon as the server responds.

### Option C: Standard Dev Server
```bash
pnpm dev
```
Then open **[http://127.0.0.1:3000/manali](http://127.0.0.1:3000/manali)** (or `http://localhost:3000/manali`) in your browser.

---

## 3. First-Time Setup & Signing In

1. **Create your password (first visit only):**  
   You will be prompted to set an admin password of **at least 12 characters**.
2. **Local credential storage:**  
   Your password verifier and session secret are saved in `.local-admin.json` in the project root. This file is listed in `.gitignore` and stays only on your machine.
3. **Session duration:**  
   Signing in sets a local `aiclub_admin` session cookie valid for **12 hours**. You can also sign out at any time using the logout button in the console.
4. **Resetting a forgotten password:**  
   Delete `.local-admin.json` from the project root and reload `/manali` to set a new password.

---

## 4. Sections You Can Manage

The sidebar gives you access to 11 content collections mapped directly to `src/data/`:

| Section | Source File | Notes |
| :--- | :--- | :--- |
| **Events** | `src/data/events.js` | Workshops, hackathons, dates, venues, seats, registration status |
| **Projects** | `src/data/projects.js` | Shipped systems, tech stack, GitHub/demo links, benchmarks |
| **Team** | `src/data/team.js` | Members, roles, domains, bios, social links |
| **Discussions** | `src/data/discussions.js` | Reading circles, abstracts, moderators, resources |
| **Research tracks** | `src/data/research.js` | Tracks, leads, focus areas, publications, cluster allocation |
| **Compute specs** | `src/data/research.js` | Cluster hardware/compute specifications |
| **AI radar** | `src/data/aiNews.js` | Curated AI news items, impact level, tags |
| **Announcements** | `src/data/announcements.js` | Bulletins, urgency, expiry dates, action links |
| **Blog posts** | `src/data/blog.js` | Articles with built-in Markdown editor |
| **About & club info** | `src/data/clubInfo.js` | Single club profile (metadata, affiliation, pillars, contacts) |
| **Event gallery** | `src/data/gallery.js` | Gallery photos, captions, categories, linked event slugs |

> The 3D lab scene is outside this editor and is not modified from `/manali`.

---

## 5. Creating, Editing, and Deleting Content

1. **Choose a section** from the left sidebar.
2. **Select an item** from the list (or use the search box to filter) to edit it, or click the **Add / New** button to create a blank entry.
3. **Fill in the fields:**
   - **Slugs:** Leave `slug` blank on new items if you want it generated automatically from the title.
   - **Lists (e.g., tags, technologies, contributors):** Enter **one item per line**.
   - **Nested items (e.g., benchmarks, resources, references):** Use the **Add** button to append rows or the **×** button to remove one.
   - **Blog Markdown Editor:** Switch between **Write**, **Split**, and **Preview** modes to format headings (`#`), bold (`**text**`), inline code (`` `code` ``), code blocks, and bullet lists (`-`).
4. **Save:** Saving writes your changes directly into the matching `src/data/*.js` file so your local site updates immediately.
5. **Delete:** Removing an item deletes it from the corresponding `src/data/*.js` file.

---

## 6. Pushing Content Updates to GitHub

Because the admin console edits the source files in `src/data/`, publishing your changes to the repository is standard Git:

```bash
git status
git diff src/data/
git add src/data/
git commit -m "content: update site data via admin console"
git push
```
