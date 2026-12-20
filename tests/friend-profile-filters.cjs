const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("friends.js", "utf8");
const match = source.match(/  function applyProfileFilter\(next, root = document\) \{[\s\S]*?\n  \}\n\n  document\.addEventListener\("click"/);
assert.ok(match, "applyProfileFilter must exist before the delegated click handler");
const functionSource = match[0].replace(/\n\n  document\.addEventListener\("click"$/, "");
const state = { profileFilter: "all" };
const applyProfileFilter = vm.runInNewContext("(" + functionSource.trim() + ")", { state });

function button(value) {
  const item = {
    dataset: { profileFilter: value },
    attributes: {},
    classes: new Set(),
    setAttribute(name, value) { this.attributes[name] = value; }
  };
  item.classList = { toggle(name, enabled) { enabled ? item.classes.add(name) : item.classes.delete(name); } };
  return item;
}
const buttons = ["all", "anime", "manga"].map(button);
function card(media) { return { dataset: { profileMedia: media }, hidden: false }; }
const cards = [card("anime"), card("manga"), card("anime")];
const empty = { hidden: true, textContent: "" };
const root = {
  querySelectorAll(selector) {
    if (selector === "[data-profile-filter]") return buttons;
    if (selector === ".av-friend-title-card[data-profile-media]") return cards;
    return [];
  },
  querySelector(selector) { return selector === ".av-friend-filter-empty" ? empty : null; }
};

applyProfileFilter("manga", root);
assert.equal(state.profileFilter, "manga");
assert.deepEqual(cards.map(item => item.hidden), [true, false, true]);
assert.deepEqual(buttons.map(item => item.attributes["aria-pressed"]), ["false", "false", "true"]);
assert.deepEqual(buttons.map(item => item.classes.has("active")), [false, false, true]);
assert.equal(empty.hidden, false);
assert.equal(empty.textContent, "");

applyProfileFilter("anime", root);
assert.deepEqual(cards.map(item => item.hidden), [false, true, false]);
assert.equal(empty.hidden, true);

applyProfileFilter("all", root);
assert.deepEqual(cards.map(item => item.hidden), [false, false, false]);
assert.deepEqual(buttons.map(item => item.attributes["aria-pressed"]), ["true", "false", "false"]);

applyProfileFilter("manga", { ...root, querySelectorAll: () => [], querySelector: () => empty });
assert.equal(empty.hidden, false);
assert.equal(empty.textContent, "No manga titles in this collection yet.");

console.log("Social collection filters: PASS (all/anime/manga, active state, empty state).");
