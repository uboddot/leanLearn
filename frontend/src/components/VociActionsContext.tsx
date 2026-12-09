import { createContext } from "react";
import type { Voci } from "../types/Voci";

export const VociActionsContext = createContext<{applyVociAction: (voci: Voci) => void}>({
    applyVociAction: () => {},
});