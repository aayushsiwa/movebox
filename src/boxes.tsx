import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { TextMorph } from "torph/react";
import QRCode from "qrcode";
import QrScanner from "qr-scanner";
import {
  db,
  check,
  upload,
  useSave,
  useRefresh,
  Img,
  Pick,
  UNNAMED,
} from "./data";
import type { Props } from "./home";
import { toast } from "sonner";
import { motion } from "motion/react";
import { Back, Fab } from "./art";

const NEXT = ["packing", "sealed", "moved", "unpacked"];
export function NewBox({ data }: Props) {
  const { busy, error, run } = useSave(),
    refresh = useRefresh(),
    go = useNavigate();
  const files = useRef<Record<string, File>>({}),
    created = useRef("");
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(async () => {
      const hid = data.household.id;
      if (!created.current)
        created.current = check(
          await db
            .from("boxes")
            .insert({
              household_id: hid,
              name: f.get("name"),
              destination_room: f.get("room"),
              notes: f.get("notes"),
              is_fragile: f.has("fragile"),
              open_first: f.has("open_first"),
            })
            .select("id")
            .single(),
        )!.id;
      for (const [kind, file] of Object.entries(files.current)) {
        await upload(hid, file, kind, { box_id: created.current });
        delete files.current[kind];
      }
      await refresh();
      toast.success("Box saved");
      go(`/box/${created.current}`, { replace: true });
    });
  };
  return (
    <main>
      <Back />
      <h1>New box</h1>
      <Pick label="Photo of box" onFile={(f) => (files.current.outside = f)} />
      <Pick
        label="Photo of contents"
        onFile={(f) => (files.current.contents = f)}
      />
      <form className="bottom" onSubmit={save}>
        <input name="name" placeholder="Name, such as Bedroom linen" required />
        <input name="room" placeholder="Destination room" />
        <textarea name="notes" placeholder="Notes" />
        <label>
          <input type="checkbox" name="fragile" style={{ width: "auto" }} />{" "}
          Fragile
        </label>
        <label>
          <input type="checkbox" name="open_first" style={{ width: "auto" }} />{" "}
          Open first
        </label>
        {error && <p className="err">{error}</p>}
        <button className="btn" disabled={busy}>
          <TextMorph>{busy ? "Saving" : "Save box"}</TextMorph>
        </button>
      </form>
    </main>
  );
}
export function BoxPage({ data, uid }: Props) {
  const { id } = useParams(),
    refresh = useRefresh(),
    { busy, error, run } = useSave();
  const box = data.boxes.find((b) => b.id === id);
  if (!box && id !== "loose")
    return (
      <main>
        This box isn’t in your family’s list. <Link to="/">Go home</Link>
      </main>
    );
  const items = data.items.filter((i) => i.box_id === (box?.id ?? null));
  const move = async (item: string, to: string | null) => {
    check(await db.from("items").update({ box_id: to }).eq("id", item));
    await refresh();
  };
  return (
    <main>
      <Back />
      {box ? (
        <header className="boxlabel">
          <h1>Box {String(box.number).padStart(2, "0")}</h1>
          {box.name}
          {box.destination_room && `, to ${box.destination_room}`}
          {box.is_fragile && ". Fragile"}
          {box.open_first && ". Open first"}
          {box.notes && <small>{box.notes}</small>}
        </header>
      ) : (
        <h1>Not in a box</h1>
      )}
      {box && (
        <>
          <div className="steps">
            {NEXT.map((st, i) => (
              <button
                key={st}
                disabled={busy}
                aria-pressed={box.status === st}
                onClick={() =>
                  run(async () => {
                    check(
                      await db
                        .from("boxes")
                        .update({ status: st })
                        .eq("id", box.id),
                    );
                    await refresh();
                    toast.success(`Box marked ${st}`);
                  })
                }
              >
                <span>
                  {i <= NEXT.indexOf(box.status) && (
                    <motion.i initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} />
                  )}
                </span>
                {st}
              </button>
            ))}
          </div>
          <div className="two">
            {["outside", "contents"].map((kind) => {
              const old = box.photos.filter((p) => p.kind === kind);
              const label = kind === "outside" ? "box" : "contents";
              return (
                <label key={kind} style={{ flex: 1, textAlign: "center" }}>
                  {old.length ? (
                    <Img
                      path={old[old.length - 1].path}
                      className="pick wide"
                    />
                  ) : (
                    <span className="pick">No photo</span>
                  )}
                  <small>
                    {old.length ? "Replace" : "Add"} {label} photo
                  </small>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    hidden
                    disabled={busy}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file)
                        run(async () => {
                          await upload(data.household.id, file, kind, {
                            box_id: box.id,
                          });
                          if (old.length) {
                            check(
                              await db.storage
                                .from("photos")
                                .remove(old.map((p) => p.path)),
                            );
                            check(
                              await db
                                .from("photos")
                                .delete()
                                .in(
                                  "path",
                                  old.map((p) => p.path),
                                ),
                            );
                          }
                          await refresh();
                        });
                    }}
                  />
                </label>
              );
            })}
          </div>
          {busy && <small>Saving…</small>}
        </>
      )}
      {box && (
        <Link className="btn soft" to={`/edit/box/${box.id}`}>
          Edit box
        </Link>
      )}
      <h2>Contents ({items.length})</h2>
      {box && data.items.some((i) => !i.box_id) && (
        <select
          aria-label="Attach a saved item"
          value=""
          disabled={busy}
          onChange={(e) => {
            const item = e.target.value;
            run(() => move(item, box.id));
          }}
        >
          <option value="" disabled>
            Attach a saved item
          </option>
          {data.items
            .filter((i) => !i.box_id)
            .map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
        </select>
      )}
      {error && <p className="err">{error}</p>}
      {items.map((i) => (
        <div className="row" key={i.id}>
          <Img path={i.photos[0]?.path} />
          <div>
            <b>{i.name}</b>{" "}
            {i.is_fragile && <span className="tag danger">fragile</span>}
            <small>
              Qty {i.quantity}, added by{" "}
              {i.created_by === uid
                ? "you"
                : data.members.find((m) => m.user_id === i.created_by)
                    ?.display_name}
              {i.notes && `. ${i.notes}`}
            </small>
          </div>
          <select
            className="tag"
            style={{ width: 90 }}
            aria-label={`Move ${i.name}`}
            value={i.box_id ?? ""}
            disabled={busy}
            onChange={(e) => {
              const to = e.target.value || null;
              run(() => move(i.id, to));
            }}
          >
            <option value="">No box</option>
            {data.boxes.map((b) => (
              <option key={b.id} value={b.id}>
                Box {b.number}
              </option>
            ))}
          </select>
          <Link className="tag" to={`/edit/item/${i.id}`}>
            Edit
          </Link>
        </div>
      ))}
      <div className="bottom">
        {box && (
          <Link className="btn soft" to={`/label/${box.id}`}>
            Show QR label
          </Link>
        )}
      </div>
      <Fab box={id} />
    </main>
  );
}
export function AddItem({ data }: Props) {
  const { id } = useParams(),
    go = useNavigate(),
    refresh = useRefresh(),
    { busy, error, run } = useSave();
  const file = useRef<File | null>(null),
    created = useRef(""),
    [n, setN] = useState(0);
  const capture = (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (files.length)
      run(async () => {
        const hid = data.household.id;
        for (const photo of files) {
          const item = check(
            await db
              .from("items")
              .insert({ household_id: hid, box_id: id === "loose" ? null : id })
              .select("id")
              .single(),
          )!;
          try {
            await upload(hid, photo, "item", { item_id: item.id });
          } catch (e) {
            await db.from("items").delete().eq("id", item.id);
            throw e;
          }
          setN((c) => c + 1);
        }
        await refresh();
        toast.success("Saved. Name them later from Items");
      });
  };
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget,
      f = new FormData(form);
    const more =
      (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
      "more";
    run(async () => {
      const hid = data.household.id;
      const row = {
        box_id: f.get("box") || null,
        name: String(f.get("name")).trim() || UNNAMED,
        is_fragile: f.has("fragile"),
        quantity: Number(f.get("qty")),
        notes: f.get("notes"),
      };
      if (created.current)
        check(await db.from("items").update(row).eq("id", created.current));
      else
        created.current = check(
          await db
            .from("items")
            .insert({ household_id: hid, ...row })
            .select("id")
            .single(),
        )!.id;
      if (file.current)
        await upload(hid, file.current, "item", { item_id: created.current });
      file.current = null;
      created.current = "";
      await refresh();
      toast.success("Item saved");
      if (more) {
        form.reset();
        setN((c) => c + 1);
      } else go(`/box/${id}`, { replace: true });
    });
  };
  return (
    <main>
      <Back to={`/box/${id}`} />
      <h1>Add item</h1>
      {n > 0 && <TextMorph>{`${n} saved`}</TextMorph>}
      <div className="two">
        {[
          ["Snap and save", false],
          ["Add from gallery", true],
        ].map(([label, many]) => (
          <label className="btn soft" key={String(label)}>
            {label}
            <input
              type="file"
              accept="image/*"
              hidden
              multiple={!!many}
              capture={many ? undefined : "environment"}
              disabled={busy}
              onChange={(e) => {
                capture(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        ))}
      </div>
      <small>
        {busy ? "Saving…" : "Each photo becomes an item. Or fill in one below."}
      </small>
      <Pick
        key={n}
        label="Take item photo"
        onFile={(f) => (file.current = f)}
      />
      <form className="bottom" onSubmit={save}>
        <input name="name" placeholder="Item name (optional)" />
        <input
          name="qty"
          type="number"
          min="1"
          defaultValue="1"
          required
          aria-label="Quantity"
        />
        <select
          name="box"
          defaultValue={id === "loose" ? "" : id}
          aria-label="Box"
        >
          <option value="">No box yet</option>
          {data.boxes.map((b) => (
            <option key={b.id} value={b.id}>
              Box {b.number}: {b.name}
            </option>
          ))}
        </select>
        <textarea name="notes" placeholder="Notes" />
        <label>
          <input type="checkbox" name="fragile" style={{ width: "auto" }} />{" "}
          Fragile
        </label>
        {error && <p className="err">{error}</p>}
        <button className="btn soft" value="more" disabled={busy}>
          Save and add another
        </button>
        <button className="btn" disabled={busy}>
          <TextMorph>{busy ? "Saving" : "Save item"}</TextMorph>
        </button>
      </form>
    </main>
  );
}
export function Label({ data }: Props) {
  const box = data.boxes.find((b) => b.id === useParams().id),
    [src, setSrc] = useState("");
  useEffect(() => {
    if (box)
      QRCode.toDataURL(`${location.origin}/box/${box.id}`, {
        width: 600,
        margin: 2,
      }).then(setSrc);
  }, [box?.id]);
  if (!box)
    return (
      <main>
        <Link to="/">Box not found. Go home</Link>
      </main>
    );
  return (
    <main>
      <Link className="noprint" to={`/box/${box.id}`}>
        Back
      </Link>
      <div className="label">
        <img src={src} alt="QR code" />
        <b>BOX {box.number}</b>
        {box.name}
        {box.destination_room && ` to ${box.destination_room}`}
        {box.is_fragile && <h2>FRAGILE</h2>}
      </div>
      <div className="bottom noprint">
        <a className="btn soft" href={src} download={`box-${box.number}.png`}>
          Save QR image
        </a>
        <button className="btn" onClick={() => print()}>
          Print label
        </button>
      </div>
    </main>
  );
}
export function Scan({ data }: Props) {
  const video = useRef<HTMLVideoElement>(null),
    go = useNavigate(),
    [msg, setMsg] = useState("Point the camera at the QR label");
  useEffect(() => {
    const s = new QrScanner(
      video.current!,
      (r) => {
        const id = r.data.split("/box/")[1];
        if (data.boxes.some((b) => b.id === id)) {
          s.stop();
          go(`/box/${id}`, { replace: true });
        } else setMsg("That code isn’t one of your boxes");
      },
      { returnDetailedScanResult: true, highlightScanRegion: true },
    );
    s.start().catch(() =>
      setMsg(
        "Camera unavailable. Allow camera access, or enter the box number.",
      ),
    );
    return () => s.destroy();
  }, []);
  return (
    <main>
      <Back />
      <h1>Scan a box</h1>
      <small>{msg}</small>
      <video ref={video} muted playsInline />
      <input
        className="bottom"
        inputMode="numeric"
        placeholder="Or enter box number and press Go"
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          const b = data.boxes.find(
            (b) => b.number === Number(e.currentTarget.value),
          );
          if (b) go(`/box/${b.id}`);
          else setMsg("No box with that number");
        }}
      />
    </main>
  );
}
