package com.leanLearn.backend.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import com.leanLearn.backend.model.CreateVociRequest;
import com.leanLearn.backend.model.VociDTO;
import com.leanLearn.backend.services.VociService;

@WebMvcTest(VociController.class)
class VociControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private VociService vociService;

    @Test
    void getAllReturnsWords() throws Exception {
        when(vociService.getAll()).thenReturn(List.of(new VociDTO("1", "danke", "kiitos")));

        mockMvc.perform(get("/api/voci"))
                .andExpect(status().isOk())
                .andExpect(content().json("[{\"id\":\"1\",\"original\":\"danke\",\"translation\":\"kiitos\"}]"));
    }

    @Test
    void createReturnsCreatedWord() throws Exception {
        when(vociService.create(new CreateVociRequest("danke", "kiitos")))
                .thenReturn(new VociDTO("1", "danke", "kiitos"));

        mockMvc.perform(post("/api/voci")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"danke\",\"translation\":\"kiitos\"}"))
                .andExpect(status().isCreated())
                .andExpect(content().json("{\"id\":\"1\",\"original\":\"danke\",\"translation\":\"kiitos\"}"));
    }

    @Test
    void createRejectsBlankOriginal() throws Exception {
        mockMvc.perform(post("/api/voci")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"original\":\"  \",\"translation\":\"kiitos\"}"))
                .andExpect(status().isBadRequest());

        verify(vociService, never()).create(any());
    }

    @Test
    void deleteReturnsNoContent() throws Exception {
        mockMvc.perform(delete("/api/voci/1"))
                .andExpect(status().isNoContent());

        verify(vociService).delete("1");
    }

    @Test
    void deleteReturnsNotFoundForUnknownId() throws Exception {
        doThrow(new ResponseStatusException(HttpStatus.NOT_FOUND)).when(vociService).delete("missing");

        mockMvc.perform(delete("/api/voci/missing"))
                .andExpect(status().isNotFound());
    }
}
