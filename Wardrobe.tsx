import {
  Component,
  lazy,
  Suspense,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  Check,
  RotateCcw,
  X,
  Shirt,
  Dices,
  House,
  Sparkles,
  MoveHorizontal,
  Mars,
  Venus,
  Map,
  Rocket,
} from "lucide-react";
import { VehicleIcon } from "./VehicleIcon";
import { avatar, names, diceStyles, colors } from "./ui";
import {
  defaultLook,
  shipNames,
  type Reply,
  type Appearance,
  type Player,
} from "./shared";
import "./closet.css";

const Fitting = lazy(() => import("./Fitting"));
const categories = [
  ["piece", "Skin", Sparkles, names],
  [
    "outfit",
    "Trang phục",
    Shirt,
    [
      "Cơ bản",
      "Hoàng gia",
      "Thiên sứ",
      "Pha lê",
      "Thần rừng",
      "Mặt trời",
      "Tia chớp",
      "Cánh bướm",
    ],
  ],
  ["ship", "Phi thuyền", Rocket, shipNames],
  [
    "dice",
    "Xúc xắc",
    Dices,
    [
      "Sứ",
      "Hồng ngọc",
      "Lam băng",
      "Hắc kim",
      "Ngọc bích",
      "Mật ong",
      "Tinh vân",
      "Đào hồng",
    ],
  ],
  [
    "house",
    "Nhà",
    House,
    ["Theo map", "Đà Lạt", "Hội An", "Vũ trụ", "Đảo Rồng"],
  ],
] as const;
type Tab = (typeof categories)[number][0];
export class PreviewGuard extends Component<{
  children: ReactNode;
  fallback: () => void;
}> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.fallback();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function Wardrobe({
  outfits,
  p,
  world,
  disabled,
  save,
}: {
  outfits?: Reply["outfits"];
  p: Pick<Player, "piece" | "look" | "face" | "color">;
  world: string;
  disabled: boolean;
  save: (choice: Appearance, finish: (error?: string) => void) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const yaw = useRef(0);
  const lastX = useRef(0);
  const [open, show] = useState(false);
  const [tab, select] = useState<Tab>("piece");
  const drafts = useRef({ ...outfits });
  const [piece, skin] = useState(p.piece);
  const [look, set] = useState(defaultLook);
  const [ready, loaded] = useState(false);
  const [renders, setRenders] = useState<Record<string, string>>({});
  const [flat, fallback] = useState(false);
  const [error, report] = useState("");
  const labels = categories.find((c) => c[0] === tab)![3];
  const value = tab === "piece" ? piece : (look[tab] ?? 0);
  // Match the draft restored by pick(), including a skin's saved clothes.
  type Option = number | "male" | "female";
  function variant(i: Option): Appearance {
    if (typeof i === "string") return { piece, look: { ...look, gender: i } };
    if (tab === "piece")
      return {
        piece: i,
        look: i === piece ? look : (drafts.current[i] ?? look),
      };
    return { piece, look: { ...look, [tab]: i } };
  }
  const options: Option[] = ["male", "female", ...labels.map((_, i) => i)];
  const shots = options.map((i) => {
    const choice = variant(i);
    const kind = typeof i === "string" ? "piece" : tab;
    const { piece: skin, look: style } = choice;
    const key =
      kind === "dice"
        ? "die" + style.dice
        : kind === "house"
          ? "house" + style.house
          : [
              skin,
              style.gender,
              style.outfit,
              kind === "ship" ? (style.ship ?? 0) : "",
            ].join("/");
    return { ...choice, key, kind };
  });
  function render(i: Option) {
    const src = renders[shots[options.indexOf(i)].key];
    return !flat && src ? (
      <img className="rack-model" alt="" src={src} />
    ) : null;
  }
  const sample = (i: number) => {
    if (tab === "ship") return <VehicleIcon ship={i} />;
    if (tab === "dice")
      return (
        <i
          className="sample-die"
          style={{ background: diceStyles[i][0], color: diceStyles[i][1] }}
        >
          ⚄
        </i>
      );
    if (tab === "house")
      return i ? (
        <span className={"house-sample fig-" + (i - 1)} />
      ) : (
        <Map aria-hidden />
      );
    return avatar({
      piece: tab === "piece" ? i : piece,
      look: tab === "piece" ? look : { ...look, outfit: i },
    });
  };
  const pick = (i: number) => {
    if (tab === "piece") {
      drafts.current[piece] = look;
      skin(i);
      set(drafts.current[i] ?? look);
    } else set({ ...look, [tab]: i });
  };
  return (
    <>
      <button
        className="open-closet"
        type="button"
        disabled={disabled}
        onClick={() => {
          drafts.current = { ...outfits };
          skin(p.piece);
          set(
            !p.look || p.look.gender === "default"
              ? {
                  ...(p.look ?? defaultLook),
                  gender:
                    p.look && (p.piece === 0 || p.piece === 3)
                      ? "female"
                      : "male",
                }
              : p.look,
          );
          yaw.current = 0;
          select("piece");
          report("");
          loaded(false);
          setRenders({});
          fallback(
            localStorage.viewMode === "2d" || !window.WebGL2RenderingContext,
          );
          show(true);
          dialog.current?.showModal();
        }}
      >
        <Shirt size={19} aria-hidden />
        Tủ đồ
      </button>
      {createPortal(
        <dialog
          className="closet"
          ref={dialog}
          aria-label="Tủ đồ"
          onClose={() => show(false)}
        >
          {open && (
            <>
              <header>
                <Shirt size={26} aria-hidden />
                <strong>Tủ đồ</strong>
                <button
                  type="button"
                  aria-label="Đóng"
                  onClick={() => dialog.current?.close()}
                >
                  <X />
                </button>
              </header>
              <div className="closet-body">
                <div className="fitting">
                  <div className="fit-title">
                    <Sparkles size={18} />
                    {labels[value]}
                  </div>
                  <div
                    className="mirror"
                    onPointerDown={(e) => {
                      if (flat || !e.isPrimary) return;
                      lastX.current = e.clientX;
                      e.currentTarget.setPointerCapture(e.pointerId);
                    }}
                    onPointerMove={(e) => {
                      if (
                        !e.isPrimary ||
                        !e.currentTarget.hasPointerCapture(e.pointerId)
                      )
                        return;
                      yaw.current += (e.clientX - lastX.current) * 0.018;
                      lastX.current = e.clientX;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                        e.preventDefault();
                        yaw.current += e.key === "ArrowRight" ? 0.32 : -0.32;
                      }
                    }}
                    tabIndex={flat ? -1 : 0}
                    aria-label={
                      flat
                        ? "Xem trước"
                        : "Kéo hoặc dùng phím trái phải để xoay"
                    }
                  >
                    {!flat && (
                      <PreviewGuard fallback={() => fallback(true)}>
                        <Suspense fallback={null}>
                          <Fitting
                            {...{ look, piece, world, tab, yaw }}
                            color={colors[p.color]}
                            face={p.face}
                            ready={() => loaded(true)}
                            shots={shots.filter(
                              (s, i) =>
                                !renders[s.key] &&
                                shots.findIndex((x) => x.key === s.key) === i,
                            )}
                            capture={(key, url) =>
                              setRenders((old) => ({ ...old, [key]: url }))
                            }
                          />
                        </Suspense>
                      </PreviewGuard>
                    )}
                    {(flat || !ready) && (
                      <div
                        className={
                          tab === "ship"
                            ? "flat-preview flying"
                            : "flat-preview"
                        }
                      >
                        {tab === "house" || tab === "dice"
                          ? sample(value)
                          : avatar({ piece, look, face: p.face })}
                        {tab === "ship" && sample(value)}
                      </div>
                    )}
                  </div>
                  <small>
                    {flat ? (
                      "Xem trước 2D"
                    ) : (
                      <>
                        <MoveHorizontal size={17} /> Kéo để xoay
                      </>
                    )}
                  </small>
                </div>
                <div className="rack">
                  <div
                    className="gender-switch"
                    role="group"
                    aria-label="Nhân vật"
                  >
                    <button
                      aria-pressed={look.gender === "male"}
                      onClick={() => set({ ...look, gender: "male" })}
                    >
                      {render("male") ?? <Mars />}
                      Nam
                    </button>
                    <button
                      aria-pressed={look.gender === "female"}
                      onClick={() => set({ ...look, gender: "female" })}
                    >
                      {render("female") ?? <Venus />}
                      Nữ
                    </button>
                  </div>
                  <nav aria-label="Danh mục">
                    {categories.map(([key, title, Icon]) => (
                      <button
                        key={key}
                        aria-pressed={tab === key}
                        onClick={() => {
                          select(key);
                          yaw.current = 0;
                        }}
                      >
                        <Icon size={19} />
                        {title}
                      </button>
                    ))}
                  </nav>
                  <div className="skin-grid" role="group" aria-label="Chọn mẫu">
                    {labels.map((label, i) => (
                      <button
                        key={tab + i}
                        aria-label={label}
                        aria-pressed={value === i}
                        onClick={() => pick(i)}
                      >
                        {render(i) ?? sample(i)}
                        <span>{label}</span>
                        {value === i && <Check size={17} strokeWidth={4} />}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {error && <div role="alert">{error}</div>}
              <footer>
                <button
                  onClick={() => {
                    skin(0);
                    set(defaultLook);
                    yaw.current = 0;
                  }}
                >
                  <RotateCcw size={17} />
                  Mặc định
                </button>
                <button
                  disabled={disabled}
                  onClick={() =>
                    save({ piece, look }, (msg) =>
                      msg ? report(msg) : dialog.current?.close(),
                    )
                  }
                >
                  <Check size={19} strokeWidth={3} />
                  Lưu tủ đồ
                </button>
              </footer>
            </>
          )}
        </dialog>,
        document.body,
      )}
    </>
  );
}
