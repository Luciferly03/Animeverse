(() => {
  // Curated anime-to-manga handoffs. Every chapter endpoint has at least two
  // independent chapter-guide sources. Partial-chapter and complete-adaptation
  // cases are represented explicitly; unknown titles return null.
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
    }),
    "55701": Object.freeze({
      animePart: "Hashira Training Arc",
      adaptedThrough: 139,
      nextChapter: 140,
      mangaMalId: 96792,
      mangaTitle: "Demon Slayer: Kimetsu no Yaiba",
      volume: 16,
      note: "The TV arc ends at chapter 139. Start the Infinity Castle story at chapter 140.",
      sources: Object.freeze([
        Object.freeze({ label: "ComingSoon", url: "https://www.comingsoon.net/guides/news/1786483-demon-slayer-where-to-start-infinity-castle-arc-manga-season-5-chapters?noamp=mobile" }),
        Object.freeze({ label: "iTechGuides", url: "https://www.itechguides.com/how-to-read-the-demon-slayer-manga-after-watching-the-anime/" })
      ])
    }),
    "59192": Object.freeze({
      animePart: "Infinity Castle · Part 1",
      adaptedThrough: 157,
      nextChapter: 158,
      mangaMalId: 96792,
      mangaTitle: "Demon Slayer: Kimetsu no Yaiba",
      volume: 18,
      note: "The first Infinity Castle film covers through chapter 157. Continue at chapter 158.",
      sources: Object.freeze([
        Object.freeze({ label: "GamesRadar+", url: "https://www.gamesradar.com/entertainment/anime-movies/demon-slayer-manga-where-to-continue-reading-after-infinity-castle/" }),
        Object.freeze({ label: "FUN! JAPAN", url: "https://www.fun-japan.jp/en/articles/14841" })
      ])
    }),
    "51009": Object.freeze({
      animePart: "Season 2",
      adaptedThrough: 137,
      nextChapter: 138,
      mangaMalId: 113138,
      mangaTitle: "Jujutsu Kaisen",
      volume: 16,
      note: "Season 2 reaches chapter 137, including the setup for the next arc. Continue at chapter 138.",
      sources: Object.freeze([
        Object.freeze({ label: "The Escapist", url: "https://www.escapistmagazine.com/what-chapter-does-jujutsu-kaisen-season-2-end-on/" }),
        Object.freeze({ label: "ComingSoon", url: "https://www.comingsoon.net/guides/news/1422724-jujutsu-kaisen-season-2-where-to-start-manga-after-shibuya-incident-arc" })
      ])
    }),
    "11061": Object.freeze({
      animePart: "2011 anime",
      adaptedThrough: 339,
      nextChapter: 340,
      mangaMalId: 26,
      mangaTitle: "Hunter x Hunter",
      volume: 32,
      note: "The 2011 anime concludes with chapter 339. Continue at chapter 340.",
      sources: Object.freeze([
        Object.freeze({ label: "Anime Filler Guide", url: "https://www.animefillerguide.com/anime/hunter-x-hunter-2011/" }),
        Object.freeze({ label: "Kitanime", url: "https://kitanime.com/anime-to-manga/hunter-x-hunter" })
      ])
    }),
    "49387": Object.freeze({
      animePart: "Season 2",
      adaptedThrough: 101,
      nextChapter: 101,
      nextChapterPage: 1,
      mangaMalId: 642,
      mangaTitle: "Vinland Saga",
      volume: 15,
      note: "The finale adapts only the closing pages of chapter 101. Restart at page 1 of chapter 101 to catch the opening material.",
      sources: Object.freeze([
        Object.freeze({ label: "Anime Filler Guide", url: "https://www.animefillerguide.com/anime/vinland-saga/" }),
        Object.freeze({ label: "Kitanime", url: "https://kitanime.com/anime-to-manga/vinland-saga" })
      ])
    }),
    "57555": Object.freeze({
      animePart: "Reze Arc movie",
      adaptedThrough: 52,
      nextChapter: 53,
      mangaMalId: 116778,
      mangaTitle: "Chainsaw Man",
      volume: 7,
      note: "The film adapts the Bomb Girl arc through chapter 52. Continue with chapter 53.",
      sources: Object.freeze([
        Object.freeze({ label: "GamesRadar+", url: "https://www.gamesradar.com/entertainment/anime-movies/chainsaw-man-manga-continue-reading-after-reze-arc-movie-chapter-numbers/" }),
        Object.freeze({ label: "The DopeZone", url: "https://thedopezone.com/where-to-start-chainsaw-man-manga-after-reze-arc-movie.html" })
      ])
    }),
    "51535": Object.freeze({
      animePart: "The Final Chapters",
      adaptedThrough: 139,
      complete: true,
      mangaMalId: 23390,
      mangaTitle: "Attack on Titan",
      volume: 34,
      note: "The anime adapts the complete manga through its final chapter. There is no continuation chapter after the anime.",
      sources: Object.freeze([
        Object.freeze({ label: "Anime Filler Guide", url: "https://www.animefillerguide.com/anime/attack-on-titan/" }),
        Object.freeze({ label: "Kitanime", url: "https://kitanime.com/anime-to-manga/attack-on-titan" })
      ])
    }),
    "58567": Object.freeze({
      animePart: "Season 2 · Arise from the Shadow",
      adaptedThrough: 110,
      readingOptions: Object.freeze([
        Object.freeze({ label: "Catch skipped material", chapter: 108, page: 20 }),
        Object.freeze({ label: "Jump to the next story arc", chapter: 111 })
      ]),
      mangaMalId: 121496,
      mangaTitle: "Solo Leveling",
      volume: 8,
      note: "The finale reaches chapter 110, but the anime moves or omits a few scenes. Start at chapter 108 page 20 to catch the missing material, or chapter 111 to jump straight into the Ahjin Guild arc.",
      sources: Object.freeze([
        Object.freeze({ label: "Anime Filler Guide", url: "https://www.animefillerguide.com/anime/solo-leveling/" }),
        Object.freeze({ label: "ComicBook", url: "https://comicbook.com/anime/news/where-to-read-solo-leveling-after-season-2-finale-explainer/" }),
        Object.freeze({ label: "Shonen Corner", url: "https://www.shonencorner.com/solo-leveling/where-to-read/" }),
        Object.freeze({ label: "Weekend Anime", url: "https://weekend-anime.jp/en/solo-leveling-after-season-2-reading-guide/" })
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
