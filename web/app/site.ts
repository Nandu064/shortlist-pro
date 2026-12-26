// Read when a page is requested, because the address is not known at build time.
export const site = () =>
  new URL(process.env.APP_URL || "http://localhost:3000").origin;
// A copy on a laptop, or one that sets SEARCH_INDEX=no, stays out of search.
export const listed = () =>
  site().startsWith("https:") && process.env.SEARCH_INDEX !== "no";
export const name = "Shortlist";
export const headline = "Free Job Application Tracker";
export const about =
  "Keep every job application in one place. Shortlist shows what to do today, when to follow up and what gets replies. Free, private and without ads.";
