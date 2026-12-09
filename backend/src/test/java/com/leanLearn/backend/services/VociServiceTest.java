package com.leanLearn.backend.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.CreateVociRequest;
import com.leanLearn.backend.model.Voci;
import com.leanLearn.backend.model.VociDTO;
import com.leanLearn.backend.repository.VociRepository;

class VociServiceTest {

    private final VociRepository vociRepository = mock(VociRepository.class);
    private final VociService vociService = new VociService(vociRepository);

    @Test
    void createStripsValuesAndReturnsDto() {
        when(vociRepository.save(any(Voci.class))).thenAnswer(invocation -> invocation.getArgument(0));

        VociDTO created = vociService.create(new CreateVociRequest("  danke ", " kiitos  "));

        assertEquals("danke", created.original());
        assertEquals("kiitos", created.translation());
    }

    @Test
    void deleteRemovesExistingWord() {
        when(vociRepository.existsById("1")).thenReturn(true);

        vociService.delete("1");

        verify(vociRepository).deleteById("1");
    }

    @Test
    void deleteThrowsNotFoundForUnknownId() {
        when(vociRepository.existsById("missing")).thenReturn(false);

        ResponseStatusException e = assertThrows(ResponseStatusException.class,
                () -> vociService.delete("missing"));

        assertEquals(HttpStatus.NOT_FOUND, e.getStatusCode());
        verify(vociRepository, never()).deleteById(any());
    }
}
