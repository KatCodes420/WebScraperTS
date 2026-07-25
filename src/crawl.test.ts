import { describe, expect, test } from "vitest";
import {
  normalizeURL,
  getHeadingFromHTML,
  getFirstParagraphFromHTML,
  getURLsFromHTML,
  getImagesFromHTML,
  extractPageData,
  normalizeURL,
  getHeadingFromHTML,
  getFirstParagraphFromHTML,
} from "./crawl";

describe("normalizeURL", () => {
  test("removes https://", () => {
    expect(normalizeURL("https://www.boot.dev/blog/path")).toBe(
      "www.boot.dev/blog/path"
    );
  });

  test("removes http://", () => {
    expect(normalizeURL("http://www.boot.dev/blog/path")).toBe(
      "www.boot.dev/blog/path"
    );
  });

  test("removes trailing slash", () => {
    expect(normalizeURL("https://www.boot.dev/blog/path/")).toBe(
      "www.boot.dev/blog/path"
    );
  });
});

describe("getHeadingFromHTML", () => {
  test("returns h1 text", () => {
    const inputBody =
      "<html><body><h1>Test Title</h1></body></html>";

    const actual = getHeadingFromHTML(inputBody);

    expect(actual).toEqual("Test Title");
  });

  test("falls back to h2 when h1 is missing", () => {
    const inputBody =
      "<html><body><h2>Fallback Title</h2></body></html>";

    const actual = getHeadingFromHTML(inputBody);

    expect(actual).toEqual("Fallback Title");
  });

  test("returns empty string when h1 and h2 are missing", () => {
    const inputBody =
      "<html><body><p>No heading here.</p></body></html>";

    const actual = getHeadingFromHTML(inputBody);

    expect(actual).toEqual("");
  });
});

