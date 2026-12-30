import { useEffect, useState } from "react";
import { Back } from "./art";
import QRCode from "qrcode";
import type { Props } from "./home";

export function Labels({ data }: Props) {
  const [skip, setSkip] = useState<string[]>([]),
    [copies, setCopies] = useState(1);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const key = data.boxes.map((b) => b.id).join();
  useEffect(() => {
    Promise.all(
      data.boxes.map(async (b) => [
        b.id,
        await QRCode.toDataURL(`${location.origin}/box/${b.id}`, {
          width: 400,
          margin: 2,
        }),
      ]),
    ).then((all) => setCodes(Object.fromEntries(all)));
  }, [key]);
  const chosen = data.boxes.filter((b) => !skip.includes(b.id));
  const ready = chosen.length > 0 && chosen.every((b) => codes[b.id]);
  return (
    <main className="sheet-page">
      <Back />
      <h1 className="noprint">Print labels</h1>
      <select
        className="noprint"
        aria-label="Copies per box"
        value={copies}
        onChange={(e) => setCopies(Number(e.target.value))}
      >
        <option value={1}>1 label per box</option>
        <option value={2}>2 labels per box</option>
      </select>
      <div className="noprint">
        {data.boxes.map((b) => (
          <label className="row" key={b.id}>
            <input
              type="checkbox"
              style={{ width: "auto" }}
              checked={!skip.includes(b.id)}
              onChange={() =>
                setSkip(
                  skip.includes(b.id)
                    ? skip.filter((x) => x !== b.id)
                    : [...skip, b.id],
                )
              }
            />
            Box {b.number}: {b.name}
          </label>
        ))}
      </div>
      <div className="sheet">
        {chosen.flatMap((b) =>
          Array.from({ length: copies }, (_, n) => (
            <div className="sticker" key={b.id + n}>
              <img src={codes[b.id]} alt={`QR code for box ${b.number}`} />
              <b>BOX {b.number}</b>
              <span>
                {b.name}
                {b.destination_room && ` to ${b.destination_room}`}
              </span>
              {b.is_fragile && <strong>FRAGILE</strong>}
            </div>
          )),
        )}
      </div>
      <div className="bottom noprint">
        <button className="btn" disabled={!ready} onClick={() => print()}>
          Print or save as PDF
        </button>
      </div>
    </main>
  );
}
