package com.leanLearn.backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.leanLearn.backend.model.Voci;

public interface VociRepository extends JpaRepository<Voci, String> {

    List<Voci> findByUserIdOrderByOriginalAsc(String userId);

    Optional<Voci> findByIdAndUserId(String id, String userId);
}
