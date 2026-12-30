import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import QrScanner from "qr-scanner";
import NumberFlow from "@number-flow/react";
import { motion } from "motion/react";
import { toast } from "sonner";
import { db, check, useRefresh, type Box } from "./data";
import { Back } from "./art";
import type { Props } from "./home";

const here = (b: Box) => b.status === "moved" || b.status === "unpacked";

export function Checklist({ data }: Props) {
  const refresh = useRefresh(),
    video = useRef<HTMLVideoElement>(null),
    pending = useRef(new Set<string>());
  const [scanning, setScanning] = useState(false),
    [msg, setMsg] = useState("");
  const arrive = async (box: Box) => {
    if (here(box) || pending.current.has(box.id)) return;
    pending.current.add(box.id);
    try {
      check(
        await db.from("boxes").update({ status: "moved" }).eq("id", box.id),
      );
      await refresh();
      toast.success(`Box ${box.number} arrived`);
      navigator.vibrate?.(100);
    } catch (e) {
      toast.error((e as Error).message);
    }
    pending.current.delete(box.id);
  };
  const onCode = useRef((_: string) => {});
  onCode.current = (text) => {
    const box = data.boxes.find((b) => b.id === text.split("/box/")[1]);
    if (!box) return setMsg("That code isn’t one of your boxes");
    setMsg(
      `Box ${box.number}: ${box.name}${here(box) ? " is checked in" : ""}${box.open_first ? ". Open first" : ""}`,
    );
    arrive(box);
  };
  useEffect(() => {
    if (!scanning) return;
    const s = new QrScanner(video.current!, (r) => onCode.current(r.data), {
      returnDetailedScanResult: true,
      highlightScanRegion: true,
    });
    s.start().catch(() =>
      setMsg("Camera unavailable. Tap Arrived beside a box instead."),
    );
    return () => s.destroy();
  }, [scanning]);
  const missing = data.boxes
    .filter((b) => !here(b))
    .sort(
      (a, b) =>
        Number(b.open_first) - Number(a.open_first) || a.number - b.number,
    );
  const done = data.boxes.length - missing.length;
  return (
    <main>
      <Back />
      <h1>Moving day</h1>
      <section className="hero">
        <strong>
          <NumberFlow value={done} /> of{" "}
          <NumberFlow value={data.boxes.length} />
        </strong>
        boxes arrived
        <div className="bar">
          <motion.i
            animate={{
              width: `${data.boxes.length ? (done / data.boxes.length) * 100 : 0}%`,
            }}
          />
        </div>
      </section>
      <button
        className="btn"
        onClick={() => {
          setScanning(!scanning);
          setMsg("");
        }}
      >
        {scanning ? "Stop scanning" : "Scan arriving boxes"}
      </button>
      {scanning && <video ref={video} muted playsInline />}
      {msg && <small role="status">{msg}</small>}
      <h2>Still missing ({missing.length})</h2>
      {missing.map((b) => (
        <div className="row" key={b.id}>
          <span className="num">{String(b.number).padStart(2, "0")}</span>
          <div>
            <Link to={`/box/${b.id}`}>
              <b>{b.name}</b>
            </Link>
            <small>
              {b.status}
              {b.destination_room && `, to ${b.destination_room}`}
            </small>
          </div>
          {b.open_first && <span className="tag warn">open first</span>}
          <button className="tag" onClick={() => arrive(b)}>
            Arrived
          </button>
        </div>
      ))}
      {!missing.length && (
        <small>
          {data.boxes.length ? "Every box has arrived." : "No boxes yet."}
        </small>
      )}
    </main>
  );
}
