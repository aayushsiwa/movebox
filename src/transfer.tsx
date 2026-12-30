import { useState } from "react";
import { toast } from "sonner";
import { db, check, useSave, useRefresh, UNNAMED } from "./data";
import { Back } from "./art";
import type { Props } from "./home";

const HEAD = ["name", "quantity", "box", "fragile", "notes"];
function parse(text: string) {
  const rows: string[][] = [[]];
  let cell = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      rows.at(-1)!.push(cell);
      cell = "";
    } else if (c === "\n") {
      rows.at(-1)!.push(cell);
      cell = "";
      rows.push([]);
    } else if (c !== "\r") cell += c;
  }
  rows.at(-1)!.push(cell);
  return rows.filter((r) => r.some((x) => x.trim()));
}
const quote = (v: unknown) =>
  `"${String(v ?? "")
    .replace(/^[=+\-@]/, "'$&")
    .replace(/"/g, '""')}"`;
function save(name: string, rows: unknown[][]) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF" + rows.map((r) => r.map(quote).join(",")).join("\n")], {
      type: "text/csv",
    }),
  );
  a.download = name;
  a.click();
}

export function Transfer({ data }: Props) {
  const [rows, setRows] = useState<Record<string, string>[]>([]),
    [problem, setProblem] = useState("");
  const { busy, error, run } = useSave(),
    refresh = useRefresh();
  const boxOf = (n: string) => data.boxes.find((b) => b.number === Number(n));
  const unknown = rows.filter((r) => r.box && !boxOf(r.box)).length;
  const read = async (file: File) => {
    const [head = [], ...body] = parse(
      (await file.text()).replace(/^\uFEFF/, ""),
    );
    const keys = head.map((h) => h.trim().toLowerCase());
    setRows([]);
    setProblem("");
    if (!keys.includes("name"))
      return setProblem("The first row needs a column called name.");
    setRows(
      body.map((r) =>
        Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])),
      ),
    );
  };
  const add = () =>
    run(async () => {
      check(
        await db
          .from("items")
          .insert(
            rows.map((r) => ({
              household_id: data.household.id,
              name: r.name || UNNAMED,
              quantity: Math.max(1, Math.floor(Number(r.quantity)) || 1),
              box_id: boxOf(r.box)?.id ?? null,
              is_fragile: /^(yes|true|1|y)$/i.test(r.fragile ?? ""),
              notes: r.notes || null,
            })),
          ),
      );
      toast.success(`${rows.length} items imported`);
      setRows([]);
      await refresh();
    });
  return (
    <main>
      <Back to="/items" />
      <h1>Import and export</h1>
      <small>CSV columns: {HEAD.join(", ")}. Box is the box number.</small>
      <button
        className="btn soft"
        onClick={() =>
          save("template.csv", [
            HEAD,
            [
              "Mixer grinder",
              1,
              data.boxes[0]?.number ?? "",
              "yes",
              "With jars",
            ],
          ])
        }
      >
        Download template
      </button>
      <label className="btn soft">
        Choose CSV file
        <input
          type="file"
          accept=".csv,text/csv"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) read(f);
          }}
        />
      </label>
      {(problem || error) && <p className="err">{problem || error}</p>}
      {rows.length > 0 && (
        <>
          <small>
            {rows.length} items found.
            {unknown > 0 &&
              ` ${unknown} have an unknown box number and will go to Not in a box.`}{" "}
            Importing the same file twice adds them twice.
          </small>
          {rows.slice(0, 5).map((r, i) => (
            <div className="row" key={i}>
              <div>
                <b>{r.name || UNNAMED}</b>
                <small>
                  Qty {r.quantity || 1}, box {r.box || "none"}
                </small>
              </div>
            </div>
          ))}
          <button className="btn" disabled={busy} onClick={add}>
            Import {rows.length} items
          </button>
        </>
      )}
      <button
        className="btn soft"
        onClick={() =>
          save("inventory.csv", [
            HEAD,
            ...data.items.map((i) => [
              i.name,
              i.quantity,
              data.boxes.find((b) => b.id === i.box_id)?.number,
              i.is_fragile ? "yes" : "no",
              i.notes,
            ]),
          ])
        }
      >
        Export inventory
      </button>
    </main>
  );
}
