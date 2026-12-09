import { h, mount, Provider, Effect } from "./laf/index.js";
import { AuthContext, NavContext, PracticeContext, VociListContext } from "./contexts.js";
import { AuthForm } from "./components/AuthForm.js";
import { Nav } from "./components/Nav.js";
import { Practice } from "./components/Practice.js";
import { UserBar } from "./components/UserBar.js";
import { VociList } from "./components/VociList.js";
import { createAuthModel } from "./models/AuthModel.js";
import { createNavModel } from "./models/NavModel.js";
import { createPracticeModel } from "./models/PracticeModel.js";
import { createVociListModel } from "./models/VociListModel.js";
import * as authService from "./services/authService.js";
import * as vociService from "./services/vociService.js";

const auth = createAuthModel(authService);
const nav = createNavModel(location.hash);
const vociList = createVociListModel(vociService);
const practice = createPracticeModel(vociService);

window.addEventListener("hashchange", () => nav.sync(location.hash));

// words are only available to logged in users; (re)load them when a page is opened
new Effect(() => {
  if (!auth.user.subscribe()) {
    vociList.clear();
    practice.clear();
  } else if (nav.page.subscribe() === "practice") {
    practice.load();
  } else {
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
        h(Provider, { context: PracticeContext, value: practice }, () => {
          if (!auth.ready.subscribe()) return null;
          if (!auth.user.subscribe()) return h(AuthForm);
          return [h(UserBar), h(Nav), h(pages[nav.page.subscribe()])];
        }),
      ),
    ),
  );
}

mount(h(App), document.getElementById("app"));
