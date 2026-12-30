import { useState } from "react";
import { Link } from "react-router-dom";
import { TextMorph } from "torph/react";
import { Img, UNNAMED } from "./data";
import { Back, Fab } from "./art";
import type { Props } from "./home";

export function Items({ data }: Props) {
  const [q, setQ] = useState(""),
    [filter, setFilter] = useState("all");
  const [naming, setNaming] = useState("all"),
    [fragile, setFragile] = useState(false);
  const s = q.trim().toLowerCase();
  const shown = data.items
    .filter(
      (i) =>
        (filter === "all" ||
          (filter === "none" ? !i.box_id : i.box_id === filter)) &&
        `${i.name} ${i.notes ?? ""}`.toLowerCase().includes(s),
    )
    .filter(
      (i) =>
        (naming === "all" || (i.name === UNNAMED) === (naming === "unnamed")) &&
        (!fragile || i.is_fragile),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <main>
      <Back />
      <h1>All items</h1>
      <TextMorph>{`${shown.length} of ${data.items.length} items`}</TextMorph>
      <input
        type="search"
        placeholder="Search name or notes"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <select
        aria-label="Filter by box"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      >
        <option value="all">All boxes</option>
        <option value="none">Not in a box</option>
        {data.boxes.map((b) => (
          <option key={b.id} value={b.id}>
            Box {b.number}: {b.name}
          </option>
        ))}
      </select>
      <select
        aria-label="Filter by name"
        value={naming}
        onChange={(e) => setNaming(e.target.value)}
      >
        <option value="all">Named and unnamed</option>
        <option value="unnamed">Needs a name</option>
        <option value="named">Named</option>
      </select>
      <label>
        <input
          type="checkbox"
          checked={fragile}
          onChange={(e) => setFragile(e.target.checked)}
          style={{ width: "auto" }}
        />{" "}
        Fragile only
      </label>
      {shown.map((i) => {
        const b = data.boxes.find((b) => b.id === i.box_id);
        return (
          <Link className="row" key={i.id} to={`/edit/item/${i.id}`}>
            <Img path={i.photos[0]?.path} />
            <div>
              <b>{i.name}</b>
              <small>
                Qty {i.quantity},{" "}
                {b ? `Box ${b.number}: ${b.name}` : "Not in a box"}
              </small>
            </div>
            {i.is_fragile && <span className="tag danger">fragile</span>}
          </Link>
        );
      })}
      {!shown.length && (
        <small>{data.items.length ? "No items match." : "No items yet."}</small>
      )}
      <Link className="btn soft" to="/transfer">
        Import and export
      </Link>
      <Fab />
    </main>
  );
}
