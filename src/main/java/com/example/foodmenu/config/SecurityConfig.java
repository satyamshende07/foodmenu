
package com.example.foodmenu.config;

import com.example.foodmenu.security.JwtAuthenticationFilter;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import jakarta.servlet.http.HttpServletResponse;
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

                        .requestMatchers("/auth/login", "/auth/register").permitAll()
                        .requestMatchers("/auth/profile").authenticated()

                        // Reservation permissions
                        .requestMatchers(HttpMethod.POST, "/reservations").permitAll()
                        .requestMatchers(HttpMethod.GET, "/reservations/*/lookup").permitAll()
                        .requestMatchers(HttpMethod.GET, "/reservations").hasRole("ADMIN")
                        // Only ADMIN can update reservation status
                        .requestMatchers(HttpMethod.PUT, "/reservations/*/status").hasRole("ADMIN")

                        // Only ADMIN can view customer feedback
                        .requestMatchers(HttpMethod.GET, "/feedback", "/feedback/**").hasRole("ADMIN")

                        // Only ADMIN can view customer complaints
                        .requestMatchers(HttpMethod.GET, "/complaints", "/complaints/**").hasRole("ADMIN")

                        // Only ADMIN can update complaint status
                        .requestMatchers(HttpMethod.PUT, "/complaints/**").hasRole("ADMIN")

                        .requestMatchers(HttpMethod.GET, "/users").hasRole("ADMIN")

                        .requestMatchers(HttpMethod.PUT, "/orders/*/status").hasRole("ADMIN")

                        .requestMatchers(HttpMethod.PUT, "/orders/*/cancel")
                        .hasAnyRole("USER", "ADMIN")

                        .requestMatchers(HttpMethod.GET, "/orders/my-orders")
                        .hasAnyRole("USER", "ADMIN")

                        .requestMatchers(HttpMethod.GET, "/orders").hasRole("ADMIN")

                        // Both USER and ADMIN can view food
                        .requestMatchers(HttpMethod.GET, "/all-food")
                        .hasAnyRole("USER", "ADMIN")

                        // Only ADMIN can modify food
                        .requestMatchers(HttpMethod.POST, "/add-food").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/update-food/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/delete-food/**").hasRole("ADMIN")

                        // Swagger access
                        .requestMatchers(
                                "/swagger-ui/**",
                                "/swagger-ui.html",
                                "/v3/api-docs/**"
                        ).permitAll()

                        .anyRequest().authenticated()
                )

                .addFilterBefore(
                        jwtAuthenticationFilter,
                        UsernamePasswordAuthenticationFilter.class
                );

        return http.build();
    }
}
