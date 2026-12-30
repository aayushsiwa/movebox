import { useRef, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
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
import { Back } from "./art";
import type { Props } from "./home";

const removeFiles = async (paths: string[]) => {
  if (paths.length) check(await db.storage.from("photos").remove(paths));
};

export function EditBox({ data }: Props) {
  const box = data.boxes.find((b) => b.id === useParams().id),
    go = useNavigate(),
    refresh = useRefresh(),
    { busy, error, run } = useSave();
  if (!box)
    return (
      <main>
        <Back />
        Box not found.
      </main>
    );
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(async () => {
      check(
        await db
          .from("boxes")
          .update({
            name: f.get("name"),
            destination_room: f.get("room"),
            notes: f.get("notes"),
            is_fragile: f.has("fragile"),
            open_first: f.has("open_first"),
          })
          .eq("id", box.id),
      );
      await refresh();
      toast.success("Box updated");
      go(`/box/${box.id}`, { replace: true });
    });
  };
  const remove = () =>
    confirm(
      `Delete box ${box.number}? Its items move to Not in a box. Throw away its printed label.`,
    ) &&
    run(async () => {
      check(
        await db.from("items").update({ box_id: null }).eq("box_id", box.id),
      );
      await removeFiles(box.photos.map((p) => p.path));
      check(await db.from("boxes").delete().eq("id", box.id));
      go("/", { replace: true });
      await refresh();
      toast.success("Box deleted");
    });
  return (
    <main>
      <Back to={`/box/${box.id}`} />
      <h1>Edit box {box.number}</h1>
      <form className="bottom" onSubmit={save}>
        <input name="name" defaultValue={box.name} aria-label="Name" required />
        <input
          name="room"
          defaultValue={box.destination_room ?? ""}
          placeholder="Destination room"
        />
        <textarea
          name="notes"
          defaultValue={box.notes ?? ""}
          placeholder="Notes"
        />
        <label>
          <input
            type="checkbox"
            name="fragile"
            defaultChecked={box.is_fragile}
            style={{ width: "auto" }}
          />{" "}
          Fragile
        </label>
        <label>
          <input
            type="checkbox"
            name="open_first"
            defaultChecked={box.open_first}
            style={{ width: "auto" }}
          />{" "}
          Open first
        </label>
        {error && <p className="err">{error}</p>}
        <button className="btn" disabled={busy}>
          Save changes
        </button>
        <button
          type="button"
          className="btn soft err"
          disabled={busy}
          onClick={remove}
        >
          Delete box
        </button>
      </form>
    </main>
  );
}
export function EditItem({ data }: Props) {
  const item = data.items.find((i) => i.id === useParams().id),
    go = useNavigate(),
    refresh = useRefresh(),
    { busy, error, run } = useSave();
  const file = useRef<File | null>(null);
  if (!item)
    return (
      <main>
        <Back />
        Item not found.
      </main>
    );
  const back = `/box/${item.box_id ?? "loose"}`;
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    run(async () => {
      const box_id = f.get("box") || null;
      check(
        await db
          .from("items")
          .update({
            name: String(f.get("name")).trim() || UNNAMED,
            quantity: Number(f.get("qty")),
            notes: f.get("notes"),
            box_id,
            is_fragile: f.has("fragile"),
          })
          .eq("id", item.id),
      );
      if (file.current) {
        const old = item.photos.map((p) => p.path);
        await upload(data.household.id, file.current, "item", {
          item_id: item.id,
        });
        await removeFiles(old);
        if (old.length) check(await db.from("photos").delete().in("path", old));
      }
      await refresh();
      toast.success("Item updated");
      go(`/box/${box_id ?? "loose"}`, { replace: true });
    });
  };
  const remove = () =>
    confirm(`Delete ${item.name}?`) &&
    run(async () => {
      await removeFiles(item.photos.map((p) => p.path));
      check(await db.from("items").delete().eq("id", item.id));
      go(back, { replace: true });
      await refresh();
      toast.success("Item deleted");
    });
  return (
    <main>
      <Back to={back} />
      <h1>Edit item</h1>
      {item.photos[0] && (
        <Img path={item.photos[0].path} className="pick wide" />
      )}
      <Pick
        label={item.photos[0] ? "Replace photo" : "Add photo"}
        onFile={(f) => (file.current = f)}
      />
      <form className="bottom" onSubmit={save}>
        <input
          name="name"
          defaultValue={item.name === UNNAMED ? "" : item.name}
          placeholder="Item name"
          aria-label="Name"
        />
        <input
          name="qty"
          type="number"
          min="1"
          defaultValue={item.quantity}
          aria-label="Quantity"
          required
        />
        <select name="box" defaultValue={item.box_id ?? ""} aria-label="Box">
          <option value="">Not in a box</option>
          {data.boxes.map((b) => (
            <option key={b.id} value={b.id}>
              Box {b.number}: {b.name}
            </option>
          ))}
        </select>
        <textarea
          name="notes"
          defaultValue={item.notes ?? ""}
          placeholder="Notes"
        />
        <label>
          <input
            type="checkbox"
            name="fragile"
            defaultChecked={item.is_fragile}
            style={{ width: "auto" }}
          />{" "}
          Fragile
        </label>
        {error && <p className="err">{error}</p>}
        <button className="btn" disabled={busy}>
          Save changes
        </button>
        <button
          type="button"
          className="btn soft err"
          disabled={busy}
          onClick={remove}
        >
          Delete item
        </button>
      </form>
    </main>
  );
}
