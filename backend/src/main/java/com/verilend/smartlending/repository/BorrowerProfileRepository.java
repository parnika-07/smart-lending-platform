package com.verilend.smartlending.repository;

import com.verilend.smartlending.entity.BorrowerProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface BorrowerProfileRepository extends JpaRepository<BorrowerProfile, Long> {
    Optional<BorrowerProfile> findByUserId(Long userId);
}
