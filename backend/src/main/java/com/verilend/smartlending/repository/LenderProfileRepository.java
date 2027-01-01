package com.verilend.smartlending.repository;

import com.verilend.smartlending.entity.LenderProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface LenderProfileRepository extends JpaRepository<LenderProfile, Long> {
    Optional<LenderProfile> findByUserId(Long userId);
}
