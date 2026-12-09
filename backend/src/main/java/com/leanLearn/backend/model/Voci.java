package com.leanLearn.backend.model;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "voci")
public class Voci {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;
    private String original;
    private String translation;

    protected Voci() {
    }

    public Voci(String original, String translation) {
        this.original = original;
        this.translation = translation;
    }

    public String getId() {
        return id;
    }

    public String getOriginal() {
        return original;
    }

    public String getTranslation() {
        return translation;
    }
}
