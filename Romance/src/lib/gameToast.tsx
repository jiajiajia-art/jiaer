/* In-game compact toast: short notice + icon (avoid wide funloom card). */
import toast from "react-hot-toast";
import { IconCheck, IconStar } from "./icons";

type GameToastKind = "fav" | "ok" | "off";

const KIND_CLS: Record<GameToastKind, string> = {
  fav: "is-fav",
  ok: "is-ok",
  off: "is-off",
};

export function gameToast(message: string, kind: GameToastKind = "ok") {
  return toast.custom(
    (t) => (
      <div
        role="status"
        className={`romance-game-toast ${KIND_CLS[kind]} ${t.visible ? "is-in" : "is-out"}`}
      >
        <span className="romance-game-toast-icon" aria-hidden>
          {kind === "fav" ? <IconStar size={13} /> : <IconCheck size={13} />}
        </span>
        <span className="romance-game-toast-text">{message}</span>
      </div>
    ),
    { duration: 2200, id: "romance-game-toast" },
  );
}
