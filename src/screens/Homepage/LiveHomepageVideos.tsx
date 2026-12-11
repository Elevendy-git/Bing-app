import { useEffect, useState } from "react";
import { FeedVideoGroup } from "../../components/FeedCard";
import { fetchMsnVideos, type MsnVideos } from "../../services/msnVideos";
import { awaitPublicApiReady } from "../../services/publicApiReady";
import styles from "./LiveHomepageVideos.module.css";

export function LiveHomepageVideos({ className, active = true }: { className?: string; active?: boolean }) {
  const [videos, setVideos] = useState<MsnVideos | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    setFailed(false);
    const load = async () => {
      try {
        if (import.meta.env.VITE_API_BASE_URL?.trim()) await awaitPublicApiReady(controller.signal);
        if (controller.signal.aborted) return;
        timeout = setTimeout(() => controller.abort(), 10_000);
        const data = await fetchMsnVideos(controller.signal);
        if (!disposed) setVideos(data);
      } catch {
        if (!disposed) setFailed(true);
      } finally { clearTimeout(timeout); }
    };
    void load();
    return () => { disposed = true; controller.abort(); clearTimeout(timeout); };
  }, [attempt]);

  return <FeedVideoGroup className={className} title="Shorts" items={videos?.items ?? []} active={active}
    loading={!videos && !failed} emptyContent={failed ? <div className={styles.message} role="status">
      <p>Videos couldn’t load</p>
      <button type="button" onClick={() => setAttempt(value => value + 1)}>Try again</button>
    </div> : undefined} />;
}
