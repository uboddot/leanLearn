package com.leanLearn.backend.controller;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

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
}