describe("getFirstParagraphFromHTML", () => {
  test("returns the first paragraph", () => {
    const inputBody = `
      <html>
        <body>
          <p>First paragraph.</p>
          <p>Second paragraph.</p>
        </body>
      </html>
    `;

    const actual = getFirstParagraphFromHTML(inputBody);

    expect(actual).toEqual("First paragraph.");
  });

  test("prioritizes paragraph inside main", () => {
    const inputBody = `
      <html>
        <body>
          <p>Outside paragraph.</p>
          <main>
            <p>Main paragraph.</p>
          </main>
        </body>
      </html>
    `;

    const actual = getFirstParagraphFromHTML(inputBody);

    expect(actual).toEqual("Main paragraph.");
  });
  
  describe("getURLsFromHTML", () => {
  test("converts relative URLs to absolute URLs", () => {
    const inputURL = "https://crawler-test.com";
    const inputBody = `
      <html>
        <body>
          <a href="/path/one">Boot.dev</a>
        </body>
      </html>
    `;

    const actual = getURLsFromHTML(inputBody, inputURL);
    const expected = ["https://crawler-test.com/path/one"];

    expect(actual).toEqual(expected);
  });

  test("finds all anchor tags", () => {
    const inputURL = "https://crawler-test.com";
    const inputBody = `
      <html>
        <body>
          <a href="/one">One</a>
          <a href="/two">Two</a>
          <a href="/three">Three</a>
        </body>
      </html>
    `;

    const actual = getURLsFromHTML(inputBody, inputURL);
    const expected = [
      "https://crawler-test.com/one",
      "https://crawler-test.com/two",
      "https://crawler-test.com/three",
    ];

    expect(actual).toEqual(expected);
  });

  test("handles absolute URLs", () => {
    const inputURL = "https://crawler-test.com";
    const inputBody = `
      <html>
        <body>
          <a href="https://example.com/page">Example</a>
          <a href="https://boot.dev">Boot.dev</a>
        </body>
      </html>
    `;

    const actual = getURLsFromHTML(inputBody, inputURL);
    const expected = [
      "https://example.com/page",
      "https://boot.dev/",
    ];

    expect(actual).toEqual(expected);
  });
});

describe("getImagesFromHTML", () => {
  test("converts relative image URLs to absolute URLs", () => {
    const inputURL = "https://crawler-test.com";
    const inputBody = `
      <html>
        <body>
          <img src="/logo.png" alt="Logo">
        </body>
      </html>
    `;

    const actual = getImagesFromHTML(inputBody, inputURL);
    const expected = ["https://crawler-test.com/logo.png"];

    expect(actual).toEqual(expected);
  });

  test("finds multiple images", () => {
    const inputURL = "https://crawler-test.com";
    const inputBody = `
      <html>
        <body>
          <img src="/logo.png" alt="Logo">
          <img src="/banner.jpg" alt="Banner">
          <img src="/icon.svg" alt="Icon">
        </body>
      </html>
    `;

    const actual = getImagesFromHTML(inputBody, inputURL);
    const expected = [
      "https://crawler-test.com/logo.png",
      "https://crawler-test.com/banner.jpg",
      "https://crawler-test.com/icon.svg",
    ];

    expect(actual).toEqual(expected);
  });

  test("ignores images with no src attribute", () => {
    const inputURL = "https://crawler-test.com";
    const inputBody = `
      <html>
        <body>
          <img alt="No source">
          <img src="/valid.png" alt="Valid image">
        </body>
      </html>
    `;

    const actual = getImagesFromHTML(inputBody, inputURL);
    const expected = ["https://crawler-test.com/valid.png"];

    expect(actual).toEqual(expected);
  });
});

describe("extractPageData", () => {
  test("extractPageData basic", () => {
    const inputURL = "https://crawler-test.com";

    const inputBody = `
      <html><body>
        <h1>Test Title</h1>
        <p>This is the first paragraph.</p>
        <a href="/link1">Link 1</a>
        <img src="/image1.jpg" alt="Image 1">
      </body></html>
    `;

    const actual = extractPageData(inputBody, inputURL);

    const expected = {
      url: "https://crawler-test.com",
      heading: "Test Title",
      first_paragraph: "This is the first paragraph.",
      outgoing_links: ["https://crawler-test.com/link1"],
      image_urls: ["https://crawler-test.com/image1.jpg"],
    };

    expect(actual).toEqual(expected);
  });

  test("extractPageData with multiple links and images", () => {
    const inputURL = "https://crawler-test.com/blog";

    const inputBody = `
      <html><body>
        <h1>Blog Post</h1>
        <p>Welcome to the blog.</p>
        <a href="/about">About</a>
        <a href="https://example.com">Example</a>
        <img src="/logo.png" alt="Logo">
        <img src="/banner.jpg" alt="Banner">
      </body></html>
    `;

    const actual = extractPageData(inputBody, inputURL);

    const expected = {
      url: "https://crawler-test.com/blog",
      heading: "Blog Post",
      first_paragraph: "Welcome to the blog.",
      outgoing_links: [
        "https://crawler-test.com/about",
        "https://example.com/",
      ],
      image_urls: [
        "https://crawler-test.com/logo.png",
        "https://crawler-test.com/banner.jpg",
      ],
    };

    expect(actual).toEqual(expected);
  });

  test("extractPageData handles missing content", () => {
    const inputURL = "https://crawler-test.com";

    const inputBody = `
      <html><body>
        <h2>Fallback Heading</h2>
      </body></html>
    `;

    const actual = extractPageData(inputBody, inputURL);

    const expected = {
      url: "https://crawler-test.com",
      heading: "Fallback Heading",
      first_paragraph: "",
      outgoing_links: [],
      image_urls: [],
    };

    expect(actual).toEqual(expected);
  });
});

  test("returns empty string when no paragraph exists", () => {
    const inputBody = `
      <html>
        <body>
          <h1>No paragraphs here.</h1>
        </body>
      </html>
    `;

    const actual = getFirstParagraphFromHTML(inputBody);

    expect(actual).toEqual("");
  });
});
