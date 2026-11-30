# Kuldeep Malviya — Portfolio & Admin CMS

A clean, modern, responsive portfolio website and private Admin CMS.

---

## 1. How to View Website (Without Node / Zero Dependencies)

No installations or server commands are needed to view and browse the portfolio:
- **Option 1:** Double-click `open_website.bat`
- **Option 2:** Open `index.html` directly in any web browser.

Everything works 100% offline and standalone:
- Projects, case studies, services, about, client reviews, and contact.

---

## 2. How to Open the Admin Panel (CMS)

To edit portfolio projects, services, site content, reviews, and SEO:
1. Double-click `start_admin.bat` (or `start_preview.bat`).
2. It starts the zero-dependency Node server and opens:
   - **Admin Dashboard:** `http://localhost:3000/admin`
   - **Website:** `http://localhost:3000`

> **Note:** The server uses Node's built-in standard modules — **no `node_modules` folder or `npm install` is required** for local JSON database mode!

---

## Project Structure

- `index.html` — Portfolio homepage
- `project.html` — Interactive Case study detail page
- `services.html` — All services overview
- `service.html` — Individual service detail page
- `reviews.html` — Client reviews & feedback
- `contact.html` — Contact page
- `admin.html` — Private Admin CMS dashboard
- `admin-login.html` — Secure Admin sign-in (Password + TOTP 2FA)
- `server.js` — Zero-dependency Node.js HTTP server
- `server/` — Authentication, API endpoints, and database handlers
- `data/db.json` — Database store
- `assets/` — CSS, JavaScript, project artwork, portraits, resume, and data
