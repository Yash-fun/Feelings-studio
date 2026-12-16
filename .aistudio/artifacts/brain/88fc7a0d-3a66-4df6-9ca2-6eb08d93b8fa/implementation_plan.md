# Home Choice Overlay & Mid-Session Draft Preservation

When someone taps the permanent **Home** button inside Kids Studio, a calm, picture-first overlay will offer two oversized choices—**Start Over** (begin a new feeling on Screen 1) or **Main Front Page** (return to the Feelings Studio overview)—while keeping the child's in-progress character, drawing, and current screen intact whenever they step out to the front page and come back.

## User Review & Critical Decisions

> [!IMPORTANT]
> The following decisions were confirmed during clarification and govern this plan:

- **Home Button Behavior (Confirmed)**: Tapping the top-left **Home** house button inside Kids Studio opens a calm modal with **two big visual choices**—**Start Over** or **Main Front Page**—plus a gentle tap-outside / "Keep Playing" dismissal so nothing happens by accident.
- **Mid-Session Work Preservation (Confirmed)**: Choosing **Main Front Page** preserves the child's active feeling, custom character parts, finger drawing, story selection, and current step so returning to Kids Studio resumes right where they left off. Choosing **Start Over** resets cleanly to Screen 1 for a fresh episode.

---

## 1. Overview & Core Concept

- **What It Does**: Bridges the main Feelings Studio front page and the zero-reading 6-screen Kids Studio through a clear, non-destructive Home choice modal and persistent draft state.
- **Target Audience / Persona**: Children with intellectual disabilities working alongside therapists, teachers, or parents on tablets, phones, or classroom desktops.
- **Key Value**: Gives therapists and parents an unmistakable way to return to the main front page from the familiar Home house icon, while protecting children from accidentally losing a half-built character or drawing.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Tapping Home Inside Kids Studio**:
   - From any of the 6 child screens, tapping the permanent top-left **Home** house button plays the soft tap sound, triggers the friendly Helper Buddy with a calm spoken cue (*"Start a new friend, or go to the front page?"*), and opens a centered, airy choice dialog.
2. **Choosing "Start Over"**:
   - Tapping the large **Start Over** picture card (featuring the 4-feeling / fresh-start illustration) clears the in-progress draft, returns to Screen 1 (**Pick a feeling**), and waves the Helper Buddy with *"Let's start fresh!"*.
3. **Choosing "Main Front Page"**:
   - Tapping the large **Main Front Page** picture card (featuring the studio overview / house-stage illustration) saves the child's current draft state (screen, feeling, character pieces, finger drawing, and story card) and transitions cleanly back to the main Feelings Studio front page.
4. **Resuming Mid-Session Work**:
   - When the user clicks **Open Kids Picture Studio** (from the front page hero or top navigation) while a draft is in progress, Kids Studio opens directly onto the exact screen, feeling backdrop, character assembly, and drawing they were working on—with zero lost strokes or pieces.
   - If the child is on Screen 3 (**Draw**), the drawing canvas rehydrates the saved strokes immediately so they can continue drawing or undo seamlessly.
5. **Dismissing Without Leaving**:
   - Tapping the calm backdrop or a large friendly **Keep Playing** / back control closes the dialog immediately with no error sound or disruption.

### Visual Identity & Theme

- **Aesthetic Direction**: Calm, tactile picture-book clarity that seamlessly matches the existing Kids Studio while bridging naturally to the editorial Feelings Studio front page.
- **Color Palette & Mood**: Uses the active calm feeling tint (`--background` backdrop tint) behind a crisp white elevated sheet (`#FFFFFF`) with soft `rounded-3xl` geometry, subtle hairline borders (`#E5E7EB`), cobalt primary accent (`#1D4ED8`) for the Front Page action, warm amber/sky soft card framing for Start Over, and WCAG AA contrast (`#111318` / `#525866`).
- **Typography & Hierarchy**: Preserves the existing `Bricolage Grotesque` display face and `Plus Jakarta Sans` body face. Picture illustrations remain the primary anchor on each card (`>= 120px` wide touch targets) with tiny therapist-only captions underneath.
- **Component Styling & Layout**:
  - Single-elevation centered modal card (`max-w-xl`, `p-6 sm:p-8`) with a balanced 2-column grid of large picture choice cards (`min-h-[170px]`, `min-w-[120px]`), ensuring container padding exceeds inner card spacing.
  - Strictly follows mobile touch ergonomics (all touch hitboxes `>= 48px`, mobile sticky top bar remains under 15% of viewport height, and full desktop centering without collapsing).
  - Zero pill badges, zero timers, zero warning triangles or red crosses.

### Interactive Feedback & Motion

