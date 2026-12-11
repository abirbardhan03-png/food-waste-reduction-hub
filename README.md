# FoodWaste Hub

A community food rescue web application built with vanilla HTML, CSS, JavaScript, and Supabase. Connects surplus food from households, restaurants, and bakeries with neighbors and organizations through verified pickup tracking.

## Project Structure

### Core Assets
- `style.css` — Consolidated editorial design system (`Fraunces` + `Plus Jakarta Sans`), Dark/Light theme tokens (`[data-theme="dark"]` / `[data-theme="light"]`), responsive grids, modals, and toast styling.
- `site-upgrade.js` — Shared UI module (`window.HubUI`): monochrome SVG icon set, XSS escaping (`escapeHtml`), toast notifications, accessible confirmation dialogs, theme switcher, navbar auth hydration, and Notification Bell alerts.
- `script.js` — Application logic across all pages: Supabase CRUD, client-side image compression, multi-criteria filtering, 4-step request timeline, 4-digit handover PIN verification, pickup notes, impact charts, and admin moderation.
- `supabase.js` — Supabase client initialization (`supabaseClient`).

### Pages
| Page | Purpose |
| --- | --- |
| `index.html` | Landing page with live Supabase impact counters, active surplus preview strip, and food safety guidelines |
| `find-food.html` | Multi-filter food discovery (search, category pills, dietary tags, expiry urgency, sorting), detail modal, Google Maps link, and pickup request form |
| `donate.html` | 3-section surplus food form with dietary/storage labels, future-window validation, and drag-and-drop compressed image upload |
| `requests.html` | Collection pipeline (`Pending` → `Accepted` → `Ready for Pickup` → `Collected`), 4-digit handover PIN verification, and pickup coordination notes |
| `dashboard.html` | Personal overview, contributor milestone badges, active donation management (`Extend +6h`, `Remove`), and recent requests |
| `impact.html` | Live community impact KPIs, category distribution & 6-month trend SVG charts, and clipboard summary export |
| `profile.html` | Editable profile preferences (phone, neighborhood, primary role, dietary preference) synced to Supabase Auth metadata |
| `login.html` | Split editorial sign-in page with password visibility toggle and password reset email flow |
| `register.html` | Individual account registration with link to separate NGO onboarding |
| `ngo-register.html` | Dedicated registration for NGOs, shelters, and food banks (registration ID, coordinator, service zone, capacity) |
| `ngo-portal.html` | Dedicated NGO Operations Hub with bulk/urgent/zone rescue filters, dispatch tracking, handover PINs, surplus sharing, and CSV export |
| `admin.html` | Role-gated administrator console with donations moderation, request status management, and CSV export |

## Supabase Requirements

The frontend expects the existing Supabase setup:
- **Tables**: `food_donations`, `food_requests`, `profiles` (`id`, `role`)
- **Storage Bucket**: `food-images` (public URLs enabled for uploaded food photos)
- **Auth**: Email/password authentication with `user_metadata` storing `full_name`, `phone`, `neighborhood`, `role_preference`, and `dietary_pref`
- **Auth URL Configuration** *(for email confirmation & password reset links)*: In Supabase Dashboard → **Authentication → URL Configuration**, set **Site URL** to your Live Server or deployed URL (e.g. `http://127.0.0.1:5500/login.html`) and add `http://127.0.0.1:5500/**` and `http://localhost:5500/**` under **Redirect URLs**.

## Local Development

1. Open this folder in **VS Code**.
2. Right-click `index.html` and choose **Open with Live Server**.
3. Press `Ctrl + Shift + R` in the browser after edits to bypass cached assets.

> **Security**: Never commit `.env` or `.env.local` files or place a Supabase `service_role` key in client-side code.
