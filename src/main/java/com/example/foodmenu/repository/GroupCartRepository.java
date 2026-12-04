
package com.example.foodmenu.repository;

import com.example.foodmenu.entity.GroupCart;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Optional;

public interface GroupCartRepository
        extends MongoRepository<GroupCart, String> {

    Optional<GroupCart> findByGroupCode(String groupCode);

    boolean existsByGroupCode(String groupCode);
}
