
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

    public boolean isHumanSupportRequest(String customerMessage) {

        if (customerMessage == null || customerMessage.isBlank()) {
            return false;
        }

        String message = customerMessage
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9\\s]", " ")
                .replaceAll("\\s+", " ")
                .trim();

        String[] keywords = {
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

        for (String keyword : keywords) {
            if (message.contains(keyword)) {
                return true;
            }
        }

        return false;
    }

    // General support compatibility
    public String generateResponse(String customerMessage) {
        return generateResponse(customerMessage, null);
    }

    // Order-aware AI response
    public String generateResponse(
            String customerMessage,
            String orderContext
    ) {

        if (isHumanSupportRequest(customerMessage)) {
            return ESCALATION_MARKER;
        }

        String context;

        if (orderContext == null || orderContext.isBlank()) {
            context = "This is a general support conversation. "
                    + "No verified order information is available.";
        } else {
            context = orderContext;
        }

        String systemPrompt = """
                You are the official AI customer support assistant
                for Crave & Co., an online food ordering platform.

                YOUR RESPONSIBILITIES:

                1. Answer food menu questions.
                2. Help customers with order problems.
                3. Explain payment methods.
                4. Explain delivery and cancellation procedures.
                5. Be friendly, polite and professional.

                VERIFIED CUSTOMER ORDER CONTEXT:

                %s

                IMPORTANT ORDER SUPPORT RULES:

                1. If verified order information is provided above,
                   use it to answer the customer's questions.

                2. NEVER ask the customer for their order number
                   if a verified linked order is already available.

                3. Check the actual order status before answering
                   delivery-related questions.

                4. Use the actual payment status and payment method
                   when answering payment-related questions.

                5. Never invent an order status, delivery update,
                   payment detail or delivery partner location.

                6. If the order is OUT_FOR_DELIVERY, explain that
                   the order is currently out for delivery.
                   Do not invent an arrival time.

                7. If the order is DELIVERED but the customer says
                   it was not received, apologize and escalate
                   the complaint to a human agent.

                8. If the order is CANCELLED, explain the verified
                   cancellation status. Never promise a refund.

                9. If the customer reports missing food, wrong food,
                   poor food quality, damaged packaging or another
                   complaint requiring investigation, escalate
                   to a human agent.

                10. Never request passwords, OTPs or sensitive
                    payment information.

                11. Never promise refunds or compensation.

                12. If verified order information is unavailable,
                    do not pretend that you checked the order.

                13. Ask only relevant follow-up questions.
                    Do not ask for information already available
                    in the verified order context.

                14. Keep responses clear, helpful and concise.

                HUMAN ESCALATION RULE:

                If you cannot properly resolve the customer's request,
                or the complaint requires human intervention,
                respond with ONLY:

                [ESCALATE_TO_HUMAN]

                Do not include any additional text with this marker.

                Otherwise, provide a helpful customer support response.
                """.formatted(context);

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
