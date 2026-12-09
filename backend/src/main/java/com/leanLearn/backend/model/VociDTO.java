package com.leanLearn.backend.model;

public record VociDTO(String id, String original, String translation) {

    public static VociDTO from(Voci voci) {
        return new VociDTO(voci.getId(), voci.getOriginal(), voci.getTranslation());
    }
}
