
package com.example.foodmenu.repository;

import com.example.foodmenu.entity.User;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends MongoRepository<User, String> {

    Optional<User> findByUsername(String username);

    boolean existsByUsername(String username);

    boolean existsByEmail(String email);
    Optional<User> findByEmail(String email);

    // Find available support agents
    List<User> findByRoleAndIsAvailableTrue(String role);

    // Find all support agents
    List<User> findByRole(String role);

    List<User> findByRoleAndSupportAvailableTrue(String role);

    List<User> findByRoleAndSupportAvailableFalse(String role);

    // Count available support agents
    long countByRoleAndIsAvailableTrue(String role);

}