- Routine press feedback (`active:scale-95`, smooth `150ms` opacity/scale reveal using compositor-only `transform` and `opacity` properties, respecting `prefers-reduced-motion`).
- Soft Web Audio tap pop and optional `speechSynthesis` cue gated by the Therapist mute toggle.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1: Two-Choice Home Modal vs. Direct Navigation**
  - *Chosen Approach*: Tapping the Home house button opens a calm 2-choice picture modal (**Start Over** vs. **Main Front Page**), keeping the existing discreet top-right corner icon as a one-tap shortcut for therapists.
  - *Why*: Resolves the conflict between a child wanting to start a new character inside Kids Studio and an adult wanting to return to the main front page—without risking accidental loss of work.
  - *Alternatives Considered*: Immediate jump to the front page (risks pulling children into text-heavy overview screens on a single stray tap) or double-tap Home (harder to discover without reading instructions).

- **Decision 2: Lift & Persist Kids Studio Draft State**
  - *Chosen Approach*: Store the active Kids Studio draft (`screen`, `feeling`, `hasPickedFeeling`, `parts`, `activeCategory`, `drawingDataUrl`, `story`) at the top-level app state (backed by `localStorage` so even a page refresh preserves work until saved or explicitly reset).
  - *Why*: Unmounting the Kids Studio view when navigating to the main front page would otherwise discard local React state; lifting and persisting the draft guarantees instant, lossless resumption including any finger drawing on the canvas.
  - *Alternatives Considered*: Keeping Kids Studio mounted and hidden via CSS (wastes canvas/animation resources and complicates focus/accessibility management).

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                             Root App Shell                              │
│  • Manages activeView (Front Page | Kids Studio | Camera | Gallery |    │
│    Therapist)                                                           │
│  • Holds & persists KidStudioDraft (screen, feeling, parts, drawing,    │
│    story) in state + localStorage                                       │
└───────────────────┬──────────────────────────────────┬──────────────────┘
                    │                                  │
                    ▼                                  ▼
     ┌──────────────────────────────┐   ┌────────────────────────────────┐
     │     Main Front Page View     │   │      Kids Picture Studio       │
     │  • Top Navigation Bar        │   │  • Permanent Top-Left Home &   │
     │  • Hero CTA: Open Kids       │   │    Back Picture Buttons        │
     │    Picture Studio (resumes   │   │  • 6 Calm Child Screens        │
     │    saved draft if active)    │   │  • Drawing Canvas rehydrates   │
     │  • Camera, Gallery &         │   │    initial drawingDataUrl      │
     │    Therapist views           │   │                                │
     └──────────────────────────────┘   └───────────────┬────────────────┘
                                                        │
                                        Tapping Home    ▼
                                        ┌───────────────────────────────┐
                                        │     Home Choice Overlay       │
                                        │  ┌─────────────┐ ┌──────────┐ │
                                        │  │ Start Over  │ │  Front   │ │
                                        │  │ (Reset to   │ │  Page    │ │
                                        │  │  Screen 1)  │ │ (Keep    │ │
                                        │  └─────────────┘ │  Draft)  │ │
                                        │                  └──────────┘ │
                                        │     [ Keep Playing / Close ]  │
                                        └───────────────────────────────┘
```

### Data Model & State

- **`KidStudioDraft`**: Captures the child's current in-progress session:
  - `screen`: Active step among the 6 child screens (`feeling`, `builder`, `draw`, `story`, `animate`, `gallery`).
  - `feeling` & `hasPickedFeeling`: Selected calm mood and whether a face has been tapped.
  - `parts` & `activeCategory`: Current snapped character pieces (`body`, `eyes`, `mouth`, `arms`, `hat`) and open piece tray category.
  - `drawingDataUrl`: Serialized PNG snapshot of the optional finger drawing so the canvas restores identically after returning from the front page.
  - `story`: Selected "What happens?" picture card.
- **Draft Storage**: Saved locally in the browser alongside episodes and therapist metrics—100% offline, never uploaded. Saving a completed Gold Star episode clears the active draft so the next new episode starts fresh.

### Interactive Component & State Mapping

- **Home House Button (`PictureStudioApp`)**: Instead of immediately resetting to Screen 1, opens `showHomeChoice = true`, triggers a gentle tap sound + Helper Buddy spoken prompt, and pauses canvas animation while the modal is open.
- **Home Choice Overlay (`PictureStudioApp`)**:
  - **Start Over Card**: Resets `KidStudioDraft` to defaults (`screen: 'feeling'`, fresh character parts, cleared drawing), closes modal, plays gentle chime/voice feedback.
  - **Main Front Page Card**: Closes modal and calls `onExitToFrontPage()` without clearing `KidStudioDraft`, switching `activeView` to `'landing'`.
  - **Keep Playing Button / Backdrop / Escape Key**: Closes the modal and resumes the exact current screen undisturbed.
- **Drawing Canvas Rehydration (`KidDrawCanvas`)**: Accepts the current `drawingDataUrl` on mount and paints it onto the canvas context as the base stroke state so returning to Screen 3 displays prior artwork cleanly and supports further drawing, undo, and clear.
- **Front Page Resume Cue (`LandingView` / `App`)**: Clicking **Open Kids Picture Studio** restores the saved `KidStudioDraft` automatically; when a finished episode is saved via the Gold Star button, the draft resets cleanly for the next story.
