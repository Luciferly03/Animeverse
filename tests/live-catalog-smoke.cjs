const assert = require("node:assert/strict");

const normalize = value => String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const aliases = {
  "demon slayer": ["kimetsu no yaiba"],
  "attack on titan": ["shingeki no kyojin"],
};

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function search(query, type, orderBy) {
  const params = new URLSearchParams({ q: query, order_by: orderBy, sort: "desc", limit: "24", page: "1", sfw: "true" });
  if (type) params.set("type", type);
  const response = await fetch("https://api.tenrai.org/v1/anime?" + params, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error("Tenrai live search failed for " + query + " (" + response.status + ")");
  const payload = await response.json();
  if (!Array.isArray(payload.data)) throw new Error("Tenrai returned no anime data array for " + query);
  return payload.data;
}

function rank(items, query) {
  const variants = [normalize(query), ...(aliases[normalize(query)] || [])];
  const tokens = variants.map(value => value.split(/\s+/).filter(token => token.length > 1));
  return [...items].filter(item => String(item.type || "").toUpperCase() !== "CM").map((item, index) => {
    const primaryTitles = [item.title,item.title_english,item.title_japanese].map(normalize).filter(Boolean);
    const synonymTitles = (item.title_synonyms || []).map(normalize).filter(Boolean);
    const titles = [...primaryTitles,...synonymTitles];
    const titleTokens = [...new Set(titles.flatMap(title => title.split(/\s+/)))];
    const exact = variants.some(variant => primaryTitles.includes(variant)) ? 1 : 0;
    const phrase = variants.some(variant => primaryTitles.some(title => title.includes(variant))) ? 1 : 0;
    const coverage = Math.max(0, ...tokens.map(list => list.length ? list.filter(token => titleTokens.some(part => part === token || (token.length >= 5 && part.startsWith(token)))).length / list.length : 0));
    const relevant = exact || phrase || (coverage >= .75 && tokens.some(list => list.length > 1)) ? 1 : 0;
    const type = String(item.type || "").toUpperCase(), episodes = Number(item.episodes || 0), score = Number(item.score || 0), members = Number(item.members || 0);
    const penalty = (((type === "SPECIAL" || type === "TV SPECIAL" || type === "OVA") && episodes > 0 && episodes <= 2) ? 1 : 0) + (score > 0 && score < 6 ? 1 : 0);
    const format = ({TV:0,MOVIE:1,OVA:2,SPECIAL:3,"TV SPECIAL":3})[type] ?? 4;
    return {item,index,exact,phrase,relevant,coverage,penalty,format,score,members,popularity:Number(item.popularity)>0?Number(item.popularity):Infinity};
  }).sort((a,b)=>b.exact-a.exact||b.phrase-a.phrase||b.relevant-a.relevant||a.format-b.format||a.penalty-b.penalty||b.coverage-a.coverage||b.members-a.members||b.score-a.score||a.popularity-b.popularity||a.index-b.index).map(row=>row.item);
}

const titleNames = item => [item.title,item.title_english,item.title_japanese,...(item.title_synonyms || [])].map(normalize);
const isDemonMain = item => String(item.type || "").toUpperCase() === "TV" && titleNames(item).some(title => ["kimetsu no yaiba","demon slayer kimetsu no yaiba"].includes(title));
const isTitanSeasonTwo = item => String(item.type || "").toUpperCase() === "TV" && titleNames(item).some(title => /attack on titan season 2|shingeki no kyojin season 2/.test(title));
const isSkytreeSpecial = item => titleNames(item).some(title => title.includes("attack on skytree"));

(async () => {
  const queries = ["Demon Slayer","Attack on Titan"];
  const datasets = [];
  for (const query of queries) {
    const membersTv = await search(query,"tv","members");
    await delay(450);
    const scoreTv = await search(query,"tv","score");
    await delay(450);
    const broad = await search(query,null,"members");
    const merged = [...new Map([...membersTv,...scoreTv,...broad].map(item=>[item.mal_id,item])).values()];
    const ranked = rank(merged,query);
    console.log("LIVE TENRAI",query,JSON.stringify(ranked.slice(0,12).map(item=>({id:item.mal_id,title:item.title,title_english:item.title_english,title_japanese:item.title_japanese,title_synonyms:item.title_synonyms,type:item.type,score:item.score,members:item.members}))));
    datasets.push({query,merged,ranked});
    await delay(450);
  }
  const demon = datasets[0], titan = datasets[1];
  assert.ok(demon.merged.some(isDemonMain), "Live Tenrai search must include Demon Slayer: Kimetsu no Yaiba in its merged TV results");
  assert.ok(titan.merged.some(isTitanSeasonTwo), "Live Tenrai search must include Attack on Titan Season 2 in its merged TV results");
  assert.ok(isDemonMain(demon.ranked[0]), "Live-ranked Demon Slayer query must put the main TV series first; got " + JSON.stringify(demon.ranked.slice(0,5).map(item=>({title:item.title,title_english:item.title_english,score:item.score}))));
  const seasonIndex = titan.ranked.findIndex(isTitanSeasonTwo);
  const skytreeIndex = titan.ranked.findIndex(isSkytreeSpecial);
  assert.ok(seasonIndex >= 0, "Live-ranked Attack on Titan query must include Season 2");
  if (skytreeIndex >= 0) assert.ok(seasonIndex < skytreeIndex, "Attack on Titan Season 2 must rank above Attack on Skytree; top results: " + JSON.stringify(titan.ranked.slice(0,8).map(item=>({title:item.title,title_english:item.title_english,score:item.score}))));
  assert.ok(!datasets.some(set=>set.ranked.some(item=>String(item.type||"").toUpperCase()==="CM")), "Commercial entries must be excluded from live ranked search results");
  console.log("PASS: live Tenrai results are merged, alias-aware ranked, and main-series precedence is verified.");
})().catch(error => { console.error(error); process.exit(1); });
