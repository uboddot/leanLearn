import { h, mount, Provider, Effect } from "./laf/index.js";
import {
  AuthContext,
  NavContext,
  PracticeContext,
  SearchContext,
  SentenceContext,
  VociListContext,
} from "./contexts.js";
import { AuthForm } from "./components/AuthForm.js";
import { Nav } from "./components/Nav.js";
import { Practice } from "./components/Practice.js";
import { SearchBar } from "./components/SearchBar.js";
import { SearchPage } from "./components/SearchPage.js";
import { UserBar } from "./components/UserBar.js";
import { VociList } from "./components/VociList.js";
import { createAuthModel } from "./models/AuthModel.js";
import { createNavModel } from "./models/NavModel.js";
import { createPracticeModel } from "./models/PracticeModel.js";
import { createSearchModel } from "./models/SearchModel.js";
import { createSentenceModel } from "./models/SentenceModel.js";
import { createVociListModel } from "./models/VociListModel.js";
import * as authService from "./services/authService.js";
import * as dictionaryService from "./services/dictionaryService.js";
import * as sentenceService from "./services/sentenceService.js";
import * as vociService from "./services/vociService.js";

const auth = createAuthModel(authService);
const nav = createNavModel(location.hash);
const vociList = createVociListModel(vociService, dictionaryService);
const practice = createPracticeModel(vociService, dictionaryService);
const search = createSearchModel(dictionaryService, vociList);
const sentences = createSentenceModel(
  sentenceService,
  () => auth.user.subscribe()?.usesAiFeatures === true,
);

// the result page has its own hash, so nav links and the browser's back button leave it
const SEARCH_HASH = "#/search";
window.addEventListener("hashchange", () => {
  nav.sync(location.hash);
  if (location.hash !== SEARCH_HASH) search.close();
});
new Effect(() => {
  if (search.open.subscribe()) location.hash = SEARCH_HASH;
});

// words are only available to logged in users; (re)load them when a page is opened
new Effect(() => {
  if (!auth.user.subscribe()) {
    vociList.clear();
    practice.clear();
    search.clear();
    sentences.clear();
  } else if (nav.page.subscribe() === "practice") {
    practice.load();
  } else {
    sentences.close();
    vociList.load();
  }
});
auth.init();

const pages = { words: VociList, practice: Practice };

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
          { context: PracticeContext, value: practice },
          h(
            Provider,
            { context: SentenceContext, value: sentences },
            h(Provider, { context: SearchContext, value: search }, () => {
              if (!auth.ready.subscribe()) return null;
              if (!auth.user.subscribe()) return h(AuthForm);
              return [
                h(UserBar),
                h(Nav),
                h(SearchBar),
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
  );
}

mount(h(App), document.getElementById("app"));
