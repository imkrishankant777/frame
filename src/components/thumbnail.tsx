"use client";
import { useEffect, useState } from "react";
import { ImageIcon } from "lucide-react";
import { browserClient } from "@/lib/supabase/browser";
export default function Thumbnail({
  path,
  demo,
  alt,
}: {
  path: string;
  demo: boolean;
  alt: string;
}) {
  const [url, setUrl] = useState(demo ? path : "");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (demo) return;
    let alive = true;
    async function sign() {
      const { data, error } = await browserClient()
        .storage.from("thumbnails")
        .createSignedUrl(path, 3600);
      if (alive) {
        if (error) setFailed(true);
        else setUrl(data.signedUrl);
      }
    }
    void sign();
    const timer = setInterval(sign, 50 * 60 * 1000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [path, demo]);
  return url && !failed ? (
    <a href={url} target="_blank" rel="noreferrer" className="thumbnail-image">
      <img src={url} alt={alt} onError={() => setFailed(true)} />
    </a>
  ) : (
    <div className="thumbnail-placeholder">
      <ImageIcon />
      <span>{failed ? "Preview unavailable" : "Loading preview…"}</span>
    </div>
  );
}
