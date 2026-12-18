import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, ImagePlus, X } from "lucide-react";
import { faceSize } from "./shared";
import { avatar } from "./ui";
import "./face.css";

function canvas(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return c.getContext("2d", { alpha: true, willReadFrequently: true })!;
}

// Send pixels only; preserve the alpha mask without any file metadata.
export function faceUrl(raw: string) {
  const c = canvas(faceSize),
    rgba = atob(raw),
    image = c.createImageData(faceSize, faceSize);
  for (let i = 0; i < image.data.length; i++)
    image.data[i] = rgba.charCodeAt(i);
  c.putImageData(image, 0, 0);
  return c.canvas.toDataURL();
}

const center = { x: 0, y: 0, zoom: 1 };
type Props = {
  piece: number;
  look?: import("./shared").Look;
  face?: string;
  save: (face?: string) => void;
  disabled: boolean;
};
export function FacePicker({ piece, look, face, save, disabled }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <div className="face-tools">
      <button type="button" disabled={disabled} onClick={() => setOpen(true)}>
        <Camera size={18} />
        {face ? "Đổi ảnh mặt" : "Chụp hoặc tải ảnh mặt"}
      </button>
      {face && (
        <button type="button" disabled={disabled} onClick={() => save()}>
          Gỡ ảnh
        </button>
      )}
      {open &&
        createPortal(
          <Editor
            piece={piece}
            look={look}
            disabled={disabled}
            save={save}
            close={() => setOpen(false)}
          />,
          document.body,
        )}
    </div>
  );
}

