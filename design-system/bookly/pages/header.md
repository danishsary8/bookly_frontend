# Header — page overrides

> Overrides `design-system/bookly/MASTER.md` for the storefront header only.
> Migrated to v2 "Lapis & Vermilion" on 2026-09-24. Applies to the V2 header (`src/components/shell/SiteHeader.tsx`, 2026-10-02).

## Deviations from MASTER

### 1. Header search field is `h-11`, not §6.2's `h-12`
§6.2 sets form controls at 48px. The header bar is 72px (64px mobile) and every
other control in it is a 44×44 icon button (§6.1). A 48px field next to 44px
buttons reads as misaligned, so the header's field is 44px. It keeps every other
part of the §6.2 spec: radius 4, 1px `--input`, card background, 16px text, and a
2px `--ring` focus ring at offset 2.

This applies **only** to the field inside the header bar. The field in the mobile
panel and every field elsewhere stays at `h-12`.

### 2. No elevation on scroll
The brief asked for "whatever elevation/shadow rule MASTER specifies for a raised
surface". MASTER does not treat a scrolled sticky header as raised: §1 says a
shadow appears "only on hover and overlays", and §8 lists "shadows at rest" as an
anti-pattern. The header therefore keeps its 1px `--border` bottom hairline at all
scroll positions and never gains `--shadow-lift`.

If a scroll shadow is wanted later, it is a deliberate deviation and belongs here.

### 3. Sign In is `primary`, not `cta`
Pre-migration the Sign In button used a vermilion-adjacent gradient wrapped in
GlareHover. §1 allows one vermilion fill per view and reserves it for "the single
primary purchase or discovery action" — on Home that is the hero's Browse button.
A persistent header CTA would put a second vermilion on every page, so Sign In
uses the lapis `primary` variant and GlareHover is dropped from this component.

### 4. Search suggestions are grouped (2026-12-17), not §6.20's "up to 6 books"

The live search reads `GET /search/suggest` and lists, in one ↑/↓ order:
"Did you mean …?" (only when nothing matched; opens `/search?q=`), **Books** (up to 5),
**Authors** (name + book count → `/authors/{id}`), **Categories** (→ `/categories/{slug}`),
**Series** (→ `/series/{id}`), then "See all results". Each group is a `role="group"`
labelled by its small uppercase heading (12px, 600, 0.12em tracking, muted), so
screen readers announce the group with the option. Non-book rows use a 32×32
`surface-2` icon tile in place of the cover. The empty, focused box shows Recent
searches, then **Trending searches** and **Popular categories** as the same pill
chips. If the API has no `/search/suggest` (older deploy), the field falls back to
§6.20's 6 books from `GET /books` with no visible error.

### 5. Search by photo (2026-12-22)

A lens button (`ScanSearch`, 20px, lapis) closes the search field on the right, in the header, the mobile menu and on
`/search`: 44px wide, a 1px `--border` line on its left, `--lapis-tint` on hover and while open. The "/" hint and the clear
button sit left of it. It is not shown when the website was built without the cover file.
- **Opens**: under 768px a bottom sheet, above that a 416px popover under the field. Touch screens get "Take a photo"
  (primary) and "Choose a photo"; with a mouse, a dashed drop area that also takes a pasted photo.
- **`/search/photo`**: the photo with a frame (white 4px corners, 44px targets, arrow keys move them; outside is dimmed with
  `--scrim`). On phones the photo is at most 224px high with its buttons beside it, so the answer shows without scrolling.
- **While searching** a light line passes over the photo; with reduced motion the photo is only lighter.
- **Wording**: "Is this your book?" only for one strong match, "This may be your book" for one weaker match, "Which one is
  your book?" for several, "These look similar" for suggestions. When no cover matches but a title was read in the photo: "Same title, different cover?" with up to 4 books, in place of similar covers; never "your book". "This photo is too dark" or "This photo is blurred" replaces "We couldn't find
  this cover" when that is the reason, with what to do about it. A quiet Telegram link follows the title search. The one vermilion button is Add to cart on a single match.

## Notes, not deviations

- **Mobile nav is still the inline expanding panel**, not the right-side drawer
  that §6.10 specifies (`role="dialog"`, `aria-modal`, focus trap, Esc to close,
  scrim). This was a scoping decision, not a design one. **§6.10 is unmet here**
  and should be closed in the mobile pass.
- The cart badge is hidden whenever `cartCount` is 0, which includes every
  logged-out visitor — the cart requires a customer token, so a logged-out user
  has no cart to count. Expected, but it is why the badge can look "missing".
- `ClientLayout.tsx` still paints v1 orange/teal radial gradients behind the
  header (`rgba(251,146,60)`, `rgba(20,184,166)`). Those violate §8 and sit
  directly behind this component. Not fixed here — it is a layout-level change.
