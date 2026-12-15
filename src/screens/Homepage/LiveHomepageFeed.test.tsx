import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Homepage } from "./Homepage";
import { LiveHomepageFeed } from "./LiveHomepageFeed";
import { fetchMsnFeed, newsElapsedTime, type MsnFeed } from "../../services/msnFeed";

vi.mock("./LiveHomepageVideos", async () => {
  const { FeedVideoGroup } = await import("../../components/FeedCard");
  return { LiveHomepageVideos: ({ className }: { className?: string }) => <FeedVideoGroup className={className} /> };
});

const news: MsnFeed = { source: "msn", market: "en-us", fetchedAt: "2026-10-21T06:00:00Z", nextCursor: null,
  items: Array.from({ length: 8 }, (_, index) => ({ id: String(index), title: `News ${index}`, publisher: `Publisher ${index}`,
    url: `https://www.msn.com/en-us/news/ar-${index}`, imageSrc: `https://th.bing.com/news-${index}.jpg`, imageAlt: `Photo ${index}`,
    publisherLogoSrc: null, publishedAt: "2026-10-21T05:00:00Z" })),
};
const response = (data = news) => ({ ok: true, json: async () => data }) as Response;
const edition = (count: number, nextCursor: string | null = null): MsnFeed => ({ ...news, nextCursor,
  items: Array.from({ length: count }, (_, index) => ({ ...news.items[index % news.items.length],
    id: String(index), title: `News ${index}`, publisher: `Publisher ${index}`,
    url: `https://www.msn.com/en-us/news/ar-${index}`, imageSrc: `https://th.bing.com/news-${index}.jpg`, imageAlt: `Photo ${index}`,
  })),
});
let observers: { callback: IntersectionObserverCallback; options?: IntersectionObserverInit; disconnected: boolean }[];
beforeEach(() => {
  observers = [];
  vi.stubGlobal("fetch", vi.fn(async () => response()));
  vi.stubGlobal("IntersectionObserver", class {
    instance: typeof observers[number];
    constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
      this.instance = { callback, options, disconnected: false }; observers.push(this.instance);
    }
    observe() {}
    disconnect() { this.instance.disconnected = true; }
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function approachBottom() {
  await act(async () => {
    for (const observer of observers.filter(item => !item.disconnected)) {
      observer.callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    }
  });
}

describe("Homepage MSN news", () => {
  it("reuses the single and interactive carousel components with unique actual stories", async () => {
    render(<LiveHomepageFeed />);
    const loadingCards = screen.getAllByRole("article", { name: "Loading feed card" });
    expect(loadingCards).toHaveLength(3);
    const loadingFeed = screen.getByRole("region", { name: "Home feed" });
    expect(loadingFeed.children[0]).toBe(loadingCards[0]);
    expect(loadingFeed.children[1]).toBe(loadingCards[1]);
    expect(loadingFeed.children[2].querySelectorAll('[data-feed-card="video"]')).toHaveLength(4);
    expect(loadingFeed.children[3]).toBe(loadingCards[2]);
    const headline = await screen.findByRole("heading", { name: "News 0" });
    const first = headline.closest("article")!;
    expect(within(first).getByText("Publisher 0")).toBeVisible();
    // No unrelated default publisher mark when MSN supplies no logo.
    expect(first.querySelector('span[class*="metaGroup"] svg')).toBeNull();
    const feed = screen.getByRole("region", { name: "Home feed" });
    expect([...feed.children].filter(element => element.tagName === "ARTICLE" && /^News \d+$/.test(element.getAttribute("aria-label") ?? ""))).toHaveLength(4);
    expect(feed).toHaveAttribute("data-article-count", "8");
    fireEvent.click(screen.getByRole("button", { name: "Go to slide 2" }));
    expect(screen.getByRole("group", { name: "Slide 2 of 5: News 2" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "News 2" })).toBeVisible();
    expect(screen.getByRole("region", { name: "Home feed" })).toHaveAttribute("data-feed-source", "msn");
    expect(vi.mocked(fetch).mock.calls[0]).toEqual(["/api/msn-feed", expect.objectContaining({ credentials: "omit" })]);
  });

  it("places videos third and events after three news cards, counting the carousel as one", async () => {
    render(<LiveHomepageFeed />);
    expect(screen.queryByRole("region", { name: "Events near you" })).toBeNull();
    await screen.findByRole("heading", { name: "News 0" });
    const feed = screen.getByRole("region", { name: "Home feed" });
    const events = screen.getByRole("region", { name: "Events near you" });
    expect(feed.children[0]).toContainElement(screen.getByRole("heading", { name: "News 0" }));
    expect(feed.children[1]).toContainElement(screen.getByRole("group", { name: "Slide 1 of 5: News 1" }));
    expect(feed.children[2].querySelectorAll('[data-feed-card="video"]')).toHaveLength(4);
    expect(feed.children[3]).toContainElement(screen.getByRole("heading", { name: "News 6" }));
    expect(feed.children[4]).toBe(events);
    expect(feed.children[5]).toContainElement(screen.getByRole("heading", { name: "News 7" }));
    expect(feed.children[6]).toContainElement(screen.getByRole("button", { name: "Get started" }));
    expect(screen.queryByRole("article", { name: "Top stories" })).toBeNull();
  });

  it("places customization after Top stories and two single articles, using each real article once", async () => {
    const data = edition(24);
    data.items[7] = { ...data.items[7], imagePosition: "25% 35%", publisherLogoSrc: "https://th.bing.com/publisher-7.png" };
    vi.mocked(fetch).mockResolvedValueOnce(response(data));
    const open = vi.fn();
    render(<LiveHomepageFeed onOpenArticle={open} />);
    await screen.findByRole("heading", { name: "News 0" });
    const feed = screen.getByRole("region", { name: "Home feed" });
    const top = screen.getByRole("article", { name: "Top stories" });
    expect(feed.children[2].querySelectorAll('[data-feed-card="video"]')).toHaveLength(4);
    expect(feed.children[3]).toContainElement(screen.getByRole("heading", { name: "News 6" }));
    expect(feed.children[4]).toBe(screen.getByRole("region", { name: "Events near you" }));
    expect(feed.children[5]).toBe(top);
    expect(feed.children[6]).toContainElement(screen.getByRole("heading", { name: "News 22" }));
    expect(feed.children[7]).toContainElement(screen.getByRole("heading", { name: "News 23" }));
    expect(feed.children[8]).toContainElement(screen.getByRole("button", { name: "Get started" }));
    expect(within(top).getAllByRole("button", { name: /^Go to Top stories page / })).toHaveLength(5);
    expect(within(top).getByRole("heading", { name: "News 7" })).toBeVisible();
    expect(within(top).getByAltText("Photo 7")).toHaveStyle({ objectPosition: "25% 35%" });
    expect(within(top).getByAltText("Photo 7")).toHaveAttribute("loading", "lazy");
    expect(within(top).getByText("Publisher 7")).toBeVisible();
    expect(top.querySelector('img[src="https://th.bing.com/publisher-7.png"]')).not.toBeNull();
    fireEvent.click(within(top).getByRole("button", { name: "News 7" }));
    expect(open).toHaveBeenCalledExactlyOnceWith({ url: data.items[7].url, title: "News 7" });
    for (const item of data.items) expect(screen.getAllByText(item.title, { exact: true })).toHaveLength(1);
    expect(feed).toHaveAttribute("data-article-count", "24");
  });

  it("keeps Top stories pages and trailing singles stable when continuation articles append", async () => {
    const first = edition(18, "page-2");
    const more = { ...edition(23), items: edition(23).items.slice(17) };
    vi.mocked(fetch).mockResolvedValueOnce(response(first)).mockResolvedValueOnce(response(more));
    render(<LiveHomepageFeed />);
    await screen.findByRole("heading", { name: "News 0" });
    const top = screen.getByRole("article", { name: "Top stories" });
    const trailing = screen.getByRole("heading", { name: "News 17" }).closest("article")!;
    fireEvent.click(within(top).getByRole("button", { name: "Go to Top stories page 2" }));
    expect(within(top).getByRole("group", { name: "Top stories page 2 of 3" })).toBeVisible();
    await approachBottom();
    await screen.findByRole("heading", { name: "News 22" });
    expect(screen.getByRole("article", { name: "Top stories" })).toBe(top);
    expect(within(top).getByRole("group", { name: "Top stories page 2 of 3" })).toBeVisible();
    expect(within(top).getAllByRole("button", { name: /^Go to Top stories page / })).toHaveLength(3);
    expect(screen.getByRole("heading", { name: "News 17" }).closest("article")).toBe(trailing);
    for (const item of edition(23).items) expect(screen.getAllByText(item.title, { exact: true })).toHaveLength(1);
    expect(screen.getByRole("region", { name: "Home feed" })).toHaveAttribute("data-article-count", "23");
  });

  it("does not regroup an incomplete first-page remainder after more articles arrive", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(response(edition(9, "page-2")))
      .mockResolvedValueOnce(response({ ...edition(13), items: edition(13).items.slice(8) }));
    render(<LiveHomepageFeed />);
    await screen.findByRole("heading", { name: "News 0" });
    const single = screen.getByRole("heading", { name: "News 7" }).closest("article")!;
    expect(screen.queryByRole("article", { name: "Top stories" })).toBeNull();
    await approachBottom();
    await screen.findByRole("heading", { name: "News 12" });
    expect(screen.queryByRole("article", { name: "Top stories" })).toBeNull();
    expect(screen.getByRole("heading", { name: "News 7" }).closest("article")).toBe(single);
    for (const item of edition(13).items) expect(screen.getAllByText(item.title, { exact: true })).toHaveLength(1);
  });

  it("waits for a third actual news placement before adding events to a short feed", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(response({ ...news, items: news.items.slice(0, 2), nextCursor: "page-2" }))
      .mockResolvedValueOnce(response({ ...news, items: [news.items[2]], nextCursor: "page-3" }))
      .mockResolvedValueOnce(response({ ...news, items: news.items.slice(3, 5) }));
    render(<LiveHomepageFeed />);
    const lead = await screen.findByRole("heading", { name: "News 0" });
    const second = screen.getByRole("heading", { name: "News 1" });
    expect(screen.queryByRole("region", { name: "Events near you" })).toBeNull();
    await approachBottom();
    await screen.findByRole("heading", { name: "News 2" });
    const feed = screen.getByRole("region", { name: "Home feed" });
    expect(feed.children[3]).toContainElement(screen.getByRole("heading", { name: "News 2" }));
    expect(feed.children[4]).toBe(screen.getByRole("region", { name: "Events near you" }));
    expect(screen.getByRole("heading", { name: "News 0" })).toBe(lead);
    expect(screen.getByRole("heading", { name: "News 1" })).toBe(second);
    expect(feed).toHaveAttribute("data-article-count", "3");
    const customize = screen.getByRole("article", { name: "Customize your feed" });
    expect(feed.children[5]).toBe(customize);
    await approachBottom();
    await screen.findByRole("heading", { name: "News 4" });
    expect(feed.children[5]).toBe(customize);
    expect(feed.children[6]).toContainElement(screen.getByRole("heading", { name: "News 3" }));
    expect(feed.children[7]).toContainElement(screen.getByRole("heading", { name: "News 4" }));
  });

  it("shows retry after failure without silently returning design examples", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error("offline"));
    render(<LiveHomepageFeed />);
    expect(await screen.findByText("News couldn’t load")).toBeVisible();
    expect(screen.queryAllByRole("article").filter(article => article.dataset.feedCard !== "video")).toHaveLength(0);
    expect(screen.queryByRole("region", { name: "Events near you" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "News 0" })).toBeVisible();
  });

  it("aborts a pending request on reset/unmount and ignores late results", async () => {
    let resolve!: (value: Response) => void;
    vi.mocked(fetch).mockImplementationOnce(() => new Promise(done => { resolve = done; }));
    const { unmount } = render(<LiveHomepageFeed />);
    const signal = vi.mocked(fetch).mock.calls[0][1]?.signal;
    unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => { resolve(response()); });
    expect(screen.queryByRole("heading", { name: "News 0" })).not.toBeInTheDocument();
  });

  it("keeps the default Homepage design preset offline", async () => {
    render(<Homepage />);
    expect(screen.getByRole("heading", { name: "Why UX Designers Are Shifting Away From Their Careers" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Get started" })).toHaveAttribute("aria-disabled", "true");
    const top = screen.getByRole("article", { name: "Top stories" });
    const customize = screen.getByRole("article", { name: "Customize your feed" });
    const yahoo = screen.getByRole("heading", { name: "Designing for forgiveness- How to create 3herror-tolerant interfaces" });
    expect(top).toBeVisible();
    expect(top.nextElementSibling).toContainElement(yahoo);
    expect(top.nextElementSibling?.nextElementSibling).toBe(customize);
    expect(screen.getByRole("region", { name: "Home feed" }).lastElementChild).toBe(customize);
    await waitFor(() => expect(fetch).not.toHaveBeenCalled());
  });

  it("prefetches new pages, deduplicates stories and preserves the current card and carousel", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(response({ ...news, nextCursor: "page-2" }))
      .mockResolvedValueOnce(response({ ...news, items: [news.items[0], { ...news.items[1], id: "new", url: "https://www.msn.com/new", title: "New story" }] }));
    const root = { current: document.createElement("div") };
    render(<LiveHomepageFeed scrollRef={root} />);
    const original = await screen.findByRole("heading", { name: "News 0" });
    const events = screen.getByRole("region", { name: "Events near you" });
    const customize = screen.getByRole("article", { name: "Customize your feed" });
    expect(screen.getByRole("region", { name: "Home feed" }).children[6]).toBe(customize);
    const carousel = screen.getByRole("group", { name: "Slide 1 of 5: News 1" });
    fireEvent.click(screen.getByRole("button", { name: "Go to slide 2" }));
    expect(observers[0].options).toMatchObject({ root: root.current, rootMargin: "0px 0px 900px 0px" });
    await approachBottom();
    expect(await screen.findByRole("heading", { name: "New story" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "News 0" })).toBe(original);
    expect(screen.getAllByRole("heading", { name: "News 0" })).toHaveLength(1);
    expect(screen.getByRole("group", { name: "Slide 2 of 5: News 2" })).toBeVisible();
    expect(screen.getByRole("group", { name: "Slide 2 of 5: News 2" })).toBe(carousel);
    expect(screen.getAllByRole("region", { name: "Events near you" })).toEqual([events]);
    expect(screen.getByRole("region", { name: "Home feed" }).children[4]).toBe(events);
    expect(screen.getByRole("region", { name: "Home feed" }).children[6]).toBe(customize);
    expect(customize.nextElementSibling).toContainElement(screen.getByRole("heading", { name: "New story" }));
    expect(screen.getByRole("region", { name: "Home feed" })).toHaveAttribute("data-article-count", "9");
    expect(vi.mocked(fetch).mock.calls[1][0]).toBe("/api/msn-feed?cursor=page-2");
    expect(screen.getByText("You’re all caught up")).toBeVisible();
    await approachBottom();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("leaves loaded cards in place on a page failure and retries that same continuation", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(response({ ...news, nextCursor: "page-2" }))
      .mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(response({ ...news, items: [] }));
    render(<LiveHomepageFeed />);
    const original = await screen.findByRole("heading", { name: "News 0" });
    await approachBottom();
    expect(await screen.findByText("More news couldn’t load")).toBeVisible();
    await approachBottom();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("heading", { name: "News 0" })).toBe(original);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("You’re all caught up")).toBeVisible();
    expect(vi.mocked(fetch).mock.calls[2][0]).toBe("/api/msn-feed?cursor=page-2");
  });

  it("does not launch duplicate concurrent requests or load more behind an inactive screen", async () => {
    let resolve!: (value: Response) => void;
    vi.mocked(fetch).mockResolvedValueOnce(response({ ...news, nextCursor: "page-2" }))
      .mockImplementationOnce(() => new Promise(done => { resolve = done; }));
    const { rerender, unmount } = render(<LiveHomepageFeed active={false} />);
    await screen.findByRole("heading", { name: "News 0" });
    await approachBottom();
    expect(fetch).toHaveBeenCalledOnce();
    rerender(<LiveHomepageFeed />);
    const observer = observers.find(item => !item.disconnected)!;
    act(() => {
      observer.callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
      observer.callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    });
    expect(fetch).toHaveBeenCalledTimes(2);
    const signal = vi.mocked(fetch).mock.calls[1][1]?.signal;
    unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => resolve(response()));
  });

  it("skips repeated pages but stops after three without new stories", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(response({ ...news, nextCursor: "page-2" }))
      .mockResolvedValueOnce(response({ ...news, nextCursor: "page-3" }))
      .mockResolvedValueOnce(response({ ...news, items: [], nextCursor: "page-4" }))
      .mockResolvedValueOnce(response({ ...news, nextCursor: "page-5" }));
    render(<LiveHomepageFeed />);
    await screen.findByRole("heading", { name: "News 0" });
    await approachBottom();
    expect(screen.queryByText("You’re all caught up")).not.toBeInTheDocument();
    await approachBottom();
    await approachBottom();
    expect(await screen.findByText("You’re all caught up")).toBeVisible();
    expect(screen.getByRole("region", { name: "Home feed" })).toHaveAttribute("data-article-count", "8");
    await approachBottom();
    expect(fetch).toHaveBeenCalledTimes(4);
  });

  it("recovers an expired server cursor with a new feed snapshot", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({ status: 410, ok: false } as Response).mockResolvedValueOnce(response());
    expect(await fetchMsnFeed(new AbortController().signal, "expired")).toEqual(news);
    expect(vi.mocked(fetch).mock.calls.map(call => call[0])).toEqual(["/api/msn-feed?cursor=expired", "/api/msn-feed"]);
  });

  it("computes elapsed time from publication dates, including older editorial stories", () => {
    const now = Date.parse("2026-10-21T06:00:00Z");
    expect(newsElapsedTime("2026-10-21T06:00:00Z", now)).toBe("Now");
    expect(newsElapsedTime("2026-10-21T05:29:00Z", now)).toBe("31m");
    expect(newsElapsedTime("2026-10-21T04:00:00Z", now)).toBe("2h");
    expect(newsElapsedTime("2026-10-19T06:00:00Z", now)).toBe("2d");
    expect(newsElapsedTime("2026-07-08T12:00:00Z", now)).toBe("Jul 8");
  });
});
