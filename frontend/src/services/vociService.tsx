export async function bumpVoci(vociId: string): Promise<void> {
    return fetch(`/api/voci/bump/${vociId}`, {
        method: "PUT",
    }).then((response) => {
        if (!response.ok) {
            throw new Error(`Request failed: ${response.status} ${response.statusText}`);
        }
    });
}

export async function resetVoci(vociId: string): Promise<void> {
    return fetch(`/api/voci/reset/${vociId}`, {
        method: "PUT",
    }).then((response) => {
        if (!response.ok) {
            throw new Error(`Request failed: ${response.status} ${response.statusText}`)
        }
    })
};