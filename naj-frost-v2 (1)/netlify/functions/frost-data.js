const https = require("https");
const http = require("http");

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith("https") ? https : http;
    const req = client.get(url, { headers: { "User-Agent": "NAJTruckingFrostMonitor/1.0" } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return fetchUrl(res.headers.location).then(resolve).catch(reject);
      }
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => resolve(data));
    });
    req.on("error", reject);
    req.setTimeout(10000, () => { req.destroy(); reject(new Error("Timeout")); });
  });
}

function stripHtml(html) {
  return html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#\d+;/g, "").replace(/\s+/g, " ").trim();
}

function extractSection(html, startTag, endTag) {
  const start = html.indexOf(startTag);
  if (start === -1) return "";
  const end = endTag ? html.indexOf(endTag, start) : html.length;
  return html.slice(start, end === -1 ? html.length : end);
}

function parseMDOT(html) {
  const results = [];
  const text = stripHtml(html).toLowerCase();

  // Determine overall status
  const isActive = text.includes("frost law") && (
    text.includes("in effect") || text.includes("are in effect") ||
    text.includes("has been posted") || text.includes("have been posted") ||
    text.includes("weight restriction") || text.includes("weight limitations")
  );
  const isLifted = text.includes("lifted") || text.includes("have been lifted") || text.includes("are lifted");

  // Try to find weight limits mentioned
  const weightMatch = text.match(/(\d{1,2}[,.]?\d{3})\s*(pound|lb)/i) ||
                      html.match(/(\d{1,2}[,.]?\d{3})\s*(pound|lb)/i);
  const weightLimit = weightMatch ? weightMatch[1].replace(",","") + " lbs" : null;

  // Try to find dates
  const dateMatch = text.match(/(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2},?\s+\d{4}/i);
  const liftMatch = text.match(/lift(?:ed|ing)?\s+(?:on|around|by|approximately)?\s*((january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2})/i);

  if (isActive || isLifted || text.includes("frost")) {
    results.push({
      title: isActive ? "Michigan Frost Laws In Effect" : isLifted ? "Michigan Frost Laws Lifted" : "Michigan Frost Law Status",
      status: isActive ? "ACTIVE" : isLifted ? "LIFTED" : "INFO",
      description: isActive
        ? "Spring frost laws are currently in effect on Michigan roads. Weight restrictions apply to protect road surfaces from freeze-thaw damage."
        : isLifted
        ? "Michigan spring frost law weight restrictions have been lifted. Normal weight limits are now in effect."
        : "Check MDOT for current Michigan frost law status.",
      source: "MDOT",
      date: dateMatch ? dateMatch[0] : new Date().toLocaleDateString(),
      weightLimit: isActive ? (weightLimit || "Reduced limits in effect") : null,
      normalLimit: "80,000 lbs",
      roadClass: "Local Roads, State Trunklines",
      liftDate: liftMatch ? liftMatch[1] : null,
      counties: "Statewide",
      url: "https://www.michigan.gov/mdot/travel/trucks-movers/frost-laws"
    });
  }

  // Look for county-specific mentions
  const COUNTIES = ["Wayne","Oakland","Macomb","Kent","Genesee","Ingham","Washtenaw","Ottawa","Saginaw","Muskegon","Kalamazoo","Calhoun","Monroe","Bay","Jackson","Berrien","Lapeer","Livingston","St. Clair","Allegan"];
  COUNTIES.forEach(county => {
    const cIdx = text.indexOf(county.toLowerCase());
    if (cIdx !== -1) {
      const snippet = text.slice(Math.max(0, cIdx - 100), cIdx + 200);
      if (snippet.includes("frost") || snippet.includes("weight") || snippet.includes("restrict")) {
        results.push({
          title: county + " County Restriction",
          status: snippet.includes("lifted") ? "LIFTED" : "ACTIVE",
          description: "Frost law restrictions apply in " + county + " County. Verify current status with MDOT before dispatch.",
          source: "MDOT",
          date: new Date().toLocaleDateString(),
          weightLimit: weightLimit,
          normalLimit: "80,000 lbs",
          roadClass: "Local Roads",
          liftDate: null,
          counties: county,
          url: "https://www.michigan.gov/mdot/travel/trucks-movers/frost-laws"
        });
      }
    }
  });

  // If we got nothing useful, return an INFO card
  if (results.length === 0) {
    results.push({
      title: "No Active Frost Law Restrictions Found",
      status: "INFO",
      description: "MDOT does not currently show active frost law restrictions. Frost laws typically run January through April. Verify directly with MDOT.",
      source: "MDOT",
      date: new Date().toLocaleDateString(),
      weightLimit: null,
      normalLimit: "80,000 lbs",
      roadClass: null,
      liftDate: null,
      counties: "Statewide",
      url: "https://www.michigan.gov/mdot/travel/trucks-movers/frost-laws"
    });
  }

  // Always add a compliance tip
  results.push({
    title: "Frost Law Compliance — Trucking Tips",
    status: "INFO",
    description: "During frost law season, local roads may have reduced weight limits. Contact county road commissions directly for the most current local restrictions.",
    source: "Michigan Trucking Association",
    date: new Date().toLocaleDateString(),
    weightLimit: null,
    normalLimit: "80,000 lbs",
    roadClass: "Local Roads",
    liftDate: null,
    counties: "Statewide",
    url: "https://www.mitrucking.org"
  });

  // Add MDOT permit info
  results.push({
    title: "OS/OW Permits During Frost Law Season",
    status: "INFO",
    description: "Oversize/overweight permits may be restricted or require additional approval during frost law season. Contact MDOT permits office before dispatch.",
    source: "MDOT OS/OW Permits",
    date: new Date().toLocaleDateString(),
    weightLimit: null,
    normalLimit: null,
    roadClass: "State Trunklines",
    liftDate: null,
    counties: "Statewide",
    url: "https://www.michigan.gov/mdot/travel/trucks-movers/oversize-overweight-permits"
  });

  return results.slice(0, 4);
}

exports.handler = async function (event) {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
  };

  if (event.httpMethod === "OPTIONS") return { statusCode: 200, headers, body: "" };

  try {
    const html = await fetchUrl("https://www.michigan.gov/mdot/travel/trucks-movers/frost-laws");
    const data = parseMDOT(html);
    return { statusCode: 200, headers, body: JSON.stringify({ ok: true, data, fetched: new Date().toISOString() }) };
  } catch (err) {
    // Fallback if MDOT is unreachable
    const fallback = [
      {
        title: "MDOT Data Temporarily Unavailable",
        status: "INFO",
        description: "Could not reach MDOT servers. Please check michigan.gov/mdot directly for current frost law status.",
        source: "MDOT", date: new Date().toLocaleDateString(),
        weightLimit: null, normalLimit: "80,000 lbs", roadClass: null, liftDate: null,
        counties: "Statewide", url: "https://www.michigan.gov/mdot/travel/trucks-movers/frost-laws"
      }
    ];
    return { statusCode: 200, headers, body: JSON.stringify({ ok: false, data: fallback, error: err.message }) };
  }
};
