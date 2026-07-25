import { crawlSiteAsync } from "./crawl";
import { writeJSONReport } from "./report";

async function main() {
  const args = process.argv.slice(2);

  if (args.length !== 3) {
    console.error(
      "Usage: npm run start <URL> <maxConcurrency> <maxPages>",
    );
    process.exit(1);
  }

  const baseURL = args[0];
  const maxConcurrency = Number(args[1]);
  const maxPages = Number(args[2]);

  if (!Number.isInteger(maxConcurrency) || maxConcurrency < 1) {
    console.error("maxConcurrency must be a positive integer");
    process.exit(1);
  }

  if (!Number.isInteger(maxPages) || maxPages < 1) {
    console.error("maxPages must be a positive integer");
    process.exit(1);
  }

  console.log(`Starting crawl at ${baseURL}`);
  console.log(`Max concurrency: ${maxConcurrency}`);
  console.log(`Max pages: ${maxPages}`);

  const pages = await crawlSiteAsync(
    baseURL,
    maxConcurrency,
    maxPages,
  );

  console.log("Finished crawling.");

  const firstPage = Object.values(pages)[0];

  if (firstPage) {
    console.log(
      `First page record: ${firstPage.url} - ${firstPage.heading}`,
    );
  }

  writeJSONReport(pages, "report.json");
}

main();