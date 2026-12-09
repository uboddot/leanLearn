import { h, mount, Provider, Effect } from "./laf/index.js";
import { AuthContext, VociListContext } from "./contexts.js";
import { AuthForm } from "./components/AuthForm.js";
import { UserBar } from "./components/UserBar.js";
import { VociList } from "./components/VociList.js";
import { createAuthModel } from "./models/AuthModel.js";
import { createVociListModel } from "./models/VociListModel.js";
import * as authService from "./services/authService.js";
import * as vociService from "./services/vociService.js";

const auth = createAuthModel(authService);
const vociList = createVociListModel(vociService);

// words are only available to logged in users
new Effect(() => (auth.user.subscribe() ? vociList.load() : vociList.clear()));
auth.init();

function App() {
  return h(
    Provider,
    { context: AuthContext, value: auth },
    h(Provider, { context: VociListContext, value: vociList }, () => {
      if (!auth.ready.subscribe()) return null;
      return auth.user.subscribe() ? [h(UserBar), h(VociList)] : h(AuthForm);
    }),
  );
}

mount(h(App), document.getElementById("app"));
