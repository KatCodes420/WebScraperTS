import { JSDOM } from "jsdom";
import pLimit from "p-limit";

export type ExtractedPageData = {
  url: string;
  heading: string;
  first_paragraph: string;
  outgoing_links: string[];
  image_urls: string[];
};

export class ConcurrentCrawler {
  private baseURL: string;
  private pages: Record<string, ExtractedPageData>;
  private limit: ReturnType<typeof pLimit>;
  private maxPages: number;
  private shouldStop: boolean;
  private allTasks: Set<Promise<void>>;

  constructor(
    baseURL: string,
    maxConcurrency: number,
    maxPages: number,
  ) {
    this.baseURL = baseURL;
    this.pages = {};
    this.limit = pLimit(maxConcurrency);
    this.maxPages = maxPages;
    this.shouldStop = false;
    this.allTasks = new Set();
  }

  private addPageVisit(normalizedURL: string): boolean {
    if (this.shouldStop) {
      return false;
    }

    if (this.pages[normalizedURL]) {
      return false;
    }

    if (Object.keys(this.pages).length >= this.maxPages) {
      this.shouldStop = true;
      console.log("Reached maximum number of pages to crawl.");
      return false;
    }

    return true;
  }

  private async getHTML(currentURL: string): Promise<string> {
    return await this.limit(async () => {
      try {
        const response = await fetch(currentURL, {
          headers: {
            "User-Agent": "BootCrawler/1.0",
          },
        });

        if (response.status >= 400) {
          console.error(
            `Error fetching ${currentURL}: HTTP ${response.status}`,
          );
          return "";
        }

        const contentType = response.headers.get("content-type");

        if (!contentType || !contentType.includes("text/html")) {
          console.error(
            `Error fetching ${currentURL}: expected text/html, got ${contentType}`,
          );
          return "";
        }

        return await response.text();
      } catch (error) {
        console.error(`Error fetching ${currentURL}:`, error);
        return "";
      }
    });
  }

  private async crawlPage(currentURL: string): Promise<void> {
    if (this.shouldStop) {
      return;
    }

    let baseURLObj: URL;
    let currentURLObj: URL;

    try {
      baseURLObj = new URL(this.baseURL);
      currentURLObj = new URL(currentURL);
    } catch {
      return;
    }

    if (baseURLObj.hostname !== currentURLObj.hostname) {
      return;
    }

    const normalizedURL = normalizeURL(currentURL);
    const isNewPage = this.addPageVisit(normalizedURL);

    if (!isNewPage) {
      return;
    }

    console.log(`Crawling: ${currentURL}`);

    const html = await this.getHTML(currentURL);

    if (html === "") {
      return;
    }

    const data = extractPageData(html, currentURL);

    this.pages[normalizedURL] = data;

    const crawlPromises = data.outgoing_links.map((nextURL) => {
      const task = this.crawlPage(nextURL);

      this.allTasks.add(task);

      task.finally(() => {
        this.allTasks.delete(task);
      });

      return task;
    });

    await Promise.all(crawlPromises);
  }

  public async crawl(): Promise<Record<string, ExtractedPageData>> {
    const rootTask = this.crawlPage(this.baseURL);

    this.allTasks.add(rootTask);

    rootTask.finally(() => {
      this.allTasks.delete(rootTask);
    });

    await rootTask;
    await Promise.all(this.allTasks);

    return this.pages;
  }
}

export async function crawlSiteAsync(
  baseURL: string,
  maxConcurrency: number,
  maxPages: number,
): Promise<Record<string, ExtractedPageData>> {
  const crawler = new ConcurrentCrawler(
    baseURL,
    maxConcurrency,
    maxPages,
  );

  return await crawler.crawl();
}

export function normalizeURL(url: string): string {
  const parsedURL = new URL(url);

  let normalizedURL = parsedURL.hostname + parsedURL.pathname;

  if (normalizedURL.endsWith("/")) {
    normalizedURL = normalizedURL.slice(0, -1);
  }

  return normalizedURL;
}

export async function getHTML(url: string): Promise<string> {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "BootCrawler/1.0",
      },
    });

    if (response.status >= 400) {
      console.error(`Error fetching ${url}: HTTP ${response.status}`);
      return "";
    }

    const contentType = response.headers.get("content-type");

    if (!contentType || !contentType.includes("text/html")) {
      console.error(
        `Error fetching ${url}: expected text/html, got ${contentType}`,
      );
      return "";
    }

    return await response.text();
  } catch (error) {
    console.error(`Error fetching ${url}:`, error);
    return "";
  }
}

export function getHeadingFromHTML(html: string): string {
  const dom = new JSDOM(html);
  const document = dom.window.document;

  const h1 = document.querySelector("h1");

  if (h1) {
    return h1.textContent ?? "";
  }

  const h2 = document.querySelector("h2");

  if (h2) {
    return h2.textContent ?? "";
  }

  return "";
}

export function getFirstParagraphFromHTML(html: string): string {
  const dom = new JSDOM(html);
  const document = dom.window.document;

  const mainParagraph = document.querySelector("main p");

  if (mainParagraph) {
    return mainParagraph.textContent ?? "";
  }

  const firstParagraph = document.querySelector("p");

  if (firstParagraph) {
    return firstParagraph.textContent ?? "";
  }

  return "";
}

export function getURLsFromHTML(
  html: string,
  baseURL: string,
): string[] {
  const dom = new JSDOM(html);
  const document = dom.window.document;

  const links = document.querySelectorAll("a");
  const urls: string[] = [];

  for (const link of links) {
    const href = link.getAttribute("href");

    if (href === null) {
      continue;
    }

    try {
      const url = new URL(href, baseURL);
      urls.push(url.href);
    } catch {
      continue;
    }
  }

  return urls;
}

export function getImagesFromHTML(
  html: string,
  baseURL: string,
): string[] {
  const dom = new JSDOM(html);
  const document = dom.window.document;

  const images = document.querySelectorAll("img");
  const urls: string[] = [];

  for (const image of images) {
    const src = image.getAttribute("src");

    if (src === null) {
      continue;
    }

    try {
      const url = new URL(src, baseURL);
      urls.push(url.href);
    } catch {
      continue;
    }
  }

  return urls;
}

export function extractPageData(
  html: string,
  pageURL: string,
): ExtractedPageData {
  return {
    url: pageURL,
    heading: getHeadingFromHTML(html),
    first_paragraph: getFirstParagraphFromHTML(html),
    outgoing_links: getURLsFromHTML(html, pageURL),
    image_urls: getImagesFromHTML(html, pageURL),
  };
}