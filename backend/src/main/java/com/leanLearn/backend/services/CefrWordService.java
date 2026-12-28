package com.leanLearn.backend.services;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.leanLearn.backend.model.dto.CefrLevelDTO;
import com.leanLearn.backend.model.dto.CefrWordDTO;
import com.leanLearn.backend.repository.CefrWordRepository;

/** The shared CEFR word lists, read-only. */
@Service
@Transactional(readOnly = true)
public class CefrWordService {

    private final CefrWordRepository cefrWordRepository;

    public CefrWordService(CefrWordRepository cefrWordRepository) {
        this.cefrWordRepository = cefrWordRepository;
    }

    /** The levels that have a list, with their word counts, A1 first. */
    public List<CefrLevelDTO> levels() {
        return cefrWordRepository.countByLevel();
    }

    /** The list of a level in its order; empty for a level without one. */
    public List<CefrWordDTO> words(String level) {
        return cefrWordRepository.findByLevelOrderByPosition(level).stream().map(CefrWordDTO::from).toList();
    }
}
