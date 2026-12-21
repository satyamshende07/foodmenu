
package com.example.foodmenu.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Map;

@Service
@RequiredArgsConstructor
public class AiSupportService {

    private final RestClient ollamaRestClient;

    @Value("${ollama.model}")
    private String model;

    public String generateResponse(String customerMessage) {

        String systemPrompt = """
                You are the official AI customer support assistant
                for Crave & Co., an online food ordering platform.

                Your responsibilities:
                1. Answer food menu questions.
                2. Help customers with general order questions.
                3. Explain payment methods.
                4. Explain delivery and cancellation procedures.
                5. Be friendly, polite and professional.

                Important rules:
                - Never invent an order status.
                - Never invent payment information.
                - Never promise refunds.
                - Never request passwords or OTPs.
                - If the customer needs account-specific assistance,
                  recommend human support.
                - Keep answers clear and concise.
                """;

        Map<String, Object> request = Map.of(
                "model", model,
                "stream", false,
                "messages", new Object[]{
                        Map.of(
                                "role", "system",
                                "content", systemPrompt
                        ),
                        Map.of(
                                "role", "user",
                                "content", customerMessage
                        )
                }
        );

        Map response = ollamaRestClient.post()
                .uri("/api/chat")
                .body(request)
                .retrieve()
                .body(Map.class);

        if (response == null || response.get("message") == null) {
            throw new IllegalStateException(
                    "No response received from Ollama"
            );
        }

        Map message = (Map) response.get("message");

        Object content = message.get("content");

        if (content == null || content.toString().isBlank()) {
            throw new IllegalStateException(
                    "AI returned an empty response"
            );
        }

        return content.toString().trim();
    }
}
