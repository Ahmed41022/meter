import { useId, useState } from "react";

/**
 * A label with what it means behind a "?".
 *
 * The settings had grown a paragraph under nearly every box, and a panel of
 * grey paragraphs hides the boxes it explains. The text is still one click
 * away, under the label it belongs to, and it stays as long as it is wanted.
 * Warnings are not help, and are never put behind one of these.
 *
 * `head` draws the label as a section heading, with `aside` at its other end;
 * otherwise it is a field's label, and goes inside the field. `name` is what
 * the button is called where the label is not plain words.
 */
export default function HelpLabel({ label, children, head = false, aside = null, style, name }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const called = name ?? (typeof label === "string" ? label : "this");
  const button = (
    <button type="button" className="help-q" aria-expanded={open} aria-controls={open ? id : undefined}
            aria-label={`About ${called}`} title={open ? "Hide the explanation" : "What is this?"}
            // Inside a field's label a click would also land on its box.
            // The "?" is drawn by the style sheet, so a label's words stay
            // its words wherever they are read.
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen((v) => !v); }} />
  );
  const text = open && <span id={id} className="hint help-text" role="note">{children}</span>;
  if (head) {
    return (
      <>
        <div className="sec-head" style={style}>
          <span className="eyebrow">{label}{button}</span>
          {aside}
        </div>
        {text}
      </>
    );
  }
  return (
    <>
      <span className="eyebrow" style={style}>{label}{button}</span>
      {text}
    </>
  );
}
