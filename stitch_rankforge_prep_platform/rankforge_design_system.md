---
name: "RankForge Glass"
description: "A modern indigo-and-blue glassmorphism design system with warm achievement accents, engineered for high-contrast exam preparation and learner analytics."
---

## Overview

RankForge is an exam preparation and learner progress platform built for engineering students, competitive exam aspirants, and technical instructors. The interface pairs **modern glassmorphism**—translucent frosted panels, soft backdrop blur, fine hairline borders, and gentle ambient gradient lighting—with strict typographic hierarchy and high-contrast foregrounds so dense MCQ prompts, data tables, and analytics remain effortless to read.

The brand personality is **focused, encouraging, and precise**. Visual depth comes from layered translucent surfaces floating over a cool, calm atmospheric canvas, punctuated sparingly by warm amber achievement accents for streaks, ratings, and milestones.

## Colors

The palette anchors on a deep **Indigo** primary (`#2A14B4` / `#4338CA`) and **Cobalt Blue** secondary (`#0051D5`) for navigation, active states, and interactive controls, paired with warm **Amber** (`#D97707` / `#904D00`) reserved strictly for streaks, rating badges, and achievement highlights. Surfaces use cool slate-tinted whites (`#F8F9FF`, `#FFFFFF`) and soft blue-indigo containers (`#EFF4FF`, `#E5EEFF`) with deep navy ink (`#0B1C30`) for WCAG AA+ readability across translucent glass layers.

- **Primary & Secondary:** Used for primary CTAs, active navigation pills, selected MCQ options, and progress indicators.
- **Warm Achievement Accent (`warning` / `tertiary`):** Reserved for streaks, leaderboard ranks, and solved-question milestones.
- **Semantic Status (`success`, `error`):** Strictly for answer correctness, inline form validation, published/unpublished badges, and request error states.
- **Glass Surfaces:** Translucent containers use `surface-container-lowest/80` or `surface-low/75` with `backdrop-blur-md` and `border-outline-variant/60` so underlying ambient gradients never compromise text legibility.

```yaml
colors:
  primary: "#2A14B4"
  on-primary: "#FFFFFF"
  primary-container: "#4338CA"
  on-primary-container: "#C1BEFF"
  primary-95: "#F2EFFF"
  primary-90: "#E3DFFF"
  primary-80: "#C3C0FF"
  secondary: "#0051D5"
  on-secondary: "#FFFFFF"
  secondary-container: "#316BF3"
  on-secondary-container: "#FEFCFF"
  secondary-95: "#EEF0FF"
  secondary-90: "#DBE1FF"
  tertiary: "#5C2F00"
  on-tertiary: "#FFFFFF"
  tertiary-container: "#7D4200"
  on-tertiary-container: "#FFB477"
  tertiary-60: "#D97707"
  tertiary-95: "#FFEDE3"
  error: "#BF0715"
  on-error: "#FFFFFF"
  error-container: "#FFDAD6"
  on-error-container: "#93000B"
  background: "#F8F9FF"
  on-background: "#0B1C30"
  surface: "#F8F9FF"
  surface-dim: "#CBDBF5"
  surface-bright: "#F8F9FF"
  surface-container-lowest: "#FFFFFF"
  surface-container-low: "#EFF4FF"
  surface-container: "#E5EEFF"
  surface-container-high: "#DCE9FF"
  surface-container-highest: "#D3E4FE"
  on-surface: "#0B1C30"
  surface-variant: "#E4E0F3"
  on-surface-variant: "#464554"
  outline: "#777586"
  outline-variant: "#C7C4D7"
  inverse-surface: "#213145"
  inverse-on-surface: "#EAF1FF"
  inverse-primary: "#C3C0FF"
  shadow: "#000000"
  scrim: "#000000"
  success: "#006C4A"
  on-success: "#FFFFFF"
  success-container: "#85F8C4"
  on-success-container: "#002114"
  warning: "#904D00"
  on-warning: "#FFFFFF"
  warning-container: "#FFDCC3"
  on-warning-container: "#2F1500"
```

## Typography

RankForge pairs **Afacad Flux** for crisp geometric headings, **Instrument Sans** for highly legible body copy, question prompts, and table cells, and **Spline Sans Mono** for timers, ratings, MongoDB question IDs, and API endpoint tags. All numeric metrics, percentages, rankings, and timestamps use `tabular-nums` so columns and live timers never jitter.

```yaml
typography:
  display-lg:
    fontFamily: "Afacad Flux"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Afacad Flux"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Afacad Flux"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Afacad Flux"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.15px
  headline-sm:
    fontFamily: "Afacad Flux"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Desktop layouts (`1280px`) use a persistent left glass sidebar (`248px`) paired with a fluid main workspace (`max-w-7xl`) and a 12-column responsive grid. Mobile layouts (`390px`) collapse the sidebar into a compact top header with a slide-over navigation drawer and a bottom-accessible primary navigation bar for core learner destinations. Spacing strictly follows a `4px` / `8px` modular rhythm.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 24px
```

## Elevation & Depth

RankForge uses **layered glassmorphism** rather than heavy drop shadows. Background atmospheric gradients sit behind translucent glass cards (`bg-surface-container-lowest/80 backdrop-blur-md`) framed by `1px` hairline borders (`border-outline-variant/60`) and soft indigo-tinted ambient shadows (`shadow-sm` / `shadow-lg`). Interactive focus rings use a crisp `2px` `ring-primary` offset so keyboard navigation is unmistakable on both light and translucent surfaces.

## Shapes

Cards, glass panels, and modals use generous, approachable corner radii (`16px` and `20px`), while form inputs, MCQ option rows, and table containers use `12px`, and status pills or filter chips use `full` pill radii.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Interactions are crisp, restrained, and strictly `prefers-reduced-motion` friendly. Only `transform`, `opacity`, and color properties animate; layout geometry never animates.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Clear, encouraging, and academic-practical—never gimmicky.
- **Capitalisation:** Sentence case for headings, form labels, and buttons (`Start Practice`, `Reveal answer guide`, `Save profile`).
- **Terminology:** Use "Practice" (not "Quizzes"), "Learner" (not "Student" or "User"), "Rating" (not "ELO"), and "Question Bank" for admin management.
- **State copy:** Every empty, loading, and error state names the exact condition and offers a clear recovery action (`Clear filters`, `Retry request`).
- **Numbers & IDs:** Use `tabular-nums` for all metrics, ratings, and timers; represent question IDs as realistic 24-char MongoDB ObjectId hex strings in monospace.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
