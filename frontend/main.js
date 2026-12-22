import { h, mount, Provider, Effect } from "./laf/index.js";
import {
  AuthContext,
  CefrListContext,
  HomeContext,
  NavContext,
  PhraseListContext,
  PracticeContext,
  SearchContext,
  SentenceContext,
  VerbGroupsContext,
  VociListContext,
} from "./contexts.js";
import { AppHeader } from "./components/app/AppHeader.js";
import { CefrLists } from "./components/word-lists/CefrLists.js";
import { Home } from "./components/home/Home.js";
import { Landing } from "./components/landing/Landing.js";
import { PhraseList } from "./components/phrases/PhraseList.js";
import { Practice } from "./components/practice/Practice.js";
import { SearchPage } from "./components/search/SearchPage.js";
import { VerbGroups } from "./components/grammar/VerbGroups.js";
import { VociList } from "./components/vocabulary/VociList.js";
import { createAuthModel } from "./models/AuthModel.js";
import { createCefrListModel } from "./models/CefrListModel.js";
import { createHomeModel } from "./models/HomeModel.js";
import { createNavModel } from "./models/NavModel.js";
import { createPhraseListModel } from "./models/PhraseListModel.js";
import { createPracticeModel } from "./models/PracticeModel.js";
import { createSearchModel } from "./models/SearchModel.js";
import { createSentenceModel } from "./models/SentenceModel.js";
import { createVerbGroupsModel } from "./models/VerbGroupsModel.js";
import { createVociListModel } from "./models/VociListModel.js";
import * as authService from "./services/authService.js";
import * as cefrListService from "./services/cefrListService.js";
import * as dictionaryService from "./services/dictionaryService.js";
import * as phraseService from "./services/phraseService.js";
import * as sentenceService from "./services/sentenceService.js";
import * as tagService from "./services/tagService.js";
import * as vociService from "./services/vociService.js";

const auth = createAuthModel(authService);
const nav = createNavModel(location.hash);
const usesAi = () => auth.user.subscribe()?.usesAiFeatures === true;
// example sentences the AI suggests in the word editor
const exampleAi = { available: usesAi, suggestExample: sentenceService.suggestExample };
// the word and phrase editors suggest the user's tags
const vociApi = { ...vociService, getTags: tagService.getTags };
const phraseApi = { ...phraseService, getTags: tagService.getTags };
const vociList = createVociListModel(vociApi, dictionaryService, () => new Date(), exampleAi);
const practice = createPracticeModel(vociApi, dictionaryService, undefined, undefined, exampleAi, phraseService);
const search = createSearchModel(dictionaryService, vociList);
const phrases = createPhraseListModel(phraseApi);
// the word lists mark the words the user has and add new ones to them
const cefrLists = createCefrListModel(cefrListService, vociList);
const verbGroups = createVerbGroupsModel(nav);
const sentences = createSentenceModel(sentenceService, usesAi, phraseService);
const home = createHomeModel({
  vociList,
  practice,
  sentences,
  navigate: (page) => {
    location.hash = `#/${page}`;
  },
});

// the result page has its own hash, so nav links and the browser's back button leave it
const SEARCH_HASH = "#/search";
window.addEventListener("hashchange", () => {
  nav.sync(location.hash);
  if (location.hash !== SEARCH_HASH) search.close();
});
new Effect(() => {
  if (search.open.subscribe()) location.hash = SEARCH_HASH;
});

// words and phrases are only available to logged in users; (re)load them when a page is opened
new Effect(() => {
  if (!auth.user.subscribe()) {
    vociList.clear();
    phrases.clear();
    cefrLists.clear();
    practice.clear();
    search.clear();
    sentences.clear();
    home.clear();
  } else if (nav.page.subscribe() === "practice") {
    practice.load();
  } else {
    sentences.close();
    // the phrases page loads only phrases, the word lists page the lists and the user's words (see
    // CefrListModel.js); the grammar page is static
    if (nav.page.peek() === "phrases") phrases.load();
    else if (nav.page.peek() === "lists") cefrLists.load();
    else if (nav.page.peek() !== "grammar") vociList.load();
    // the level history is only shown on the word list; reloading it there also picks up practice
    if (nav.page.peek() === "words") vociList.timeline.load();
  }
});
auth.init();

const pages = { home: Home, words: VociList, phrases: PhraseList, lists: CefrLists, practice: Practice, grammar: VerbGroups };

function App() {
  return h(
    Provider,
    { context: AuthContext, value: auth },
    h(
      Provider,
      { context: NavContext, value: nav },
      h(
        Provider,
        { context: VociListContext, value: vociList },
        h(
          Provider,
          { context: PhraseListContext, value: phrases },
          h(
            Provider,
            { context: CefrListContext, value: cefrLists },
            h(
              Provider,
              { context: PracticeContext, value: practice },
              h(
                Provider,
                { context: SentenceContext, value: sentences },
                h(
                  Provider,
                  { context: HomeContext, value: home },
                  h(
                    Provider,
                    { context: VerbGroupsContext, value: verbGroups },
                    h(Provider, { context: SearchContext, value: search }, () => {
                      if (!auth.ready.subscribe()) return null;
                      if (!auth.user.subscribe()) return h(Landing);
                      return [
                        h(AppHeader),
                        // a real element, so the outer swap removes whatever page is shown
                        h("main", { class: "page" }, () =>
                          search.open.subscribe() ? h(SearchPage) : h(pages[nav.page.subscribe()]),
                        ),
                      ];
                    }),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

mount(h(App), document.getElementById("app"));
