import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { TextMorph } from "torph/react";
import NumberFlow from "@number-flow/react";
import { motion } from "motion/react";
import { House, List, ScanLine, Printer } from "lucide-react";
import { Back, Fab, PackingBox } from "./art";
import { db, check, useSave, useRefresh, Img, useHome } from "./data";

export type Props = {
  data: NonNullable<ReturnType<typeof useHome>["data"]>;
  uid: string;
};
const values = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<
    string,
    string
  >;
};

export function Login() {
  const { busy, error, run } = useSave();
  return (
    <main>
      <h1>MoveBox</h1>
      <small>Sign in to see your family’s boxes</small>
      <PackingBox />
      <form
        className="bottom"
        onSubmit={(e) => {
          const v = values(e);
          run(async () => {
            const { error } = await db.auth.signInWithPassword({
              email: v.email,
              password: v.password,
            });
            if (error) throw error;
          });
        }}
      >
        <input name="email" type="email" placeholder="Email" required />
        <input
          name="password"
          type="password"
          placeholder="Password"
          required
        />
        {error && <p className="err">{error}</p>}
        <button className="btn" disabled={busy}>
          <TextMorph>{busy ? "Signing in" : "Sign in"}</TextMorph>
        </button>
      </form>
    </main>
  );
}
export function Setup() {
  const [join, setJoin] = useState(false),
    { busy, error, run } = useSave(),
    refresh = useRefresh();
  return (
    <main>
      <PackingBox />
      <h1>{join ? "Join your family" : "Create your family"}</h1>
      <form
        className="bottom"
        onSubmit={(e) => {
          const v = values(e);
          run(async () => {
            check(
              await db.rpc(
                join ? "join_household" : "create_household",
                join
                  ? { p_code: v.value.trim(), p_display: v.me }
                  : { p_name: v.value, p_display: v.me },
              ),
            );
            await refresh();
          });
        }}
      >
        <input name="me" placeholder="Your name" required />
        <input
          name="value"
          key={String(join)}
          placeholder={join ? "Invite code" : "Family name"}
          required
        />
        {error && <p className="err">{error}</p>}
        <button className="btn" disabled={busy}>
          {join ? "Join family" : "Create family"}
        </button>
        <button
          type="button"
          className="btn soft"
          onClick={() => setJoin(!join)}
        >
          {join ? "Create a new family instead" : "I have an invite code"}
        </button>
        <button
          type="button"
          className="btn soft"
          onClick={() => db.auth.signOut()}
        >
          Sign out
        </button>
      </form>
    </main>
  );
}
export function Home({ data }: Props) {
  const [q, setQ] = useState("");
  const { boxes, items, members, household } = data;
  const s = q.trim().toLowerCase();
  const box = (id: string | null) => boxes.find((b) => b.id === id);
  const loose = items.filter((i) => !i.box_id);
  const done = boxes.filter((b) => b.status !== "packing").length;
  return (
    <main>
      <h1>My move</h1>
      <Link to="/family">
        <small>
          {household.name}, {members.length} members
        </small>
      </Link>
      <section className="hero">
        <strong>
          <NumberFlow value={done} /> of <NumberFlow value={boxes.length} />
        </strong>
        <TextMorph>{`boxes sealed, ${items.length} items logged`}</TextMorph>
        <div className="bar">
          <motion.i
            animate={{
              width: `${boxes.length ? (done / boxes.length) * 100 : 0}%`,
            }}
          />
        </div>
      </section>
      <Link className="btn soft" to="/checklist">
        Moving-day checklist
      </Link>
      <input
        type="search"
        placeholder="Search items or box number"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {s &&
        items
          .filter((i) => i.name.toLowerCase().includes(s))
          .map((i) => (
            <Link className="row" key={i.id} to={`/box/${i.box_id ?? "loose"}`}>
              <Img path={i.photos[0]?.path} />
              <div>
                <b>{i.name}</b>
                <small>
                  {box(i.box_id)
                    ? `Box ${box(i.box_id)!.number}, ${box(i.box_id)!.name}`
                    : "Not in a box"}
                </small>
              </div>
            </Link>
          ))}
      {boxes
        .filter(
          (b) => !s || `box ${b.number} ${b.name}`.toLowerCase().includes(s),
        )
        .sort((a, b) => Number(b.open_first) - Number(a.open_first))
        .map((b) => (
          <Link className="row" key={b.id} to={`/box/${b.id}`}>
            <span className="num">{String(b.number).padStart(2, "0")}</span>
            <div>
              <b>{b.name}</b>
              <small>
                {items.filter((i) => i.box_id === b.id).length} items
                {b.destination_room && `, to ${b.destination_room}`}
              </small>
            </div>
            <span className={`tag ${b.status === "packing" ? "warn" : ""}`}>
              {b.status}
            </span>
            {b.open_first && <span className="tag warn">open first</span>}
            {b.is_fragile && <span className="tag danger">fragile</span>}
          </Link>
        ))}
      {!s && (
        <Link className="row" to="/box/loose">
          <div>
            <b>Not in a box</b>
            <small>{loose.length} items</small>
          </div>
        </Link>
      )}
      <Link className="btn" to="/new">
        New box
      </Link>
      <Fab />
      <nav className="tabs">
        <Link to="/">
          <House />
          Home
        </Link>
        <Link to="/items">
          <List />
          Items
        </Link>
        <Link className="on" to="/scan">
          <ScanLine />
          Scan
        </Link>
        <Link to="/labels">
          <Printer />
          Labels
        </Link>
      </nav>
    </main>
  );
}
export function Family({ data }: Props) {
  const [copied, setCopied] = useState(false);
  return (
    <main>
      <Back />
      <h1>Family</h1>
      {data.members.map((m) => (
        <div className="row" key={m.user_id}>
          <span className="avatar">{m.display_name[0]}</span>
          <div>
            <b>{m.display_name}</b>
            <small>{m.role}</small>
          </div>
        </div>
      ))}
      <small>Invite code</small>
      <code className="row" style={{ wordBreak: "break-all" }}>
        {data.household.invite_code}
      </code>
      <div className="bottom">
        <button
          className="btn"
          onClick={async () => {
            await navigator.clipboard.writeText(data.household.invite_code);
            setCopied(true);
          }}
        >
          <TextMorph>{copied ? "Copied" : "Copy invite code"}</TextMorph>
        </button>
        <button className="btn soft" onClick={() => db.auth.signOut()}>
          Sign out
        </button>
      </div>
    </main>
  );
}