function Editor({
  look,
  piece,
  save,
  close,
  disabled,
}: Props & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null),
    video = useRef<HTMLVideoElement>(null),
    file = useRef<HTMLInputElement>(null),
    native = useRef<HTMLInputElement>(null);
  const stream = useRef<MediaStream | null>(null),
    request = useRef(0);
  const [faces, setFaces] = useState<HTMLCanvasElement[]>([]);
  const thumbnails = useMemo(
    () => (faces.length > 1 ? faces.map((f) => f.toDataURL()) : []),
    [faces],
  );
  const [scanning, scan] = useState(false);
  const [original, setOriginal] = useState<HTMLCanvasElement>();
  const [source, setSource] = useState<HTMLCanvasElement>();
  const [frame, setFrame] = useState(center);
  const [preview, setPreview] = useState<string>();
  const [error, warn] = useState("");
  const [camera, setCamera] = useState(false),
    [ready, setReady] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  function stop() {
    request.current++;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }
  useEffect(() => {
    dialog.current!.showModal();
    return stop;
  }, []);
  function reset() {
    stop();
    scan(false);
    setFaces([]);
    setOriginal(undefined);
    setSource(undefined);
    setCamera(false);
    setReady(false);
    warn("");
    setFrame(center);
    setPreview(undefined);
  }
  async function start() {
    reset();
    if (!navigator.mediaDevices?.getUserMedia) {
      native.current!.click();
      warn("Nếu máy không mở camera, hãy dùng HTTPS hoặc chọn ảnh có sẵn.");
      return;
    }
    setCamera(true);
    const id = request.current;
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      if (request.current !== id) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = s;
      video.current!.srcObject = s;
      await video.current!.play();
      if (request.current === id) setReady(true);
    } catch {
      if (request.current !== id) return;
      reset();
      warn(
        "Không mở được camera. Kiểm tra quyền truy cập hoặc tải ảnh lên nhé.",
      );
    }
  }
  function prepare(
    image: CanvasImageSource,
    w: number,
    h: number,
    mirror = false,
  ) {
    if (!w || !h) throw Error();
    const ratio = Math.min(1, 2048 / Math.max(w, h));
    const c = canvas(1);
    c.canvas.width = Math.max(1, Math.round(w * ratio));
    c.canvas.height = Math.max(1, Math.round(h * ratio));
    if (mirror) {
      c.translate(c.canvas.width, 0);
      c.scale(-1, 1);
    }
    c.drawImage(image, 0, 0, c.canvas.width, c.canvas.height);
    reset();
    setOriginal(c.canvas);
    scan(true);
    const id = request.current;
    import("./faceLandmarks")
      .then(async ({ extractFaces }) => {
        if (request.current !== id) return;
        const found = await extractFaces(c.canvas);
        if (request.current !== id) return;
        setFaces(found);
        setSource(found[0] ?? c.canvas);
        if (!found.length)
          warn("Chưa thấy khuôn mặt. Thử ảnh rõ hơn hoặc căn tay theo khung.");
      })
      .catch(() => {
        if (request.current !== id) return;
        setSource(c.canvas);
        warn("Chưa tải được bộ nhận diện. Bạn có thể căn mặt thủ công.");
      })
      .finally(() => {
        if (request.current === id) scan(false);
      });
  }
  async function load(input: HTMLInputElement) {
    const f = input.files?.[0];
    input.value = "";
    if (!f) return;
    reset();
    if (
      f.size > 12 * 1024 * 1024 ||
      !/^image\/(png|jpeg|webp|avif|heic|heif)$/.test(f.type)
    ) {
      warn("Chọn ảnh JPG, PNG hoặc WebP tối đa 12 MB.");
      return;
    }
    const id = request.current;
    try {
      const image = await createImageBitmap(f);
      try {
        if (request.current === id) prepare(image, image.width, image.height);
      } finally {
        image.close();
      }
    } catch {
      if (request.current === id)
        warn("Không đọc được ảnh. Thử ảnh JPG hoặc PNG nhé.");
    }
  }
  function crop(sizeOut = faceSize) {
    const c = canvas(sizeOut),
      s = source!;
    const size = Math.min(s.width, s.height) / frame.zoom;
    if (!faces.length) {
      c.save();
      c.scale(sizeOut, sizeOut);
      c.clip(
        new Path2D(
          "M.06 .28 Q.06 .06 .5 .06 Q.94 .06 .94 .28 C.94 .67 .67 .97 .5 .97 C.33 .97 .06 .67 .06 .28Z",
        ),
      );
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    c.drawImage(
      s,
      (s.width - size) / 2 - frame.x * size,
      (s.height - size) / 2 - frame.y * size,
      size,
      size,
      0,
      0,
      sizeOut,
      sizeOut,
    );
    if (!faces.length) c.restore();
    return c;
  }
  function adjust(x: number, y: number, zoom: number) {
    const s = source!,
      size = Math.min(s.width, s.height) / zoom;
    const clamp = (value: number, dim: number) =>
      Math.sign(value) * Math.min(Math.abs(value), (dim / size - 1) / 2);
    if (faces.length) {
      const limit = Math.min(0.23, Math.abs(1 - zoom) / 2 + 0.08);
      const bound = (v: number) => Math.max(-limit, Math.min(limit, v));
      setFrame({ x: bound(x), y: bound(y), zoom });
      return;
    }
    setFrame({ x: clamp(x, s.width), y: clamp(y, s.height), zoom });
  }
  useEffect(() => {
    if (source) setPreview(crop(220).canvas.toDataURL());
  }, [source, frame]);
  function apply() {
    const pixels = crop().getImageData(0, 0, faceSize, faceSize).data;
    let rgba = "";
    for (let i = 0; i < pixels.length; i += 4) {
      rgba += pixels[i + 3]
        ? String.fromCharCode(
            pixels[i],
            pixels[i + 1],
            pixels[i + 2],
            pixels[i + 3],
          )
        : "\0\0\0\0";
    }
    save(btoa(rgba));
    close();
  }
  const accept =
    "image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif";
  return (
    <dialog
      ref={dialog}
      className="face-editor"
      aria-label="Ghép mặt"
      onCancel={close}
    >
      <button className="face-close" aria-label="Đóng" onClick={close}>
        <X size={20} />
      </button>
      <h2>Ghép mặt đại gia</h2>
      <input
        hidden
        type="file"
        accept={accept}
        ref={file}
        onChange={(e) => load(e.target)}
      />
      <input
        hidden
        type="file"
        capture="user"
        accept="image/*"
        ref={native}
        onChange={(e) => load(e.target)}
      />
      <div className="face-stage">
        {source && (
          <div
            className="face-crop"
            role="group"
            tabIndex={0}
            aria-label="Kéo hoặc dùng phím mũi tên để căn mặt"
            onKeyDown={(e) => {
              if (!e.key.startsWith("Arrow")) return;
              e.preventDefault();
              adjust(
                frame.x +
                  (e.key === "ArrowLeft"
                    ? -0.02
                    : e.key === "ArrowRight"
                      ? 0.02
                      : 0),
                frame.y +
                  (e.key === "ArrowUp"
                    ? -0.02
                    : e.key === "ArrowDown"
                      ? 0.02
                      : 0),
                frame.zoom,
              );
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY };
            }}
            onLostPointerCapture={() => (drag.current = null)}
            onPointerMove={(e) => {
              if (!drag.current) return;
              const w = e.currentTarget.clientWidth;
              adjust(
                frame.x + (e.clientX - drag.current.x) / w,
                frame.y + (e.clientY - drag.current.y) / w,
                frame.zoom,
              );
              drag.current = { x: e.clientX, y: e.clientY };
            }}
          >
            <img draggable={false} src={preview} alt="Vùng ảnh đã chọn" />
          </div>
        )}
        <video hidden={!camera} muted playsInline ref={video} />
        {scanning && <span role="status">Đang tìm khuôn mặt…</span>}
        {!camera && !scanning && avatar({ piece, look, face: preview })}
      </div>
      {!!faces.length && (
        <div className="face-detected">
          {faces.length === 1
            ? "Đã tách nền và căn mặt"
            : "Chọn khuôn mặt của bạn"}
          {faces.length > 1 && (
            <div>
              {faces.map((f, i) => (
                <button
                  key={i}
                  aria-label={"Mặt " + (i + 1)}
                  aria-pressed={source === f}
                  onClick={() => {
                    setSource(f);
                    setFrame(center);
                  }}
                >
                  <img src={thumbnails[i]} alt="" />
                </button>
              ))}
            </div>
          )}
          <button
            onClick={() => {
              setSource(original);
              setFaces([]);
              setFrame(center);
            }}
          >
            Căn tay
          </button>
        </div>
      )}
      {source && (
        <label>
          Kéo để căn mặt · Thu phóng
          <input
            type="range"
            min={faces.length ? 0.7 : 1}
            max={faces.length ? 1.55 : 6}
            step={0.05}
            value={frame.zoom}
            onChange={(e) => {
              const z = +e.target.value;
              adjust((frame.x * z) / frame.zoom, (frame.y * z) / frame.zoom, z);
            }}
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="face-tools">
        {camera ? (
          <button
            disabled={!ready}
            onClick={() => {
              const v = video.current!;
              prepare(v, v.videoWidth, v.videoHeight, true);
            }}
          >
            <Camera size={18} />
            Chụp ngay
          </button>
        ) : (
          <button onClick={start}>
            <Camera size={18} />
            Mở camera
          </button>
        )}
        <button
          onClick={() => {
            reset();
            file.current!.click();
          }}
        >
          <ImagePlus size={18} />
          Tải ảnh lên
        </button>
      </div>
      <small>
        Chỉ ảnh đã cắt được chia sẻ với người cùng phòng. Ảnh được giữ tạm đến
        khi bạn rời phòng.
      </small>
      {source && (
        <button disabled={disabled} onClick={apply}>
          Gắn mặt vào nhân vật
        </button>
      )}
    </dialog>
  );
}
