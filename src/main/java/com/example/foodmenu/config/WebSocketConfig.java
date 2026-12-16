
package com.example.foodmenu.config;

import com.example.foodmenu.repository.DiningGroupRepository;
import com.example.foodmenu.repository.OrderRepository;
import com.example.foodmenu.repository.UserRepository;
import com.example.foodmenu.security.JwtService;
import com.example.foodmenu.security.WebSocketAuthInterceptor;

import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final DiningGroupRepository diningGroupRepository;
    private final OrderRepository orderRepository;

    public WebSocketConfig(
            JwtService jwtService,
            UserRepository userRepository,
            DiningGroupRepository diningGroupRepository,
            OrderRepository orderRepository) {

        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.diningGroupRepository = diningGroupRepository;
        this.orderRepository = orderRepository;
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {

        // /topic for normal order tracking
        // /queue for private customer notifications
        config.enableSimpleBroker("/topic", "/queue");

        config.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {

        registry.addEndpoint("/ws")
                .setAllowedOrigins("http://localhost:5173");
    }

    @Override
    public void configureClientInboundChannel(
            ChannelRegistration registration) {

        registration.interceptors(
                new WebSocketAuthInterceptor(
                        jwtService,
                        userRepository,
                        diningGroupRepository,
                        orderRepository
                )
        );
    }
}
