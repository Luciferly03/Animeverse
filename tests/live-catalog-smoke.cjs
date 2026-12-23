const assert = require("node:assert/strict");

const normalize = value => String(value || "").normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

async function search(query) {
  const params = new URLSearchParams({
    q: query,
    type: "tv",
    order_by: "members",
    sort: "desc",
    limit: "100",
    page: "1",
    sfw: "true",
  });
  const response = await fetch("https://api.tenrai.org/v1/anime?" + params, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error("Tenrai live search failed for " + query + " (" + response.status + ")");
  const payload = await response.json();
  if (!Array.isArray(payload.data)) throw new Error("Tenrai returned no anime data array for " + query);
  return payload.data;
}

(async () => {
  const [demonSlayer, attackOnTitan] = await Promise.all([search("Demon Slayer"), search("Attack on Titan")]);
  const demonFound = demonSlayer.some(item => {
    if (String(item.type || "").toUpperCase() !== "TV") return false;
    const titles = [item.title, item.title_english, ...(Array.isArray(item.title_synonyms) ? item.title_synonyms : [])].map(normalize);
    return titles.some(title => title === "kimetsu no yaiba" || title === "demon slayer kimetsu no yaiba");
  });
  const titanFound = attackOnTitan.some(item => {
    if (String(item.type || "").toUpperCase() !== "TV") return false;
    const titles = [item.title, item.title_english, ...(Array.isArray(item.title_synonyms) ? item.title_synonyms : [])].map(normalize);
    return titles.some(title => title === "attack on titan" || title === "shingeki no kyojin");
  });
  assert.ok(demonFound, "Tenrai TV search must include Demon Slayer: Kimetsu no Yaiba");
  assert.ok(titanFound, "Tenrai TV search must include the main Attack on Titan TV series");
  assert.ok(!demonSlayer.some(item => String(item.type || "").toUpperCase() === "CM"), "Tenrai TV query must not return commercial entries");
  assert.ok(!attackOnTitan.some(item => String(item.type || "").toUpperCase() === "CM"), "Tenrai TV query must not return commercial entries");
  console.log("PASS: live Tenrai TV search includes Demon Slayer and Attack on Titan main series; no CM entries.");
})().catch(error => { console.error(error); process.exit(1); });
