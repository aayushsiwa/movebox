import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import { db, useHome } from "./data";
import { Login, Setup, Home, Family } from "./home";
import { BoxPage, NewBox, AddItem, Label, Scan } from "./boxes";
import { Labels } from "./labels";
import { Toaster } from "sonner";
import { EditBox, EditItem } from "./edit";
import { Items } from "./items";
import { Transfer } from "./transfer";
import { Checklist } from "./checklist";
import "./style.css";

const client = new QueryClient();
function App() {
  const [session, setSession] = useState<Session | null>();
  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_OUT") client.clear();
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (session === undefined) return null;
  return session ? <Signed uid={session.user.id} /> : <Login />;
}
function Signed({ uid }: { uid: string }) {
  const { data, error, isPending } = useHome(uid);
  useEffect(() => {
    const reload = () => {
      client.invalidateQueries({ queryKey: ["home"] });
    };
    const channel = db
      .channel("family")
      .on("postgres_changes", { event: "*", schema: "public" }, reload)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") reload();
      });
    return () => {
      db.removeChannel(channel);
    };
  }, [uid]);
  if (isPending) return <main>Loading your boxes…</main>;
  if (error && !data)
    return (
      <main className="err">
        Couldn’t load: {error.message}. Check your connection and reopen.
      </main>
    );
  if (!data) return <Setup />;
  const p = { data, uid };
  return (
    <Routes>
      <Route path="/" element={<Home {...p} />} />
      <Route path="/family" element={<Family {...p} />} />
      <Route path="/new" element={<NewBox {...p} />} />
      <Route path="/labels" element={<Labels {...p} />} />
      <Route path="/edit/box/:id" element={<EditBox {...p} />} />
      <Route path="/edit/item/:id" element={<EditItem {...p} />} />
      <Route path="/items" element={<Items {...p} />} />
      <Route path="/transfer" element={<Transfer {...p} />} />
      <Route path="/checklist" element={<Checklist {...p} />} />
      <Route path="/scan" element={<Scan {...p} />} />
      <Route path="/add/:id" element={<AddItem {...p} />} />
      <Route path="/box/:id" element={<BoxPage {...p} />} />
      <Route path="/label/:id" element={<Label {...p} />} />
    </Routes>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <App />
        <Toaster position="top-center" theme="system" />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
