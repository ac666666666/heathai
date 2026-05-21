# Component Tokens

## Buttons
- **Primary:** `bg-primary text-white hover:bg-cyan-700` rounded-lg, min-h 44px
- **Secondary:** `bg-muted text-foreground hover:bg-slate-200` rounded-lg
- **Accent/CTA:** `bg-accent text-white hover:bg-emerald-700` rounded-lg
- **Disabled:** `opacity-50 cursor-not-allowed`
- **Transition:** `duration-200`

## Cards
- **Surface:** `bg-card text-card-foreground border border-border rounded-xl`
- **Shadow:** shadow-md (hover: shadow-lg)
- **Padding:** p-5 (mobile), p-6 (desktop)
- **Transition:** `duration-200 ease-standard`

## Forms / Inputs
- **Input:** `border border-border rounded-lg px-4 py-3` min-h 44px
- **Focus:** `ring-[3px] ring-ring/30 border-primary outline-none`
- **Label:** `text-sm font-medium text-foreground mb-1.5`
- **Error:** `border-destructive text-destructive`

## Navigation
- **Active Tab:** `bg-primary text-white rounded-lg`
- **Inactive Tab:** `text-muted-foreground hover:bg-muted rounded-lg`
- **Header:** `bg-card border-b border-border`

## Progress Steps
- **Done:** `text-accent` with checkmark
- **Active:** `text-primary font-medium` with subtle pulse
- **Pending:** `text-muted-foreground`

## Chat Bubbles
- **User:** `bg-primary text-on-primary rounded-2xl rounded-br-md`
- **Assistant:** `bg-muted text-foreground rounded-2xl rounded-bl-md`

## Risk Badges
- **Low:** `bg-emerald-50 text-emerald-700 border border-emerald-200`
- **Medium:** `bg-amber-50 text-amber-700 border border-amber-200`
- **High:** `bg-red-50 text-red-700 border border-red-200`

## Typography Scale
- Page title: `text-2xl font-bold` (Figtree)
- Section title: `text-lg font-semibold` (Figtree)
- Body: `text-base` (Noto Sans)
- Caption: `text-sm text-muted-foreground`
- Small: `text-xs text-muted-foreground`
