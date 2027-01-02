import { h, mount, Provider, Effect, State } from "./laf/index.js";
import {
  AuthContext,
  CefrListContext,
  FocusContext,
  FeedbackContext,
  FeedbackInboxContext,
  FeedbackListContext,
  HomeContext,
  NavContext,
  PhraseListContext,
  PracticeContext,
  ProfileContext,
  SearchContext,
  SentenceContext,
  VerbGroupsContext,
  VociListContext,
} from "./contexts.js";
import { AppHeader } from "./components/app/AppHeader.js";
import { CefrLists } from "./components/word-lists/CefrLists.js";
import { FeedbackInbox } from "./components/admin/FeedbackInbox.js";
import { FeedbackList } from "./components/feedback/FeedbackList.js";
import { FeedbackDialog } from "./components/shared/FeedbackDialog.js";
import { modal } from "./components/shared/util.js";
import { Home } from "./components/home/Home.js";
import { Landing } from "./components/landing/Landing.js";
import { PhraseList } from "./components/phrases/PhraseList.js";
import { Practice } from "./components/practice/Practice.js";
import { Profile } from "./components/profile/Profile.js";
import { SearchPage } from "./components/search/SearchPage.js";
import { VerbGroups } from "./components/grammar/VerbGroups.js";
import { VociList } from "./components/vocabulary/VociList.js";
import { createAuthModel } from "./models/AuthModel.js";
import { createCefrListModel } from "./models/CefrListModel.js";
import { createFocusModel } from "./models/FocusModel.js";
import { createFeedbackInboxModel } from "./models/FeedbackInboxModel.js";
import { createFeedbackListModel } from "./models/FeedbackListModel.js";
import { createFeedbackModel } from "./models/FeedbackModel.js";
import { createHomeModel } from "./models/HomeModel.js";
import { createNavModel } from "./models/NavModel.js";
import { createPhraseListModel } from "./models/PhraseListModel.js";
import { createPracticeModel } from "./models/PracticeModel.js";
import { createProfileModel } from "./models/ProfileModel.js";
import { createSearchModel } from "./models/SearchModel.js";
import { createSentenceModel } from "./models/SentenceModel.js";
import { createVerbGroupsModel } from "./models/VerbGroupsModel.js";
import { createVociListModel } from "./models/VociListModel.js";
import * as authService from "./services/authService.js";
import * as cefrListService from "./services/cefrListService.js";
import * as dictionaryService from "./services/dictionaryService.js";
import * as feedbackService from "./services/feedbackService.js";
import * as phraseService from "./services/phraseService.js";
import * as sentenceService from "./services/sentenceService.js";
import * as tagService from "./services/tagService.js";
import * as vociService from "./services/vociService.js";

const auth = createAuthModel(authService);
const nav = createNavModel(location.hash);
const feedbackList = createFeedbackListModel(feedbackService);
// new feedback shows up on the feedback page right away
const feedback = createFeedbackModel(feedbackService, () => {
  if (auth.loggedIn.peek() && nav.page.peek() === "feedback") feedbackList.load();
});
const inbox = createFeedbackInboxModel(feedbackService);
const profile = createProfileModel(auth, authService);
/** the admin only works through the feedback; not reactive, as it never changes while logged in */
const isAdmin = () => auth.user.peek()?.admin === true;
const usesAi = () => auth.user.subscribe()?.usesAiFeatures === true;
// example sentences the AI suggests in the word editor
const exampleAi = { available: usesAi, suggestExample: sentenceService.suggestExample };
// the word and phrase editors suggest the user's tags
const vociApi = { ...vociService, getTags: tagService.getTags };
const phraseApi = { ...phraseService, getTags: tagService.getTags };
const vociList = createVociListModel(vociApi, dictionaryService, () => new Date(), exampleAi);
const practice = createPracticeModel(vociApi, dictionaryService, undefined, undefined, exampleAi, phraseService);
// a touch screen of a phone's size, upright or on its side
const phoneScreen = matchMedia("(pointer: coarse) and (max-width: 40rem), (pointer: coarse) and (max-height: 30rem)");
const isPhone = new State(phoneScreen.matches);
phoneScreen.addEventListener("change", () => isPhone.update(phoneScreen.matches));
const focus = createFocusModel(
  practice,
  () => auth.user.subscribe()?.focusMode === true,
  () => isPhone.subscribe(),
);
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

// an error on the profile page is gone once the page is left or the user logs out
new Effect(() => {
  if (!auth.loggedIn.subscribe() || !nav.isActive("profile")) profile.clear();
});

// what someone typed into the feedback form is gone when they log out
new Effect(() => {
  auth.loggedIn.subscribe();
  feedback.clear();
});

// words and phrases are only available to logged in users; (re)load them when a page is opened
new Effect(() => {
  // loggedIn, not user: changing a setting of the user must not reload anything
  if (!auth.loggedIn.subscribe()) {
    vociList.clear();
    phrases.clear();
    cefrLists.clear();
    practice.clear();
    search.clear();
    sentences.clear();
    home.clear();
    inbox.clear();
    feedbackList.clear();
  } else if (isAdmin()) {
    inbox.load();
  } else if (nav.page.subscribe() === "practice") {
    practice.load();
  } else {
    sentences.close();
    // the phrases page loads only phrases, the word lists page the lists and the user's words (see
    // CefrListModel.js); the grammar and profile pages need no words
    if (nav.page.peek() === "phrases") phrases.load();
    else if (nav.page.peek() === "lists") cefrLists.load();
    else if (nav.page.peek() === "feedback") feedbackList.load();
    else if (!["grammar", "profile"].includes(nav.page.peek())) vociList.load();
    // the level history is only shown on the word list; reloading it there also picks up practice
    if (nav.page.peek() === "words") vociList.timeline.load();
  }
});
auth.init();

const pages = {
  home: Home,
  words: VociList,
  phrases: PhraseList,
  lists: CefrLists,
  practice: Practice,
  grammar: VerbGroups,
  feedback: FeedbackList,
  profile: Profile,
};

/** the landing page, the admin's inbox, or the header and the current page of the logged in user */
function Main() {
  return h(
    null,
    {},
    () => {
      if (!auth.ready.subscribe()) return null;
      if (!auth.loggedIn.subscribe()) return h(Landing);
      if (isAdmin()) return h(FeedbackInbox);
      return [
        h(AppHeader),
        // a real element, so the outer swap removes whatever page is shown
        h("main", { class: "page" }, () =>
          search.open.subscribe() ? h(SearchPage) : h(pages[nav.page.subscribe()]),
        ),
      ];
    },
    () => feedback.open.subscribe() && modal(h(FeedbackDialog)),
  );
}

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
                    h(
                      Provider,
                      { context: ProfileContext, value: profile },
                      h(
                        Provider,
                        { context: FocusContext, value: focus },
                        h(
                          Provider,
                          { context: SearchContext, value: search },
                          h(
                            Provider,
                            { context: FeedbackContext, value: feedback },
                            h(
                              Provider,
                              { context: FeedbackInboxContext, value: inbox },
                              h(Provider, { context: FeedbackListContext, value: feedbackList }, h(Main)),
                            ),
                          ),
                        ),
                      ),
                    ),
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
