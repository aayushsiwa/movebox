import { createClient } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import imageCompression from "browser-image-compression";
import { useState } from "react";

export const db = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
);
export type Photo = { path: string; kind: string };
export type Box = {
  id: string;
  number: number;
  name: string;
  destination_room: string | null;
  status: string;
  is_fragile: boolean;
  open_first: boolean;
  notes: string | null;
  photos: Photo[];
};
export type Item = {
  id: string;
  box_id: string | null;
  name: string;
  quantity: number;
  is_fragile: boolean;
  notes: string | null;
  created_by: string;
  photos: Photo[];
};

export const UNNAMED = "Unnamed item";
export function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}
export const useHome = (uid: string) =>
  useQuery({
    queryKey: ["home", uid],
    refetchInterval: 20000,
    queryFn: async () => {
      const members =
        check(
          await db
            .from("household_members")
            .select("user_id,household_id,display_name,role"),
        ) ?? [];
      const me = members.find((m) => m.user_id === uid);
      if (!me) return null;
      const [h, b, i] = await Promise.all([
        db.from("households").select("id,name,invite_code").single(),
        db.from("boxes").select("*,photos(path,kind)").order("number"),
        db.from("items").select("*,photos(path,kind)").order("created_at"),
      ]);
      return {
        household: check(h)!,
        boxes: check(b) as Box[],
        items: check(i) as Item[],
        members,
      };
    },
  });
export const useRefresh = () => {
  const q = useQueryClient();
  return () => q.invalidateQueries({ queryKey: ["home"] });
};

export async function upload(
  hid: string,
  file: File,
  kind: string,
  owner: { box_id: string } | { item_id: string },
) {
  const small = await imageCompression(file, {
    maxSizeMB: 0.3,
    maxWidthOrHeight: 1200,
    fileType: "image/jpeg",
  });
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  const path = `${hid}/${id}.jpg`;
  check(
    await db.storage
      .from("photos")
      .upload(path, small, { contentType: "image/jpeg" }),
  );
  check(
    await db.from("photos").insert({ household_id: hid, path, kind, ...owner }),
  );
}
export function Img({
  path,
  className = "ph",
}: {
  path?: string;
  className?: string;
}) {
  const { data } = useQuery({
    queryKey: ["img", path],
    enabled: !!path,
    staleTime: 3000_000,
    queryFn: async () =>
      check(await db.storage.from("photos").createSignedUrl(path!, 3600))!
        .signedUrl,
  });
  return data ? (
    <img className={className} src={data} alt="" />
  ) : (
    <span className={className} />
  );
}
export function Pick({
  label,
  onFile,
}: {
  label: string;
  onFile: (f: File) => void;
}) {
  const [url, setUrl] = useState("");
  return (
    <label className="pick" style={{ backgroundImage: url && `url(${url})` }}>
      {!url && label}
      <input
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            setUrl(URL.createObjectURL(f));
            onFile(f);
          }
        }}
      />
    </label>
  );
}
export function useSave() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };
  return { busy, error, run };
}
