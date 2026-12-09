import { useContext } from "react";
import { VociCardContext } from "./VociCardContext";
import { bumpVoci, resetVoci } from "../services/vociService";
import { VociActionsContext } from "./VociActionsContext";

export function FlippedCardButtons() {

    const vociCardContext = useContext(VociCardContext);
    const { applyVociAction } = useContext(VociActionsContext);

    return (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginTop: '10px' }}>
            <button onClick={(e) => {
                e.stopPropagation(); 
                bumpVoci(vociCardContext.voci.id); 
                applyVociAction(vociCardContext.voci);}}
            >
                ok
            </button>
            <button onClick= {(e) => {e.stopPropagation(); resetVoci(vociCardContext.voci.id);}}>
                nok
            </button>
        </div>
    );
}