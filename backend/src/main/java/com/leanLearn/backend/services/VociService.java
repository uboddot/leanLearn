package com.leanLearn.backend.services;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.CreateVociRequest;
import com.leanLearn.backend.model.Voci;
import com.leanLearn.backend.model.VociDTO;
import com.leanLearn.backend.repository.VociRepository;

@Service
public class VociService {

    private final VociRepository vociRepository;

    public VociService(VociRepository vociRepository) {
        this.vociRepository = vociRepository;
    }

    public List<VociDTO> getAll() {
        return vociRepository.findAll().stream().map(VociDTO::from).toList();
    }

    public VociDTO create(CreateVociRequest request) {
        Voci voci = new Voci(request.original().strip(), request.translation().strip());
        return VociDTO.from(vociRepository.save(voci));
    }

    public void delete(String id) {
        if (!vociRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Word not found: " + id);
        }
        vociRepository.deleteById(id);
    }
}
