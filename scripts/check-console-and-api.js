#!/usr/bin/env node
/**
 * Script to navigate to https://localhost:3001/ and capture:
 * - Console messages (log, warn, error)
 * - Network requests (especially the data model list API)
 * - Page snapshot after load
 *
 * Run: node scripts/check-console-and-api.js
 * Requires: npm install puppeteer (or pnpm add -D puppeteer)
 */

import puppeteer from "puppeteer";

const URL = "https://localhost:3001/";
const DATA_MODEL_API_PATTERN = /models\/datamodels\/list/;

const consoleMessages = [];
const networkRequests = [];
const networkResponses = [];

async function main() {
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: "new",
      args: ["--ignore-certificate-errors", "--no-sandbox"],
    });

    const page = await browser.newPage();

    // Capture console messages
    page.on("console", (msg) => {
      const type = msg.type();
      const text = msg.text();
      const args = msg.args();
      consoleMessages.push({
        type,
        text,
        location: msg.location(),
      });
    });

    // Capture network requests
    page.on("request", (request) => {
      const url = request.url();
      if (DATA_MODEL_API_PATTERN.test(url) || url.includes("localhost:3001")) {
        networkRequests.push({
          url,
          method: request.method(),
          resourceType: request.resourceType(),
        });
      }
    });

    // Capture network responses (especially for data model API)
    page.on("response", async (response) => {
      const url = response.url();
      if (DATA_MODEL_API_PATTERN.test(url)) {
        try {
          const status = response.status();
          const statusText = response.statusText();
          let body = null;
          try {
            body = await response.text();
          } catch {
            body = "[Unable to read body]";
          }
          networkResponses.push({
            url,
            status,
            statusText,
            ok: response.ok(),
            body: body.substring(0, 2000),
          });
        } catch (e) {
          networkResponses.push({
            url,
            error: String(e),
          });
        }
      }
    });

    console.log("Navigating to", URL, "...\n");

    await page.goto(URL, {
      waitUntil: "networkidle2",
      timeout: 15000,
    });

    // Wait a bit more for any async API calls
    await new Promise((r) => setTimeout(r, 3000));

    // Print results
    console.log("=".repeat(80));
    console.log("CONSOLE MESSAGES");
    console.log("=".repeat(80));

    if (consoleMessages.length === 0) {
      console.log("(No console messages captured)\n");
    } else {
      for (const m of consoleMessages) {
        const prefix =
          m.type === "error"
            ? "ERROR: "
            : m.type === "warning"
              ? "WARN:  "
              : "LOG:   ";
        console.log(`${prefix}${m.text}`);
        if (m.location?.url) {
          console.log(`        at ${m.location.url}:${m.location.lineNumber || "?"}`);
        }
        console.log("");
      }
    }

    console.log("=".repeat(80));
    console.log("DATA MODEL API REQUESTS");
    console.log("=".repeat(80));

    const dmRequests = networkRequests.filter((r) =>
      DATA_MODEL_API_PATTERN.test(r.url)
    );
    if (dmRequests.length === 0) {
      console.log("(No data model list API requests detected)\n");
    } else {
      for (const r of dmRequests) {
        console.log(`${r.method} ${r.url}`);
      }
      console.log("");
    }

    console.log("=".repeat(80));
    console.log("DATA MODEL API RESPONSES");
    console.log("=".repeat(80));

    if (networkResponses.length === 0) {
      console.log("(No data model list API responses captured)\n");
    } else {
      for (const r of networkResponses) {
        console.log(`URL: ${r.url}`);
        if (r.status !== undefined) {
          console.log(`Status: ${r.status} ${r.statusText || ""}`);
          console.log(`OK: ${r.ok}`);
        }
        if (r.error) {
          console.log(`Error: ${r.error}`);
        }
        if (r.body) {
          console.log("Body (first 2000 chars):");
          console.log(r.body);
        }
        console.log("");
      }
    }

    // Summary
    console.log("=".repeat(80));
    console.log("SUMMARY");
    console.log("=".repeat(80));
    const errors = consoleMessages.filter((m) => m.type === "error");
    const warns = consoleMessages.filter((m) => m.type === "warning");
    console.log(`Console errors: ${errors.length}`);
    console.log(`Console warnings: ${warns.length}`);
    console.log(`Data model API requests: ${dmRequests.length}`);
    console.log(`Data model API responses: ${networkResponses.length}`);
  } catch (err) {
    console.error("Error:", err.message);
    if (err.message?.includes("net::ERR_CONNECTION_REFUSED")) {
      console.error("\nIs the dev server running? Try: pnpm dev (or npm run dev)");
    }
  } finally {
    if (browser) await browser.close();
  }
}

main();
