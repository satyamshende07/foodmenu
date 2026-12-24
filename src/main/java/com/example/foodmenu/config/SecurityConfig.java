
package com.example.foodmenu.config;

import com.example.foodmenu.security.JwtAuthenticationFilter;

import jakarta.servlet.http.HttpServletResponse;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {

        CorsConfiguration configuration = new CorsConfiguration();

        configuration.setAllowedOrigins(
                List.of("http://localhost:5173")
        );

        configuration.setAllowedMethods(
                List.of("GET", "POST", "PUT", "DELETE", "OPTIONS")
        );

        configuration.setAllowedHeaders(List.of("*"));

        UrlBasedCorsConfigurationSource source =
                new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration("/**", configuration);

        return source;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http)
            throws Exception {

        http
                .csrf(csrf -> csrf.disable())
                .cors(cors -> cors.configurationSource(corsConfigurationSource()))
                .httpBasic(basic -> basic.disable())
                .formLogin(form -> form.disable())

                .sessionManagement(session -> session
                        .sessionCreationPolicy(SessionCreationPolicy.STATELESS)
                )

                .exceptionHandling(exception -> exception

                        .authenticationEntryPoint((request, response, authException) -> {
                            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                            response.getWriter().write("Unauthorized");
                        })

                        .accessDeniedHandler((request, response, accessDeniedException) -> {
                            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                            response.getWriter().write("Forbidden");
                        })
                )

                .authorizeHttpRequests(auth -> auth

                        // Saved Addresses
                        .requestMatchers("/addresses/**").hasRole("USER")

                        // Authentication
                        .requestMatchers(
                                "/auth/login",
                                "/auth/register",
                                "/auth/forgot-password",
                                "/auth/verify-reset-otp",
                                "/auth/reset-password"
                        ).permitAll()

                        .requestMatchers("/auth/profile").authenticated()

                        // Public Food Menu
                        .requestMatchers(HttpMethod.GET, "/all-food").permitAll()

                        // Admin Food Management
                        .requestMatchers(HttpMethod.POST, "/add-food").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/update-food/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/delete-food/**").hasRole("ADMIN")

                        // Reservations
                        .requestMatchers(HttpMethod.POST, "/reservations").permitAll()
                        .requestMatchers(HttpMethod.GET, "/reservations/*/lookup").permitAll()
                        .requestMatchers(HttpMethod.GET, "/reservations").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/reservations/*/status").hasRole("ADMIN")

                        // Feedback
                        .requestMatchers(HttpMethod.GET, "/feedback", "/feedback/**").hasRole("ADMIN")

                        // Delivery Partner Ratings
                        .requestMatchers(HttpMethod.POST, "/delivery-partner-ratings")
                        .hasRole("USER")

                        .requestMatchers(
                                HttpMethod.GET,
                                "/delivery-partner-ratings/my-ratings"
                        ).hasRole("USER")

                        .requestMatchers(
                                HttpMethod.GET,
                                "/delivery-partner-ratings"
                        ).hasRole("ADMIN")

                        // Food Reviews
                        .requestMatchers(HttpMethod.GET, "/reviews/food/**").permitAll()
                        .requestMatchers(HttpMethod.POST, "/reviews").hasRole("USER")
                        .requestMatchers(HttpMethod.GET, "/reviews/my-reviews")
                        .hasAnyRole("USER", "ADMIN")

                        // Wishlist
                        .requestMatchers("/wishlist/**").hasRole("USER")

                        // Complaints
                        .requestMatchers(HttpMethod.GET, "/complaints", "/complaints/**")
                        .hasRole("ADMIN")

                        .requestMatchers(HttpMethod.PUT, "/complaints/**")
                        .hasRole("ADMIN")

                        // Users
                        .requestMatchers(HttpMethod.GET, "/users")
                        .hasRole("ADMIN")

                        // Create new support agent
                        .requestMatchers(
                                HttpMethod.POST,
                                "/users/support-agents"
                        ).hasRole("ADMIN")

                        // Assign existing user as support agent
                        .requestMatchers(
                                HttpMethod.PUT,
                                "/users/*/role"
                        ).hasRole("ADMIN")

                        .requestMatchers("/users/availability/**")
                        .hasRole("DELIVERY_PARTNER")

                        .requestMatchers("/admin/delivery-partners/**")
                        .hasRole("ADMIN")

                        // Orders
                        .requestMatchers(HttpMethod.PUT, "/orders/*/status")
                        .hasRole("ADMIN")

                        .requestMatchers(
                                HttpMethod.PUT,
                                "/orders/*/assign-delivery-partner"
                        ).hasRole("ADMIN")

                        .requestMatchers(
                                HttpMethod.PUT,
                                "/orders/*/delivery-status"
                        ).hasRole("DELIVERY_PARTNER")

                        .requestMatchers(HttpMethod.PUT, "/orders/*/cancel")
                        .hasAnyRole("USER", "ADMIN")

                        .requestMatchers(HttpMethod.GET, "/orders/my-orders")
                        .hasAnyRole("USER", "ADMIN")

                        .requestMatchers(
                                HttpMethod.GET,
                                "/orders/delivery-partner/my-orders"
                        ).hasRole("DELIVERY_PARTNER")

                        .requestMatchers(HttpMethod.GET, "/orders")
                        .hasRole("ADMIN")

                        // CraveTogether - Dining Groups
                        .requestMatchers("/dining-groups/**")
                        .hasAnyRole("USER", "ADMIN")

                        // Swagger
                        .requestMatchers(
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/v3/api-docs/**"
                        ).permitAll()

                        // WebSocket
                        .requestMatchers("/ws", "/ws/**").permitAll()

                        // Customer Support - ADMIN and SUPPORT_AGENT
                        .requestMatchers("/support/agent/**")
                        .hasAnyRole("ADMIN", "SUPPORT_AGENT")

                        // Everything else requires authentication
                        .anyRequest().authenticated()
                )

                .addFilterBefore(
                        jwtAuthenticationFilter,
                        UsernamePasswordAuthenticationFilter.class
                );

        return http.build();
    }
}
