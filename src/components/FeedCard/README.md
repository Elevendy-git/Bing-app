# Additional feed cards

## Figma sources

| Component | Exact source |
| --- | --- |
| `FeedCustomizeCard` | [Customize feed — 8321:13730](https://www.figma.com/design/gOAEY622wznq5Ga6Yrc0OH/C5-Bing-App?node-id=8321-13730&m=dev) |
| `FeedTopStoriesCard` | [Top stories — 8747:9828](https://www.figma.com/design/gOAEY622wznq5Ga6Yrc0OH/C5-Bing-App?node-id=8747-9828&m=dev) |

Both components use CSS Modules and the existing feed surface, text, spacing and
radius tokens. They accept `className` so a screen can fill its content width
while the Library specimens retain their 353 px reference width.

## Customize feed

The reference card is 353 × 136 px with 16 px padding and 20 px corners. Its
copy and 93 × 32 px minimum CTA sit beside a 110 × 104 px decorative preview.
The three 52 px artwork tiles use the supplied crops and rotations: map +4°,
parrot −4°, football −7°. The dismiss control is 24 × 24 px.

`FeedCustomizeCard({ className?, onGetStarted?, onDismiss? })` owns its dismissed
state. Dismiss removes the card immediately and invokes `onDismiss` when supplied;
this local state resets when the component remounts. The host can use the callback
for persistence, but the component does not write preferences or storage.

`onGetStarted` is the CTA integration point. The current Homepage does not assign
a preference-settings destination or subsequent customization flow. Without the
callback, the CTA exposes `aria-disabled="true"` and performs no action. Supplying
the callback activates the existing button; it does not add a default navigation.

Original assets remain in [assets/customize](./assets/customize/):

| File | Original dimensions | Use |
| --- | --- | --- |
| [base.png](./assets/customize/base.png) | 80 × 80 | Base beneath each topic tile |
| [map.png](./assets/customize/map.png) | 1431 × 954 | Map topic artwork |
| [parrot.png](./assets/customize/parrot.png) | 2663 × 1997 | Parrot topic artwork |
| [football.png](./assets/customize/football.png) | 800 × 500 | Football topic artwork |

## Top stories

The reference card is 353 × 416 px, with the shared feed card's 12 px padding and
30 px corners. Its body adds 8 px top/side insets and 20 px section gaps. A
14/20 semibold header precedes three 84 px rows separated by 24 px. Each row
contains a 20 px attribution line, a 4 px gap and a fixed 60 px headline area
clamped to three 14/20 lines. The trailing image is 84 × 84 px with 8 px corners.
The 24 px pagination area uses a 16 × 6 px active marker and 6 × 6 px inactive
markers.

`FeedTopStoriesCard({ items?, onOpenArticle?, className? })` accepts the existing
`FeedCardItem` data shape. Passing real `items` creates one page per three stories,
up to fifteen stories/five pages. A final partial page keeps only its actual
stories; an explicitly empty list renders no card. No live stories are repeated
to manufacture additional pages.

Multiple live pages share `useFeedCarousel` with the normal news
`MultiCardCarousel`, as requested by the user. Pages form one transform-based
track with a 12 px gap. Mouse and touch can drag the story area in either
direction; horizontal intent takes ownership after the shared 6 px slop, while
vertical input keeps scrolling the containing feed through `touch-action: pan-y`.
Phone preview scaling is accounted for, an interrupted animation resumes from
the currently drawn position, and dragging suppresses article clicks.

Page buttons are labeled `Go to Top stories page N`. With the page viewport
focused, Left/Right moves one page and Home/End selects the first/last page.
Release, button and keyboard selection all settle with the existing
`iosMotion.carousel` spring; Reduce Motion applies the destination instantly.
The release threshold remains `min(56 logical px, 18% of viewport width)`, with
0.28 edge resistance. Horizontal trackpad/wheel bursts use the same threshold
and spring, with one page change per burst so inertia does not advance more
pages. Ctrl-wheel pinch, vertical input and direction ties remain with the
browser. A gap greater than 160 ms or a new pointer press starts a new burst;
nonpixel wheel deltas become a discrete page request. The 160 ms interval groups
input and does not set the animation duration. These shared parameters are
web-prototype tuning, not Apple system constants;
[motion guidance](../../../docs/motion.md) records the
official references and input policy. Inactive pages remain hidden from assistive
technology and inert.

Omitting `items` selects the three original Figma stories with five **passive**
visual markers. Those markers document the supplied design state; they are not
five fabricated pages. The default specimen has no article destinations.

Headlines and images become buttons only when both a valid HTTP(S) article URL
and `onOpenArticle` are supplied. Opening calls the host with `{ url, title }`;
the component adds no article-detail flow or More menu. Supplied image alt text
and focal position are retained. A null or omitted publisher logo leaves no
logo; it never substitutes Medium or another unrelated publisher mark.

Original assets remain in [assets/top-stories](./assets/top-stories/):

| File | Original dimensions | Use |
| --- | --- | --- |
| [taqueria.png](./assets/top-stories/taqueria.png) | 1536 × 2048 | AP News story image |
| [fantastic-four.png](./assets/top-stories/fantastic-four.png) | 2048 × 1365 | NBC story image |
| [luka-doncic.png](./assets/top-stories/luka-doncic.png) | 2048 × 1365 | ESPN story image |
| [ap-news.svg](./assets/top-stories/ap-news.svg) | 15.9998 × 16.0005 | AP News favicon |
| [nbc.svg](./assets/top-stories/nbc.svg) | 13 × 7.66843 | NBC peacock, centered at its intrinsic size |
| [espn.svg](./assets/top-stories/espn.svg) | 16 × 16 | ESPN favicon |

The three favicon containers are 16 × 16 px with white fill, 4 px corners and a
0.5 px outside stroke. The SVG root sizes are preserved; NBC is not stretched to
fill its square container. Photographs use centered `object-fit: cover` for the
Figma specimen, while live images can provide `imagePosition`.

## Asset and font fidelity

The PNG and SVG resources above are the original Figma exports, kept unchanged.
Cropping, placement and rotation happen in CSS; the implementation does not use
a flattened card screenshot, redraw the brand marks or reference temporary
Figma download URLs at runtime.

Figma specifies Segoe Sans Text Regular/Semibold. The project's existing
`"Segoe Sans"` web-font declarations prefer locally installed Segoe Sans, then
fall back to Segoe UI or the existing Segoe UI WOFF files. Customize's 550-weight
title reuses [segoeui-semibold.woff](./assets/video/segoeui-semibold.woff), whose
actual family is **Segoe UI Semibold**, not Segoe Sans. Font sizes, line heights,
weights and the requested `opsz: 10.5` setting are retained, but this fallback
does not guarantee identical glyph outlines or text widths to Figma's Segoe Sans.
No replacement font is presented as an exact Segoe Sans asset.
