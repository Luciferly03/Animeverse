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
      readingOptions: Object.freeze([
        Object.freeze({ label: "Read the uncovered pages", chapter: 157, page: 7 }),
        Object.freeze({ label: "Start the next full chapter", chapter: 158 })
      ]),
      mangaMalId: 96792,
      mangaTitle: "Demon Slayer: Kimetsu no Yaiba",
      volume: 18,
      note: "The film adapts chapters 140–157, but one guide identifies the remaining pages of chapter 157 as the strict handoff. Choose page 7 of chapter 157 to catch every page, or chapter 158 for the next full chapter.",
      sources: Object.freeze([
        Object.freeze({ label: "Anime Filler Guide", url: "https://www.animefillerguide.com/anime/demon-slayer/" }),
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
    "16498": Object.freeze({
      animePart: "Season 1",
      adaptedThrough: 34,
      nextChapter: 35,
      mangaMalId: 23390,
      mangaTitle: "Attack on Titan",
      volume: 9,
      note: "Season 1 adapts through chapter 34. Continue at chapter 35 in volume 9.",
      sources: Object.freeze([
        Object.freeze({ label: "Anime Filler Guide", url: "https://www.animefillerguide.com/anime/attack-on-titan/" }),
        Object.freeze({ label: "Shonen Corner", url: "https://www.shonencorner.com/attack-on-titan/manga/" })
      ])
    }),
    "25777": Object.freeze({
      animePart: "Season 2",
      adaptedThrough: 50,
      nextChapter: 51,
      mangaMalId: 23390,
      mangaTitle: "Attack on Titan",
      volume: 13,
      note: "Season 2 adapts through chapter 50. Continue at chapter 51 in volume 13.",
      sources: Object.freeze([
        Object.freeze({ label: "Shonen Corner", url: "https://www.shonencorner.com/attack-on-titan/manga/" }),
        Object.freeze({ label: "Attack on Titan Store Guide", url: "https://tiendaattackontitan.com/guias/donde-seguir-el-manga-tras-el-anime" })
      ])
    }),
    "35760": Object.freeze({
      animePart: "Season 3 · Part 1",
      adaptedThrough: 72,
      nextChapter: 73,
      mangaMalId: 23390,
      mangaTitle: "Attack on Titan",
      volume: 18,
      note: "Season 3 Part 1 adapts through chapter 72. Continue at chapter 73 in volume 18.",
      sources: Object.freeze([
        Object.freeze({ label: "Shonen Corner", url: "https://www.shonencorner.com/attack-on-titan/manga/" }),
        Object.freeze({ label: "Yomoru", url: "https://yomoru.com/series/attack-on-titan/" })
      ])
    }),
    "38524": Object.freeze({
      animePart: "Season 3 · Part 2",
      adaptedThrough: 90,
      nextChapter: 91,
      mangaMalId: 23390,
      mangaTitle: "Attack on Titan",
      volume: 23,
      note: "Season 3 Part 2 adapts through chapter 90. Continue at chapter 91 in volume 23.",
      sources: Object.freeze([
        Object.freeze({ label: "Shonen Corner", url: "https://www.shonencorner.com/attack-on-titan/manga/" }),
        Object.freeze({ label: "Kitanime", url: "https://kitanime.com/anime-to-manga/attack-on-titan" })
      ])
    }),
    "40028": Object.freeze({
      animePart: "The Final Season · Part 1",
      adaptedThrough: 116,
      nextChapter: 117,
      mangaMalId: 23390,
      mangaTitle: "Attack on Titan",
      volume: 29,
      note: "The Final Season Part 1 ends at chapter 116. Continue at chapter 117 in volume 29.",
      sources: Object.freeze([
        Object.freeze({ label: "Kitanime", url: "https://kitanime.com/anime-to-manga/attack-on-titan" }),
        Object.freeze({ label: "Post Apocalyptic Media", url: "https://www.postapocalypticmedia.com/attack-on-titan-season-4-episode-28-ends-manga-chapter/" })
      ])
    }),
    "48583": Object.freeze({
      animePart: "The Final Season · Part 2",
      adaptedThrough: 130,
      nextChapter: 131,
      mangaMalId: 23390,
      mangaTitle: "Attack on Titan",
      volume: 33,
      note: "The Final Season Part 2 adapts through chapter 130. Continue at chapter 131 in volume 33.",
      sources: Object.freeze([
        Object.freeze({ label: "Kitanime", url: "https://kitanime.com/anime-to-manga/attack-on-titan" }),
        Object.freeze({ label: "ComicBook", url: "https://comicbook.com/anime/news/attack-on-titan-final-season-part-3-manga-where-to-start/" })
      ])
    }),
    "44511": Object.freeze({
      animePart: "Season 1",
      adaptedThrough: 38,
      readingOptions: Object.freeze([
        Object.freeze({ label: "Catch the remaining pages", chapter: 38, page: 23 }),
        Object.freeze({ label: "Jump to the next chapter", chapter: 39 })
      ]),
      mangaMalId: 116778,
      mangaTitle: "Chainsaw Man",
      volume: 5,
      note: "Episode 12 adapts through page 22 of chapter 38. Read chapter 38 page 23 to catch the remaining pages, or start at chapter 39 for the next full chapter.",
      sources: Object.freeze([
        Object.freeze({ label: "Anime Filler Guide", url: "https://www.animefillerguide.com/anime/chainsaw-man/" }),
        Object.freeze({ label: "Where Does the Anime Leave Off?", url: "https://wheredoestheanimeleaveoff.com/chainsaw-man-manga-after-anime/" })
      ])
    }),
    "32182": Object.freeze({
      animePart: "Season 1",
      adaptedThrough: 50,
      nextChapter: 51,
      mangaMalId: 60783,
      mangaTitle: "Mob Psycho 100",
      volume: 6,
      note: "Season 1 adapts chapters 1–50. Continue at chapter 51 in volume 6.",
      sources: Object.freeze([
        Object.freeze({ label: "Kitanime", url: "https://kitanime.com/anime-to-manga/mob-psycho-100" }),
        Object.freeze({ label: "Where Does the Anime Leave Off?", url: "https://wheredoestheanimeleaveoff.com/where-does-the-mob-psycho-100-anime-leave-off-in-the-manga/" })
      ])
    }),
    "37510": Object.freeze({
      animePart: "Season 2",
      adaptedThrough: 91,
      nextChapter: 92,
      mangaMalId: 60783,
      mangaTitle: "Mob Psycho 100",
      volume: 13,
      note: "Season 2 adapts through chapter 91. Continue at chapter 92 in volume 13.",
      sources: Object.freeze([
        Object.freeze({ label: "Kitanime", url: "https://kitanime.com/anime-to-manga/mob-psycho-100" }),
        Object.freeze({ label: "Where Does the Anime Leave Off?", url: "https://wheredoestheanimeleaveoff.com/where-does-the-mob-psycho-100-anime-leave-off-in-the-manga/" })
      ])
    }),
    "50172": Object.freeze({
      animePart: "Season 3",
      adaptedThrough: 101,
      complete: true,
      mangaMalId: 60783,
      mangaTitle: "Mob Psycho 100",
      volume: 16,
      note: "Season 3 adapts the manga through its final chapter, 101. The Reigen spin-off is separate from the main story.",
      sources: Object.freeze([
        Object.freeze({ label: "Kitanime", url: "https://kitanime.com/anime-to-manga/mob-psycho-100" }),
        Object.freeze({ label: "Where Does the Anime Leave Off?", url: "https://wheredoestheanimeleaveoff.com/where-does-the-mob-psycho-100-anime-leave-off-in-the-manga/" })
      ])
    }),
    "38883": Object.freeze({
      animePart: "Haikyu!! TO THE TOP",
      adaptedThrough: 292,
      nextChapter: 293,
      mangaMalId: 35243,
      mangaTitle: "Haikyu!!",
      volume: 33,
      note: "The TV anime reaches chapter 292. Continue at chapter 293 in volume 33; the Dumpster Battle film adapts the next arc.",
      sources: Object.freeze([
        Object.freeze({ label: "Anime Filler Guide", url: "https://www.animefillerguide.com/anime/haikyuu/" }),
        Object.freeze({ label: "AnimeHalo", url: "https://animehalo.com/manga-after-anime" })
      ])
    }),
    "52588": Object.freeze({
      animePart: "Season 1",
      adaptedThrough: 38,
      nextChapter: 39,
      mangaMalId: 127907,
      mangaTitle: "Kaiju No. 8",
      volume: 5,
      note: "Season 1 adapts through chapter 38. Continue at chapter 39 in volume 5.",
      sources: Object.freeze([
        Object.freeze({ label: "Anime Filler Guide", url: "https://www.animefillerguide.com/anime/kaiju-no-8/" }),
        Object.freeze({ label: "Shonen Corner", url: "https://www.shonencorner.com/kaiju-no-8/where-to-read/" })
      ])
    }),
    "59177": Object.freeze({
      animePart: "Season 2",
      adaptedThrough: 82,
      nextChapter: 83,
      readingOptions: Object.freeze([
        Object.freeze({ label: "Catch up on skipped material", chapter: 79 }),
        Object.freeze({ label: "Start the next full chapter", chapter: 83 })
      ]),
      mangaMalId: 127907,
      mangaTitle: "Kaiju No. 8",
      volume: 11,
      note: "Season 2 reaches chapter 82 but skips chapters 79–80 and the opening pages of chapter 81. Read the skipped material first, then continue at chapter 83 in volume 11.",
      sources: Object.freeze([
        Object.freeze({ label: "Anime Filler Guide", url: "https://www.animefillerguide.com/anime/kaiju-no-8/" }),
        Object.freeze({ label: "Shonen Corner", url: "https://www.shonencorner.com/kaiju-no-8/where-to-read/" })
      ])
    }),
    "51535": Object.freeze({
      animePart: "The Final Chapters",
      adaptedThrough: 139,
      complete: true,
      mangaMalId: 23390,
      mangaTitle: "Attack on Titan",
      volume: 34,
      note: "The anime adapts all 139 chapters. Volume 34 adds eight extra epilogue pages beyond the magazine chapter, but there is no next story chapter to continue with.",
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
