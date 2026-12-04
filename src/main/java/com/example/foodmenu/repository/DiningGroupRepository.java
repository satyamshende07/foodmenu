
package com.example.foodmenu.repository;

import com.example.foodmenu.entity.DiningGroup;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.Optional;

public interface DiningGroupRepository
        extends MongoRepository<DiningGroup, String> {

    Optional<DiningGroup> findByGroupCode(String groupCode);

    boolean existsByGroupCode(String groupCode);
}
