Starts an action. One `btn--primary` per screen, dialogs included.
- `btn--primary` for the next step, `btn--secondary` for the alternative, `btn--quiet` for minor choices, `btn--danger` only inside a confirming dialog.
- Label with a verb and a thing: "Message supplier", not "Submit".
- Loading: set `aria-busy="true"`, put `.spinner` before the label, keep the label and the width, ignore clicks.
- Below 768px, stacked buttons use `btn--block`, primary first.
