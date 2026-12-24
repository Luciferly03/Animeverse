(() => {
  // Curated anime-to-manga handoffs. Each record is included only when two
  // independent chapter guides agree on the adaptation endpoint and next chapter.
  // Unknown titles deliberately return null; never infer a chapter from episode counts.
  const records = Object.freeze({
    "52991": Object.freeze({
      animePart: "Season 1",
      adaptedThrough: 60,
      nextChapter: 61,
      mangaMalId: 126287,
      mangaTitle: "Frieren: Beyond Journey's End",
      volume: 7,
      note: "The season finale adapts through chapter 60. Continue with chapter 61.",
      sources: Object.freeze([
        Object.freeze({ label: "ONE Esports", url: "https://www.oneesports.gg/anime/where-does-frieren-anime-end-in-the-manga/" }),
        Object.freeze({ label: "Anime Filler Guide", url: "https://www.animefillerguide.com/anime/frieren-beyond-journeys-end/" })
      ])
    }),
    "59978": Object.freeze({
      animePart: "Season 2",
      adaptedThrough: 80,
      nextChapter: 81,
      mangaMalId: 126287,
      mangaTitle: "Frieren: Beyond Journey's End",
      volume: 9,
      note: "The season finale adapts through chapter 80. Continue with chapter 81.",
      sources: Object.freeze([
        Object.freeze({ label: "AnimeSparks", url: "https://www.animesparks.blog/tools/anime-manga-chapter-finder/frieren" }),
        Object.freeze({ label: "Anime Filler Guide", url: "https://www.animefillerguide.com/anime/frieren-beyond-journeys-end/" })
      ])
    })
  });

  window.AVMangaBridge = Object.freeze({
    get(animeMalId) {
      return records[String(animeMalId)] || null;
    },
    entries() {
      return Object.values(records);
    }
  });
})();
