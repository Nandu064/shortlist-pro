import { useEffect, useRef, useState } from "react";
import { Button as B } from "./button";
type Question = {
  title: string;
  detail?: string;
  yes: string; // The words on the button that goes ahead.
  no?: string;
  danger?: boolean;
};
// One question at a time, in the app's own style. The browser's dialog element
// keeps the keyboard inside, and Cancel is first so Enter never deletes.
export function useAsk() {
  const [now, set] = useState<Question | null>(null),
    box = useRef<HTMLDialogElement>(null),
    done = useRef<((yes: boolean) => void) | null>(null);
  useEffect(() => {
    if (now && !box.current?.open) box.current?.showModal();
  }, [now]);
  function reply(yes: boolean) {
    const answer = done.current;
    done.current = null;
    box.current?.close();
    set(null);
    answer?.(yes);
  }
  function ask(question: Question) {
    done.current?.(false);
    return new Promise<boolean>((resolve) => {
      done.current = resolve;
      set(question);
    });
  }
  return {
    ask,
    cancel: () => reply(false),
    asking: () => !!box.current?.open,
    popup: now && (
      <dialog
        ref={box}
        role="alertdialog"
        className="ask"
        aria-labelledby="ask-title"
        aria-describedby={now.detail ? "ask-detail" : undefined}
        onCancel={(e) => {
          e.preventDefault();
          reply(false);
        }}
        onClick={(e) => e.target === box.current && reply(false)}
      >
        <div className="stack">
          <h2 id="ask-title">{now.title}</h2>
          {now.detail && <p id="ask-detail">{now.detail}</p>}
          <div className="answers">
            <B type="button" variant="outline" onClick={() => reply(false)}>
              {now.no || "Cancel"}
            </B>
            <B
              type="button"
              className={now.danger ? "sure" : ""}
              onClick={() => reply(true)}
            >
              {now.yes}
            </B>
          </div>
        </div>
      </dialog>
    ),
  };
}
