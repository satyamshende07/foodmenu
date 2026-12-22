
package com.example.foodmenu.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Locale;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AiSupportService {

    private final RestClient ollamaRestClient;

    @Value("${ollama.model}")
    private String model;

    private static final String ESCALATION_MARKER =
            "[ESCALATE_TO_HUMAN]";

    // ==========================================
    // DETECT DIRECT HUMAN SUPPORT REQUEST
    // ==========================================

    public boolean isHumanSupportRequest(String customerMessage) {

        if (customerMessage == null || customerMessage.isBlank()) {
            return false;
        }

        String message = customerMessage
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();

        String[] humanSupportKeywords = {
                "human support",
                "human agent",
                "talk to human",
                "speak to human",
                "real person",
                "real human",
                "live agent",
                "support agent",
                "customer support representative",
                "customer service representative",
                "talk to agent",
                "speak to agent",
                "talk to customer support",
                "speak to customer support",
                "connect me to support",
                "connect me with support",
                "connect me to an agent",
                "connect me with an agent",
                "transfer me to an agent",
                "transfer me to support",
                "representative",
                "i want human support",
                "i need human support",
                "i want to talk to someone",
                "i need to talk to someone",
                "i want a real person",
                "i need a real person",
                "i don't want to talk to ai",
                "i do not want to talk to ai",
                "stop ai"
        };

        for (String keyword : humanSupportKeywords) {

            if (message.contains(keyword)) {
                return true;
            }
        }

        return false;
    }

    // ==========================================
    // GENERATE AI RESPONSE
    // ==========================================

    public String generateResponse(String customerMessage) {

        if (isHumanSupportRequest(customerMessage)) {
            return ESCALATION_MARKER;
        }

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
                - Never claim that an order has been cancelled
                  or refunded without verified information.
                - If the customer needs account-specific assistance
                  that you cannot provide, escalate to a human agent.
                - If a customer has a complaint that requires
                  human intervention, escalate to a human agent.
                - If you cannot confidently answer a question,
                  escalate to a human agent.
                - Do not invent information to answer a question.
                - Keep answers clear and concise.

                HUMAN ESCALATION RULE:

                If you cannot properly resolve the customer's request
                and human support is required, respond with ONLY:

                [ESCALATE_TO_HUMAN]

                Do not include any additional text with this marker.

                Otherwise, provide a helpful customer support response.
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

        String aiResponse = content.toString().trim();

        if (aiResponse.contains(ESCALATION_MARKER)) {
            return ESCALATION_MARKER;
        }

        return aiResponse;
    }
}
