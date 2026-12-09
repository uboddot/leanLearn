import { h, mount, Provider } from "./laf/index.js";
import { VociListContext } from "./contexts.js";
import { VociList } from "./components/VociList.js";
import { createVociListModel } from "./models/VociListModel.js";
import * as vociService from "./services/vociService.js";

const vociList = createVociListModel(vociService);
vociList.load();

function App() {
  return h(Provider, { context: VociListContext, value: vociList }, h(VociList));
}

mount(h(App), document.getElementById("app"));
